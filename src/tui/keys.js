import { matchesShortcut } from '../../vendor/tui/index.js';
import { INSTALLED } from './rows.js';

const isSearching = ({ query }) => Boolean(query.trim());
const isBrowsing = (context) => !isSearching(context);
const hasSkill = ({ skill }) => Boolean(skill);
const isInstalled = ({ skill }) => Boolean(skill?.installStateLabel);
/** A copy from somewhere else is never changed, so only the keys explain that and no hint offers it. */
const ifOwn = (label) => (context) => (context.isOwn ? label : '');
const hasPicked = ({ picked }) => picked > 0;
/** On the bookcase Enter reads, so installing is said there only once something is chosen. */
const installHint = (context) =>
  isInstalled(context) && !hasPicked(context) ? 'install elsewhere' : 'install';

/**
 * Every shortcut in the browser. This one table drives the keys, the hints in the footer and the help.
 * Scopes: `home` on the bookcase, where typing searches; `search` while the search box above the list has the
 * cursor; `list`; and `skill` while one is open.
 * `when` hides a shortcut that has nothing to act on. `hint` is its word in the footer, which can depend on what is
 * chosen. `pair` is the action of the second key in a hint for two arrows. Its action has the same name in commands.js.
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
    pair: 'right',
    help: 'The book before, then its shelf',
    hint: 'books',
    when: isBrowsing,
  },
  { action: 'right', scopes: ['home'], keys: ['right'], help: 'The next book', when: isBrowsing },
  {
    action: 'up',
    scopes: ['home'],
    keys: ['up'],
    pair: 'down',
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
    pair: 'down',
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
  {
    action: 'install',
    scopes: ['home'],
    keys: ['i'],
    help: 'Install the chosen skills',
    hint: 'install',
    when: (context) => hasPicked(context) && isBrowsing(context),
  },
  {
    action: 'pick',
    scopes: ['home'],
    keys: ['space'],
    help: 'Choose the skill, to install several together',
    hint: 'choose',
    when: (context) => hasSkill(context) && isBrowsing(context),
  },
  { action: 'toList', scopes: ['search'], keys: ['down'], help: 'Move to the list', hint: 'list' },
  { action: 'up', scopes: ['list', 'skill'], keys: ['up', 'k'], help: 'Up' },
  { action: 'down', scopes: ['list', 'skill'], keys: ['down', 'j'], help: 'Down' },
  {
    action: 'open',
    scopes: ['search', 'list'],
    keys: ['enter'],
    help: 'Read the skill',
    hint: 'read',
    when: hasSkill,
  },
  { action: 'open', scopes: ['list'], keys: ['right', 'l'], help: 'Read the skill', when: hasSkill },
  {
    action: 'openLink',
    scopes: ['skill'],
    keys: ['enter'],
    help: 'Open the chosen link or file',
    hint: 'open',
    when: ({ link }) => link,
  },
  {
    action: 'installOne',
    scopes: ['skill'],
    keys: ['enter', 'i'],
    help: 'Install the skill',
    hint: ({ skill }) => (skill.installStateLabel ? 'install elsewhere' : 'install'),
    when: (context) => hasSkill(context) && !context.link,
  },
  {
    action: 'installOne',
    scopes: ['skill'],
    keys: ['i'],
    help: 'Install the skill',
    when: (context) => hasSkill(context) && context.link,
  },
  {
    action: 'install',
    scopes: ['list'],
    keys: ['i'],
    help: 'Install the skill, or the chosen ones',
    hint: installHint,
    when: (context) => hasSkill(context) || hasPicked(context),
  },
  {
    action: 'pick',
    scopes: ['list'],
    keys: ['space'],
    help: 'Choose the skill, to install several together',
    hint: 'choose',
    when: hasSkill,
  },
  { action: 'pickUp', scopes: ['list'], keys: ['shift+up'], help: 'Choose from here up' },
  { action: 'pickDown', scopes: ['list'], keys: ['shift+down'], help: 'Choose from here down' },
  {
    action: 'back',
    scopes: ['skill'],
    keys: ['escape', 'left', 'h', 'b'],
    help: 'Back to the list',
    hint: 'back',
  },
  {
    action: 'reload',
    scopes: ['list', 'skill'],
    keys: ['r'],
    help: 'Try to load the file again',
    hint: 'try again',
    // An install that failed after it is what the footer talks about, so that goes first.
    when: ({ isFailed, canRetry }) => isFailed && !canRetry,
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
    hint: ifOwn('update'),
    when: isInstalled,
  },
  {
    action: 'updateAll',
    scopes: ['list', 'skill'],
    keys: ['U'],
    help: 'Update every installed skill that differs from its source',
    hint: ({ shelf }) => (shelf === INSTALLED ? 'update all' : ''),
    when: ({ changed }) => changed > 0,
  },
  {
    action: 'uninstall',
    scopes: ['list', 'skill'],
    keys: ['x'],
    help: 'Remove the installed copy',
    hint: ifOwn('remove'),
    when: isInstalled,
  },
  {
    action: 'undo',
    scopes: ['list', 'skill'],
    keys: ['z', 'ctrl+z'],
    help: 'Put back the copy that was removed',
    hint: 'undo',
    when: ({ canUndo }) => canUndo,
  },
  {
    action: 'undo',
    scopes: ['home', 'search'],
    keys: ['ctrl+z'],
    help: 'Put back the copy that was removed',
    hint: 'undo',
    when: ({ canUndo }) => canUndo,
  },
  {
    action: 'retry',
    scopes: ['list', 'skill'],
    keys: ['r', 'ctrl+r'],
    help: 'Try again what failed',
    hint: 'try again',
    when: ({ canRetry }) => canRetry,
  },
  {
    action: 'retry',
    scopes: ['home', 'search'],
    keys: ['ctrl+r'],
    help: 'Try again what failed',
    hint: 'try again',
    when: ({ canRetry }) => canRetry,
  },
  {
    action: 'cancelJob',
    scopes: ['home', 'search', 'list', 'skill'],
    keys: ['ctrl+x'],
    help: 'Cancel what is running',
    when: ({ canCancel }) => canCancel,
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
    when: hasSkill,
  },
  {
    action: 'pickAll',
    scopes: ['list'],
    keys: ['a', 'ctrl+a'],
    help: 'Choose everything in this list, or nothing',
    hint: 'all',
    when: hasSkill,
  },
  {
    action: 'pickAll',
    scopes: ['home'],
    keys: ['ctrl+a'],
    help: 'Choose every book that is lit, or none',
    when: isBrowsing,
  },
  {
    action: 'menu',
    scopes: ['list', 'skill'],
    keys: ['.', 'ctrl+o'],
    help: 'Everything you can do with the skill',
    when: hasSkill,
  },
  {
    action: 'menu',
    scopes: ['home'],
    keys: ['ctrl+o'],
    help: 'Everything you can do with the skill',
    when: hasSkill,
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
  {
    action: 'showInstalled',
    scopes: ['list', 'skill'],
    keys: ['='],
    help: 'Compare what is installed with its source',
    hint: 'compare',
    when: ({ hasInstalled }) => hasInstalled,
  },
  {
    action: 'showInstalled',
    scopes: ['home'],
    keys: ['='],
    help: 'Compare what is installed with its source',
    when: (context) => context.hasInstalled && isBrowsing(context),
  },
  { action: 'numbers', scopes: ['list', 'skill'], keys: ['#'], help: 'The library in numbers' },
  { action: 'numbers', scopes: ['home'], keys: ['#'], help: 'The library in numbers', when: isBrowsing },
  {
    action: 'back',
    scopes: ['search'],
    keys: ['escape'],
    help: 'Clear the search, then back to the list',
    hint: ({ query }) => (query ? 'clear' : 'back'),
  },
  {
    action: 'back',
    scopes: ['list'],
    keys: ['escape'],
    help: 'Clear what is chosen, then back to the bookcase',
    hint: (context) => (hasPicked(context) ? 'clear' : 'bookcase'),
  },
  {
    action: 'back',
    scopes: ['home'],
    keys: ['escape'],
    help: 'Clear the search, what is chosen and the set, then leave',
    hint: ({ escape }) => escape,
    when: ({ isShelfOut }) => !isShelfOut,
  },
  {
    action: 'libraryMenu',
    scopes: ['home'],
    keys: [':'],
    help: 'Add skills and other library tools',
    hint: 'library',
    when: (context) => context.canEdit && isBrowsing(context),
  },
  {
    action: 'help',
    scopes: ['home'],
    keys: ['?'],
    help: 'Show every key',
    hint: 'keys',
    when: isBrowsing,
  },
  { action: 'help', scopes: ['list', 'skill'], keys: ['?'], help: 'Show every key', hint: 'keys' },
  { action: 'quit', scopes: ['list', 'skill'], keys: ['q'], help: 'Quit', hint: 'quit' },
  {
    action: 'quit',
    scopes: ['home', 'search'],
    keys: ['ctrl+c'],
    help: 'Quit',
    hint: ({ escape }) => (escape === 'quit' ? '' : 'quit'),
  },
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
  ctrl: '^',
  shift: '⇧',
};

const labelOf = (key) =>
  key
    .split('+')
    .map((part) => KEY_LABELS[part] || part)
    .join('');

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

/** The hints for the footer. A hint for two arrows has a second key with an action of its own. */
export function getHints(scope, context) {
  return SHORTCUTS.filter((shortcut) => isActive(shortcut, scope, context)).flatMap((shortcut) => {
    const label = typeof shortcut.hint === 'function' ? shortcut.hint(context) : shortcut.hint;
    if (!label) return [];
    const { action, keys, pair } = shortcut;
    const other = pair && SHORTCUTS.find((candidate) => candidate.action === pair);
    const second = other ? [{ key: labelOf(other.keys[0]), action: pair }] : [];
    return { action, label, keys: [{ key: labelOf(keys[0]), action }, ...second] };
  });
}

