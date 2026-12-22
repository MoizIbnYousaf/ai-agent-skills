import { findAction } from './keys.js';
import { ALL } from './rows.js';

/**
 * What an agent may do: look around. Everything else is refused, so that a new action is refused until
 * somebody adds it here.
 */
const LOOKING = new Set(
  'left right up down toList pageUp pageDown first last open search nextShelf previousShelf back help'.split(
    ' ',
  ),
);

/** The key that tui makes of a shortcut, such as `down`, `ctrl+k` or `x`. */
function toKey(shortcut) {
  const parts = shortcut.split('+');
  const name = parts.at(-1);
  const isChar = name === 'space' || name.length === 1;
  const text = name === 'space' ? ' ' : name;
  return {
    name: isChar ? 'char' : name,
    text: isChar ? text : '',
    base: isChar ? (text === ' ' ? 'space' : text.toLowerCase()) : name,
    event: 'press',
    ctrl: parts.includes('ctrl'),
    alt: parts.includes('alt'),
    shift: parts.includes('shift'),
    alone: true,
  };
}

/**
 * Decides for the agent server of tui whether an agent may do a step. The server asks before each one, and
 * does it before anything else can change. So the action that a key has at that moment is the one it does.
 */
export function createAgentAccess(app) {
  const { state } = app;

  function mayPress(shortcut) {
    const key = toKey(shortcut);
    // A dialog can install and delete, and it is a question for the person.
    if (state.dialog || app.isTooSmall) return false;
    if (state.help) return shortcut === 'escape';
    const context = app.context();
    const action = findAction(key, state.mode, context);
    // On the shelves, this one opens the menu of sets.
    if (action === 'open' && state.mode === 'home' && state.stop === 'sets' && state.set === ALL)
      return false;
    if (action !== 'back') return LOOKING.has(action);
    // Going back can close the browser, or forget what the person chose.
    const isLeaving = state.mode === 'home' && context.escape === 'quit';
    return !isLeaving && state.picked.size === 0 && app.catalog.skills.length > 0;
  }

  /** Words for the search box, where no character is a shortcut. */
  function mayType(text) {
    if (state.dialog || state.help || app.isTooSmall || !['home', 'search'].includes(state.mode))
      return false;
    if (!/^[\p{L}\p{N}][\p{L}\p{N} ._/@-]*$/u.test(text)) return false;
    const { mode } = state;
    const isFree = (char, query) => !findAction(toKey(char), mode, { ...app.context(), query });
    return isFree(text[0], state.query) && [...text].every((char) => isFree(char, text));
  }

  return {
    mayAgent({ action, args }) {
      if (action === 'press') return args.length === 1 && mayPress(args[0]);
      return action === 'type' && mayType(args.join(''));
    },
  };
}
