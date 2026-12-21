import { Input, drawBox, inset, split, text, truncate, widthOf } from '../../vendor/tui/index.js';
import { getInstallCommand, getInstallCommandForAgent } from '../catalog/install-commands.js';
import { getNeighbors } from './catalog.js';
import { editDialog, installDialog, libraryDialog } from './dialogs.js';
import { findAction, getHelp, getHints, isKey } from './keys.js';
import { ALL, buildRows, getSets, getShelves } from './rows.js';
import { pickTheme } from './theme.js';
import { drawDialog, drawHelp } from './views/dialog.js';
import { drawPills, drawRight, drawSpans } from './views/draw.js';
import { buildCardLines, cardTextWidth, drawSkillCard } from './views/skill-card.js';
import { drawSkillList } from './views/skill-list.js';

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
 */
export function createBrowser({ title, agent = null, scope = 'global', canEdit = false, services }) {
  let catalog = services.loadCatalog();
  const state = {
    mode: catalog.skills.length > 0 ? 'search' : 'list',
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
  let layout = { cardLast: 0, page: 10, listOnly: false };
  let rowsCache = null;
  let cardCache = null;
  let pending = Promise.resolve();
  let statusTimer;
  let loadTimer;

  const redraw = () => frameNow?.redraw();

  // What is on screen

  function rowsNow() {
    const key = `${state.query}\n${state.shelf}\n${state.set}`;
    if (rowsCache?.key !== key) {
      const rows = buildRows(catalog, state);
      rowsCache = { key, rows, skills: rows.flatMap((row) => row.skill || []) };
    }
    return rowsCache;
  }

  const currentSkill = () => rowsNow().skills[state.selected] || null;
  const currentSet = () =>
    state.set === ALL ? null : catalog.collections.find(({ id }) => id === state.set);
  const context = () => ({
    skill: currentSkill(),
    set: currentSet(),
    hasSets: getSets(catalog).length > 0,
    canEdit,
  });

  function loadFile(delay) {
    clearTimeout(loadTimer);
    const skill = currentSkill();
    if (!skill || files.has(skill.name) || (layout.listOnly && state.mode !== 'skill')) return;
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
    select(0);
  }

  function cycle(options, active, step) {
    const index = options.findIndex(({ id }) => id === active);
    return options[(index + step + options.length) % options.length].id;
  }

  /** Read the library again after a change, and stay on the same skill where possible. */
  function refresh(name = currentSkill()?.name) {
    catalog = services.loadCatalog();
    rowsCache = null;
    cardCache = null;
    if (!getShelves(catalog).some(({ id }) => id === state.shelf)) state.shelf = ALL;
    if (!getSets(catalog).some(({ id }) => id === state.set)) state.set = ALL;
    const index = rowsNow().skills.findIndex((skill) => skill.name === name);
    select(index === -1 ? state.selected : index);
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
    if (state.dialog) say('bad', message);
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

  const show = (dialog) => {
    state.dialog = { index: 0, ...dialog };
  };
  const close = () => {
    state.dialog = null;
  };

  const library = {
    agent,
    scope,
    isWorkspace: catalog.mode === 'workspace',
    show,
    close,
    shelves: () => catalog.areas,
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

  const actions = {
    toList() {
      state.mode = 'list';
    },
    up() {
      if (state.mode === 'list' && state.selected === 0) actions.search();
      else move(-1);
    },
    down: () => move(1),
    pageUp: () => move(-layout.page),
    pageDown: () => move(layout.page),
    first: () => move(-Infinity),
    last: () => move(Infinity),
    open() {
      if (!currentSkill()) return;
      state.mode = 'skill';
      loadFile(0);
    },
    search() {
      state.mode = 'search';
    },
    nextShelf: () => filter({ shelf: cycle(getShelves(catalog), state.shelf, 1) }),
    previousShelf: () => filter({ shelf: cycle(getShelves(catalog), state.shelf, -1) }),
    nextSet: () => filter({ set: cycle(getSets(catalog), state.set, 1) }),
    previousSet: () => filter({ set: cycle(getSets(catalog), state.set, -1) }),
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
      runAndRefresh(`Updating ${name}`, args, `Updated ${name}`);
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
      if (state.mode === 'skill') state.mode = 'list';
      else if (state.query) filter({ query: '' });
      else if (state.shelf !== ALL || state.set !== ALL) filter({ shelf: ALL, set: ALL });
      else if (state.mode === 'search') state.mode = 'list';
      else services.close();
    },
    help() {
      state.help = getHelp(state.mode, context());
    },
    quit: () => services.close(),
  };

  // Keys and mouse

  function chooseFromDialog(index) {
    const { choose } = state.dialog.items[index];
    close();
    choose?.();
  }

  function submitDialog() {
    const { value, optional, submit } = state.dialog;
    const answer = value.trim();
    if (!answer && !optional) return;
    close();
    submit(answer);
  }

  function handleDialogKey(key) {
    const { dialog } = state;
    if (isKey(key, 'escape')) return close();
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
      if (layout.card && contains(layout.card, mouse)) scrollCard(step * 3);
      else select(state.selected + step);
    } else if (mouse.action === 'press' && mouse.button === 'left') {
      // The last thing drawn is on top.
      hits.findLast((hit) => contains(hit, mouse))?.run();
    }
    return true;
  }

  function keys(key) {
    if (isKey(key, 'ctrl+c')) {
      services.close();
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
    if (!action) return false;
    actions[action]();
    return true;
  }

  // Drawing

  function drawHeader(frame, rect, theme) {
    const { skills } = rowsNow();
    const isFiltered = skills.length !== catalog.skills.length;
    const count = isFiltered ? `${skills.length} of ${catalog.skills.length}` : `${skills.length} skills`;
    drawSpans(frame, rect, rect.y, [
      { text: '◆ ', style: theme.accent },
      { text: truncate(title, rect.columns - widthOf(count) - 4), style: theme.strong },
    ]);
    drawRight(frame, rect, rect.y, count, theme.muted);
  }

  function drawSearch(frame, rect, theme) {
    const isActive = state.mode === 'search';
    const box = rect.rows === 3;
    const inner = box
      ? inset(
          drawBox(frame.cells, rect, {
            border: 'rounded',
            style: frame.styles.style(isActive ? theme.borderOn : theme.border),
          }),
          [0, 1],
        )
      : rect;
    hits.push({ ...rect, run: actions.search });

    text(frame, inner.x, inner.y, '⌕', isActive ? theme.accent : theme.muted);
    const field = { ...inner, x: inner.x + 2, columns: inner.columns - 2 };
    const placeholder = 'Search by name, topic or author';
    if (!isActive || state.dialog || state.help) {
      text(
        frame,
        field.x,
        field.y,
        state.query || placeholder,
        state.query ? theme.strong : theme.faint,
        field,
      );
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
        onKey: (key) => Boolean(findAction(key, 'search', context())) && keys(key),
        theme: { surface: theme.text, primary: theme.strong, muted: theme.faint },
      },
      (root) => Input.Field(root, field),
    );
  }

  function describeEmptyList() {
    if (catalog.skills.length === 0) {
      return ['This library is empty.', canEdit ? 'Press : to add your first skill.' : ''];
    }
    return ['Nothing matches.', 'Press esc to clear the search and filters.'];
  }

  function describeList() {
    const set = currentSet();
    const shelf = getShelves(catalog).find(({ id }) => id === state.shelf);
    return [
      state.shelf === ALL && !set ? 'Skills' : null,
      state.shelf === ALL ? null : shelf.title,
      set?.title,
    ]
      .filter(Boolean)
      .join(' · ');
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

  function drawMain(frame, rect, theme) {
    const { rows } = rowsNow();
    const skill = currentSkill();
    const hueOf = (workArea) =>
      theme.hue(
        Math.max(
          0,
          catalog.areas.findIndex(({ id }) => id === workArea),
        ),
      );
    const listOnly = rect.columns < TWO_CARDS_COLUMNS;
    const listColumns = Math.max(
      LIST_COLUMNS.min,
      Math.min(LIST_COLUMNS.max, Math.floor(rect.columns * 0.4)),
    );
    const [listRect, cardRect] = listOnly ? [rect, rect] : split(rect, 'columns', [listColumns, -1], 1);
    layout = { cardLast: 0, page: Math.max(1, rect.rows - 4), listOnly, card: null };

    if (!listOnly || state.mode !== 'skill') {
      state.listOffset = drawSkillList(frame, listRect, {
        rows,
        selectedSkill: skill,
        offset: state.listOffset,
        title: describeList(),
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
      isFocused: state.mode === 'skill',
      theme,
      hits,
    });
  }

  function view(frame) {
    const isFirst = !frameNow;
    frameNow = frame;
    hits = [];
    const theme = pickTheme(frame.background);
    const { columns, rows } = frame.rect;
    if (columns < SMALLEST.columns || rows < SMALLEST.rows) {
      text(frame, 0, 0, truncate('Make this window a little bigger.', columns), theme.strong);
      text(frame, 0, 1, truncate(`It needs ${SMALLEST.columns} by ${SMALLEST.rows}.`, columns), theme.muted);
      return;
    }

    const isRoomy = rows >= 24;
    const sets = getSets(catalog);
    const shelves = getShelves(catalog);
    const gap = isRoomy ? 1 : 0;
    const [header, , search, shelfRow, setRow, , main, footer] = split(
      inset(frame.rect, [0, columns >= 60 ? 2 : 0]),
      'rows',
      [1, gap, isRoomy ? 3 : 1, 1, sets.length > 0 && rows >= 18 ? 1 : 0, gap, -1, 1],
    );

    drawHeader(frame, header, theme);
    drawSearch(frame, search, theme);
    const pills = (rect, options, name, activeStyle) =>
      drawPills(frame, rect, options, {
        active: options.findIndex(({ id }) => id === state[name]),
        activeStyle,
        choose: (index) => filter({ [name]: options[index].id }),
        theme,
        hits,
      });
    pills(shelfRow, shelves, 'shelf', theme.pillOn);
    if (setRow.rows > 0) pills(setRow, sets, 'set', theme.buttonOn);
    drawMain(frame, main, theme);
    drawFooter(frame, footer, theme);

    if (state.dialog) {
      hits = [{ ...frame.rect, run: close }];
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
    if (isFirst) loadFile(0);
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
