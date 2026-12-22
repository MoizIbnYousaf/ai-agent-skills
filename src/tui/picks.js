import { createSelection } from '../../vendor/tui/index.js';
import { countSkills, installManyDialog } from './dialogs.js';

/** Choosing several skills, to install them together. */
export function createPicks(app) {
  const { state } = app;

  const shownNames = () =>
    (state.mode === 'home' && !app.isSearching()
      ? app.catalog.skills.filter(app.isLit)
      : app.rowsNow().skills
    ).map(({ name }) => name);

  /** A range follows the list on the screen. What was chosen on another shelf stays chosen. */
  const range = createSelection({
    mode: () => 'multiple',
    values: shownNames,
    selected: () => shownNames().filter((name) => state.picked.has(name)),
    set(names) {
      const shown = new Set(shownNames());
      state.picked = new Set([...[...state.picked].filter((name) => !shown.has(name)), ...names]);
      return true;
    },
    current: () => app.currentSkill()?.name ?? '',
  });

  function togglePick(skill = app.currentSkill()) {
    if (!skill) return;
    if (shownNames().includes(skill.name)) {
      range.toggle(skill.name, null);
      return;
    }
    const picked = new Set(state.picked);
    if (!picked.delete(skill.name)) picked.add(skill.name);
    state.picked = picked;
  }

  /** Shift with an arrow: choose everything from where it began up to here. */
  function extendPick(step, key) {
    const { skills } = app.rowsNow();
    const next = skills[state.selected + step];
    if (!next) return;
    range.extendTo(next.name, key);
    app.select(state.selected + step);
  }

  /** Choose everything on the screen, or nothing of it when it all was chosen. */
  const pickAll = () => range.toggleAll(null);

  const clearPicks = () => {
    range.clear(null);
    state.picked = new Set();
  };

  /** Ask once where they all go. The command takes one name, so each of them is its own command. */
  function installPicked() {
    const names = [...state.picked];
    app.show(
      installManyDialog(app.library, names, async ({ args, done }) => {
        app.close();
        const worked = await app.runEach({
          label: `Installing ${countSkills(names.length)}`,
          verb: 'Installed',
          where: done,
          parts: names.map((name) => ({ name, args: ['install', name, ...args] })),
        });
        state.picked = new Set([...state.picked].filter((name) => !worked.includes(name)));
        app.markCurrent(worked);
        app.redraw();
      }),
    );
  }

  return { togglePick, extendPick, pickAll, clearPicks, installPicked };
}
