import { paint, text, truncate, widthOf } from '../../../vendor/tui/index.js';
import { trustOf } from '../bookcase.js';
import { drawRight, drawScrollbar, rightOf } from './draw.js';

const OPENING_MS = 520;
const RISE_MS = 90;
/** Room for `+22 more`. */
const MORE_COLUMNS = 10;
const SPINNER_MS = 90;
const SPINNER = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏';
/** A block that fills a cell from below, by eighths. */
const EIGHTHS = ' ▁▂▃▄▅▆▇█';

/**
 * The looks of the bookcase, best first: how high a book is, and whether there is a board under every line,
 * under each shelf, or none. With the last one the bookcase scrolls when it does not fit.
 * `trust` is the height of a verified, a reviewed and a listed book in half rows, and `lift` how far the
 * chosen one rises, in eighths of a row.
 */
export const LOOKS = [
  { height: 5, boards: 'all', trust: [9, 7, 5], lift: 8 },
  { height: 4, boards: 'all', trust: [7, 5, 3], lift: 8 },
  { height: 3, boards: 'all', trust: [5, 4, 3], lift: 8 },
  { height: 2, boards: 'all', trust: [4, 3, 2], lift: 6 },
  { height: 1, boards: 'all', trust: [2, 2, 1], lift: 4 },
  { height: 1, boards: 'shelves', trust: [2, 2, 1], lift: 4 },
  { height: 1, boards: 'none', trust: [2, 2, 1], lift: 0 },
];

/** The rows a look takes for these lines. */
const hasBoard = (look, line) => look.boards === 'all' || (look.boards === 'shelves' && line.isLast);

export const rowsOf = (look, lines) =>
  lines.length * look.height + lines.filter((line) => hasBoard(look, line)).length;

/** The room for the names of the shelves and their counts, left of the books. */
export function labelColumns(shelves, columns) {
  const longest = Math.max(
    ...shelves.map(({ title, books }) => widthOf(title) + 1 + String(books.length).length),
  );
  return Math.min(longest + 2, columns < 60 ? 14 : 24);
}

/** What is known about a book besides how far it was checked, the most important first. */
export function marksOf(skill, { picked, updates, busy, spinner, theme }) {
  const isChanged = updates?.get(skill.name) === 'changed';
  return [
    ...(busy.has(skill.name) ? [{ kind: 'busy', glyph: spinner, style: theme.accent }] : []),
    ...(picked?.has(skill.name) ? [{ kind: 'picked', glyph: '●', style: theme.picked }] : []),
    ...(skill.installStateLabel && isChanged ? [{ kind: 'changed', glyph: '↑', style: theme.changed }] : []),
    ...(skill.installStateLabel && !isChanged
      ? [{ kind: 'installed', glyph: '✓', style: theme.installed }]
      : []),
  ];
}

const isPicked = ({ kind }) => kind === 'picked';
/** What the board under a book shows. Being picked shows on the book itself. */
const baseMark = (marks) => marks.find((mark) => !isPicked(mark));

/** The spinner on a book that is being installed. It stands still where nothing may move. */
export const spinnerAt = (time, canMove) =>
  canMove ? SPINNER[Math.floor(time / SPINNER_MS) % SPINNER.length] : '…';

/** Pieces of a spine of `columns` cells. The half cell that is left free at the right is the gap. */
const piece = (kind, columns) => {
  const [solid, edge] = { full: '█▌', low: '▄▖', high: '▀▘' }[kind];
  return solid.repeat(columns - 1) + edge;
};

/** How much of a book is on its shelf yet, from 0 to 1. */
function getArrival(time, x, columns) {
  if (time === null) return 1;
  const start = (x / Math.max(1, columns)) * (OPENING_MS - RISE_MS);
  return Math.max(0, Math.min(1, (time - start) / RISE_MS));
}

/** A book that stands still, half a row at a time. The top of a featured one is a bright piece of its own. */
function drawStanding(frame, at, units, { columns, style, cap }) {
  const hasGap = cap && units > 2;
  for (let row = 0; row * 2 < units; row++) {
    const y = at.bottom - row;
    const top = units - row * 2;
    if (cap && top <= 2)
      text(frame, at.x, y, piece(top === 2 && hasGap ? 'high' : top === 2 ? 'full' : 'low', columns), cap);
    else text(frame, at.x, y, piece(top === 1 || (hasGap && top === 3) ? 'low' : 'full', columns), style);
  }
}

