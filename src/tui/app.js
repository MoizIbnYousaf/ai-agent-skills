import { Input, inset, paint, split, text, truncate, widthOf } from '../../vendor/tui/index.js';
import { getInstallCommand, getInstallCommandForAgent } from '../catalog/install-commands.js';
import { arrangeBooks, findBook, getBookshelves } from './bookcase.js';
import { getNeighbors } from './catalog.js';
import { editDialog, installDialog, libraryDialog, setDialog } from './dialogs.js';
import { findAction, getHelp, getHints, isKey } from './keys.js';
import { ALL, buildRows, findSkills, getSets, getShelves } from './rows.js';
import { pickTheme } from './theme.js';
import { isOpening, labelColumns } from './views/bookcase.js';
import { drawDialog, drawHelp } from './views/dialog.js';
import { drawPills, drawRight, drawSpans } from './views/draw.js';
import { drawHome, planHome } from './views/home.js';
import { buildCardLines, cardTextWidth, drawSkillCard } from './views/skill-card.js';
import { drawSkillList } from './views/skill-list.js';
import { drawLogo, toWordmark } from './views/wordmark.js';

/** A second click or Enter this soon after a dialog opened belongs to the one that opened it. */
const ECHO_MS = 350;
const SMALLEST = { columns: 40, rows: 12 };
const TWO_CARDS_COLUMNS = 76;
const LIST_COLUMNS = { min: 34, max: 58 };
const STATUS_MS = 6000;
const SPINNER_MS = 90;
const SPINNER = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏';
const LOAD_DELAY_MS = 200;

/** The hints that fit on one line. The last ones, help and quit, always stay. */
function fitHints(hints, columns) {
  const widthOfAll = (list) => list.reduce((sum, { key, label }) => sum + widthOf(`${key} ${label}`) + 3, -3);
  const shown = [...hints];
  while (shown.length > 2 && widthOfAll(shown) > columns) shown.splice(-3, 1);
  return shown;
}

