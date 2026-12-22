import { paint, text, truncate, widthOf } from '../../../vendor/tui/index.js';
import { trustOf } from '../bookcase.js';
import { between } from '../motion.js';
import { rightOf } from './draw.js';

const EIGHTHS = ' ▁▂▃▄▅▆▇█';
/** The rows of the shelf that are not books: its name, the names of its branches, and the board. */
const FRAME_ROWS = 3;

/** The first word that all these names share, with its hyphen, or nothing. */
export function sharedWord(names) {
  const [word] = names[0].split('-');
  const start = `${word}-`;
  return names.length > 2 && names.every((name) => name.startsWith(start)) ? start : '';
}

/**
 * The branches on a page, with where each stands and what is written above it. When names are too long for
 * their spines and all start with the same word, that word moves to the sign, so that the rest can be read.
 */
function getSigns(shelf, books, rows, room) {
  const titles = new Map(shelf.branches.map((branch) => [branch.id, branch.title]));
  const groups = [...Map.groupBy(books, ({ skill }) => skill.branch)];
  return groups.map(([id, members], index) => {
    const { x } = members[0];
    const next = groups[index + 1]?.[1][0].x ?? room + 1;
    const columns = next - x - 1;
    const title = titles.get(id) ?? '';
    const names = members.map(({ skill }) => skill.name);
    const word = names.some((name) => name.length > rows) ? sharedWord(names) : '';
    const fits = word && widthOf(title) + widthOf(word) + 4 <= columns;
    return { id, x, columns, title, word: fits ? word : '' };
  });
}

/** A spine with its name written down it. `word` is the start of the name that the sign above already has. */
function drawSpine(frame, box, skill, look) {
  const { x, y, columns, rows } = box;
  const { style, marks, isWide, theme, edge, word } = look;
  const { bg } = style;
  // With the terminal's own colors the cloth is inverted text, and its color is still `fg`.
  const cloth = bg ? { fg: bg, ...theme.case } : { ...style, inverse: false };
  for (let row = 0; row < rows; row++) {
    text(frame, x, y + row, ' '.repeat(isWide ? columns : columns - 1), style);
    if (!isWide) text(frame, x + columns - 1, y + row, '▌', cloth);
  }
  if (edge > 0) {
    const top = isWide ? EIGHTHS[edge].repeat(columns) : `${EIGHTHS[4].repeat(columns - 1)}▖`;
    text(frame, x, y - 1, top, cloth);
  }
  if (columns < 3) return;

  const seal = (row, glyph, color) => {
    const sealed = theme.seal(color);
    text(frame, x, row, ` ${glyph}${isWide ? ' ' : ''}`, sealed);
    if (!isWide)
      text(frame, x + 2, row, '▌', bg ? { fg: sealed.bg, ...theme.case } : { ...sealed, inverse: false });
  };
  if (skill.featured) seal(y, '★', theme.featured);
  marks.forEach((mark, index) => seal(y + rows - 1 - index, mark.glyph, mark.style));

  const top = y + (skill.featured ? 1 : 0);
  const room = rows - (skill.featured ? 1 : 0) - marks.length;
  if (room < 1) return;
  const letters = Array.from(skill.name.slice(word.length));
  const shown = letters.length > room ? [...letters.slice(0, room - 1), '⋮'] : letters;
  shown.forEach((letter, row) => text(frame, x + 1, top + row, letter, style));
}

function drawTop(frame, rect, { shelf, page, pages, theme, isLit, isFiltered, putBack, turnTo, hits }) {
  const style = { ...theme.inCase.hue(shelf.hue), bold: true };
  const lit = shelf.books.filter(isLit).length;
  const total = shelf.books.length;
  const count = isFiltered ? `${lit} of ${total}` : String(total);
  const close = ' esc put back ';
  const closeAt = rightOf(rect) - widthOf(close);
  const room = rect.columns - widthOf(close) - widthOf(count) - 2 - (pages.length > 1 ? 14 : 0);
  const end = text(frame, rect.x, rect.y, truncate(shelf.title, room), style);
  const next = text(frame, end + 1, rect.y, count, theme.inCase.muted);
  text(frame, closeAt, rect.y, close, theme.inCase.accent);
  hits.push({ x: closeAt, y: rect.y, columns: widthOf(close), rows: 1, run: putBack });
  if (pages.length < 2) return;

  const label = `${page + 1} of ${pages.length}`;
  const at = closeAt - widthOf(label) - 8;
  if (at <= next) return;
  const arrow = (x, glyph, to) => {
    const target = pages[to]?.books[0].skill;
    text(frame, x, rect.y, ` ${glyph} `, target ? theme.inCase.accent : theme.inCase.line);
    if (target) hits.push({ x, y: rect.y, columns: 3, rows: 1, run: () => turnTo(pages[to]) });
  };
  arrow(at, '‹', page - 1);
  text(frame, at + 3, rect.y, label, theme.inCase.muted);
  arrow(at + 3 + widthOf(label), '›', page + 1);
}

