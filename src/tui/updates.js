import { countSkills } from './dialogs.js';
import { toPlainReason } from './jobs.js';
import { ALL, INSTALLED } from './rows.js';

const DELAY_MS = 300;

/**
 * Which installed skills differ from their source.
 * `check` downloads each repository that a skill came from, once. So it runs only when the installed skills
 * are looked at, in the background, and what it found is kept until the browser closes.
 */
export function createUpdates(app) {
  const { state } = app;
  let results = null;
  let controller = null;
  let timer;

  /** For each installed skill the worst of its copies. One that could not be compared has no entry. */
  function readResults() {
    state.updates = new Map();
    for (const [name, copies] of Map.groupBy(results, (result) => result.name)) {
      const has = (status) => copies.some((copy) => copy.status === status);
      if (has('warning')) state.updates.set(name, 'changed');
      else if (copies.every((copy) => copy.sourceType === null)) state.updates.set(name, 'unknown');
      else if (has('ok')) state.updates.set(name, 'current');
    }
  }

  const changedNames = () => [...state.updates].filter(([, status]) => status === 'changed');

  function describe() {
    const failed = results.filter(({ status, sourceType }) => status === 'unknown' && sourceType !== null);
    const changed = changedNames().length;
    const missing = failed.length > 0 ? ` ${countSkills(failed.length)} could not be compared.` : '';
    if (failed.length > 0 && failed.length === results.length) {
      const [, reason] = failed[0].detail.split('could not compare: ');
      return app.say('bad', `Could not compare. ${toPlainReason(reason || failed[0].detail)}`);
    }
    if (changed === 0) return app.say('ok', `Nothing differs from its source.${missing}`);
    const offer = { action: 'updateAll', key: 'U', label: 'update all' };
    const verb = changed === 1 ? 'differs' : 'differ';
    return app.say('ok', `${countSkills(changed)} ${verb} from the source.${missing}`, offer);
  }

  async function check() {
    clearTimeout(timer);
    timer = null;
    if (state.check) return;
    controller = new AbortController();
    const { signal } = controller;
    const count = app.catalog.skills.filter((skill) => skill.installStateLabel).length;
    state.check = {
      label: `Comparing ${countSkills(count)} with the source, one download for each repository`,
      startedAt: app.now(),
    };
    app.redraw();
    const spinner = setInterval(app.redraw, 90);
    spinner.unref?.();
    const { ok, results: output, message } = await app.services.runCli(['check'], { signal });
    clearInterval(spinner);
    state.check = null;
    if (signal.aborted) {
      if (!app.isLeaving) app.say('bad', 'Stopped comparing. Press = to start again.');
    } else if (ok) {
      results = output.flatMap((result) => result.data?.results || []);
      readResults();
      describe();
    } else {
      app.say('bad', toPlainReason(message));
    }
    app.redraw();
  }

  const stopCheck = () => controller?.abort();

  /** Compare once, when the installed skills stay on the screen. Passing by with Tab does not count. */
  function checkSoon() {
    if (results || state.check || timer) return;
    timer = setTimeout(() => {
      timer = null;
      if (state.shelf === INSTALLED && state.mode !== 'home') check();
    }, DELAY_MS);
    timer.unref?.();
  }

  /** The installed skills, and how each of them compares. Asked for again, it compares again. */
  function showInstalled() {
    if (!app.catalog.skills.some((skill) => skill.installStateLabel)) {
      app.say('ok', 'Nothing from this library is installed yet.');
      return;
    }
    const isThere = state.shelf === INSTALLED && state.mode === 'list';
    app.openList({ shelf: INSTALLED, set: ALL, query: '' });
    if (isThere || !results) check();
  }

  /** After an install or an update a skill is the same as its source. */
  function markCurrent(names) {
    if (!results) return;
    results = results.map((result) =>
      names.includes(result.name) && result.sourceType !== null ? { ...result, status: 'ok' } : result,
    );
    readResults();
  }

  function forget(name) {
    results = results?.filter((result) => result.name !== name) ?? null;
    state.updates.delete(name);
  }

  async function updateAll() {
    const names = changedNames().map(([name]) => name);
    if (names.length === 0) {
      if (results) describe();
      else showInstalled();
      return;
    }
    const isBehind = ({ name, status }) => names.includes(name) && status === 'warning';
    const worked = await app.runEach({
      label: `Updating ${countSkills(names.length)}`,
      verb: 'Updated',
      parts: results
        .filter(isBehind)
        .map(({ name, scope }) => ({ name, args: ['sync', name, `--${scope}`] })),
    });
    markCurrent(worked);
    app.redraw();
  }

  return { checkSoon, stopCheck, showInstalled, markCurrent, forget, updateAll };
}