/** The key that does this here, as the footer writes it. */
export const keyFor = (action, scope, context) =>
  labelOf(
    SHORTCUTS.find((shortcut) => shortcut.action === action && isActive(shortcut, scope, context))?.keys[0] ||
      '',
  );

/** What only moves around. On the screen itself the pointer and the wheel do that. */
export const MOVES = new Set('left right up down toList pageUp pageDown pickUp pickDown'.split(' '));

/** Everything that can be done here, once for each action, with all its keys. */
export function getAllActions(scope, context) {
  const active = SHORTCUTS.filter((shortcut) => isActive(shortcut, scope, context));
  return [...Map.groupBy(active, ({ action }) => action)].map(([action, shortcuts]) => ({
    action,
    help: shortcuts[0].help,
    keys: shortcuts.flatMap(({ keys }) => keys.map(labelOf)).join(' '),
  }));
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

/** What the mouse does, and how to get around it. */
export const MOUSE_HELP = [
  { keys: 'click', help: 'Choose, and click again to open. Every hint is a button' },
  { keys: 'right click', help: 'Everything you can do with a skill' },
  { keys: 'wheel', help: 'Scroll what is under the pointer' },
  { keys: 'shift drag', help: 'Select text to copy. In Terminal.app and iTerm2: option' },
];