function drawSigns(frame, area, y, signs, theme) {
  for (const { x, columns, title, word } of signs) {
    const end = text(frame, area.x + x, y, truncate(title, columns), theme.inCase.muted);
    if (word) text(frame, end + 1, y, `${word}…`, theme.inCase.faint);
  }
}

/**
 * One shelf, pulled out over the bookcase: its books are wide enough to write their names on them.
 * `amount` is how far it is out, from 0 to 1, and `from` is where the bookcase drew its shelf and books.
 */
export function drawShelfOut(frame, rect, options) {
  const { amount, from, shelf, pages, selected, hovered, theme, hits, isLit, riseOf, step } = options;
  const isOut = amount === 1;
  const page = Math.max(
    0,
    pages.findIndex(({ books }) => books.some(({ skill }) => skill === selected)),
  );
  const start = from?.shelves.get(shelf.id) ?? { y: rect.y + Math.floor(rect.rows / 2), rows: 1 };
  const y = Math.round(between(start.y, rect.y, amount));
  const bottom = Math.round(between(start.y + start.rows, rect.y + rect.rows, amount));
  const box = { ...rect, y, rows: bottom - y };
  const area = { ...rect, x: rect.x + 1, columns: rect.columns - 2 };

  paint(frame, box, theme.case);
  text(frame, box.x, bottom - 1, '▔'.repeat(box.columns), theme.board);
  if (isOut) {
    hits.push({ ...box, wheel: step });
    drawTop(frame, { ...area, y, rows: 1 }, { ...options, page });
  }

  const highest = rect.rows - FRAME_ROWS - 1;
  const less = highest >= 12 ? 1 : 0.5;
  const signs = getSigns(shelf, pages[page].books, highest - 2, area.columns);
  if (isOut) drawSigns(frame, area, y + 1, signs, theme);
  for (const { skill, x, columns, shade } of pages[page].books) {
    const isOn = skill === selected;
    const isOver = skill === hovered;
    const lit = isLit(skill);
    const rise = isOut ? riseOf(skill) : 0;
    const isWide = isOn || isOver || rise > 0.05;
    // Counted in eighths of a row, as the glyphs at the top of a spine are.
    const eighths = Math.round((highest - trustOf(skill) * less - (lit ? 0 : 2) + rise) * 8);
    const rows = Math.floor(eighths / 8);
    const was = from?.books.get(skill) ?? { x: area.x + x, y: start.y, columns: 1, rows: 1 };
    const height = Math.max(1, Math.min(box.rows - 1, Math.round(between(was.rows, rows, amount))));
    const spot = {
      x: Math.round(between(was.x, area.x + x, amount)),
      y: bottom - 1 - height,
      columns: Math.max(1, Math.round(between(was.columns, columns, amount))),
      rows: height,
    };
    const style = theme.title(shelf.hue, shade, { isLit: lit, isOn, isOver });
    const marks = options.marksOf(skill);
    const { word } = signs.find(({ id }) => id === skill.branch);
    drawSpine(frame, spot, skill, { style, marks, isWide, theme, edge: isOut ? eighths % 8 : 0, word });
    if (isOut) {
      const top = rect.y + 2;
      const run = () => options.chooseBook(skill);
      hits.push({
        ...spot,
        y: top,
        rows: bottom - 1 - top,
        hover: skill,
        run,
        menu: options.menuOf(skill),
        wheel: step,
      });
    }
  }
}
