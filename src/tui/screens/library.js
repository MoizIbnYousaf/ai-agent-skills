import { createResize, paint, split, text, truncate, widthOf } from '../../../vendor/tui/index.js';
import { getNeighbors } from '../catalog.js';
import { isLooseSearch } from '../search.js';
import { createPane, drawPills } from '../views/draw.js';
import {
  buildCardLines,
  coverRowsOf,
  drawCover,
  drawPage,
  measureCard,
  positionLabel,
} from '../views/skill-card.js';
import { drawFiles } from '../views/skill-files.js';
import { drawSkillList, scrollTo } from '../views/skill-list.js';
import { createOpening } from './opening.js';

const TWO_CARDS_COLUMNS = 76;
const LIST_COLUMNS = { min: 34, max: 58 };
/** How narrow the two sides can be made by hand. */
const SMALLEST = { list: 24, card: 38 };
const GAP = 2;
const FILES_COLUMNS = 30;
/** From this width on, the files stand next to the text. */
const FILES_BESIDE_COLUMNS = 96;
/** In a card this low, what is said about the skill is folded, so that its file shows. */
const FOLD_ROWS = 20;
const WHEEL_ROWS = 3;

/** The list of skills with the open one next to it. */
export function createScreensLibrary(app) {
  const { state } = app;
  const opening = createOpening(app);
  /** What the list showed last. It only scrolls to the chosen skill when one of these changes. */
  let shownList = {};

  const listPane = createPane({
    total: () => app.rowsNow().rows.length,
    get: () => state.listOffset,
    set: (offset) => (state.listOffset = offset),
  });
  const cardPane = createPane({
    total: () => app.cardCache?.lines.length ?? 0,
    get: () => state.cardOffset,
    set: (offset) => (state.cardOffset = offset),
  });

  const divider = createResize({
    edge: 'divider-x',
    rect: () => app.layout.list,
    min: () => ({ columns: SMALLEST.list, rows: 1 }),
    max: () => ({ columns: app.layout.columns - GAP - SMALLEST.card, rows: Infinity }),
    onChange: ({ columns }) => (state.listColumns = columns),
  });

  /** Move the line between the list and the skill, from the keyboard. */
  function resizeList(step) {
    if (app.layout.listOnly) return;
    const key = { name: step < 0 ? 'left' : 'right', shift: false };
    for (let left = Math.abs(step); left > 0; left--) {
      divider.keys(key, app.frameNow);
      app.layout.list = { ...app.layout.list, columns: state.listColumns };
    }
  }

  function describeEmptyList() {
    if (app.catalog.skills.length === 0) {
      return [
        { text: 'This library is empty.' },
        { text: app.canEdit ? 'Press : to add your first skill.' : '' },
      ];
    }
    const narrowing = app.getNarrowing();
    if (narrowing?.hidden > 0) {
      return [
        { text: `Nothing in ${narrowing.name} matches.` },
        {
          text: `Search all: ${narrowing.hidden} found  ^l`,
          run: app.actions.searchAll,
          hover: 'search-all',
        },
        { text: 'Press esc to go back.' },
      ];
    }
    return [{ text: 'Nothing matches.' }, { text: 'Press esc to go back.' }];
  }

  // The list

  function selectRow(clicked) {
    const isOpen = clicked === app.currentSkill() && state.mode === 'list';
    app.select(app.rowsNow().skills.indexOf(clicked));
    state.mode = 'list';
    if (isOpen) app.actions.open();
  }

  /** Bring the chosen skill into view, but only when it changed: the wheel can leave it behind. */
  function followSelection(rows, skill, height) {
    const isSame = shownList.rows === rows && shownList.skill === skill && shownList.height === height;
    shownList = { rows, skill, height };
    if (isSame) return;
    const line = rows.findIndex((row) => row.skill && row.skill === skill);
    state.listOffset = scrollTo(state.listOffset, line, { rows: height, total: rows.length });
  }

  function drawList(frame, rect, theme) {
    const cache = app.rowsNow();
    const list = { ...rect, columns: rect.columns - 1 };
    cache.isLoose ??= isLooseSearch(cache.skills, state.query);
    followSelection(cache.rows, app.currentSkill(), list.rows);
    app.hits.push({ ...rect, wheel: (step) => listPane.scrollTo(state.listOffset + step * WHEEL_ROWS) });
    drawSkillList(frame, list, {
      rows: cache.rows,
      selectedSkill: app.currentSkill(),
      offset: listPane.settle(list.rows),
      query: state.query,
      isLoose: cache.isLoose,
      isFocused: state.mode === 'list',
      picked: state.picked,
      hovered: state.hover,
      theme,
      hueOf: app.hueOf,
      hits: app.hits,
      empty: describeEmptyList(),
      select: selectRow,
      pick: app.togglePick,
      menu(skill) {
        app.select(app.rowsNow().skills.indexOf(skill));
        app.openMenu?.(skill);
      },
    });
    const thumb = state.mode === 'list' ? theme.muted : theme.faint;
    listPane.drawBar(frame, list, { track: theme.line, thumb }, app.hits);
  }

  /** The space between the two sides. It shows a line while the pointer is on it. */
  function drawDivider(frame, list, theme) {
    const x = list.x + list.columns;
    const isHeld = divider.isResizing() || state.hover === 'divider';
    for (let row = 0; row < list.rows; row++) {
      const isHandle = Math.abs(row - Math.floor(list.rows / 2)) <= 1;
      if (isHeld || isHandle)
        text(frame, x + 1, list.y + row, isHeld ? '┃' : '╎', isHeld ? theme.accent : theme.faint);
    }
    app.hits.push({
      ...list,
      x,
      columns: GAP,
      hover: 'divider',
      // From the press on, tui's own drag takes what the pointer does.
      drag: (mouse) => divider.mouse({ name: 'mouse', mouse }, frame),
    });
  }

  // The open skill

  function updateCardLines(frame, skill, width, look) {
    const at = app.reader();
    const file = app.fileOf(skill, at.path);
    const key = {
      skill,
      file,
      width,
      path: at.path,
      update: state.updates.get(skill.name),
      isOwn: app.isOwn(skill),
      ...look,
    };
    const isSame = Object.keys(key).every((name) => app.cardCache?.[name] === key[name]);
    if (isSame) return;
    const lines = buildCardLines(
      {
        ...key,
        frame,
        hueOf: app.hueOf,
        similar: getNeighbors(app.catalog, skill, 3),
        sets: app.catalog.collections.filter((set) => set.skills.includes(skill)),
        actions: app.actions,
        openSkill: app.openSkill,
        openSet: app.openSet,
      },
      width,
    );
    app.cardCache = { ...key, lines };
  }

  function drawFilePane(frame, rect, skill, theme) {
    const at = app.reader();
    const { state: listing, files } = app.listOf(skill);
    const note = { loading: 'Looking for more files…', failed: 'GitHub did not list the rest.' }[listing];
    text(frame, rect.x, rect.y, 'Files', theme.raised.accent, rect);
    text(frame, rect.x + 6, rect.y, String(files.length), theme.raised.faint, rect);
    const tree = { ...rect, y: rect.y + 2, rows: rect.rows - (note ? 4 : 2) };
    if (note)
      text(frame, rect.x, tree.y + tree.rows + 1, truncate(note, rect.columns), theme.raised.muted, rect);
    if (tree.rows < 1) return;
    drawFiles(frame, tree, {
      // Another list of files is another tree, with its folders open from the start.
      id: `files-${skill.name}-${files.length}`,
      files,
      path: at.path,
      isFocused: at.isInFiles && !state.dialog && !state.help,
      isBlocked: Boolean(state.dialog || state.help),
      hovered: state.hover,
      theme,
      open: app.openFile,
      hits: app.hits,
    });
  }

  function drawCard(frame, rect, theme) {
    const skill = app.currentSkill();
    app.hits.push({ ...rect, run: app.actions.open });
    app.layout.card = rect;
    const { cover, page, area } = measureCard(rect);
    if (!skill) return;
    const isOpen = state.mode === 'skill';
    if (isOpen) app.loadListing(skill);
    const at = app.reader();

    const { files } = app.listOf(skill);
    const hasFilesBeside = isOpen && rect.columns >= FILES_BESIDE_COLUMNS;
    const isFilesOnly = at.isInFiles && !hasFilesBeside;
    if (hasFilesBeside) area.columns = Math.min(area.columns, rect.columns - FILES_COLUMNS - 7);
    const canFold = rect.rows < FOLD_ROWS;
    const isFolded = state.isFolded ?? canFold;
    updateCardLines(frame, skill, area.columns, {
      theme,
      isFolded,
      canFold: canFold || state.isFolded !== null,
      fileCount: isOpen && !hasFilesBeside ? files.length : 0,
    });

    const { lines } = app.cardCache;
    const offset = cardPane.settle(area.rows);
    const last = Math.max(0, lines.length - area.rows);
    Object.assign(app.layout, { cardLast: last, pageRows: area.rows, isFolded });
    drawCover(frame, cover, {
      skill,
      hue: app.hueOf(skill.workArea),
      position: isFilesOnly ? '' : positionLabel(offset, last),
      isFocused: isOpen,
      theme,
      back: isOpen ? app.actions.back : null,
      hovered: state.hover,
      hits: app.hits,
    });
    if (isFilesOnly) {
      drawFilePane(frame, area, skill, theme);
      return;
    }
    const textRect = { ...page, columns: hasFilesBeside ? rect.columns - FILES_COLUMNS - 3 : page.columns };
    app.hits.push({
      ...textRect,
      run: app.actions.open,
      wheel: (step) => cardPane.scrollTo(state.cardOffset + step * WHEEL_ROWS),
    });
    drawPage(frame, area, { lines, offset, link: at.link, theme, hovered: state.hover, hits: app.hits });
    const barArea = { ...area, x: textRect.x, columns: textRect.columns - 1 };
    cardPane.drawBar(frame, barArea, { track: theme.raised.line, thumb: theme.raised.muted }, app.hits);
    if (hasFilesBeside) {
      const x = textRect.x + textRect.columns + 2;
      drawFilePane(frame, { ...area, x, columns: FILES_COLUMNS - 1 }, skill, theme);
    }
  }

  function measureMain(rect) {
    const listOnly = rect.columns < TWO_CARDS_COLUMNS;
    if (listOnly) return { listOnly, list: rect, card: rect };
    const asked = state.listColumns ?? Math.min(LIST_COLUMNS.max, Math.floor(rect.columns * 0.4));
    const smallest = state.listColumns === null ? LIST_COLUMNS.min : SMALLEST.list;
    const columns = Math.max(smallest, Math.min(asked, rect.columns - GAP - SMALLEST.card));
    const [list, card] = split(rect, 'columns', [columns, -1], GAP);
    return { listOnly, list, card };
  }

  function drawMain(frame, rect, theme) {
    const { listOnly, list, card } = measureMain(rect);
    app.layout = {
      cardLast: 0,
      page: Math.max(1, rect.rows - coverRowsOf(rect) - 1),
      listOnly,
      card: null,
      lines: [],
      list,
      columns: rect.columns,
    };
    const showsList = !listOnly || state.mode !== 'skill';
    if (!listOnly || !showsList) {
      paint(frame, card, theme.raised.surface);
      drawCard(frame, card, theme);
    }
    if (showsList) drawList(frame, list, theme);
    if (!listOnly) drawDivider(frame, list, theme);
    return card;
  }

  /** The line at the bottom while the terminal has the mouse. */
  function drawSelecting(frame, rect, theme) {
    const line = ' The mouse now selects text. Copy it as you always do. Any key gives the mouse back. ';
    const short = ' Select text with the mouse. Any key ends this. ';
    text(frame, rect.x, rect.y, ' '.repeat(rect.columns), theme.text);
    const shown = widthOf(line) <= rect.columns ? line : truncate(short, rect.columns);
    text(frame, rect.x, rect.y, shown, theme.buttonOn);
  }

  function drawLibrary(frame, rect, theme) {
    opening.advance(frame);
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
    if (opening.isOverHome()) {
      app.drawHomeScreen(frame, rect, theme);
      app.hits = [];
      opening.drawOpening(frame, measureMain(main).card, theme);
      return;
    }
    const { shelves } = app.rowsNow();
    // Nothing on this screen but the list and the page moves with the wheel.
    app.hits.push({ ...frame.rect, wheel: () => {} });
    app.drawHeader(frame, header, theme);
    app.drawSearch(frame, search, theme);
    drawPills(frame, shelfRow, shelves, {
      active: shelves.findIndex(({ id }) => id === state.shelf),
      choose: (index) => app.filter({ shelf: shelves[index].id }),
      hovered: state.hover,
      theme,
      hits: app.hits,
    });
    opening.drawOpening(frame, drawMain(frame, main, theme), theme);
    app.drawFooter(frame, footer, theme);
    if (state.isSelecting) drawSelecting(frame, footer, theme);
  }

  return { drawLibrary, resizeList, noteMode: opening.noteMode };
}
