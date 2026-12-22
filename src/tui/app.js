import { createChrome } from './chrome.js';
import { createCommands } from './commands.js';
import { createDialogControl } from './dialog-control.js';
import { createHomeActions } from './home-actions.js';
import { createInput } from './input.js';
import { createJobs } from './jobs.js';
import { createReader } from './reader.js';
import { createScreensHome } from './screens/home.js';
import { createScreensLibrary } from './screens/library.js';
import { createStore } from './store.js';
import { getBookshelves } from './bookcase.js';
import { ALL } from './rows.js';
import { inset, text, truncate } from '../../vendor/tui/index.js';
import { pickTheme } from './theme.js';
import { drawDialog, drawHelp } from './views/dialog.js';

const SMALLEST = { columns: 40, rows: 12 };

/** In this order: a part may use the ones before it while it is made. */
const PARTS = [
  createStore,
  createJobs,
  createDialogControl,
  createHomeActions,
  createCommands,
  createReader,
  createInput,
  createChrome,
  createScreensLibrary,
  createScreensHome,
];

/**
 * The skill browser: plain state, a `view` that draws all of it, and `keys` that change it.
 * `services` does everything outside the screen, so tests can run the browser without a terminal or a network:
 * `loadCatalog`, `loadSkillFile`, `listSkillFiles`, `listRepoSkills`, `runCli`, `openUrl`, `reviewQueue` and `close`.
 * `now` is the clock in milliseconds.
 * With `motion` the books are put on their shelves when it opens, until the first key.
 */
export function createBrowser({
  title,
  agent = null,
  scope = 'global',
  canEdit = false,
  motion = false,
  now = () => performance.now(),
  services,
}) {
  const catalog = services.loadCatalog();
  const state = {
    mode: catalog.skills.length > 0 ? 'home' : 'list',
    /** What is chosen on the bookcase: a book, the name of its shelf, or the row of sets. */
    stop: 'books',
    book: null,
    query: '',
    shelf: ALL,
    set: ALL,
    selected: 0,
    listOffset: 0,
    cardOffset: 0,
    /** The columns of the list once someone moved the line next to it. */
    listColumns: null,
    /** Whether the page about a skill is folded: null for as the size of the window asks. */
    isFolded: null,
    /** Where the reader is inside the open skill: see reader.js. */
    reader: null,
    /** Whether the terminal has the mouse, to select text with. */
    isSelecting: false,
    /** Names of the skills chosen to be installed together. */
    picked: new Set(),
    /** By name, how an installed skill compares with its source: `current`, `changed` or `unknown`. */
    updates: new Map(),
    /** What is under the pointer: the `hover` of its hit. */
    hover: null,
    dialog: null,
    help: null,
    status: null,
    busy: null,
  };

  /**
   * What the parts share. Each part adds its functions, and calls those of the others through this.
   * `hits` are the places that can be clicked, and `layout` is what the last frame drew where.
   */
  const app = {
    title,
    agent,
    scope,
    canEdit,
    now,
    services,
    catalog,
    state,
    files: new Map(),
    finished: [],
    updating: new Set(),
    bookshelves: getBookshelves(catalog),
    frameNow: null,
    hits: [],
    layout: { cardLast: 0, page: 10, listOnly: false, lines: [] },
    /** Whether anything may move. `isMoving` is whether the opening still does. */
    motion,
    isMoving: motion,
    isTooSmall: false,
    rowsCache: null,
    cardCache: null,
    pending: Promise.resolve(),
    opener: null,
    waiting: null,
  };
  for (const create of PARTS) Object.assign(app, create(app));

  function view(frame) {
    // Only then does tui ask the terminal for its background, which our colors are mixed from.
    frame.surfaceUsed = true;
    app.frameNow = frame;
    app.hasMouse ??= frame.mouse;
    frame.mouse = app.hasMouse && !state.isSelecting;
    app.noteMode();
    app.hits = [];
    const theme = pickTheme(frame.background);
    const { columns, rows } = frame.rect;
    app.isTooSmall = columns < SMALLEST.columns || rows < SMALLEST.rows;
    if (app.isTooSmall) {
      text(frame, 0, 0, truncate('Make this window a little bigger.', columns), theme.strong);
      text(frame, 0, 1, truncate(`It needs ${SMALLEST.columns} by ${SMALLEST.rows}.`, columns), theme.muted);
      return;
    }

    const screen = inset(frame.rect, [0, columns >= 60 ? 2 : 0]);
    if (state.mode === 'home') app.drawHomeScreen(frame, screen, theme);
    else app.drawLibrary(frame, screen, theme);

    if (state.dialog) {
      app.hits = [{ ...frame.rect, run: app.clickOutside }];
      drawDialog(frame, state.dialog, {
        theme,
        hits: app.hits,
        choose: app.chooseFromDialog,
        submit: app.submitDialog,
        setValue(value) {
          state.dialog.value = value;
        },
      });
    }
    if (state.help) drawHelp(frame, state.help, theme);
  }

  return {
    view,
    keys: app.keys,
    state,
    /** Jobs that are still running, and what the finished ones did. */
    settle: () => app.pending,
    busy: () => state.busy,
    finished: app.finished,
  };
}
