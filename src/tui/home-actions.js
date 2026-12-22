import { findBook } from './bookcase.js';
import { ALL, getSets } from './rows.js';

/** What the arrows and Enter do on the bookcase. */
export function createHomeActions(app) {
  const { state } = app;

  // The bookcase. While a search is on, the arrows go through its results instead.

  function moveBook(direction) {
    const book = findBook(app.layout.lines, app.currentBook(), direction, app.isLit);
    if (book) state.book = book;
    return Boolean(book);
  }

  function moveShelf(step) {
    const index = app.bookshelves.findIndex((shelf) => shelf === app.currentShelf()) + step;
    const shelf = app.bookshelves[(index + app.bookshelves.length) % app.bookshelves.length];
    state.stop = 'shelf';
    state.shelfOn = shelf.id;
    state.book = shelf.books.find(app.isLit) || state.book;
  }

  function moveSet(step) {
    app.filter({ set: app.cycle(getSets(app.catalog), state.set, step) });
  }

  const home = {
    left() {
      if (state.stop === 'sets') return moveSet(-1);
      if (state.stop === 'shelf') return undefined;
      const shelf = app.currentShelf();
      const isFirst = shelf?.books.find(app.isLit) === app.currentBook();
      if (isFirst) Object.assign(state, { stop: 'shelf', shelfOn: shelf.id });
      else moveBook('left');
      return undefined;
    },
    right() {
      if (state.stop === 'sets') moveSet(1);
      else if (state.stop === 'books') moveBook('right');
      else {
        state.book = app.currentShelf().books.find(app.isLit) || state.book;
        state.stop = 'books';
      }
    },
    up() {
      if (state.stop === 'sets') state.stop = 'books';
      else if (state.stop === 'books') moveBook('up');
      else if (app.currentShelf() !== app.bookshelves[0]) moveShelf(-1);
    },
    down() {
      const canReachSets = app.layout.hasSetRow;
      if (state.stop === 'books') {
        if (!moveBook('down') && canReachSets) state.stop = 'sets';
      } else if (state.stop === 'shelf') {
        if (app.currentShelf() !== app.bookshelves.at(-1)) moveShelf(1);
        else if (canReachSets) state.stop = 'sets';
      }
    },
    open() {
      if (state.stop === 'sets' && state.set === ALL) return app.actions.pickSet();
      if (state.stop === 'sets') return app.openList({});
      if (state.stop === 'shelf') return app.openShelf(app.currentShelf());
      const book = app.currentSkill();
      if (book) app.openBook(book);
      return undefined;
    },
  };

  return { home, moveShelf };
}
