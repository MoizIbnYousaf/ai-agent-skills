import { split, widthOf } from '../../../vendor/tui/index.js';
import { arrangeBooks } from '../bookcase.js';
import { ALL, getSets } from '../rows.js';
import { isOpening, labelColumns } from '../views/bookcase.js';
import { drawHome, planHome } from '../views/home.js';
import { toWordmark } from '../views/wordmark.js';

/** The bookcase. */
export function createScreensHome(app) {
  const { state } = app;

  function drawHomeScreen(frame, rect, theme) {
    const [main, footer] = split(rect, 'rows', [-1, 1]);
    const sets = getSets(app.catalog);
    const labels = labelColumns(app.bookshelves, rect.columns);
    const lines = arrangeBooks(app.bookshelves, rect.columns - labels - 1);
    const wordmark = toWordmark(app.title);
    const hasWordmark = Boolean(wordmark) && widthOf(wordmark[0]) + 24 <= rect.columns;
    const layoutOfHome = planHome(main.rows, { lines, hasSets: sets.length > 0, hasWordmark });
    app.layout = { ...app.layout, card: null, page: layoutOfHome.plan.preview, lines };
    app.layout.hasSetRow = layoutOfHome.plan.sets > 0;

    const { lit, skills } = app.rowsNow();
    const installed = app.catalog.skills.filter((skill) => skill.installStateLabel).length;
    const total = app.catalog.skills.length;
    const time = app.isMoving && isOpening(frame.time) ? frame.time : null;
    if (time === null) app.isMoving = false;
    else frame.animate();

    drawHome(frame, main, {
      home: layoutOfHome,
      title: app.title,
      wordmark: hasWordmark ? wordmark : null,
      facts: {
        count: lit.size === total ? `${total} skills` : `${lit.size} of ${total} skills`,
        // In the color that marks these books on the shelves.
        installed: installed > 0 ? `${installed} installed` : '',
      },
      shelves: app.bookshelves,
      lines,
      labels,
      time,
      isLit: app.isLit,
      isFiltered: lit.size !== total,
      selected: app.currentSkill(),
      stop: state.stop,
      shelf: app.currentShelf(),
      shelfOn: state.stop === 'shelf' ? state.shelfOn : null,
      set: app.currentSet(),
      sets,
      activeSet: state.set,
      query: state.query,
      skills,
      theme,
      hueOf: app.hueOf,
      hits: app.hits,
      drawSearch: (part) => app.drawSearch(frame, part, theme),
      open: app.home.open,
      pickSet: app.actions.pickSet,
      chooseSet(set) {
        if (state.stop === 'sets' && state.set === set) return app.home.open();
        app.filter({ query: '', set });
        state.stop = 'sets';
        return undefined;
      },
      chooseShelf(shelf) {
        if (state.stop === 'shelf' && state.shelfOn === shelf.id) app.openShelf(shelf);
        else Object.assign(state, { stop: 'shelf', shelfOn: shelf.id, query: '' });
      },
      chooseBook(skill) {
        const isAgain = state.stop === 'books' && skill === app.currentSkill();
        if (isAgain) return app.openBook(skill);
        state.stop = 'books';
        state.book = skill;
        if (app.isSearching() && app.isLit(skill)) app.select(skills.indexOf(skill));
        else if (!app.isLit(skill)) app.filter({ query: '', set: ALL });
        return undefined;
      },
    });
    app.drawFooter(frame, footer, theme);
  }

  return { drawHomeScreen };
}
