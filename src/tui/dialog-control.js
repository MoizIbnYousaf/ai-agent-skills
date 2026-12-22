import { isKey } from './keys.js';
import { ALL } from './rows.js';

/** Opens dialogs, closes them, and does what is chosen in them. */
export function createDialogControl(app) {
  const { state } = app;

  /** A dialog that another one opened remembers it, so that Esc can go back to it. */
  const show = (dialog) => {
    state.dialog = { index: 0, initial: dialog.value, back: app.opener, ...dialog };
  };
  /** Show what a job in the background came back with, after the dialog that is open now. */
  const showNext = (dialog) => {
    if (state.dialog) app.waiting = dialog;
    else show(dialog);
  };
  const close = () => {
    state.dialog = null;
  };
  const goBack = () => {
    state.dialog = state.dialog.back;
  };
  /** A click next to a dialog closes it, unless that would lose what was typed. */
  const clickOutside = () => {
    if (state.dialog.items || state.dialog.value === state.dialog.initial) close();
  };
  /** Run what a dialog leads to. What it shows can go back to that dialog. */
  function follow(run) {
    app.opener = state.dialog;
    close();
    try {
      run?.();
    } finally {
      app.opener = null;
    }
  }

  const library = {
    agent: app.agent,
    scope: app.scope,
    isWorkspace: app.catalog.mode === 'workspace',
    show,
    showNext,
    close,
    shelves: () => app.catalog.areas.filter((area) => !area.isUnlisted),
    reviewQueue: app.services.reviewQueue,
    find: (source) => app.work(`Reading ${source}`, () => app.services.listRepoSkills(source)),
    install({ name, args, done }) {
      close();
      return app.runAndRefresh(`Installing ${name}`, ['install', ...args], `Installed ${name} ${done}`);
    },
    change(args, done, name) {
      close();
      return app.runAndRefresh('Saving', args, done, name);
    },
    open(name) {
      close();
      app.filter({ query: '', shelf: ALL, set: ALL });
      app.select(app.rowsNow().skills.findIndex((skill) => skill.name === name));
      state.mode = 'skill';
    },
  };

  function chooseFromDialog(index) {
    follow(state.dialog.items[index].choose);
  }

  function submitDialog() {
    const { value, optional, submit } = state.dialog;
    const answer = value.trim();
    if (app.isEcho('enter') || (!answer && !optional)) return;
    follow(() => submit(answer));
    // The text field took this Enter, so `keys` does not see it.
    if (state.dialog) Object.assign(state.dialog, { openedBy: 'enter', openedAt: app.now() });
  }

  function handleDialogKey(key) {
    const { dialog } = state;
    if (isKey(key, 'escape')) return goBack();
    if (!dialog.items) return undefined;

    const last = dialog.items.length - 1;
    if (isKey(key, 'up') || isKey(key, 'k')) dialog.index = Math.max(0, dialog.index - 1);
    else if (isKey(key, 'down') || isKey(key, 'j')) dialog.index = Math.min(last, dialog.index + 1);
    else if (isKey(key, 'enter')) chooseFromDialog(dialog.index);
    else if (isKey(key, 'q')) close();
    return undefined;
  }

  return { show, showNext, close, clickOutside, library, chooseFromDialog, submitDialog, handleDialogKey };
}
