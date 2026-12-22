const STATUS_MS = 6000;
const SPINNER_MS = 90;

/** Work outside the screen, one job at a time, and what the footer says about it. */
export function createJobs(app) {
  const { state } = app;
  let statusTimer;

  function say(tone, message) {
    state.status = { tone, message: message.replace(/\s+/g, ' ').trim() };
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      state.status = null;
      app.redraw();
    }, STATUS_MS);
    statusTimer.unref?.();
    app.redraw();
  }

  function fail(message) {
    const isTyping = state.mode === 'search' || (state.mode === 'home' && app.isSearching());
    if (state.dialog || isTyping) say('bad', message);
    else app.show({ title: 'That did not work', note: message.trim(), items: [{ label: 'Close' }] });
    app.redraw();
  }

  /** Run one job after the ones before it, with a spinner in the footer. */
  function work(label, job) {
    const result = app.pending.then(async () => {
      state.busy = label;
      const spinner = setInterval(app.redraw, SPINNER_MS);
      app.redraw();
      try {
        return await job();
      } catch (error) {
        fail(error.message);
        return null;
      } finally {
        clearInterval(spinner);
        state.busy = null;
        app.redraw();
      }
    });
    app.pending = result;
    return result;
  }

  async function runAndRefresh(label, args, done, name) {
    const result = await work(label, () => app.services.runCli(args));
    if (!result) return false;
    if (result.ok) {
      app.finished.push(done);
      say('ok', done);
    } else {
      fail(result.message);
    }
    app.refresh(name);
    app.redraw();
    return result.ok;
  }

  return { say, fail, work, runAndRefresh };
}
