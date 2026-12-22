import { findAction, isKey } from './keys.js';

/** A second click or Enter this soon after a dialog opened belongs to the one that opened it. */
export const ECHO_MS = 350;

/** Sends every key and mouse event to what it is for. */
export function createInput(app) {
  const { state } = app;

  const contains = (rect, { x, y }) =>
    x >= rect.x && x < rect.x + rect.columns && y >= rect.y && y < rect.y + rect.rows;

  const hitAt = (mouse, can) => app.hits.findLast((hit) => contains(hit, mouse) && can(hit));
  let dragging = null;

  /** The pointer moved. Only a place that looks different under it is worth a new frame. */
  function handleMove(mouse) {
    if (dragging && mouse.action !== 'move') {
      dragging(mouse);
      return true;
    }
    const hover = hitAt(mouse, () => true)?.hover ?? null;
    if (hover === state.hover) return false;
    state.hover = hover;
    return true;
  }

  /**
   * A hit is a rectangle on the screen, and the last one drawn is on top. What it can do:
   * `run()` on a click, `menu()` on a right click, `wheel(step)`, and `drag(mouse)` from the press to the release.
   * While the pointer is over it, `state.hover` is its `hover`.
   */
  function handleMouse(mouse) {
    if (['move', 'drag'].includes(mouse.action)) return handleMove(mouse);
    if (mouse.action === 'release') {
      dragging = null;
      return false;
    }
    const step = { 'scroll-up': -1, 'scroll-down': 1 }[mouse.action];
    const wheel = step && hitAt(mouse, (hit) => hit.wheel)?.wheel;
    if (wheel) {
      wheel(step);
    } else if (step && state.dialog?.items) {
      app.moveInMenu(step);
    } else if (step && !state.dialog) {
      if (state.mode === 'home') step < 0 ? app.actions.up() : app.actions.down();
      else if (app.layout.card && contains(app.layout.card, mouse)) app.scrollCard(step * 3);
      else app.select(state.selected + step);
    } else if (mouse.action === 'press' && mouse.button === 'left') {
      const hit = hitAt(mouse, () => true);
      dragging = hit?.drag ?? null;
      dragging?.(mouse);
      hit?.run?.();
    } else if (mouse.action === 'press' && mouse.button === 'right') {
      // Without a menu of its own, a place shows everything that can be done on this screen.
      const hit = hitAt(mouse, () => true);
      const { card } = app.layout;
      if (hit?.menu) hit.menu();
      else if (state.dialog) return true;
      else if (typeof hit?.hover === 'object') app.openMenu(hit.hover);
      else if (card && contains(card, mouse)) app.openMenu();
      else app.openMore();
    }
    return true;
  }

  /** The first letter typed on the bookcase, or a paste. The search box takes the rest. */
  function startSearch(key) {
    const isTyped = key.name === 'paste' || (key.name === 'char' && !key.ctrl && !key.alt);
    const query = isTyped ? key.text.replace(/\s+/g, ' ').trimStart() : '';
    if (query) app.filter({ query });
    return Boolean(query);
  }

  /**
   * The second click of a double-click, or a key held down, lands on the dialog that the first one opened.
   * It must not choose there: that installed skills nobody asked for.
   */
  const isEcho = (kind) =>
    kind !== null && state.dialog?.openedBy === kind && app.now() - state.dialog.openedAt < ECHO_MS;
  const kindOf = (key) => {
    if (isKey(key, 'enter') || isKey(key, 'space')) return 'enter';
    if (key.mouse) return key.mouse.action === 'press' ? 'click' : null;
    return key.name === 'char' ? `key ${key.text}` : null;
  };
  const isTyping = ({ dialog }) => dialog && !dialog.items && !dialog.checks;

  /** Whether a key in a dialog is only the end of what opened it. */
  function isRepeat(key) {
    const kind = kindOf(key);
    if (isEcho(kind) && (kind === 'enter' || !isTyping(state))) return true;
    app.lastInput = kind;
    return false;
  }

  /** Sees every mouse event over a dialog first. True keeps it from the dialog. */
  function watchMouse(key) {
    const { mouse } = key;
    if (['move', 'drag', 'release'].includes(mouse.action)) return handleMouse(mouse);
    if (mouse.action !== 'press') return false;
    if (!state.help && isEcho('click')) return true;
    app.lastInput = 'click';
    return false;
  }

  /** The arrows and the page keys scroll the help. Every other key closes it. */
  function handleHelpKey(key) {
    const { help } = state;
    const steps = {
      up: -1,
      down: 1,
      pageup: -help.page,
      pagedown: help.page,
      home: -Infinity,
      end: Infinity,
    };
    if (help.last > 0 && steps[key.name]) help.offset += steps[key.name];
    else state.help = null;
    if (isKey(key, 'ctrl+c')) app.actions.quit();
    return true;
  }

  function keys(key) {
    app.lastInput = kindOf(key);
    return handleKey(key);
  }

  function handleKey(key) {
    // The terminal's answer about its background arrives as a key too.
    if (key.name === 'reply') return false;
    const isPointing = ['move', 'drag', 'release'].includes(key.mouse?.action);
    if (!isPointing) app.isMoving = false;
    if (isKey(key, 'ctrl+c')) {
      app.actions.quit();
      return true;
    }
    // Nothing can be seen, so nothing may happen.
    if (app.isTooSmall) {
      if (isKey(key, 'q') || isKey(key, 'escape')) app.services.close();
      return true;
    }
    if (state.isSelecting) {
      state.isSelecting = false;
      return true;
    }
    if (key.name === 'mouse') return handleMouse(key.mouse);
    const action = findAction(key, state.mode, app.context());
    if (!action && state.mode === 'home' && !state.query) return startSearch(key);
    if (!action) return false;
    app.actions[action]();
    return true;
  }

  return { keys, handleMouse, isRepeat, watchMouse, handleHelpKey };
}
