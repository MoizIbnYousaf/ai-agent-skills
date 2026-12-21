import { matchesShortcut } from '../../vendor/tui/index.js';

/**
 * Every shortcut in the browser. This one table drives the keys, the hints in the footer and the help.
 * Scopes: `search` while the search box has the cursor, `list`, and `skill` while one is open.
 * `when` hides a shortcut that has nothing to act on. Its action has the same name in app.js.
 */
export const SHORTCUTS = [
  { action: 'toList', scopes: ['search'], keys: ['down'], help: 'Move to the list', hint: 'list' },
  { action: 'up', scopes: ['list', 'skill'], keys: ['up', 'k'], help: 'Up' },
  { action: 'down', scopes: ['list', 'skill'], keys: ['down', 'j'], help: 'Down' },
  { action: 'open', scopes: ['search', 'list'], keys: ['enter'], help: 'Read the skill', hint: 'read' },
  { action: 'open', scopes: ['list'], keys: ['right', 'l'], help: 'Read the skill' },
  { action: 'install', scopes: ['skill'], keys: ['enter', 'i'], help: 'Install the skill', hint: 'install' },
  { action: 'install', scopes: ['list'], keys: ['i'], help: 'Install the skill', hint: 'install' },
  {
    action: 'back',
    scopes: ['skill'],
    keys: ['escape', 'left', 'h', 'b'],
    help: 'Back to the list',
    hint: 'back',
  },
  { action: 'search', scopes: ['list', 'skill'], keys: ['/'], help: 'Search', hint: 'search' },
  {
    action: 'installSet',
    scopes: ['list'],
    keys: ['I'],
    help: 'Install the whole set',
    hint: 'install set',
    when: ({ set }) => Boolean(set),
  },
  {
    action: 'update',
    scopes: ['list', 'skill'],
    keys: ['u'],
    help: 'Update the installed copy',
    hint: 'update',
    when: ({ skill }) => Boolean(skill?.installStateLabel),
  },
  {
    action: 'openSource',
    scopes: ['list', 'skill'],
    keys: ['o'],
    help: 'Open the source in your web browser',
    hint: 'source',
    when: ({ skill }) => Boolean(skill?.sourceUrl),
  },
  {
    action: 'copyCommand',
    scopes: ['list', 'skill'],
    keys: ['y'],
    help: 'Copy the install command',
    hint: 'copy',
  },
  { action: 'nextShelf', scopes: ['search', 'list'], keys: ['tab'], help: 'Next shelf', hint: 'shelf' },
  { action: 'nextShelf', scopes: ['list'], keys: [']'], help: 'Next shelf' },
  { action: 'previousShelf', scopes: ['search', 'list'], keys: ['shift+tab'], help: 'Previous shelf' },
  { action: 'previousShelf', scopes: ['list'], keys: ['['], help: 'Previous shelf' },
  {
    action: 'nextSet',
    scopes: ['list'],
    keys: ['f'],
    help: 'Next set',
    hint: 'set',
    when: ({ hasSets }) => hasSets,
  },
  {
    action: 'previousSet',
    scopes: ['list'],
    keys: ['F'],
    help: 'Previous set',
    when: ({ hasSets }) => hasSets,
  },
  {
    action: 'pageDown',
    scopes: ['search', 'list', 'skill'],
    keys: ['pagedown', 'ctrl+d'],
    help: 'Page down',
  },
  { action: 'pageUp', scopes: ['search', 'list', 'skill'], keys: ['pageup', 'ctrl+u'], help: 'Page up' },
  { action: 'first', scopes: ['list', 'skill'], keys: ['home', 'g'], help: 'Go to the top' },
  { action: 'last', scopes: ['list', 'skill'], keys: ['end', 'G'], help: 'Go to the end' },
  {
    action: 'edit',
    scopes: ['list', 'skill'],
    keys: ['c'],
    help: 'Edit the entry in your library',
    hint: 'edit',
    when: ({ skill, canEdit }) => Boolean(canEdit && skill),
  },
  {
    action: 'libraryMenu',
    scopes: ['list', 'skill'],
    keys: [':'],
    help: 'Add skills and other library tools',
    hint: 'library',
    when: ({ canEdit }) => canEdit,
  },
  { action: 'back', scopes: ['search', 'list'], keys: ['escape'], help: 'Clear, then leave' },
  { action: 'help', scopes: ['list', 'skill'], keys: ['?'], help: 'Show every key', hint: 'keys' },
  { action: 'quit', scopes: ['list', 'skill'], keys: ['q'], help: 'Quit', hint: 'quit' },
  { action: 'quit', scopes: ['search'], keys: ['ctrl+c'], help: 'Quit', hint: 'quit' },
];

const KEY_LABELS = {
  up: '↑',
  down: '↓',
  left: '←',
  right: '→',
  enter: '⏎',
  escape: 'esc',
  pageup: 'pgup',
  pagedown: 'pgdn',
};

const labelOf = (key) => KEY_LABELS[key] || key.replace('ctrl+', '^').replace('shift+', '⇧');

/** A single character is matched as typed, so `f` and `F` differ. Anything else is a named key. */
export function isKey(key, shortcut) {
  if (shortcut.length > 1) return matchesShortcut(key, shortcut);
  return key.name === 'char' && !key.ctrl && !key.alt && key.text === shortcut;
}

const isActive = (shortcut, scope, context) =>
  shortcut.scopes.includes(scope) && (!shortcut.when || shortcut.when(context));

export function findAction(key, scope, context) {
  return SHORTCUTS.find(
    (shortcut) => isActive(shortcut, scope, context) && shortcut.keys.some((name) => isKey(key, name)),
  )?.action;
}

export function getHints(scope, context) {
  return SHORTCUTS.filter((shortcut) => shortcut.hint && isActive(shortcut, scope, context)).map(
    ({ keys, hint, action }) => ({ key: labelOf(keys[0]), label: hint, action }),
  );
}

/** One row for each thing you can do, with every key that does it. */
export function getHelp(scope, context) {
  const rows = new Map();
  for (const shortcut of SHORTCUTS.filter((candidate) => isActive(candidate, scope, context))) {
    const keys = shortcut.keys.map(labelOf);
    rows.set(shortcut.help, [...(rows.get(shortcut.help) || []), ...keys]);
  }
  return [...rows].map(([help, keys]) => ({ help, keys: keys.join(' ') }));
}
