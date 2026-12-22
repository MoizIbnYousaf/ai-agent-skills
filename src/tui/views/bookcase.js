import { paint, text, truncate, widthOf } from '../../../vendor/tui/index.js';
import { hashOf } from '../bookcase.js';
import { drawRight, drawScrollbar, rightOf } from './draw.js';

const OPENING_MS = 520;
const RISE_MS = 90;

/**
 * The looks of the bookcase, best first: how high a book is, and whether there is a board under every line,
 * under each shelf, or none. With the last one the bookcase scrolls when it does not fit.
 */
export const LOOKS = [
  { height: 5, boards: 'all' },
  { height: 4, boards: 'all' },
  { height: 3, boards: 'all' },
  { height: 2, boards: 'all' },
  { height: 1, boards: 'all' },
  { height: 1, boards: 'shelves' },
  { height: 1, boards: 'none' },
];

/** The rows a look takes for these lines. */
const hasBoard = (look, line) => look.boards === 'all' || (look.boards === 'shelves' && line.isLast);

export const rowsOf = (look, lines) =>
  lines.length * look.height + lines.filter((line) => hasBoard(look, line)).length;

/** The room for the names of the shelves, left of the books. */
export function labelColumns(shelves, columns) {
  const longest = Math.max(...shelves.map((shelf) => widthOf(shelf.title)));
  return Math.min(longest + 3, columns < 60 ? 13 : 20);
}

/** The top cell of a book: books of one shelf are not all the same height. */
function topOf(skill, height) {
  const size = hashOf(skill.name) % 5;
  if (height === 1) return size === 0 ? '▖' : '▌';
  return ['▖', '▌', '▖', ' ', '▌'][size];
}

/** A book of `columns` cells with a gap at its right edge. */
const spineOf = (edge, columns) => {
  const solid = { '▌': '█', '▖': '▄', ' ': ' ' }[edge];
  return solid.repeat(columns - 1) + edge;
};

/** How much of a book is on its shelf yet, from 0 to 1. */
function getRise(time, x, columns) {
  if (time === null) return 1;
  const start = (x / Math.max(1, columns)) * (OPENING_MS - RISE_MS);
  return Math.max(0, Math.min(1, (time - start) / RISE_MS));
}

function drawBook(frame, book, area, y, look, options) {
  const { theme, isLit, selected, hue, time } = options;
  const { skill, columns } = book;
  const x = area.x + book.x;
  const isSelected = skill === selected;
  const back = theme.case;
  const lit = isLit(skill);
  const rise = getRise(time, book.x, area.columns);
  const missing = Math.round((1 - rise) * look.height);
  const cloth = theme.spine(hue, hashOf(skill.name) >>> 4);
  const isMarked = skill.installStateLabel && look.boards !== 'all';
  const spine = lit ? (isMarked ? theme.installed : cloth) : theme.spineOff(hue);

  for (let row = missing; row < look.height; row++) {
    const isTop = row === 0;
    // The chosen book stands out of the row: full height and without a gap.
    const edge = isSelected || !isTop ? '▌' : topOf(skill, look.height);
    const style = isSelected ? theme.spineOn : spine;
    text(frame, x, y + row, spineOf(edge, columns), { ...style, ...back }, area);
  }
}

function drawLabel(frame, rect, y, line, look, { theme, isLit, isFiltered, shelfOn }) {
  const { shelf } = line;
  const lit = shelf.books.filter(isLit).length;
  const isOn = shelfOn === shelf.id;
  const base = lit === 0 ? theme.faint : { ...theme.hue(shelf.hue), bold: true };
  const room = { ...rect, columns: rect.columns - 2 };
  const count = isFiltered ? `${lit} of ${shelf.books.length}` : String(shelf.books.length);

  if (look.height === 1) {
    const number = isFiltered ? String(lit) : count;
    const name = truncate(shelf.title, room.columns);
    const end = text(frame, rect.x, y, name, isOn ? { ...base, inverse: true } : base, room);
    if (rightOf(room) - end > widthOf(number)) drawRight(frame, room, y, number, theme.faint);
    return;
  }
  const top = y + look.height - 2;
  text(
    frame,
    rect.x,
    top,
    truncate(shelf.title, room.columns),
    isOn ? { ...base, inverse: true } : base,
    room,
  );
  text(frame, rect.x, top + 1, count, lit === 0 ? theme.faint : theme.muted, room);
}

/** The board under a line of books. It is lit under the chosen book and under those that are installed. */
function drawBoard(frame, area, y, line, look, { theme, isLit, selected }) {
  text(frame, area.x - 1, y, '▔'.repeat(area.columns + 2), theme.board);
  for (const { skill, x, columns } of line.books) {
    if (!isLit(skill)) continue;
    const isMarked = skill.installStateLabel && look.boards === 'all';
    const style = skill === selected ? theme.spineOn : isMarked ? theme.installed : null;
    if (style) text(frame, area.x + x, y, '▔'.repeat(columns), { ...theme.board, ...style });
  }
}

/**
 * The library as a bookcase: the name of each shelf, and a spine for each of its skills. `isLit` says which
 * books are bright, `selected` is the chosen one and `shelfOn` the chosen shelf.
 */
export function drawBookcase(frame, rect, options) {
  const { lines, look, labels, theme, selected, shelfOn, hits, chooseBook, chooseShelf } = options;
  const area = { ...rect, x: rect.x + labels, columns: rect.columns - labels - 1 };

  const scrolls = rowsOf(look, lines) > rect.rows;
  const at = lines.findIndex((line) =>
    shelfOn ? line.shelf.id === shelfOn : line.books.some(({ skill }) => skill === selected),
  );
  const fits = Math.floor(rect.rows / look.height);
  const top = scrolls ? Math.max(0, Math.min(at - Math.floor(fits / 2), lines.length - fits)) : 0;

  let y = rect.y;
  for (const [index, line] of lines.slice(top).entries()) {
    if (y + look.height > rect.y + rect.rows) break;
    const { shelf } = line;
    const label = { ...rect, columns: labels };
    if (line.isFirst || index === 0) {
      drawLabel(frame, label, y, line, look, options);
    }
    hits.push({ ...label, y, columns: labels - 1, rows: look.height, run: () => chooseShelf(shelf) });
    paint(frame, { ...area, x: area.x - 1, y, columns: area.columns + 2, rows: look.height }, theme.case);
    for (const book of line.books) {
      drawBook(frame, book, area, y, look, { ...options, hue: shelf.hue });
      hits.push({
        x: area.x + book.x,
        y,
        columns: book.columns,
        rows: look.height,
        run: () => chooseBook(book.skill),
      });
    }
    y += look.height;
    if (hasBoard(look, line)) {
      drawBoard(frame, area, y, line, look, options);
      y += 1;
    }
  }
  if (scrolls) drawScrollbar(frame, area, { offset: top, total: lines.length, page: fits }, theme.muted);
}

/** Whether the books are still being put on the shelves, `time` milliseconds after the start. */
export const isOpening = (time) => time < OPENING_MS;
