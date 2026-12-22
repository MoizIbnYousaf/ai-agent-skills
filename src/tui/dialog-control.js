import { isKey } from './keys.js';
import { ALL } from './rows.js';

const BUTTON = 'button';

/** What can have the focus in a form, in the order of Tab: its fields, and then its buttons. */
export const formParts = ({ fields, buttons }) => [
  ...fields,
  ...buttons.map((button) => ({ ...button, type: BUTTON })),
];

const isChanged = ({ fields, value, initial, values, initialValues }) =>
  fields ? fields.some(({ name }) => values[name] !== initialValues[name]) : value !== initial;

/** Opens dialogs, closes them, and does what is chosen in them. */
export function createDialogControl(app) {
  const { state } = app;
  let lastId = 0;

  /** A dialog that another one opened remembers it, so that Esc can go back to it. */
  const show = (dialog) => {
    lastId += 1;
    state.dialog = {
      id: lastId,
      index: 0,
      initial: dialog.value,
      initialValues: { ...dialog.values },
      back: app.opener,
      openedBy: app.lastInput,
      openedAt: app.now(),
      ...dialog,
    };
  };
  /** Show what a job in the background came back with, after the dialog that is open now. */
  const showNext = (dialog) => {
    if (state.dialog) app.waiting = dialog;
    else show(dialog);
  };
  const close = () => {
    state.dialog = null;
  };
  /** Return to a dialog as it was left. */
  const reopen = (dialog) => {
    state.dialog = dialog && { ...dialog, openedBy: app.lastInput, openedAt: app.now() };
  };
  /** One step back. A form with something new in it asks first. */
  const goBack = () => {
    const { dialog } = state;
    if (!dialog.fields || !isChanged(dialog)) return reopen(dialog.back);
    return show({
      title: 'Leave without saving?',
      items: [
        { label: 'Keep editing', choose: () => reopen(dialog) },
        { label: 'Leave, and lose the changes', choose: () => reopen(dialog.back) },
      ],
      back: dialog,
    });
  };
  /** A click next to a dialog closes it, unless that would lose what was typed. */
  const clickOutside = () => {
    if (state.dialog.items || !isChanged(state.dialog)) close();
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
    /** Save a change to the library. When that fails, the form it came from is still there. */
    change(args, done, name) {
      const form = app.opener?.fields ? app.opener : null;
      close();
      return app.runAndRefresh('Saving', args, done, name, form);
    },
    say: app.say,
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

  /** Send in what a text dialog, a list of boxes or a form holds. */
  function submitDialog() {
    const { fields, checks, values, value, index, optional, submit } = state.dialog;
    if (fields) return follow(() => submit(values));
    // Enter without a box checked means the row it is on.
    if (checks) return follow(() => submit(value.length > 0 ? value : [checks[index].value]));
    const answer = value.trim();
    if (answer || optional) follow(() => submit(answer));
    return undefined;
  }

  const focusField = (name) => {
    state.dialog.focus = name;
    state.dialog.mustFocus = true;
    state.dialog.openSelect = null;
  };
  function moveFocus(step) {
    const parts = formParts(state.dialog);
    const index = parts.findIndex(({ name }) => name === state.dialog.focus) + step;
    focusField(parts[(index + parts.length) % parts.length].name);
  }

  const moveInMenu = (step) => {
    const { dialog } = state;
    dialog.index = Math.max(0, Math.min(dialog.index + step, dialog.items.length - 1));
  };

  /** Another page of the same menu. */
  function turnTab(step) {
    const { dialog } = state;
    dialog.tab = (dialog.tab + step + dialog.tabs.length) % dialog.tabs.length;
    dialog.items = dialog.tabs[dialog.tab].items;
    dialog.index = 0;
  }

  function handleMenuKey(dialog, key) {
    const turn = { tab: key.shift ? -1 : 1, right: 1, left: -1 }[key.name];
    if (dialog.tabs && turn) {
      turnTab(turn);
      return true;
    }
    const letter = key.name === 'char' && !key.ctrl && !key.alt ? key.text : '';
    const number = /^[1-9]$/.test(letter) ? Number(letter) : 0;
    if (number > 0 && number <= dialog.items.length) {
      chooseFromDialog(number - 1);
      return true;
    }
    // Letters go to the item that starts with them. The ones that find nothing work as in the list.
    if (dialog.items.some(({ label }) => label.toLowerCase().startsWith(letter || '\0'))) return false;
    if (letter === 'k') moveInMenu(-1);
    else if (letter === 'j') moveInMenu(1);
    else if (letter === 'q') close();
    else return false;
    return true;
  }

  function handleFormKey(dialog, key) {
    const { type } = formParts(dialog).find(({ name }) => name === dialog.focus) || {};
    if (isKey(key, 'tab')) moveFocus(1);
    else if (isKey(key, 'shift+tab')) moveFocus(-1);
    else if (isKey(key, 'ctrl+s')) app.sendForm();
    else if (dialog.openSelect || ['text', 'textarea'].includes(type)) return false;
    else if (isKey(key, 'up')) moveFocus(-1);
    else if (isKey(key, 'down') && type !== 'select') moveFocus(1);
    else return false;
    return true;
  }

  /** Every key while a dialog is open, before its own parts. True when that was all. */
  function handleDialogKey(key) {
    if (app.isRepeat(key)) return true;
    const { dialog } = state;
    if (isKey(key, 'ctrl+c')) app.actions.quit();
    else if (dialog.items) return handleMenuKey(dialog, key);
    else if (dialog.fields) return handleFormKey(dialog, key);
    else return false;
    return true;
  }

  return {
    show,
    showNext,
    close,
    goBack,
    reopen,
    clickOutside,
    library,
    chooseFromDialog,
    submitDialog,
    moveInMenu,
    turnTab,
    leaveForm: follow,
    moveFocus,
    focusField,
    handleDialogKey,
  };
}
