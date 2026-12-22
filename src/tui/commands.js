import { getInstallCommand, getInstallCommandForAgent } from '../catalog/install-commands.js';
import { editDialog, installDialog, libraryDialog, setDialog } from './dialogs.js';
import { MOUSE_HELP, getHelp } from './keys.js';
import { ALL, getSets, getShelves } from './rows.js';

const SCOPE_NAMES = { '--global': 'for every project', '--project': 'for this project' };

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

  /** Open a skill that is on the list. */
  function readSkill(skill) {
    app.select(app.rowsNow().skills.indexOf(skill));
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
    /** On the list and the bookcase the skills that were chosen go first. */
    install(skill) {
      if (!skill && state.picked.size > 0) app.installPicked();
      else actions.installOne(skill);
    },
    installOne(skill = app.currentSkill()) {
      if (skill) app.show(installDialog(app.library, { name: skill.name, args: [skill.name] }));
    },
    installSet() {
      const { id, title: name, skills } = app.currentSet();
      const count = `${skills.length} skills in ${name}`;
      app.show(installDialog(app.library, { name: `the ${count}`, args: ['--collection', id] }));
    },
    /** Every copy that this tool installed is replaced, with one command for each place. */
    async update(skill = app.currentSkill()) {
      const { name, installedGlobally, installedInProject } = skill;
      if (app.updating.has(name)) return;
      const copies = app.services.findCopies?.(name) ?? [];
      const isOwn = (scope) => !copies.some((copy) => copy.args[0] === scope && !copy.isManaged);
      const scopes = [installedGlobally && '--global', installedInProject && '--project'].filter(Boolean);
      const own = scopes.filter(isOwn);
      if (own.length === 0) {
        app.say('bad', `This tool did not install ${name}, so it leaves that copy alone.`);
        return;
      }
      app.updating.add(name);
      for (const scope of own) {
        const done = `Updated ${name}${own.length > 1 ? ` ${SCOPE_NAMES[scope]}` : ''}`;
        const isDone = await app.runAndRefresh(`Updating ${name}`, ['sync', name, scope], done);
        if (!isDone) break;
        if (scope === own.at(-1)) app.markCurrent([name]);
      }
      app.updating.delete(name);
      app.redraw();
    },
    updateAll: () => app.updateAll(),
    uninstall: (skill = app.currentSkill()) => app.uninstall(skill),
    undo: () => app.undo(),
    retry() {
      const { retry } = state;
      state.retry = null;
      state.status = null;
      retry?.();
    },
    cancelJob() {
      if (state.job?.canCancel) app.cancel();
      else app.stopCheck();
    },
    pick: () => app.togglePick(),
    pickAll: () => app.pickAll(),
    pickUp: () => app.extendPick(-1),
    pickDown: () => app.extendPick(1),
    menu: () => app.openMenu(),
    more: () => app.openMore(),
    numbers: () => app.openNumbers(),
    showInstalled: () => app.showInstalled(),
    openSource: (skill = app.currentSkill()) => app.services.openUrl(skill.sourceUrl),
    async copyCommand(skill = app.currentSkill()) {
      if (!skill) return;
      const command = app.agent
        ? getInstallCommandForAgent(skill, app.agent)
        : getInstallCommand(skill, app.scope);
      // The terminal is asked too, for a clipboard that is not on this machine. It does not answer.
      app.frameNow.copy(command);
      if (await app.services.copyText?.(command)) app.say('ok', `Copied: ${command}`);
      else {
        app.showNext({
          title: 'The install command',
          note: `${command}\n\nMost terminals have copied it by now. If yours did not, select it with the mouse while you hold shift, or option in Terminal.app and iTerm2.`,
          items: [{ label: 'Close' }],
        });
      }
      app.redraw();
    },
    edit: (skill = app.currentSkill()) => app.show(editDialog(app.library, skill)),
    libraryMenu: () => app.show(libraryDialog(app.library)),
    back() {
      if (app.putShelfBack()) return;
      const isEmpty = app.catalog.skills.length === 0;
      if (state.mode === 'skill' && app.stepBack()) return;
      if (state.mode === 'skill') state.mode = 'list';
      else if (state.mode === 'list' && state.picked.size > 0) app.clearPicks();
      else if (state.mode === 'list' && !isEmpty) goHome();
      else if (state.query) app.filter({ query: '' });
      else if (state.mode === 'search') state.mode = 'list';
      else if (state.picked.size > 0) app.clearPicks();
      else if (state.set !== ALL) Object.assign(state, { set: ALL, stop: 'books' });
      else if (state.stop !== 'books') state.stop = 'books';
      else actions.quit();
    },
    help() {
      state.help = { rows: getHelp(state.mode, app.context()), mouse: MOUSE_HELP };
    },
    /** Leaving while something runs is a question. Asked twice, it cancels. */
    quit() {
      const leave = () => {
        app.stopCheck();
        app.services.close();
      };
      const cancelAndLeave = () => {
        app.cancelAll();
        leave();
      };
      if ((!state.job && state.queued === 0) || app.isTooSmall) return leave();
      if (state.dialog?.isLeaving) return cancelAndLeave();
      const label = state.job?.label || 'Something';
      return app.show({
        title: 'Leave now?',
        note: `This is not finished: ${label}.`,
        isLeaving: true,
        items: [
          { label: 'Stay here' },
          { label: 'Leave when it is done', note: 'It finishes in the terminal', choose: leave },
          {
            label: 'Cancel it and leave',
            note: 'Nothing half-done stays behind',
            choose: cancelAndLeave,
          },
        ],
      });
    },
  };

  function goToShelf(step) {
    if (state.mode !== 'home')
      return app.filter({ shelf: app.cycle(getShelves(app.catalog), state.shelf, step) });
    // The arrows and tab walk along the shelves, so a search has to make way.
    if (state.query) app.filter({ query: '' });
    return app.moveShelf(step);
  }

  return { scrollCard, openList, openShelf, openBook, readSkill, goHome, actions };
}
