const STATUS_MS = 6000;
const SPINNER_MS = 90;

const RETRY = { action: 'retry', key: 'r', label: 'try again' };

/** What git and Node say when something outside this tool is wrong, in plain words. */
const PLAIN_REASONS = [
  [
    /resolve host|unreachable|no route to host|failed to connect|couldn't connect|could not connect|connection (refused|reset|timed out)|ENOTFOUND|ECONNREFUSED|ECONNRESET|EAI_AGAIN|early EOF|disconnect/i,
    'Its source could not be reached. Check your internet connection.',
  ],
  [/could not read Username|terminal prompts disabled/i, 'Its repository does not exist, or it is private.'],
  [/ENOSPC|no space left/i, 'The disk is full.'],
];

export const toPlainReason = (message) =>
  PLAIN_REASONS.find(([pattern]) => pattern.test(message))?.[1] || message.trim();

/** Work outside the screen, one job at a time, and what the footer says about it. */
export function createJobs(app) {
  const { state } = app;
  let statusTimer;
  let controller = null;

  /** A line in the footer for a while. `offer` is what can be done about it: `{ action, key, label }`. */
  function say(tone, message, offer = null) {
    state.status = { tone, message: message.replace(/\s+/g, ' ').trim(), offer };
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      state.status = null;
      app.redraw();
    }, STATUS_MS);
    statusTimer.unref?.();
    app.redraw();
  }

  /**
   * Say what went wrong: in a dialog, or in the footer when a dialog or a half-typed search is in the way.
   * `retry` does it again, and `form` is what the person filled in, which must not be lost.
   */
  function fail(message, { retry = null, form = null } = {}) {
    const reason = toPlainReason(message);
    state.retry = retry;
    const isTyping = state.mode === 'search' || (state.mode === 'home' && app.isSearching());
    if (state.dialog || (isTyping && !form)) {
      say('bad', reason, retry && RETRY);
      return;
    }
    app.show({
      title: 'That did not work',
      note: reason,
      items: [
        ...(form ? [{ label: 'Back to the form', choose: () => app.reopen(form) }] : []),
        ...(retry && !form ? [{ label: 'Try again', choose: retry }] : []),
        { label: 'Close' },
      ],
    });
    app.redraw();
  }

  function sayCanceled(label, retry = null) {
    state.retry = retry;
    say('bad', `Canceled: ${label}.`, retry && RETRY);
  }

  /**
   * Run one job after the ones before it. `state.job` says what it is, and the footer shows that.
   * The job gets a `signal` that `cancel` aborts, and `step`, which counts the parts that are done.
   */
  function work(label, job, { names = [], total = 0, canCancel = true, onError = {} } = {}) {
    state.queued += 1;
    const result = app.pending.then(async () => {
      state.queued -= 1;
      if (app.isLeaving) return null;
      controller = new AbortController();
      const { signal } = controller;
      state.job = { label, names, startedAt: app.now(), done: 0, total, canCancel };
      state.busy = label;
      const spinner = setInterval(app.redraw, SPINNER_MS);
      spinner.unref?.();
      app.redraw();
      const step = () => {
        state.job.done += 1;
        app.redraw();
      };
      try {
        const value = await job({ signal, step });
        // It can have finished just before it was canceled.
        if (!signal.aborted || value?.ok) return value;
        sayCanceled(label, onError.retry);
        return null;
      } catch (error) {
        if (signal.aborted) sayCanceled(label, onError.retry);
        else fail(error.message, onError);
        return null;
      } finally {
        clearInterval(spinner);
        controller = null;
        state.job = null;
        state.busy = null;
        app.redraw();
      }
    });
    app.pending = result;
    return result;
  }

  /** Stop the job that runs now. */
  function cancel() {
    if (!state.job?.canCancel) return;
    state.job.isCanceled = true;
    controller?.abort();
  }

  /** Stop it, and everything that waits for it. */
  function cancelAll() {
    app.isLeaving = true;
    cancel();
  }

  async function runAndRefresh(label, args, done, name, form) {
    const retry = () => runAndRefresh(label, args, done, name, form);
    const result = await work(label, ({ signal }) => app.services.runCli(args, { signal }), {
      canCancel: label !== 'Saving',
      onError: { retry, form },
    });
    if (!result) {
      app.refresh(name);
      return false;
    }
    if (result.ok) {
      app.finished.push(done);
      state.retry = null;
      say('ok', done);
    } else {
      fail(result.message, { retry, form });
    }
    app.refresh(name);
    app.redraw();
    return result.ok;
  }

  /**
   * Run one command for each skill, and say at the end how it went. `parts` are `{ name, args }`, and
   * `verb` is what happened to them, like "Installed". `after` gets the names that worked, each time.
   */
  async function runEach({ label, parts, verb, where = '', after = () => {} }) {
    const worked = [];
    const failed = [];
    let isCanceled = false;
    await work(
      label,
      async ({ signal, step }) => {
        signal.addEventListener('abort', () => (isCanceled = true));
        for (const { name, args } of parts) {
          if (signal.aborted) break;
          state.job.names = [name];
          const result = await app.services.runCli(args, { signal });
          if (result.ok) worked.push(name);
          else if (!signal.aborted) failed.push({ name, message: result.message });
          step();
        }
      },
      { total: parts.length },
    );
    if (worked.length > 0) app.finished.push(`${verb} ${worked.join(', ')} ${where}`.trim());
    after(worked);
    app.refresh();
    const rest = parts.filter(({ name }) => !worked.includes(name));
    const retry = () => runEach({ label, verb, where, after, parts: rest });
    if (isCanceled && rest.length > 0) {
      state.retry = retry;
      const start = worked.length > 0 ? `${worked.length} ${verb.toLowerCase()}, then canceled` : 'Canceled';
      say('bad', `${start}. Not done: ${rest.map(({ name }) => name).join(', ')}.`, RETRY);
    } else if (failed.length > 0) {
      const names = failed.map(({ name }) => name).join(', ');
      const summary = `${worked.length} ${verb.toLowerCase()}, ${failed.length} failed: ${names}.`;
      fail(`${summary} ${toPlainReason(failed[0].message)}`, { retry });
    } else if (worked.length === parts.length) {
      state.retry = null;
      say('ok', `${verb} ${worked.length === 1 ? worked[0] : `${worked.length} skills`} ${where}`);
    }
    app.redraw();
  }

  return { say, fail, work, cancel, cancelAll, runAndRefresh, runEach };
}