/** A book that is pulled up. It is wider than the others, and moves by an eighth of a row. */
function drawRaised(frame, at, eighths, { columns, style, above }) {
  for (let row = 0; row * 8 < eighths; row++) {
    const y = at.bottom - row;
    const glyph = EIGHTHS[Math.min(8, eighths - row * 8)];
    text(frame, at.x, y, glyph.repeat(columns), y < at.top ? { ...style, ...above } : style);
  }
}

/** Draw one book, and return the row of its top. */
function drawBook(frame, book, area, place, look, options) {
  const { theme, isLit, selected, hovered, hue, time, riseOf, standOf } = options;
  const { skill, columns, shade } = book;
  const lit = isLit(skill);
  const isOn = skill === selected;
  const isOver = skill === hovered;
  const at = { x: area.x + book.x, top: place.y, bottom: place.y + look.height - 1 };
  const isFlat = look.height === 1;

  // A book that a search or a set leaves out sinks until only its edge shows.
  const full = look.trust[trustOf(skill)];
  const sunk = isFlat ? 0.25 : 1;
  const units = (sunk + (full - sunk) * standOf(skill)) * getArrival(time, book.x, area.columns);
  const rise = riseOf(skill);
  const lift = place.hasRoom ? look.lift : 0;

  const cloth = lit ? theme.spine(hue, shade) : theme.spineOff(hue);
  const style = { ...(isOn ? theme.spineOn : isOver ? theme.spineOver(hue) : cloth), ...theme.case };
  const eighths = Math.max(0, Math.round(units * 4 + rise * lift));
  if (isOn || isOver || rise > 0.05) {
    const isAbove = place.isTop ? { bg: undefined } : {};
    drawRaised(frame, at, isFlat && isOn && !lift ? 8 : eighths, { columns, style, above: isAbove });
  } else if (isFlat && !lit && units <= 0.5) {
    text(frame, at.x, at.bottom, '▁'.repeat(columns), style);
  } else {
    const cap = lit && skill.featured ? { ...theme.featured, ...theme.case } : null;
    drawStanding(frame, at, Math.round(units), { columns, style, cap });
  }

  // Without a board under this line, that mark is on the book too.
  const marks = options.marksOf(skill);
  const mark = marks.find(isPicked) || (!place.hasBoard && baseMark(marks));
  if (mark && lit) {
    const foot = units > 1 ? '▙' : '▄';
    text(frame, at.x, at.bottom, mark.kind === 'installed' ? foot : mark.glyph, {
      ...mark.style,
      ...theme.case,
    });
  }
  return at.bottom - Math.ceil(eighths / 8) + 1;
}

function drawLabel(frame, rect, y, line, look, { theme, isLit, isFiltered, shelfOn, hover }) {
  const { shelf } = line;
  const lit = shelf.books.filter(isLit).length;
  const base = {
    ...(lit === 0 ? theme.faint : { ...theme.hue(shelf.hue), bold: true }),
    ...(hover === hoverOf(shelf) ? { underline: true } : {}),
    ...(shelfOn === shelf.id ? { inverse: true } : {}),
  };
  const room = { ...rect, columns: rect.columns - 2 };
  const count = isFiltered ? `${lit} of ${shelf.books.length}` : String(shelf.books.length);

  if (look.height === 1) {
    const number = isFiltered ? String(lit) : count;
    text(frame, rect.x, y, truncate(shelf.title, room.columns - widthOf(number) - 1), base, room);
    drawRight(frame, room, y, number, theme.faint);
    return;
  }
  const top = y + look.height - 2;
  text(frame, rect.x, top, truncate(shelf.title, room.columns), base, room);
  text(frame, rect.x, top + 1, count, lit === 0 ? theme.faint : theme.muted, room);
}

/** What `state.hover` is while the pointer is on the name of a shelf. */
export const hoverOf = (shelf) => `shelf ${shelf.id}`;

