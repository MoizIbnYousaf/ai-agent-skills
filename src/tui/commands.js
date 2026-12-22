import { getInstallCommand, getInstallCommandForAgent } from '../catalog/install-commands.js';
import { editDialog, installDialog, libraryDialog, setDialog } from './dialogs.js';
import { getHelp } from './keys.js';
import { ALL, getSets, getShelves } from './rows.js';

const LOAD_DELAY_MS = 200;

/** Everything a key or a click can do, by the names in keys.js. */
export function createCommands(app) {
  const { state } = app;

  const scrollCard = (step) => {
    state.cardOffset = Math.max(0, Math.min(state.cardOffset + step, app.layout.cardLast));
  };
  const move = (step) => (state.mode === 'skill' ? scrollCard(step) : app.select(state.selected + step));

  function openList(change) {
    app.filter(change);
    state.mode = 'list';
    app.loadFile(LOAD_DELAY_MS);
  }

  function openShelf(shelf) {
    const hasLit = shelf.books.some(app.isLit);
    openList({ shelf: shelf.id, ...(hasLit ? {} : { set: ALL, query: '' }) });
  }

  /** Read a book. The list next to it is the search or the set it was found in, or else its shelf. */
  function openBook(book) {
    const isPlain = !app.isSearching() && state.set === ALL;
    app.filter({ shelf: isPlain ? book.workArea : ALL });
    app.select(app.rowsNow().skills.indexOf(book));
    state.mode = 'skill';
    app.loadFile(0);
  }

  function goHome() {
    const skill = app.currentSkill();
    app.filter({ shelf: ALL });
    app.select(Math.max(0, app.rowsNow().skills.indexOf(skill)));
    Object.assign(state, { mode: 'home', stop: 'books', book: skill });
  }

  /** On the bookcase, outside a search, these keys belong to the shelves. */
  const onShelves = () => state.mode === 'home' && !app.isSearching();

  const actions = {
    left: app.home.left,
    right: app.home.right,
    toList() {
      state.mode = 'list';
    },
    up() {
      if (state.mode === 'home' && !app.isSearching()) app.home.up();
      else if (state.mode === 'list' && state.selected === 0) actions.search();
      else move(-1);
    },
    down() {
      if (state.mode === 'home' && !app.isSearching()) app.home.down();
      else move(1);
    },
    pageUp: () => (onShelves() ? app.home.pageUp() : move(-app.layout.page)),
    pageDown: () => (onShelves() ? app.home.pageDown() : move(app.layout.page)),
    first: () => (onShelves() ? app.home.first() : move(-Infinity)),
    last: () => (onShelves() ? app.home.last() : move(Infinity)),
    open() {
      if (state.mode === 'home') return app.home.open();
      if (!app.currentSkill()) return undefined;
      state.mode = 'skill';
      app.loadFile(0);
      return undefined;
    },
    search() {
      if (state.mode !== 'home') state.mode = 'search';
    },
    nextShelf: () => goToShelf(1),
    previousShelf: () => goToShelf(-1),
    pickSet() {
      app.show(
        setDialog(getSets(app.catalog), state.set, (set) => {
          app.filter({ set });
          if (state.mode === 'skill') state.mode = 'list';
        }),
      );
    },
    install() {
      const skill = app.currentSkill();
      if (skill) app.show(installDialog(app.library, { name: skill.name, args: [skill.name] }));
    },
    installSet() {
      const { id, title: name, skills } = app.currentSet();
      const count = `${skills.length} skills in ${name}`;
      app.show(installDialog(app.library, { name: `the ${count}`, args: ['--collection', id] }));
    },
    update() {
      const { name, installedGlobally, installedInProject } = app.currentSkill();
      const scopes = [installedGlobally && '--global', installedInProject && '--project'].filter(Boolean);
      const args = ['sync', name, scopes.length === 2 ? '--all' : scopes[0]];
      if (app.updating.has(name)) return;
      app.updating.add(name);
      app.runAndRefresh(`Updating ${name}`, args, `Updated ${name}`).finally(() => app.updating.delete(name));
    },
    openSource: () => app.services.openUrl(app.currentSkill().sourceUrl),
    copyCommand() {
      const skill = app.currentSkill();
      if (!skill) return;
      const command = app.agent
        ? getInstallCommandForAgent(skill, app.agent)
        : getInstallCommand(skill, app.scope);
      app.frameNow.copy(command);
      app.say('ok', `Copied: ${command}`);
    },
    edit: () => app.show(editDialog(app.library, app.currentSkill())),
    libraryMenu: () => app.show(libraryDialog(app.library)),
    back() {
      if (app.putShelfBack()) return;
      const isEmpty = app.catalog.skills.length === 0;
      if (state.mode === 'skill' && app.stepBack()) return;
      if (state.mode === 'skill') state.mode = 'list';
      else if (state.mode === 'list' && !isEmpty) goHome();
      else if (state.query) app.filter({ query: '' });
      else if (state.mode === 'search') state.mode = 'list';
      else if (state.set !== ALL) Object.assign(state, { set: ALL, stop: 'books' });
      else if (state.stop !== 'books') state.stop = 'books';
      else app.services.close();
    },
    help() {
      state.help = getHelp(state.mode, app.context());
    },
    quit: () => app.services.close(),
  };

  function goToShelf(step) {
    if (state.mode !== 'home')
      return app.filter({ shelf: app.cycle(getShelves(app.catalog), state.shelf, step) });
    // The arrows and tab walk along the shelves, so a search has to make way.
    if (state.query) app.filter({ query: '' });
    return app.moveShelf(step);
  }

  return { scrollCard, openList, openShelf, openBook, goHome, actions };
}
