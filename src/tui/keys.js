import { matchesShortcut } from '../../vendor/tui/index.js';

const isSearching = ({ query }) => Boolean(query.trim());
const isBrowsing = (context) => !isSearching(context);

/**
 * Every shortcut in the browser. This one table drives the keys, the hints in the footer and the help.
 * Scopes: `home` on the bookcase, where typing searches; `search` while the search box above the list has the
 * cursor; `list`; and `skill` while one is open.
 * `when` hides a shortcut that has nothing to act on. `label` is for a hint that stands for several keys. Its action has the same name in app.js.
 */
export const SHORTCUTS = [
  {
    action: 'open',
    scopes: ['home'],
    keys: ['enter'],
    help: 'Open the book or set, or pull out the shelf',
    hint: 'open',
  },
  {
    action: 'left',
    scopes: ['home'],
    keys: ['left'],
    label: '← →',
    help: 'The book before, then its shelf',
    hint: 'books',
    when: isBrowsing,
  },
  { action: 'right', scopes: ['home'], keys: ['right'], help: 'The next book', when: isBrowsing },
  {
    action: 'up',
    scopes: ['home'],
    keys: ['up'],
    label: '↑ ↓',
    help: 'The shelf above',
    hint: 'shelves',
    when: isBrowsing,
  },
  {
    action: 'down',
    scopes: ['home'],
    keys: ['down'],
    help: 'The shelf below, and the sets',
    when: isBrowsing,
  },
  {
    action: 'up',
    scopes: ['home'],
    keys: ['up'],
    label: '↑ ↓',
    help: 'The result above',
    hint: 'results',
    when: isSearching,
  },
  { action: 'down', scopes: ['home'], keys: ['down'], help: 'The result below', when: isSearching },
  { action: 'pageUp', scopes: ['home'], keys: ['pageup'], help: 'The first shelf, or a page back' },
  { action: 'pageDown', scopes: ['home'], keys: ['pagedown'], help: 'The last shelf, or a page on' },
  {
    action: 'first',
    scopes: ['home'],
    keys: ['home'],
    help: 'The first book of the shelf',
    when: isBrowsing,
  },
  { action: 'last', scopes: ['home'], keys: ['end'], help: 'The last book of the shelf', when: isBrowsing },
  {
    action: 'back',
    scopes: ['home'],
    keys: ['escape'],
    help: 'Put the shelf back',
    hint: 'put back',
    when: ({ isShelfOut }) => isShelfOut,
  },
  { action: 'toList', scopes: ['search'], keys: ['down'], help: 'Move to the list', hint: 'list' },
  { action: 'up', scopes: ['list', 'skill'], keys: ['up', 'k'], help: 'Up' },
  { action: 'down', scopes: ['list', 'skill'], keys: ['down', 'j'], help: 'Down' },
  { action: 'open', scopes: ['search', 'list'], keys: ['enter'], help: 'Read the skill', hint: 'read' },
  { action: 'open', scopes: ['list'], keys: ['right', 'l'], help: 'Read the skill' },
  {
    action: 'openLink',
    scopes: ['skill'],
    keys: ['enter'],
    help: 'Open the chosen link or file',
    hint: 'open',
    when: ({ link }) => link,
  },
  {
    action: 'install',
    scopes: ['skill'],
    keys: ['enter', 'i'],
    help: 'Install the skill',
    hint: 'install',
    when: ({ link }) => !link,
  },
  { action: 'install', scopes: ['skill'], keys: ['i'], help: 'Install the skill', when: ({ link }) => link },
  { action: 'install', scopes: ['list'], keys: ['i'], help: 'Install the skill', hint: 'install' },
  {
    action: 'back',
    scopes: ['skill'],
    keys: ['escape', 'left', 'h', 'b'],
    help: 'Back to the list',
    hint: 'back',
  },
  {
    action: 'retry',
    scopes: ['list', 'skill'],
    keys: ['r'],
    help: 'Try to load the file again',
    hint: 'try again',
    when: ({ isFailed }) => isFailed,
  },
  {
    action: 'files',
    scopes: ['skill'],
    keys: ['f'],
    help: 'Files of this skill',
    hint: 'files',
    when: ({ hasFiles }) => hasFiles,
  },
  { action: 'nextLink', scopes: ['skill'], keys: ['tab'], help: 'Next link, and the files' },
  { action: 'previousLink', scopes: ['skill'], keys: ['shift+tab'], help: 'Previous link' },
  { action: 'toggleAbout', scopes: ['list', 'skill'], keys: ['m'], help: 'More or less about the skill' },
  { action: 'narrower', scopes: ['list', 'skill'], keys: ['<'], help: 'Make the list narrower' },
  { action: 'wider', scopes: ['list', 'skill'], keys: ['>'], help: 'Make the list wider' },
  { action: 'selectText', scopes: ['list', 'skill'], keys: ['v'], help: 'Select text with the mouse' },
  {
    action: 'searchAll',
    scopes: ['home', 'search', 'list', 'skill'],
    keys: ['ctrl+l'],
    help: 'Search the whole library',
    hint: 'search all',
    when: ({ isNarrowed }) => isNarrowed,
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
  {
    action: 'nextShelf',
    scopes: ['home', 'search', 'list'],
    keys: ['tab'],
    help: 'Next shelf',
    hint: 'shelf',
  },
  { action: 'nextShelf', scopes: ['list'], keys: [']'], help: 'Next shelf' },
  {
    action: 'previousShelf',
    scopes: ['home', 'search', 'list'],
    keys: ['shift+tab'],
    help: 'Previous shelf',
  },
  { action: 'previousShelf', scopes: ['list'], keys: ['['], help: 'Previous shelf' },
  {
    action: 'pickSet',
    scopes: ['list'],
    keys: ['f', 'ctrl+s'],
    help: 'Choose a set',
    hint: 'sets',
    when: ({ hasSets }) => hasSets,
  },
  {
    action: 'pickSet',
    scopes: ['home', 'search'],
    keys: ['ctrl+s'],
    help: 'Choose a set',
    hint: 'sets',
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
  { action: 'back', scopes: ['search'], keys: ['escape'], help: 'Clear the search, then back to the list' },
  { action: 'back', scopes: ['list'], keys: ['escape'], help: 'Back to the bookcase', hint: 'bookcase' },
  {
    action: 'back',
    scopes: ['home'],
    keys: ['escape'],
    help: 'Clear the search and the set, then leave',
    when: ({ isShelfOut }) => !isShelfOut,
  },
  {
    action: 'libraryMenu',
    scopes: ['home'],
    keys: [':'],
    help: 'Add skills and other library tools',
    hint: 'library',
    when: ({ canEdit, query }) => canEdit && !query,
  },
  {
    action: 'help',
    scopes: ['home'],
    keys: ['?'],
    help: 'Show every key',
    hint: 'keys',
    when: ({ query }) => !query,
  },
  { action: 'help', scopes: ['list', 'skill'], keys: ['?'], help: 'Show every key', hint: 'keys' },
  { action: 'quit', scopes: ['list', 'skill'], keys: ['q'], help: 'Quit', hint: 'quit' },
  { action: 'quit', scopes: ['home', 'search'], keys: ['ctrl+c'], help: 'Quit', hint: 'quit' },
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
    ({ keys, label, hint, action }) => ({ key: label || labelOf(keys[0]), label: hint, action }),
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