/**
 * The skill browser: plain state, a `view` that draws all of it, and `keys` that change it.
 * `services` does everything outside the screen, so tests can run the browser without a terminal or a network:
 * `loadCatalog`, `loadSkillFile`, `listRepoSkills`, `runCli`, `openUrl`, `reviewQueue` and `close`.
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
  let catalog = services.loadCatalog();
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
    dialog: null,
    help: null,
    status: null,
    busy: null,
  };

  const files = new Map();
  const finished = [];
  let frameNow = null;
  let hits = [];
  let layout = { cardLast: 0, page: 10, listOnly: false, lines: [] };
  let bookshelves = getBookshelves(catalog);
  let isMoving = motion;
  let rowsCache = null;
  let cardCache = null;
  let pending = Promise.resolve();
  let statusTimer;
  let opener = null;
  let waiting = null;
  let isTooSmall = false;
  const updating = new Set();
  let loadTimer;

  const redraw = () => frameNow?.redraw();

  // What is on screen

  function rowsNow() {
    const key = `${state.query}\n${state.shelf}\n${state.set}`;
    if (rowsCache?.key !== key) {
      const rows = buildRows(catalog, state);
      const found = findSkills(catalog, state);
      rowsCache = {
        key,
        rows,
        skills: rows.flatMap((row) => row.skill || []),
        lit: new Set(found),
        shelves: getShelves(catalog, found),
      };
    }
    return rowsCache;
  }

  const isSearching = () => state.query.trim() !== '';
  const isLit = (skill) => rowsNow().lit.has(skill);

  /** The chosen book on the bookcase. A set or another library can take the light off it. */
  function currentBook() {
    if (state.book && isLit(state.book)) return state.book;
    return bookshelves.flatMap((shelf) => shelf.books).find(isLit) || null;
  }

  const currentSkill = () =>
    state.mode === 'home' && !isSearching() ? currentBook() : rowsNow().skills[state.selected] || null;
  const currentShelf = () => {
    const book = currentBook();
    return bookshelves.find(({ id }) => id === (state.stop === 'shelf' ? state.shelfOn : book?.workArea));
  };
  const currentSet = () =>
    state.set === ALL ? null : catalog.collections.find(({ id }) => id === state.set);
  const context = () => ({
    skill: currentSkill(),
    set: currentSet(),
    hasSets: getSets(catalog).length > 0,
    canEdit,
    query: state.query,
  });

  function loadFile(delay) {
    clearTimeout(loadTimer);
    const skill = currentSkill();
    if (!skill || files.has(skill.name) || state.mode === 'home') return;
    if (layout.listOnly && state.mode !== 'skill') return;
    loadTimer = setTimeout(async () => {
      files.set(skill.name, { state: 'loading' });
      redraw();
      try {
        files.set(skill.name, { state: 'ready', ...(await services.loadSkillFile(skill)) });
      } catch (error) {
        const message =
          error.name === 'TimeoutError' || error.name === 'TypeError'
            ? 'GitHub did not answer.'
            : error.message;
        files.set(skill.name, { state: 'failed', message });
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
  }

  function cycle(options, active, step) {
    const index = options.findIndex(({ id }) => id === active);
    return options[(index + step + options.length) % options.length].id;
  }

  /** Read the library again after a change, and stay on the same skill where possible. */
  function refresh(name = currentSkill()?.name) {
    catalog = services.loadCatalog();
    bookshelves = getBookshelves(catalog);
    state.book = catalog.skills.find((skill) => skill.name === state.book?.name) || null;
    if (state.mode === 'home' && catalog.skills.length === 0) state.mode = 'list';
    rowsCache = null;
    cardCache = null;
    if (!getShelves(catalog).some(({ id }) => id === state.shelf)) state.shelf = ALL;
    if (!getSets(catalog).some(({ id }) => id === state.set)) state.set = ALL;
    const { cardOffset } = state;
    const isSame = currentSkill()?.name === name;
    const index = rowsNow().skills.findIndex((skill) => skill.name === name);
    select(index === -1 ? state.selected : index);
    if (isSame) state.cardOffset = cardOffset;
  }

  // What dialogs can do

  function say(tone, message) {
    state.status = { tone, message: message.replace(/\s+/g, ' ').trim() };
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      state.status = null;
      redraw();
    }, STATUS_MS);
    statusTimer.unref?.();
    redraw();
  }

  function fail(message) {
    const isTyping = state.mode === 'search' || (state.mode === 'home' && isSearching());
    if (state.dialog || isTyping) say('bad', message);
    else show({ title: 'That did not work', note: message.trim(), items: [{ label: 'Close' }] });
    redraw();
  }

  /** Run one job after the ones before it, with a spinner in the footer. */
  function work(label, job) {
    const result = pending.then(async () => {
      state.busy = label;
      const spinner = setInterval(redraw, SPINNER_MS);
      redraw();
      try {
        return await job();
      } catch (error) {
        fail(error.message);
        return null;
      } finally {
        clearInterval(spinner);
        state.busy = null;
        redraw();
      }
    });
    pending = result;
    return result;
  }

  async function runAndRefresh(label, args, done, name) {
    const result = await work(label, () => services.runCli(args));
    if (!result) return false;
    if (result.ok) {
      finished.push(done);
      say('ok', done);
    } else {
      fail(result.message);
    }
    refresh(name);
    redraw();
    return result.ok;
  }

  /** A dialog that another one opened remembers it, so that Esc can go back to it. */
  const show = (dialog) => {
    state.dialog = { index: 0, initial: dialog.value, back: opener, ...dialog };
  };
  /** Show what a job in the background came back with, after the dialog that is open now. */
  const showNext = (dialog) => {
    if (state.dialog) waiting = dialog;
    else show(dialog);
  };
  const close = () => {
    state.dialog = null;
  };
  const goBack = () => {
    state.dialog = state.dialog.back;
  };
  /** A click next to a dialog closes it, unless that would lose what was typed. */
  const clickOutside = () => {
    if (state.dialog.items || state.dialog.value === state.dialog.initial) close();
  };
  /** Run what a dialog leads to. What it shows can go back to that dialog. */
  function follow(run) {
    opener = state.dialog;
    close();
    try {
      run?.();
    } finally {
      opener = null;
    }
  }

  const library = {
    agent,
    scope,
    isWorkspace: catalog.mode === 'workspace',
    show,
    showNext,
    close,
    shelves: () => catalog.areas.filter((area) => !area.isUnlisted),
    reviewQueue: services.reviewQueue,
    find: (source) => work(`Reading ${source}`, () => services.listRepoSkills(source)),
    install({ name, args, done }) {
      close();
      return runAndRefresh(`Installing ${name}`, ['install', ...args], `Installed ${name} ${done}`);
    },
    change(args, done, name) {
      close();
      return runAndRefresh('Saving', args, done, name);
    },
    open(name) {
      close();
      filter({ query: '', shelf: ALL, set: ALL });
      select(rowsNow().skills.findIndex((skill) => skill.name === name));
      state.mode = 'skill';
    },
  };

  // Shortcuts, by the names in keys.js

  const scrollCard = (step) => {
    state.cardOffset = Math.max(0, Math.min(state.cardOffset + step, layout.cardLast));
  };
  const move = (step) => (state.mode === 'skill' ? scrollCard(step) : select(state.selected + step));

  // The bookcase. While a search is on, the arrows go through its results instead.

  function moveBook(direction) {
    const book = findBook(layout.lines, currentBook(), direction, isLit);
    if (book) state.book = book;
    return Boolean(book);
  }

  function moveShelf(step) {
    const index = bookshelves.findIndex((shelf) => shelf === currentShelf()) + step;
    const shelf = bookshelves[(index + bookshelves.length) % bookshelves.length];
    state.stop = 'shelf';
    state.shelfOn = shelf.id;
    state.book = shelf.books.find(isLit) || state.book;
  }

  function moveSet(step) {
    filter({ set: cycle(getSets(catalog), state.set, step) });
  }

  const home = {
    left() {
      if (state.stop === 'sets') return moveSet(-1);
      if (state.stop === 'shelf') return undefined;
      const shelf = currentShelf();
      const isFirst = shelf?.books.find(isLit) === currentBook();
      if (isFirst) Object.assign(state, { stop: 'shelf', shelfOn: shelf.id });
      else moveBook('left');
      return undefined;
    },
    right() {
      if (state.stop === 'sets') moveSet(1);
      else if (state.stop === 'books') moveBook('right');
      else {
        state.book = currentShelf().books.find(isLit) || state.book;
        state.stop = 'books';
      }
    },
    up() {
      if (state.stop === 'sets') state.stop = 'books';
      else if (state.stop === 'books') moveBook('up');
      else if (currentShelf() !== bookshelves[0]) moveShelf(-1);
    },
    down() {
      const canReachSets = layout.hasSetRow;
      if (state.stop === 'books') {
        if (!moveBook('down') && canReachSets) state.stop = 'sets';
      } else if (state.stop === 'shelf') {
        if (currentShelf() !== bookshelves.at(-1)) moveShelf(1);
        else if (canReachSets) state.stop = 'sets';
      }
    },
    open() {
      if (state.stop === 'sets' && state.set === ALL) return actions.pickSet();
      if (state.stop === 'sets') return openList({});
      if (state.stop === 'shelf') return openShelf(currentShelf());
      const book = currentSkill();
      if (book) openBook(book);
      return undefined;
    },
  };

  function openList(change) {
    filter(change);
    state.mode = 'list';
    loadFile(LOAD_DELAY_MS);
  }

  function openShelf(shelf) {
    const hasLit = shelf.books.some(isLit);
    openList({ shelf: shelf.id, ...(hasLit ? {} : { set: ALL, query: '' }) });
  }

  /** Read a book. The list next to it is the search or the set it was found in, or else its shelf. */
  function openBook(book) {
    const isPlain = !isSearching() && state.set === ALL;
    filter({ shelf: isPlain ? book.workArea : ALL });
    select(rowsNow().skills.indexOf(book));
    state.mode = 'skill';
    loadFile(0);
  }

  function goHome() {
    const skill = currentSkill();
    filter({ shelf: ALL });
    select(Math.max(0, rowsNow().skills.indexOf(skill)));
    Object.assign(state, { mode: 'home', stop: 'books', book: skill });
  }

  const actions = {
    left: home.left,
    right: home.right,
    toList() {
      state.mode = 'list';
    },
    up() {
      if (state.mode === 'home' && !isSearching()) home.up();
      else if (state.mode === 'list' && state.selected === 0) actions.search();
      else move(-1);
    },
    down() {
      if (state.mode === 'home' && !isSearching()) home.down();
      else move(1);
    },
    pageUp: () => move(-layout.page),
    pageDown: () => move(layout.page),
    first: () => move(-Infinity),
    last: () => move(Infinity),
    open() {
      if (state.mode === 'home') return home.open();
      if (!currentSkill()) return undefined;
      state.mode = 'skill';
      loadFile(0);
      return undefined;
    },
    search() {
      if (state.mode !== 'home') state.mode = 'search';
    },
    nextShelf: () => goToShelf(1),
    previousShelf: () => goToShelf(-1),
    pickSet() {
      show(
        setDialog(getSets(catalog), state.set, (set) => {
          filter({ set });
          if (state.mode === 'skill') state.mode = 'list';
        }),
      );
    },
    install() {
      const skill = currentSkill();
      if (skill) show(installDialog(library, { name: skill.name, args: [skill.name] }));
    },
    installSet() {
      const { id, title: name, skills } = currentSet();
      const count = `${skills.length} skills in ${name}`;
      show(installDialog(library, { name: `the ${count}`, args: ['--collection', id] }));
    },
    update() {
      const { name, installedGlobally, installedInProject } = currentSkill();
      const scopes = [installedGlobally && '--global', installedInProject && '--project'].filter(Boolean);
      const args = ['sync', name, scopes.length === 2 ? '--all' : scopes[0]];
      if (updating.has(name)) return;
      updating.add(name);
      runAndRefresh(`Updating ${name}`, args, `Updated ${name}`).finally(() => updating.delete(name));
    },
    openSource: () => services.openUrl(currentSkill().sourceUrl),
    copyCommand() {
      const skill = currentSkill();
      if (!skill) return;
      const command = agent ? getInstallCommandForAgent(skill, agent) : getInstallCommand(skill, scope);
      frameNow.copy(command);
      say('ok', `Copied: ${command}`);
    },
    edit: () => show(editDialog(library, currentSkill())),
    libraryMenu: () => show(libraryDialog(library)),
    back() {
      const isEmpty = catalog.skills.length === 0;
      if (state.mode === 'skill') state.mode = 'list';
      else if (state.mode === 'list' && !isEmpty) goHome();
      else if (state.query) filter({ query: '' });
      else if (state.mode === 'search') state.mode = 'list';
      else if (state.set !== ALL) Object.assign(state, { set: ALL, stop: 'books' });
      else if (state.stop !== 'books') state.stop = 'books';
      else services.close();
    },
    help() {
      state.help = getHelp(state.mode, context());
    },
    quit: () => services.close(),
  };

  function goToShelf(step) {
    if (state.mode !== 'home') return filter({ shelf: cycle(getShelves(catalog), state.shelf, step) });
    // The arrows and tab walk along the shelves, so a search has to make way.
    if (state.query) filter({ query: '' });
    return moveShelf(step);
  }

  // Keys and mouse

  function chooseFromDialog(index) {
    follow(state.dialog.items[index].choose);
  }

  function submitDialog() {
    const { value, optional, submit } = state.dialog;
    const answer = value.trim();
    if (!answer && !optional) return;
    follow(() => submit(answer));
  }

  function handleDialogKey(key) {
    const { dialog } = state;
    if (isKey(key, 'escape')) return goBack();
    if (!dialog.items) return undefined;

    const last = dialog.items.length - 1;
    if (isKey(key, 'up') || isKey(key, 'k')) dialog.index = Math.max(0, dialog.index - 1);
    else if (isKey(key, 'down') || isKey(key, 'j')) dialog.index = Math.min(last, dialog.index + 1);
    else if (isKey(key, 'enter')) chooseFromDialog(dialog.index);
    else if (isKey(key, 'q')) close();
    return undefined;
  }

  const contains = (rect, { x, y }) =>
    x >= rect.x && x < rect.x + rect.columns && y >= rect.y && y < rect.y + rect.rows;

  function handleMouse(mouse) {
    const step = { 'scroll-up': -1, 'scroll-down': 1 }[mouse.action];
    if (step && state.dialog?.items) {
      handleDialogKey({ name: step < 0 ? 'up' : 'down' });
    } else if (step && !state.dialog) {
      if (state.mode === 'home') step < 0 ? actions.up() : actions.down();
      else if (layout.card && contains(layout.card, mouse)) scrollCard(step * 3);
      else select(state.selected + step);
    } else if (mouse.action === 'press' && mouse.button === 'left') {
      // The last thing drawn is on top.
      hits.findLast((hit) => contains(hit, mouse))?.run();
    }
    return true;
  }

  /** The first letter typed on the bookcase, or a paste. The search box takes the rest. */
  function startSearch(key) {
    const isTyped = key.name === 'paste' || (key.name === 'char' && !key.ctrl && !key.alt);
    const query = isTyped ? key.text.replace(/\s+/g, ' ').trimStart() : '';
    if (query) filter({ query });
    return Boolean(query);
  }

  /**
   * The second click of a double-click, or Enter held down, lands on the dialog that the first one opened.
   * It must not choose there: that installed skills nobody asked for.
   */
  function isEcho(key) {
    const kind = isKey(key, 'enter') ? 'enter' : key.mouse?.action === 'press' ? 'click' : null;
    return Boolean(
      kind && state.dialog?.openedBy === kind && now() - state.dialog.openedAt < ECHO_MS && !state.help,
    );
  }

  function keys(key) {
    const before = state.dialog;
    if (isEcho(key)) return true;
    const isHandled = handleKey(key);
    if (state.dialog && state.dialog !== before) {
      const openedBy = isKey(key, 'enter') ? 'enter' : key.name === 'mouse' ? 'click' : null;
      Object.assign(state.dialog, { openedBy, openedAt: now() });
    }
    if (!state.dialog && waiting) {
      show(waiting);
      waiting = null;
    }
    return isHandled;
  }

  function handleKey(key) {
    // The terminal's answer about its background arrives as a key too.
    if (key.name === 'reply') return false;
    isMoving = false;
    if (isKey(key, 'ctrl+c')) {
      services.close();
      return true;
    }
    // Nothing can be seen, so nothing may happen.
    if (isTooSmall) {
      if (isKey(key, 'q') || isKey(key, 'escape')) services.close();
      return true;
    }
    if (state.help) {
      if (key.name !== 'mouse' || key.mouse.action === 'press') state.help = null;
      return true;
    }
    if (key.name === 'mouse') return handleMouse(key.mouse);
    if (state.dialog) {
      handleDialogKey(key);
      return true;
    }
    const action = findAction(key, state.mode, context());
    if (!action && state.mode === 'home' && !state.query) return startSearch(key);
    if (!action) return false;
    actions[action]();
    return true;
  }

  // Drawing

  function drawHeader(frame, rect, theme) {
    const { skills } = rowsNow();
    const isFiltered = skills.length !== catalog.skills.length;
    const count = isFiltered ? `${skills.length} of ${catalog.skills.length}` : `${skills.length} skills`;
    const end = drawLogo(frame, rect.x, rect.y, theme, Math.min(6, bookshelves.length || 1));
    const name = truncate(title, rect.x + rect.columns - end - widthOf(count) - 3);
    text(frame, end + 1, rect.y, name, theme.strong);
    hits.push({ ...rect, columns: end + 1 + widthOf(name) - rect.x, run: goHome });
    drawRight(frame, rect, rect.y, count, theme.muted);
  }

  /** The button that opens the sets, at the right end of the search box. Returns the columns it takes. */
  function drawSetButton(frame, row, theme) {
    if (getSets(catalog).length === 0) return 0;
    const set = currentSet();
    const label = ` ${truncate(set ? set.title : 'Sets', Math.floor(row.columns / 3))} ▾ `;
    const columns = widthOf(label);
    const x = row.x + row.columns - columns;
    text(frame, x, row.y, label, set ? theme.pillOn : theme.raised.button);
    hits.push({ x, y: row.y, columns, rows: 1, run: actions.pickSet });
    return columns + 1;
  }

  function drawSearch(frame, rect, theme) {
    const { raised } = theme;
    const isActive = state.mode === 'search' || state.mode === 'home';
    const middle = { ...rect, y: rect.y + Math.floor(rect.rows / 2), rows: 1 };
    if (rect.rows === 3 && theme.raisedEdge) {
      text(frame, rect.x, rect.y, '▄'.repeat(rect.columns), theme.raisedEdge);
      text(frame, rect.x, rect.y + 2, '▀'.repeat(rect.columns), theme.raisedEdge);
    }
    paint(frame, middle, raised.surface);
    hits.push({ ...rect, run: actions.search });

    text(frame, middle.x + 1, middle.y, '⌕', isActive ? raised.accent : raised.muted);
    const used = drawSetButton(frame, { ...middle, columns: middle.columns - 1 }, theme);
    const field = { ...middle, x: middle.x + 3, columns: middle.columns - 5 - used };
    const placeholder = truncate(
      state.mode === 'home' ? 'Type to search by name, topic or author' : 'Search by name, topic or author',
      field.columns,
    );
    if (!isActive || state.dialog || state.help) {
      const style = state.query ? raised.strong : raised.faint;
      text(frame, field.x, field.y, state.query || placeholder, style, field);
      return;
    }
    // Without text there is nothing to edit, and the arrows belong to the bookcase. `keys` starts a search.
    if (state.mode === 'home' && !state.query) {
      text(frame, field.x, field.y, placeholder, raised.faint, field);
      frame.cursor = { x: field.x, y: field.y };
      return;
    }
    Input.Root(
      frame,
      {
        id: 'search',
        label: 'Search skills',
        value: state.query,
        placeholder,
        autoFocus: true,
        // Out of the Tab order, so that Tab reaches onKey and changes the shelf.
        tabIndex: -1,
        onValueChange: (query) => filter({ query }),
        onKey: (key) => Boolean(findAction(key, state.mode, context())) && keys(key),
        theme: { surface: raised.text, primary: raised.strong, muted: raised.faint },
      },
      (root) => Input.Field(root, field),
    );
  }

  function describeEmptyList() {
    if (catalog.skills.length === 0) {
      return ['This library is empty.', canEdit ? 'Press : to add your first skill.' : ''];
    }
    return ['Nothing matches.', 'Press esc to go back.'];
  }

  function drawFooter(frame, rect, theme) {
    if (state.busy) {
      const spin = SPINNER[Math.floor(Date.now() / SPINNER_MS) % SPINNER.length];
      drawSpans(frame, rect, rect.y, [
        { text: `${spin} `, style: theme.accent },
        { text: truncate(`${state.busy}…`, rect.columns - 2), style: theme.text },
      ]);
      return;
    }
    if (state.status) {
      const { tone, message } = state.status;
      const mark = tone === 'ok' ? '✓ ' : '! ';
      drawSpans(frame, rect, rect.y, [{ text: truncate(mark + message, rect.columns), style: theme[tone] }]);
      return;
    }
    const spans = fitHints(getHints(state.mode, context()), rect.columns).flatMap(
      ({ key, label, action }) => [
        { text: key, style: theme.accent, run: actions[action] },
        { text: ` ${label}   `, style: theme.muted },
      ],
    );
    drawSpans(frame, rect, rect.y, spans, hits);
  }

  const hueOf = (workArea) =>
    Math.max(
      0,
      catalog.areas.findIndex(({ id }) => id === workArea),
    );

  function drawMain(frame, rect, theme) {
    const { rows } = rowsNow();
    const skill = currentSkill();
    const listOnly = rect.columns < TWO_CARDS_COLUMNS;
    const listColumns = Math.max(
      LIST_COLUMNS.min,
      Math.min(LIST_COLUMNS.max, Math.floor(rect.columns * 0.4)),
    );
    const [listRect, cardRect] = listOnly ? [rect, rect] : split(rect, 'columns', [listColumns, -1], 2);
    layout = { cardLast: 0, page: Math.max(1, rect.rows - 4), listOnly, card: null, lines: [] };

    if (!listOnly || state.mode !== 'skill') {
      state.listOffset = drawSkillList(frame, listRect, {
        rows,
        selectedSkill: skill,
        offset: state.listOffset,
        query: state.query,
        isFocused: state.mode === 'list',
        theme,
        hueOf,
        hits,
        empty: describeEmptyList(),
        select(clicked) {
          const isOpen = clicked === skill && state.mode === 'list';
          select(rowsNow().skills.indexOf(clicked));
          state.mode = 'list';
          if (isOpen) actions.open();
        },
      });
    }
    if (listOnly && state.mode !== 'skill') return;

    hits.push({ ...cardRect, run: actions.open });
    const width = cardTextWidth(cardRect);
    const file = skill && files.get(skill.name);
    const isSame =
      cardCache?.skill === skill &&
      cardCache.file === file &&
      cardCache.width === width &&
      cardCache.theme === theme;
    if (skill && !isSame) {
      const similar = getNeighbors(catalog, skill, 3).map((neighbor) => neighbor.name);
      const lines = buildCardLines({ skill, file, frame, theme, hueOf, similar, actions }, width);
      cardCache = { skill, file, width, theme, lines };
    }
    layout.card = cardRect;
    layout.cardLast = drawSkillCard(frame, cardRect, {
      skill,
      lines: cardCache?.lines || [],
      offset: state.cardOffset,
      hue: skill ? hueOf(skill.workArea) : 0,
      isFocused: state.mode === 'skill',
      theme,
      hits,
    });
  }

  function drawHomeScreen(frame, rect, theme) {
    const [main, footer] = split(rect, 'rows', [-1, 1]);
    const sets = getSets(catalog);
    const labels = labelColumns(bookshelves, rect.columns);
    const lines = arrangeBooks(bookshelves, rect.columns - labels - 1);
    const wordmark = toWordmark(title);
    const hasWordmark = Boolean(wordmark) && widthOf(wordmark[0]) + 24 <= rect.columns;
    const layoutOfHome = planHome(main.rows, { lines, hasSets: sets.length > 0, hasWordmark });
    layout = { ...layout, card: null, page: layoutOfHome.plan.preview, lines };
    layout.hasSetRow = layoutOfHome.plan.sets > 0;

    const { lit, skills } = rowsNow();
    const installed = catalog.skills.filter((skill) => skill.installStateLabel).length;
    const total = catalog.skills.length;
    const time = isMoving && isOpening(frame.time) ? frame.time : null;
    if (time === null) isMoving = false;
    else frame.animate();

    drawHome(frame, main, {
      home: layoutOfHome,
      title,
      wordmark: hasWordmark ? wordmark : null,
      facts: {
        count: lit.size === total ? `${total} skills` : `${lit.size} of ${total} skills`,
        // In the color that marks these books on the shelves.
        installed: installed > 0 ? `${installed} installed` : '',
      },
      shelves: bookshelves,
      lines,
      labels,
      time,
      isLit,
      isFiltered: lit.size !== total,
      selected: currentSkill(),
      stop: state.stop,
      shelf: currentShelf(),
      shelfOn: state.stop === 'shelf' ? state.shelfOn : null,
      set: currentSet(),
      sets,
      activeSet: state.set,
      query: state.query,
      skills,
      theme,
      hueOf,
      hits,
      drawSearch: (part) => drawSearch(frame, part, theme),
      open: home.open,
      pickSet: actions.pickSet,
      chooseSet(set) {
        filter({ query: '', set });
        state.stop = 'sets';
      },
      chooseShelf(shelf) {
        if (state.stop === 'shelf' && state.shelfOn === shelf.id) openShelf(shelf);
        else Object.assign(state, { stop: 'shelf', shelfOn: shelf.id, query: '' });
      },
      chooseBook(skill) {
        const isAgain = state.stop === 'books' && skill === currentSkill();
        if (isAgain) return openBook(skill);
        state.stop = 'books';
        state.book = skill;
        if (isSearching() && isLit(skill)) select(skills.indexOf(skill));
        else if (!isLit(skill)) filter({ query: '', set: ALL });
        return undefined;
      },
    });
    drawFooter(frame, footer, theme);
  }

  function drawLibrary(frame, rect, theme) {
    const isRoomy = rect.rows >= 24;
    const gap = isRoomy ? 1 : 0;
    const [, header, , search, , shelfRow, , main, , footer] = split(rect, 'rows', [
      rect.rows >= 30 ? 1 : 0,
      1,
      gap,
      1,
      gap,
      1,
      rect.rows >= 16 ? 1 : 0,
      -1,
      rect.rows >= 28 ? 1 : 0,
      1,
    ]);
    const { shelves } = rowsNow();

    drawHeader(frame, header, theme);
    drawSearch(frame, search, theme);
    drawPills(frame, shelfRow, shelves, {
      active: shelves.findIndex(({ id }) => id === state.shelf),
      choose: (index) => filter({ shelf: shelves[index].id }),
      theme,
      hits,
    });
    drawMain(frame, main, theme);
    drawFooter(frame, footer, theme);
  }

  function view(frame) {
    // Only then does tui ask the terminal for its background, which our colors are mixed from.
    frame.surfaceUsed = true;
    frameNow = frame;
    hits = [];
    const theme = pickTheme(frame.background);
    const { columns, rows } = frame.rect;
    isTooSmall = columns < SMALLEST.columns || rows < SMALLEST.rows;
    if (isTooSmall) {
      text(frame, 0, 0, truncate('Make this window a little bigger.', columns), theme.strong);
      text(frame, 0, 1, truncate(`It needs ${SMALLEST.columns} by ${SMALLEST.rows}.`, columns), theme.muted);
      return;
    }

    const screen = inset(frame.rect, [0, columns >= 60 ? 2 : 0]);
    if (state.mode === 'home') drawHomeScreen(frame, screen, theme);
    else drawLibrary(frame, screen, theme);

    if (state.dialog) {
      hits = [{ ...frame.rect, run: clickOutside }];
      drawDialog(frame, state.dialog, {
        theme,
        hits,
        choose: chooseFromDialog,
        submit: submitDialog,
        setValue(value) {
          state.dialog.value = value;
        },
      });
    }
    if (state.help) drawHelp(frame, state.help, theme);
  }

  return {
    view,
    keys,
    state,
    /** Jobs that are still running, and what the finished ones did. */
    settle: () => pending,
    busy: () => state.busy,
    finished,
  };
}
