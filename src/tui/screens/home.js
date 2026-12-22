import { split, widthOf } from '../../../vendor/tui/index.js';
import { arrangeBooks, arrangePages } from '../bookcase.js';
import { createMovers, createPull, createRise, createStand, moveTo } from '../motion.js';
import { ALL, getSets } from '../rows.js';
import { isOpening, labelColumns, marksOf, spinnerAt } from '../views/bookcase.js';
import { drawHome, planHome } from '../views/home.js';
import { toWordmark } from '../views/wordmark.js';

/** In a shorter window there is no room for names on the books of a shelf. */
const SHELF_OUT_ROWS = 24;
/** How long a book takes to go up and down once while it is installed, in milliseconds. */
const PULSE_MS = 900;

/** The bookcase. */
export function createScreensHome(app) {
  const { state } = app;

  /** How far each book is pulled up, and how far it stands: 0 when a search leaves it out. By name. */
  const rises = createMovers(createRise, 0);
  const stands = createMovers(createStand, 1);
  const pull = createPull();
  const last = { lit: null, query: '', shelf: null, isFirst: true };

  /** The book under the pointer. The frame may show others there now, and then it is nothing. */
  function hoveredBook() {
    if (!app.layout.isHome || last.query !== state.query) state.hover = null;
    last.query = state.query;
    return state.hover?.name ? state.hover : null;
  }

  function moveBooks(frame, { lit, selected, hovered, busy }) {
    const canMove = app.motion && !last.isFirst;
    if (lit !== last.lit) {
      for (const skill of app.catalog.skills) stands.aim(skill.name, lit.has(skill) ? 1 : 0, canMove);
    }
    Object.assign(last, { lit, isFirst: false });

    const raised = new Set([selected?.name, hovered?.name]);
    for (const name of rises.keys()) if (!raised.has(name)) rises.aim(name, 0, canMove);
    for (const name of raised) if (name) rises.aim(name, 1, canMove);
    // Those that are being installed go up and down, and drop into place when that is done. The spinner in
    // the footer draws the frames.
    const wave = app.motion ? (1 - Math.cos((frame.time / PULSE_MS) * 2 * Math.PI)) / 2 : 0.5;
    for (const name of busy) rises.hold(name, wave);
  }

  /** The shelf that is out, or on its way, and how far. Null when all are in the bookcase. */
  function movePull(frame, rect) {
    const shelf = app.shelfOut();
    moveTo(pull, shelf ? 1 : 0, app.motion);
    const amount = pull.update(frame);
    last.shelf = shelf || (amount > 0 ? last.shelf : null);
    if (!last.shelf) return null;
    return {
      amount,
      shelf: last.shelf,
      pages: arrangePages(last.shelf, rect.columns - 2),
      putBack: app.putShelfBack,
      turnTo(page) {
        state.book = page.books.map(({ skill }) => skill).find(app.isLit) || state.book;
      },
      step: (by) => (by < 0 ? app.home.left() : app.home.right()),
    };
  }

  function drawHomeScreen(frame, rect, theme) {
    const [main, footer] = split(rect, 'rows', [-1, 1]);
    const sets = getSets(app.catalog);
    const labels = labelColumns(app.bookshelves, rect.columns);
    const lines = arrangeBooks(app.bookshelves, rect.columns - labels - 1);
    const wordmark = toWordmark(app.title);
    const hasWordmark = Boolean(wordmark) && widthOf(wordmark[0]) + 24 <= rect.columns;
    const { lit, skills } = app.rowsNow();
    const layoutOfHome = planHome(main.rows, {
      lines,
      hasSets: sets.length > 0,
      hasWordmark,
      results: app.isSearching() ? skills.length : 0,
    });

    const hovered = hoveredBook();
    app.layout = {
      ...app.layout,
      isHome: true,
      card: null,
      page: layoutOfHome.plan.preview,
      lines,
      hasSetRow: layoutOfHome.plan.sets > 0,
      canPull: rect.rows >= SHELF_OUT_ROWS,
      pageColumns: rect.columns - 2,
    };

    const installed = app.catalog.skills.filter((skill) => skill.installStateLabel).length;
    const total = app.catalog.skills.length;
    const time = app.isMoving && isOpening(frame.time) ? frame.time : null;
    if (time === null) app.isMoving = false;
    else frame.animate();

    const selected = app.currentSkill();
    const busy = new Set(state.job?.names);
    moveBooks(frame, { lit, selected: state.stop === 'books' ? selected : null, hovered, busy });
    const known = {
      picked: state.picked,
      updates: state.updates,
      busy,
      spinner: spinnerAt(frame.time, app.motion),
      theme,
    };

    const drawn = drawHome(frame, main, {
      home: layoutOfHome,
      title: app.title,
      wordmark: hasWordmark ? wordmark : null,
      facts: {
        count: lit.size === total ? `${total} skills` : `${lit.size} of ${total} skills`,
        // In the color that marks these books on the shelves.
        installed: installed > 0 ? `${installed} installed` : '',
        openNumbers: app.openNumbers,
        showInstalled: app.showInstalled,
      },
      shelves: app.bookshelves,
      lines,
      labels,
      time,
      out: movePull(frame, rect),
      isLit: app.isLit,
      isFiltered: lit.size !== total,
      selected,
      hovered,
      hover: state.hover,
      riseOf: (skill) => rises.at(skill.name, frame),
      standOf: (skill) => stands.at(skill.name, frame),
      marksOf: (skill) => marksOf(skill, known),
      picked: state.picked,
      updates: state.updates,
      pick: app.togglePick,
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
      menuOf: (skill) => () => app.openMenu?.(skill),
      chooseSet(set) {
        if (state.stop === 'sets' && state.set === set) return app.home.open();
        app.filter({ query: '', set });
        state.stop = 'sets';
        return undefined;
      },
      chooseShelf: app.pullShelf,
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
    if (drawn) app.layout.linesInView = drawn.linesInView;
    app.drawFooter(frame, footer, theme);
  }

  return { drawHomeScreen };
}
