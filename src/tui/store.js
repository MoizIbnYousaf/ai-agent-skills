import { getBookshelves } from './bookcase.js';
import { ALL, INSTALLED, buildRows, findSkills, getSets, getShelves } from './rows.js';

const LOAD_DELAY_MS = 200;
const FOCUS_DELAY_MS = 150;

/** What the browser knows and shows: the library, the filters and what is chosen. */
export function createStore(app) {
  const { state } = app;
  let loadTimer;
  let focusTimer;
  let stamp = app.services.installedStamp?.();
  const ownNames = new Map();

  const redraw = () => app.frameNow?.redraw();

  // What is on screen

  function rowsNow() {
    const key = `${state.query}\n${state.shelf}\n${state.set}`;
    if (app.rowsCache?.key !== key) {
      const rows = buildRows(app.catalog, state);
      const found = findSkills(app.catalog, state);
      app.rowsCache = {
        key,
        rows,
        skills: rows.flatMap((row) => row.skill || []),
        lit: new Set(found),
        shelves: getShelves(app.catalog, found),
      };
    }
    return app.rowsCache;
  }

  const isSearching = () => state.query.trim() !== '';
  const isLit = (skill) => rowsNow().lit.has(skill);

  /** The chosen book on the bookcase. A set or another library can take the light off it. */
  function currentBook() {
    if (state.book && isLit(state.book)) return state.book;
    return app.bookshelves.flatMap((shelf) => shelf.books).find(isLit) || null;
  }

  const currentSkill = () =>
    state.mode === 'home' && !isSearching() ? currentBook() : rowsNow().skills[state.selected] || null;
  const currentShelf = () => {
    const book = currentBook();
    return app.bookshelves.find(({ id }) => id === (state.stop === 'shelf' ? state.shelfOn : book?.workArea));
  };
  const currentSet = () =>
    state.set === ALL ? null : app.catalog.collections.find(({ id }) => id === state.set);
  /** What Esc does on the bookcase, in the order of `actions.back`. */
  function escapeWord() {
    if (state.query || state.picked.size > 0 || state.set !== ALL) return 'clear';
    return state.stop === 'books' ? 'quit' : 'back';
  }
  /** Whether this tool installed a copy of the skill. Other copies are never updated or removed. */
  function isOwn(skill) {
    if (!skill?.installStateLabel) return false;
    if (!ownNames.has(skill.name)) {
      const copies = app.services.findCopies?.(skill.name);
      ownNames.set(skill.name, !copies || copies.some(({ isManaged }) => isManaged));
    }
    return ownNames.get(skill.name);
  }

  const context = () => ({
    skill: currentSkill(),
    isOwn: isOwn(currentSkill()),
    shelf: state.shelf,
    set: currentSet(),
    hasSets: getSets(app.catalog).length > 0,
    canEdit: app.canEdit,
    query: state.query,
    isShelfOut: Boolean(app.shelfOut()),
    ...app.readerContext(),
    picked: state.picked.size,
    escape: escapeWord(),
    hasInstalled: app.catalog.skills.some((skill) => skill.installStateLabel),
    changed: [...state.updates.values()].filter((status) => status === 'changed').length,
    canUndo: Boolean(state.undo),
    canRetry: Boolean(state.retry),
    canCancel: Boolean(state.job?.canCancel || state.check),
  });

  function loadFile(delay) {
    clearTimeout(loadTimer);
    const skill = currentSkill();
    if (!skill || app.files.has(skill.name) || state.mode === 'home') return;
    if (app.layout.listOnly && state.mode !== 'skill') return;
    loadTimer = setTimeout(async () => {
      app.files.set(skill.name, { state: 'loading' });
      redraw();
      try {
        app.files.set(skill.name, { state: 'ready', ...(await app.services.loadSkillFile(skill)) });
      } catch (error) {
        const message =
          error.name === 'TimeoutError' || error.name === 'TypeError'
            ? 'GitHub did not answer.'
            : error.message;
        app.files.set(skill.name, { state: 'failed', message });
      }
      redraw();
    }, delay);
    loadTimer.unref?.();
  }

  function select(index) {
    const last = Math.max(0, rowsNow().skills.length - 1);
    state.selected = Math.max(0, Math.min(index, last));
    state.cardOffset = 0;
    loadFile(LOAD_DELAY_MS);
  }

  function filter(change) {
    Object.assign(state, change, { listOffset: 0 });
    if (isSearching()) state.stop = 'books';
    select(0);
    if (state.shelf === INSTALLED) app.checkSoon();
  }

  function cycle(options, active, step) {
    const index = options.findIndex(({ id }) => id === active);
    return options[(index + step + options.length) % options.length].id;
  }

  /** Read the library again after a change, and stay on the same skill where possible. */
  function refresh(name = currentSkill()?.name) {
    app.catalog = app.services.loadCatalog();
    stamp = app.services.installedStamp?.();
    app.bookshelves = getBookshelves(app.catalog);
    state.book = app.catalog.skills.find((skill) => skill.name === state.book?.name) || null;
    if (state.mode === 'home' && app.catalog.skills.length === 0) state.mode = 'list';
    ownNames.clear();
    app.rowsCache = null;
    app.cardCache = null;
    if (!getShelves(app.catalog).some(({ id }) => id === state.shelf)) state.shelf = ALL;
    if (!getSets(app.catalog).some(({ id }) => id === state.set)) state.set = ALL;
    const { cardOffset } = state;
    const isSame = currentSkill()?.name === name;
    const index = rowsNow().skills.findIndex((skill) => skill.name === name);
    select(index === -1 ? state.selected : index);
    if (isSame) state.cardOffset = cardOffset;
  }

  /** Back from another window, where something may have been installed. Read the library again if so. */
  function focusChanged(isFocused) {
    clearTimeout(focusTimer);
    if (!isFocused) return;
    focusTimer = setTimeout(() => {
      const now = app.services.installedStamp?.();
      if (now === stamp || state.dialog || state.job) return;
      stamp = now;
      refresh();
      redraw();
    }, FOCUS_DELAY_MS);
    focusTimer.unref?.();
  }

  const hueOf = (workArea) =>
    Math.max(
      0,
      app.catalog.areas.findIndex(({ id }) => id === workArea),
    );

  return {
    redraw,
    rowsNow,
    isSearching,
    isLit,
    currentBook,
    currentSkill,
    currentShelf,
    currentSet,
    context,
    isOwn,
    loadFile,
    select,
    filter,
    cycle,
    refresh,
    focusChanged,
    hueOf,
  };
}