/** The board under a line of books, with a mark under each that is installed, changed or on its way. */
function drawBoard(frame, area, y, line, { theme, isLit, selected, marksOf: find }) {
  text(frame, area.x - 1, y, '▔'.repeat(area.columns + 2), theme.board);
  for (const { skill, x, columns } of line.books) {
    const mark = isLit(skill) && baseMark(find(skill));
    const glyph = mark?.kind === 'installed' ? piece('high', columns) : mark?.glyph;
    if (mark) text(frame, area.x + x, y, glyph, { ...theme.board, ...mark.style });
    else if (skill === selected) {
      text(frame, area.x + x, y, '▔'.repeat(columns), { ...theme.board, ...theme.spineOn });
    }
  }
}

/** The name of a book above its spine, or beside the top of it where there is no row above. */
function drawTag(frame, area, { book, top, place }, { theme, selected, hue }) {
  const { skill, x, columns } = book;
  const y = Math.max(top - 1, place.y - (place.hasRoom ? 1 : 0));
  if (y < place.y && !place.hasRoom) return;
  const isBeside = y >= top;
  const label = ` ${skill.name} `;
  const width = widthOf(label);
  let start = area.x + x + (isBeside ? columns : -1);
  if (start + width > rightOf(area) + 1) start = isBeside ? area.x + x - width : rightOf(area) + 1 - width;
  if (start < area.x - 1) return;
  const style = skill === selected ? theme.inCase.strong : { ...theme.inCase.hue(hue), bold: true };
  text(frame, start, y, label, y < place.y && place.isTop ? { ...style, bg: undefined } : style);
}

/** Where names go in columns of `rows`, for as many as fit in `room`. */
function placeNames(skills, rows, room) {
  const spots = [];
  let x = 0;
  for (let first = 0; first < skills.length; first += rows) {
    const column = skills.slice(first, first + rows);
    const columns = Math.max(MORE_COLUMNS, ...column.map(({ name }) => widthOf(name) + 1));
    if (x + columns > room) break;
    column.forEach((_, row) => spots.push({ x, row }));
    x += columns + 3;
  }
  return spots;
}

/** Names of featured books, in the part of a shelf that has no books on it. */
function drawFeatured(frame, area, y, line, look, options) {
  const { theme, isLit, hits, chooseBook, chooseShelf, menuOf, hovered } = options;
  const last = line.books.at(-1);
  const start = area.x + last.x + last.columns + 3;
  const room = rightOf(area) - start;
  const names = line.shelf.books.filter((skill) => skill.featured && isLit(skill));
  const rows = look.height > 2 ? look.height - 1 : look.height;
  const spots = placeNames(names, rows, room);
  if (spots.length === 0 || (spots.length === 1 && names.length > 1)) return;
  // The last place says how many there are besides.
  const shown = spots.length < names.length ? names.slice(0, spots.length - 1) : names;
  const top = y + look.height - rows;
  const at = (index) => ({ x: start + spots[index].x, y: top + spots[index].row });
  shown.forEach((skill, index) => {
    const spot = at(index);
    text(frame, spot.x, spot.y, '▘', { ...theme.featured, ...theme.case });
    const style = skill === hovered ? { ...theme.inCase.text, underline: true } : theme.inCase.muted;
    const end = text(frame, spot.x + 1, spot.y, skill.name, style);
    hits.push({
      ...spot,
      columns: end - spot.x,
      rows: 1,
      hover: skill,
      run: () => chooseBook(skill),
      menu: menuOf(skill),
    });
  });
  if (shown.length === names.length) return;
  const spot = at(shown.length);
  const end = text(frame, spot.x + 1, spot.y, `+${names.length - shown.length} more`, theme.inCase.faint);
  hits.push({ ...spot, columns: end - spot.x, rows: 1, run: () => chooseShelf(line.shelf) });
}

/**
 * The library as a bookcase: the name of each shelf, and a spine for each of its skills. `isLit` says which
 * books are bright, `selected` is the chosen one, `hovered` the one under the pointer and `shelfOn` the chosen
 * shelf. Returns where each shelf and book was drawn.
 */
