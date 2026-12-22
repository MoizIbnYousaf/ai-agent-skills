import { ALL, findSkills } from './rows.js';
import { MAIN_FILE } from './skill-file.js';

const LIST_STEP = 4;

/**
 * What can be done inside the open skill: its files, its links and its text. Where the reader is, `state.reader`,
 * belongs to one skill and starts over with the next.
 */
export function createReader(app) {
  const { state, files, actions } = app;
  /** By skill, the names of its files. */
  const listings = new Map();
  /** Files other than SKILL.md, by skill and path. */
  const texts = new Map();
  /** The skills that a link led away from. */
  let trail = [];

  function reader() {
    const name = state.mode === 'skill' ? app.currentSkill()?.name : null;
    if (state.reader?.name !== name) {
      state.reader = { name, path: MAIN_FILE, link: null, isInFiles: false, mainOffset: 0 };
    }
    return state.reader;
  }

  /** After an install the files are on this computer, and they can be others. */
  const listKey = (skill) => `${skill?.name}\n${skill?.folder ?? ''}`;
  const listOf = (skill) => listings.get(listKey(skill)) || { state: 'none', files: [MAIN_FILE] };
  const hasFiles = () => listOf(app.currentSkill()).files.length > 1;
  const keyOf = (skill, path) => `${listKey(skill)}\n${path}`;
  const fileOf = (skill, path) =>
    path === MAIN_FILE ? files.get(skill.name) : texts.get(keyOf(skill, path));

  /** Ask once for the names of a skill's files. Without an answer SKILL.md is the only one known. */
  async function loadListing(skill) {
    if (!skill || !app.services.listSkillFiles || listings.has(listKey(skill))) return;
    listings.set(listKey(skill), { state: 'loading', files: [MAIN_FILE] });
    try {
      listings.set(listKey(skill), { state: 'ready', files: await app.services.listSkillFiles(skill) });
    } catch {
      listings.set(listKey(skill), { state: 'failed', files: [MAIN_FILE] });
    }
    app.redraw();
  }

  async function loadText(skill, path) {
    const key = keyOf(skill, path);
    if (texts.has(key)) return;
    texts.set(key, { state: 'loading' });
    try {
      texts.set(key, { state: 'ready', ...(await app.services.loadSkillFile(skill, path)) });
    } catch (error) {
      const isSilent = error.name === 'TimeoutError' || error.name === 'TypeError';
      texts.set(key, { state: 'failed', message: isSilent ? 'GitHub did not answer.' : error.message });
    }
    app.redraw();
  }

  /** Show a file of the open skill. SKILL.md is shown where it was left. */
  function openFile(path) {
    const at = reader();
    if (at.path === MAIN_FILE) at.mainOffset = state.cardOffset;
    if (path !== at.path) state.cardOffset = path === MAIN_FILE ? at.mainOffset : 0;
    Object.assign(at, { path, isInFiles: false, link: null });
    if (path !== MAIN_FILE) loadText(app.currentSkill(), path);
  }

  // Links

  const linksOnPage = () =>
    (app.cardCache?.lines || []).flatMap((spans, row) =>
      spans.filter((span) => span.link !== undefined).map((span) => ({ ...span, row })),
    );

  /** Go to the next link, over the files at the end, and bring it into view. */
  function moveLink(step) {
    const at = reader();
    const links = linksOnPage();
    const stops = [null, ...links.map(({ link }) => link), ...(hasFiles() ? ['files'] : [])];
    const now = at.isInFiles ? 'files' : at.link;
    const next = stops[(stops.indexOf(now) + step + stops.length) % stops.length];
    Object.assign(at, { isInFiles: next === 'files', link: next === 'files' ? null : next });
    const row = links.find(({ link }) => link === next)?.row;
    const rows = app.layout.pageRows;
    if (row === undefined) return;
    if (row < state.cardOffset || row >= state.cardOffset + rows) {
      state.cardOffset = Math.max(0, row - Math.floor(rows / 2));
    }
  }

  const placeNow = () => ({
    name: app.currentSkill()?.name,
    filters: { query: state.query, shelf: state.shelf, set: state.set },
  });

  function goTo(name, filters) {
    app.filter(filters);
    app.select(
      Math.max(
        0,
        app.rowsNow().skills.findIndex((skill) => skill.name === name),
      ),
    );
    state.mode = 'skill';
    app.loadFile(0);
  }

  /** Read another skill. Esc comes back to this one. */
  function openSkill(skill) {
    const from = placeNow();
    if (from.name !== trail.at(-1)?.to) trail = [];
    trail.push({ ...from, to: skill.name });
    const isListed = app.rowsNow().skills.includes(skill);
    goTo(skill.name, isListed ? from.filters : { query: '', set: ALL, shelf: skill.workArea });
  }

  const openSet = (set) => app.openList({ query: '', shelf: ALL, set: set.id });

  /** One step back inside the reader. False when there is none, and it is time to go back to the list. */
  function stepBack() {
    const at = reader();
    const last = trail.at(-1);
    if (at.isInFiles || at.link !== null) Object.assign(at, { isInFiles: false, link: null });
    else if (at.path !== MAIN_FILE) openFile(MAIN_FILE);
    else if (last?.to === at.name) {
      trail.pop();
      goTo(last.name, last.filters);
    } else {
      trail = [];
      return false;
    }
    return true;
  }

  // Searches

  /** What a set or a shelf keeps out of a search: its name, and how many more there are without it. */
  function getNarrowing() {
    if (!app.isSearching()) return null;
    const shelf = app.catalog.areas.find(({ id }) => id === state.shelf)?.title;
    const isOnInstalled = state.shelf !== ALL && !shelf;
    const names = [app.currentSet()?.title, isOnInstalled ? 'Installed' : shelf].filter(Boolean);
    if (names.length === 0) return null;
    const cache = app.rowsNow();
    cache.everywhere ??= findSkills(app.catalog, { query: state.query, set: ALL }).length;
    return {
      name: names.join(' / '),
      hidden: cache.everywhere - cache.skills.length,
      total: cache.everywhere,
    };
  }

  Object.assign(actions, {
    files() {
      const at = reader();
      if (hasFiles()) Object.assign(at, { isInFiles: !at.isInFiles, link: null });
    },
    nextLink: () => moveLink(1),
    previousLink: () => moveLink(-1),
    openLink() {
      linksOnPage()
        .find(({ link }) => link === reader().link)
        ?.run();
    },
    toggleAbout() {
      state.isFolded = !app.layout.isFolded;
      if (state.reader) state.reader.link = null;
    },
    reload() {
      const skill = app.currentSkill();
      const { path } = reader();
      if (path === MAIN_FILE) {
        files.delete(skill.name);
        app.loadFile(0);
      } else {
        texts.delete(keyOf(skill, path));
        loadText(skill, path);
      }
    },
    searchAll: () => app.filter({ set: ALL, shelf: ALL }),
    selectText() {
      state.isSelecting = true;
    },
    narrower: () => app.resizeList(-LIST_STEP),
    wider: () => app.resizeList(LIST_STEP),
  });

  /** What the shortcuts of the reader depend on. */
  const readerContext = () => {
    const skill = app.currentSkill();
    return {
      link: state.mode === 'skill' && (reader().link !== null || reader().isInFiles),
      hasFiles: hasFiles(),
      isFailed: Boolean(skill) && fileOf(skill, reader().path)?.state === 'failed',
      isNarrowed: Boolean(getNarrowing()),
    };
  };

  return {
    reader,
    listOf,
    fileOf,
    loadListing,
    openFile,
    openSkill,
    openSet,
    stepBack,
    getNarrowing,
    readerContext,
  };
}
