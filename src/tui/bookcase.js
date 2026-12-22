import { widthOf } from '../../vendor/tui/index.js';

/*
 * Where every book of the library stands. This file only measures: views/bookcase.js draws.
 * A shelf is a work area. A shelf that is too long for the screen goes on in the line below, so a book is
 * never left out, however large the library is.
 */

const THICKEST = 4;
/** On a shelf that is pulled out a book is this wide: a letter, and the gap to the next one. */
const TITLED = 3;

const TRUST = ['verified', 'reviewed', 'listed'];

/** How far a skill was checked, 0 for the most. */
export const trustOf = (skill) => {
  const level = TRUST.indexOf(skill.trust);
  return level === -1 ? TRUST.length - 1 : level;
};

/** The shelves with books on them. Books of one branch stand together, as in the list of that shelf. */
export function getBookshelves(catalog) {
  const shelves = catalog.areas
    .map((area, hue) => ({ ...area, hue }))
    .filter((area) => area.skillCount > 0)
    .map(({ id, title, description, hue, branches }) => ({
      id,
      title,
      description,
      hue,
      branches,
      books: branches.flatMap((branch) => branch.skills),
    }));
  return shelves;
}

const isNewBranch = (books, index) => index > 0 && books[index].branch !== books[index - 1].branch;

/** Stand the books of one shelf next to each other, on as many lines as they need. */
function placeBooks(shelf, columns, thickness) {
  const lines = [[]];
  let x = 0;
  let branch = 0;
  const cells = shelf.books.length * thickness;
  // The gaps between branches make way when that saves a line.
  const hasGaps = cells > columns || cells + shelf.branches.length - 1 <= columns;
  shelf.books.forEach((skill, index) => {
    if (isNewBranch(shelf.books, index)) {
      branch += 1;
      if (hasGaps && x > 0) x += 1;
    }
    if (x + thickness > columns && x > 0) {
      lines.push([]);
      x = 0;
    }
    lines.at(-1).push({ skill, x, columns: Math.min(thickness, columns), shade: branch });
    x += thickness;
  });
  return lines.map((books, index) => ({
    shelf,
    books,
    isFirst: index === 0,
    isLast: index === lines.length - 1,
  }));
}

/** Every line of the bookcase at a width. All books are as thick as the longest shelf allows. */
export function arrangeBooks(shelves, columns) {
  const room = shelves.map((shelf) => (columns - shelf.branches.length + 1) / shelf.books.length);
  const thickness = Math.max(1, Math.floor(Math.min(THICKEST, ...room)));
  return shelves.flatMap((shelf) => placeBooks(shelf, columns, thickness));
}

/** Move the branches apart as far as their names need, when there is room for all of that. */
function spreadBranches(books, shelf, columns) {
  const groups = [...Map.groupBy(books, ({ skill }) => skill.branch)];
  const widths = groups.map(([id, members]) => {
    const { title = '' } = shelf.branches.find((branch) => branch.id === id) ?? {};
    return Math.max(members.length * TITLED + 1, widthOf(title) + 2);
  });
  if (widths.reduce((sum, width) => sum + width, 0) > columns) return books;
  return groups.flatMap(([, members], group) => {
    const start = widths.slice(0, group).reduce((sum, width) => sum + width, 0);
    return members.map((book, index) => ({ ...book, x: start + index * TITLED }));
  });
}

/** The pages of one shelf that is pulled out, with room for a name on every book. */
export function arrangePages(shelf, columns) {
  const pages = placeBooks(shelf, columns, TITLED);
  return pages.map((page) => ({ ...page, books: spreadBranches(page.books, shelf, columns) }));
}

const middleOf = ({ x, columns }) => x + columns / 2;

/** The book to go to from `from`, a step along the shelf or to another line. Only lit books count. */
export function findBook(lines, from, direction, isLit) {
  const lit = lines.map((line) => line.books.filter(({ skill }) => isLit(skill)));
  const row = lines.findIndex((line) => line.books.some(({ skill }) => skill === from));
  const all = lit.flat();
  if (row === -1) return all[0]?.skill;

  if (direction === 'left' || direction === 'right') {
    const every = lines.flatMap((line) => line.books);
    const at = every.findIndex(({ skill }) => skill === from);
    const ahead = direction === 'right' ? every.slice(at + 1) : every.slice(0, at).reverse();
    return ahead.find(({ skill }) => isLit(skill))?.skill;
  }

  const here = middleOf(lines[row].books.find(({ skill }) => skill === from));
  const rows = direction === 'down' ? lit.slice(row + 1) : lit.slice(0, row).reverse();
  const next = rows.find((books) => books.length > 0);
  return next?.toSorted((a, b) => Math.abs(middleOf(a) - here) - Math.abs(middleOf(b) - here))[0].skill;
}

/** The first or the last lit book on the shelf of `from`. */
export function findEnd(lines, from, isAtEnd, isLit) {
  const shelf = lines.find((line) => line.books.some(({ skill }) => skill === from))?.shelf;
  const lit = shelf?.books.filter(isLit) ?? [];
  return lit.at(isAtEnd ? -1 : 0);
}