export function drawBookcase(frame, rect, options) {
  const { lines, look, labels, theme, selected, hovered, shelfOn, hits } = options;
  const { chooseBook, chooseShelf, menuOf, hasRoomAbove } = options;
  const area = { ...rect, x: rect.x + labels, columns: rect.columns - labels - 1 };

  const scrolls = rowsOf(look, lines) > rect.rows;
  const line = lines.findIndex(({ shelf, books }) =>
    shelfOn ? shelf.id === shelfOn : books.some(({ skill }) => skill === selected),
  );
  const fits = Math.floor(rect.rows / look.height);
  const first = scrolls ? Math.max(0, Math.min(line - Math.floor(fits / 2), lines.length - fits)) : 0;

  const drawn = { area, books: new Map(), shelves: new Map(), linesInView: scrolls ? fits : lines.length };
  const tags = [];
  let y = rect.y;
  let hasRoom = hasRoomAbove;
  for (const [index, { shelf, ...rest }] of lines.slice(first).entries()) {
    const current = { shelf, ...rest };
    if (y + look.height > rect.y + rect.rows) break;
    const label = { ...rect, y, columns: labels, rows: look.height };
    const place = { y, hasRoom, isTop: index === 0, hasBoard: hasBoard(look, current) };
    if (current.isFirst || index === 0) drawLabel(frame, label, y, current, look, options);
    const pull = { run: () => chooseShelf(shelf), hover: hoverOf(shelf) };
    hits.push({ ...label, columns: labels - 1, ...pull }, { ...area, y, rows: look.height, ...pull });
    paint(frame, { ...area, x: area.x - 1, y, columns: area.columns + 2, rows: look.height }, theme.case);
    if (current.isLast) drawFeatured(frame, area, y, current, look, options);
    if (!drawn.shelves.has(shelf.id)) drawn.shelves.set(shelf.id, { y, rows: look.height });

    for (const book of current.books) {
      const { skill } = book;
      const top = drawBook(frame, book, area, place, look, { ...options, hue: shelf.hue });
      const spot = { x: area.x + book.x, y, columns: book.columns, rows: look.height };
      drawn.books.set(skill, spot);
      hits.push({ ...spot, hover: skill, run: () => chooseBook(skill), menu: menuOf(skill) });
      if (skill === hovered || (skill === selected && !shelfOn))
        tags.push({ book, top, place, hue: shelf.hue });
    }
    y += look.height;
    hasRoom = place.hasBoard;
    if (place.hasBoard) {
      drawBoard(frame, area, y, current, options);
      y += 1;
    }
  }
  // Last, so that they are in front of the books. The one under the pointer is in front of the other.
  for (const tag of tags.toSorted((a, b) => (a.book.skill === hovered) - (b.book.skill === hovered))) {
    drawTag(frame, area, tag, { ...options, hue: tag.hue });
  }
  if (scrolls) drawScrollbar(frame, area, { offset: first, total: lines.length, page: fits }, theme.muted);
  return drawn;
}

/** What the marks mean, as pieces of one line. Only those that are on the shelves now. */
export function describeMarks({ look, skills, picked, updates, theme }) {
  const has = (test) => skills.some(test);
  const isInstalled = (skill) => Boolean(skill.installStateLabel);
  const isChanged = (skill) => isInstalled(skill) && updates?.get(skill.name) === 'changed';
  const level = (index) => has((skill) => trustOf(skill) === index);
  const heights = look.height === 1 ? ['█', '█', '▄'] : ['▇', '▅', '▃'];
  const names = ['verified', 'reviewed', 'listed'];
  return [
    ...names.flatMap((name, index) =>
      level(index) ? [{ glyph: heights[index], name, style: theme.muted }] : [],
    ),
    ...(has(({ featured }) => featured) ? [{ glyph: '▘', name: 'featured', style: theme.featured }] : []),
    ...(has(isInstalled) ? [{ glyph: '▀', name: 'installed', style: theme.installed }] : []),
    ...(has(isChanged) ? [{ glyph: '↑', name: 'changed', style: theme.changed }] : []),
    ...(picked?.size ? [{ glyph: '●', name: 'picked', style: theme.picked }] : []),
  ];
}

/** Whether the books are still being put on the shelves, `time` milliseconds after the start. */
export const isOpening = (time) => time < OPENING_MS;
