import { numbersDialog, removeCopyDialog } from './dialogs.js';
import { MOVES, getAllActions } from './keys.js';

/** Menus with everything that can be done: for one skill, and for the screen. */
export function createSkillMenu(app) {
  const { state } = app;

  /** Everything one skill can do, by a right click, a key or the end of the footer. */
  function openMenu(skill = app.currentSkill()) {
    if (!skill) return openMore();
    const { actions } = app;
    const isPicked = state.picked.has(skill.name);
    const count = state.picked.size;
    const isHome = state.mode === 'home';
    const items = [
      count > 0 && {
        label: `Install the ${count} chosen`,
        note: [...state.picked].join(', '),
        choose: app.installPicked,
      },
      state.mode !== 'skill' && {
        label: 'Read it',
        choose: () => (isHome ? app.openBook(skill) : app.readSkill(skill)),
      },
      skill.installStateLabel && {
        label: 'Update it',
        note: 'Replace the copy with the one at its source',
        choose: () => actions.update(skill),
      },
      {
        label: skill.installStateLabel ? 'Install elsewhere' : 'Install it',
        choose: () => actions.install(skill),
      },
      skill.installStateLabel && {
        label: 'Remove the installed copy',
        choose: () => actions.uninstall(skill),
      },
      {
        label: isPicked ? 'Take it out of the chosen ones' : 'Choose it',
        note: isPicked ? '' : 'To install several together',
        choose: () => app.togglePick(skill),
      },
      skill.sourceUrl && {
        label: 'Open the source',
        note: 'In your web browser',
        choose: () => actions.openSource(skill),
      },
      { label: 'Copy the install command', choose: () => actions.copyCommand(skill) },
      app.canEdit && {
        label: 'Edit the entry',
        note: 'Its shelf, why it is here, tags and trust',
        choose: () => actions.edit(skill),
      },
      { label: 'Everything else', note: 'Sets, numbers, help and more', choose: openMore },
    ];
    app.show({ title: skill.name, items: items.filter(Boolean) });
    return undefined;
  }

  /** Every action on this screen, with its keys. What moves around has its place on the screen itself. */
  function openMore() {
    const items = getAllActions(state.mode, app.context())
      .filter(({ action }) => !MOVES.has(action) && action !== 'more')
      .map(({ action, help, keys }) => ({ label: help, note: keys, choose: () => app.actions[action]() }));
    app.show({ title: 'Everything you can do here', items });
  }

  /** The numbers of the library, where every line leads to its skills. */
  function openNumbers() {
    app.show(numbersDialog(app.catalog, (change) => app.openList(change)));
  }

  /** Ask before a copy of a skill is deleted. */
  function uninstall(skill) {
    const copies = app.services.findCopies?.(skill.name) ?? [];
    if (copies.length === 0) {
      app.say('bad', `No copy of ${skill.name} was found.`);
      return;
    }
    app.show(removeCopyDialog(skill.name, copies, (copy) => removeCopy(skill.name, copy)));
  }

  async function removeCopy(name, copy) {
    const args = ['uninstall', name, ...copy.args];
    const isDone = await app.runAndRefresh(`Removing ${name}`, args, `Removed ${name} ${copy.from}`, name);
    if (!isDone) return;
    app.forget(name);
    state.undo = {
      label: `Putting ${name} back`,
      done: `${name} is back ${copy.done}`,
      args: ['install', ...copy.source, ...copy.args, '--no-deps'],
      name,
    };
    app.say('ok', `Removed ${name} ${copy.from}.`, { action: 'undo', key: 'z', label: 'undo' });
  }

  /** Install the removed copy again, in the same place. */
  function undo() {
    if (!state.undo) return;
    const { label, args, done, name } = state.undo;
    state.undo = null;
    app.runAndRefresh(label, args, done, name);
  }

  return { openMenu, openMore, openNumbers, uninstall, undo };
}
