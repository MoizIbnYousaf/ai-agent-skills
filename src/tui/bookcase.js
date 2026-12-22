/*
 * Where every book of the library stands. This file only measures: views/bookcase.js draws.
 * A shelf is a work area. A shelf that is too long for the screen goes on in the line below, so a book is
 * never left out, however large the library is.
 */

const THICKEST = 4;

/** A number that is always the same for a name. It varies the look of the books. */
export function hashOf(name) {
  let hash = 2166136261;
  for (const letter of name) hash = Math.imul(hash ^ letter.codePointAt(0), 16777619);
  return (hash ^ (hash >>> 13)) >>> 0;
}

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
function placeBooks(shelf, columns, thicknessOf) {
  const lines = [[]];
  let x = 0;
  const cells = shelf.books.reduce((sum, skill) => sum + thicknessOf(skill), 0);
  // The gaps between branches make way when that saves a line.
  const hasGaps = cells > columns || cells + shelf.branches.length - 1 <= columns;
  shelf.books.forEach((skill, index) => {
    const thickness = thicknessOf(skill);
    if (hasGaps && x > 0 && isNewBranch(shelf.books, index)) x += 1;
    if (x + thickness > columns && x > 0) {
      lines.push([]);
      x = 0;
    }
    lines.at(-1).push({ skill, x, columns: Math.min(thickness, columns) });
    x += thickness;
  });
  return lines.map((books, index) => ({
    shelf,
    books,
    isFirst: index === 0,
    isLast: index === lines.length - 1,
  }));
}

/**
 * Every line of the bookcase at a width. Books are as thick as the longest shelf allows, and some are a cell
 * thicker than others.
 */
export function arrangeBooks(shelves, columns) {
  const cellsPerBook = Math.min(
    THICKEST,
    ...shelves.map((shelf) => (columns - shelf.branches.length + 1) / shelf.books.length),
  );
  for (let size = cellsPerBook; size > 1; size -= 0.08) {
    const thin = Math.floor(size);
    const thicknessOf = (skill) => thin + (hashOf(skill.name) % 100 < (size - thin) * 100 ? 1 : 0);
    const lines = shelves.flatMap((shelf) => placeBooks(shelf, columns, thicknessOf));
    if (lines.length === shelves.length) return lines;
  }
  return shelves.flatMap((shelf) => placeBooks(shelf, columns, () => 1));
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
