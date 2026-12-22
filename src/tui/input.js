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
      app.handleDialogKey({ name: step < 0 ? 'up' : 'down' });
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
      hitAt(mouse, () => true)?.menu?.();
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
   * The second click of a double-click, or Enter held down, lands on the dialog that the first one opened.
   * It must not choose there: that installed skills nobody asked for.
   */
  const isEcho = (kind) =>
    kind !== null && state.dialog?.openedBy === kind && app.now() - state.dialog.openedAt < ECHO_MS;
  const kindOf = (key) => {
    if (isKey(key, 'enter')) return 'enter';
    return key.mouse?.action === 'press' ? 'click' : null;
  };

  function keys(key) {
    const before = state.dialog;
    if (!state.help && isEcho(kindOf(key))) return true;
    const isHandled = handleKey(key);
    if (state.dialog && state.dialog !== before) {
      Object.assign(state.dialog, { openedBy: kindOf(key), openedAt: app.now() });
    }
    if (!state.dialog && app.waiting) {
      app.show(app.waiting);
      app.waiting = null;
    }
    return isHandled;
  }

  function handleKey(key) {
    // The terminal's answer about its background arrives as a key too.
    if (key.name === 'reply') return false;
    const isPointing = ['move', 'drag', 'release'].includes(key.mouse?.action);
    if (!isPointing) app.isMoving = false;
    if (isKey(key, 'ctrl+c')) {
      app.services.close();
      return true;
    }
    // Nothing can be seen, so nothing may happen.
    if (app.isTooSmall) {
      if (isKey(key, 'q') || isKey(key, 'escape')) app.services.close();
      return true;
    }
    if (state.help) {
      if (key.name !== 'mouse' || key.mouse.action === 'press') state.help = null;
      return true;
    }
    if (state.isSelecting) {
      state.isSelecting = false;
      return true;
    }
    if (key.name === 'mouse') return handleMouse(key.mouse);
    if (state.dialog) {
      app.handleDialogKey(key);
      return true;
    }
    const action = findAction(key, state.mode, app.context());
    if (!action && state.mode === 'home' && !state.query) return startSearch(key);
    if (!action) return false;
    app.actions[action]();
    return true;
  }

  return { isEcho, keys };
}
