import { arrangePages, findBook, findEnd } from './bookcase.js';
import { ALL, getSets } from './rows.js';

/** What the arrows and Enter do on the bookcase. */
export function createHomeActions(app) {
  const { state } = app;

  /** Whether the shelf of the chosen book is pulled out, so that the names on it can be read. */
  state.isShelfOut = false;
  /** The first visit starts at a skill that is worth a look. */
  state.book = app.catalog.skills.find(({ featured }) => featured) || null;

  // The bookcase. While a search is on, the arrows go through its results instead.

  const moveTo = (book) => {
    if (book) state.book = book;
    return Boolean(book);
  };

  /** The lines that the arrows walk along: those of the bookcase, or the pages of the shelf that is out. */
  const linesNow = () => (shelfOut() ? arrangePages(shelfOut(), app.layout.pageColumns) : app.layout.lines);

  const moveBook = (direction) => moveTo(findBook(linesNow(), app.currentBook(), direction, app.isLit));
  const moveToEnd = (isAtEnd) => moveTo(findEnd(linesNow(), app.currentBook(), isAtEnd, app.isLit));

  function moveShelf(step) {
    state.hover = null;
    const shelves = app.bookshelves;
    const index = shelves.indexOf(app.currentShelf());
    const at = (offset) =>
      shelves[(index + step * offset + shelves.length * shelves.length) % shelves.length];
    if (shelfOut()) {
      // One without a lit book has nothing to choose, so the next one comes out.
      const next = shelves.map((_, offset) => at(offset + 1)).find((shelf) => shelf.books.some(app.isLit));
      moveTo(next?.books.find(app.isLit));
      return;
    }
    const shelf = at(1);
    state.stop = 'shelf';
    state.shelfOn = shelf.id;
    moveTo(shelf.books.find(app.isLit));
  }

  /** The arrows stop at the first and the last shelf. */
  function stepShelf(step) {
    const end = step < 0 ? app.bookshelves[0] : app.bookshelves.at(-1);
    if (app.currentShelf() === end) return false;
    moveShelf(step);
    return true;
  }

  function movePage(step) {
    const lines = linesNow();
    const size = shelfOut() ? 1 : app.layout.linesInView;
    const line = lines.findIndex(({ books }) => books.some(({ skill }) => skill === app.currentBook()));
    const isAlone = shelfOut() && lines.length === 1;
    const to = Math.max(0, Math.min(line + step * size, lines.length - 1));
    if (isAlone || to === line) return moveToEnd(step > 0);
    const ahead = step > 0 ? lines.slice(to) : lines.slice(0, to + 1).reverse();
    return moveTo(ahead.flatMap(({ books }) => books.map(({ skill }) => skill)).find(app.isLit));
  }

  function moveSet(step) {
    app.filter({ set: app.cycle(getSets(app.catalog), state.set, step) });
  }

  // A shelf that is pulled out

  /** The shelf that is out. A search looks on every shelf, so it is out of the way until that is cleared. */
  function shelfOut() {
    if (!state.isShelfOut || !app.layout.canPull || app.isSearching() || state.mode !== 'home') return null;
    return app.currentShelf() || null;
  }

  /** Pull a shelf out. In a short window there is no room for names on books, so its list opens. */
  function pullShelf(shelf) {
    if (!app.layout.canPull) return app.openShelf(shelf);
    if (!shelf.books.some(app.isLit)) app.filter({ query: '', set: ALL });
    else if (state.query) app.filter({ query: '' });
    const book = app.currentBook();
    state.book = shelf.books.includes(book) ? book : shelf.books.find(app.isLit);
    Object.assign(state, { isShelfOut: true, stop: 'books', hover: null });
    return undefined;
  }

  function putShelfBack() {
    if (!shelfOut()) return false;
    Object.assign(state, { isShelfOut: false, stop: 'books', hover: null });
    return true;
  }

  const home = {
    left() {
      if (state.stop === 'sets') return moveSet(-1);
      if (state.stop === 'shelf') return undefined;
      const shelf = app.currentShelf();
      const isFirst = shelf?.books.find(app.isLit) === app.currentBook();
      if (isFirst && !shelfOut()) Object.assign(state, { stop: 'shelf', shelfOn: shelf?.id });
      else moveBook('left');
      return undefined;
    },
    right() {
      if (state.stop === 'sets') moveSet(1);
      else if (state.stop === 'books') moveBook('right');
      else {
        moveTo(app.currentShelf().books.find(app.isLit));
        state.stop = 'books';
      }
    },
    up() {
      if (state.stop === 'sets') state.stop = 'books';
      else if (state.stop === 'books' && !shelfOut()) moveBook('up');
      else stepShelf(-1);
    },
    down() {
      const canReachSets = app.layout.hasSetRow;
      if (shelfOut()) stepShelf(1);
      else if (state.stop === 'books') {
        if (!moveBook('down') && canReachSets) state.stop = 'sets';
      } else if (state.stop === 'shelf' && !stepShelf(1) && canReachSets) state.stop = 'sets';
    },
    first() {
      state.stop = 'books';
      moveToEnd(false);
    },
    last() {
      state.stop = 'books';
      moveToEnd(true);
    },
    pageUp() {
      state.stop = 'books';
      movePage(-1);
    },
    pageDown() {
      state.stop = 'books';
      movePage(1);
    },
    open() {
      if (state.stop === 'sets' && state.set === ALL) return app.actions.pickSet();
      if (state.stop === 'sets') return app.openList({});
      if (state.stop === 'shelf') return pullShelf(app.currentShelf());
      const book = app.currentSkill();
      if (book) app.openBook(book);
      return undefined;
    },
  };

  // The pointer may still rest on a book. After a key, what the keys chose is what shows.
  for (const [name, action] of Object.entries(home)) {
    home[name] = () => {
      state.hover = null;
      return action();
    };
  }

  return { home, moveShelf, shelfOut, pullShelf, putShelfBack };
}
