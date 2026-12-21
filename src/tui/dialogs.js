import { discoverSourceSkillsForCatalog, openInBrowser } from './actions.js';
import { getInstallOptions } from './install-options.js';

const MENU_FOOTER = 'Enter chooses · Esc closes';

const TRUST_LEVELS = [
  { id: 'listed', label: 'listed', description: 'Included, but still needs more review.' },
  { id: 'reviewed', label: 'reviewed', description: 'Curated and checked enough to recommend.' },
  { id: 'verified', label: 'verified', description: 'Personally verified recently.' },
];

/** Fields edited as one line of text. Notes, tags and labels may be cleared. */
const EDITABLE_FIELDS = {
  description: {
    title: 'Edit description',
    subtitle: 'Short trigger text for the skill.',
    read: (skill) => skill.description,
  },
  why: {
    title: 'Edit why it belongs',
    subtitle: 'The curator note comes first on the skill page.',
    read: (skill) => skill.whyHere,
  },
  notes: {
    title: 'Edit notes',
    subtitle: 'Private curator notes.',
    read: (skill) => skill.notes,
    allowBlank: true,
  },
  tags: {
    title: 'Edit tags',
    subtitle: 'Comma-separated search tags.',
    read: (skill) => (skill.tags || []).join(', '),
    allowBlank: true,
  },
  labels: {
    title: 'Edit labels',
    subtitle: 'Private curator labels.',
    read: (skill) => (skill.labels || []).join(', '),
    allowBlank: true,
  },
};

function curateItems(skill) {
  return [
    { id: 'move', label: 'Move shelf / branch', description: 'Re-shelve this pick inside the library.' },
    { id: 'description', label: 'Edit description', description: 'Adjust the short trigger description.' },
    { id: 'why', label: 'Edit why it belongs', description: 'Rewrite the editorial note.' },
    { id: 'notes', label: 'Edit notes', description: 'Add curator-only notes.' },
    { id: 'tags', label: 'Edit tags', description: 'Comma-separated topical search tags.' },
    { id: 'labels', label: 'Edit labels', description: 'Private curator labels.' },
    { id: 'trust', label: 'Set trust', description: `Current: ${skill.trust}` },
    {
      id: 'featured',
      label: skill.featured ? 'Unfeature pick' : 'Feature pick',
      description: 'Toggle whether this pick is featured.',
    },
    {
      id: 'verify',
      label: skill.lastVerified ? 'Clear verified' : 'Set verified',
      description: skill.lastVerified
        ? `Currently ${skill.lastVerified}`
        : 'Mark this pick as verified today.',
    },
    {
      id: 'remove',
      label: 'Remove from library',
      description: 'Delete this pick from shelves and collections.',
    },
  ];
}

function chooseCurateAction({ id }, { skill, show, mutate }) {
  if (EDITABLE_FIELDS[id]) {
    show({ type: 'field', field: id, value: EDITABLE_FIELDS[id].read(skill) || '' });
  } else if (id === 'move') {
    show({ type: 'move-area', value: skill.workArea || '' });
  } else if (id === 'trust') {
    show({ type: 'trust' });
  } else if (id === 'remove') {
    show({ type: 'remove' });
  } else if (id === 'featured') {
    mutate(
      ['curate', skill.name, skill.featured ? '--unfeature' : '--feature'],
      skill.featured ? 'Removed from featured picks.' : 'Marked as featured.',
    );
  } else if (id === 'verify') {
    mutate(
      ['curate', skill.name, skill.lastVerified ? '--clear-verified' : '--verify'],
      skill.lastVerified ? 'Cleared verified state.' : 'Marked as verified.',
    );
  }
}

/**
 * Every menu and text dialog in the app. A dialog in state is `{ type, value, index, ...details }`.
 * Menus have `items` and `choose`. Text dialogs have `submit`, which gets the trimmed value.
 */
const DIALOGS = {
  install: {
    items: (dialog, { skill, agent }) => getInstallOptions(skill, agent),
    choose(option, { skill, close, quit }) {
      if (option.action) return quit(option.action);
      if (option.id === 'open') openInBrowser(skill.sourceUrl);
      close();
    },
  },

  review: {
    items: (dialog, { reviewQueue }) => reviewQueue,
    choose: (entry, { open }) => open({ type: 'skill', skillName: entry.skill.name }),
  },

  curate: {
    title: 'Curate this pick',
    subtitle: 'Edit placement, notes, trust, and labels.',
    footer: MENU_FOOTER,
    items: (dialog, { skill }) => curateItems(skill),
    choose: chooseCurateAction,
  },

  trust: {
    title: 'Set trust',
    subtitle: 'Choose the curator confidence for this pick.',
    footer: MENU_FOOTER,
    items: () => TRUST_LEVELS,
    choose: ({ id }, { skill, mutate }) =>
      mutate(['curate', skill.name, '--trust', id], `Trust set to ${id}.`),
  },

  remove: {
    title: 'Remove from library',
    subtitle: 'This deletes the pick from shelves and collections.',
    footer: MENU_FOOTER,
    items: () => [
      { id: 'cancel', label: 'Keep it', description: 'Close without changing the library.' },
      { id: 'remove', label: 'Remove it', description: 'Hard delete this pick from the catalog.' },
    ],
    choose({ id }, { skill, mutate, back, close }) {
      if (id === 'cancel') return close();
      if (mutate(['curate', skill.name, '--remove', '--yes'], 'Removed from the library.')) back();
    },
  },

  field: {
    title: ({ field }) => EDITABLE_FIELDS[field].title,
    subtitle: ({ field }) => EDITABLE_FIELDS[field].subtitle,
    footer: 'Enter saves · Esc closes',
    allowBlank: ({ field }) => Boolean(EDITABLE_FIELDS[field].allowBlank),
    submit: (value, { field }, { skill, mutate }) =>
      mutate(['curate', skill.name, `--${field}`, value], 'Curator note saved.'),
  },

  'move-area': {
    title: 'Move shelf',
    subtitle: 'Enter the shelf id, like frontend, backend, mobile, workflow, or agent-engineering.',
    footer: 'Enter continues to branch · Esc closes',
    submit: (value, dialog, { skill, show }) =>
      show({ type: 'move-branch', workArea: value, value: skill.branch || '' }),
  },

  'move-branch': {
    title: 'Move branch',
    subtitle: ({ workArea }) => `Shelf: ${workArea}`,
    footer: 'Enter saves placement · Esc closes',
    submit: (value, { workArea }, { skill, mutate }) =>
      mutate(['curate', skill.name, '--area', workArea, '--branch', value], 'Shelf placement updated.'),
  },

  'add-from-library': {
    title: 'Add From Library',
    subtitle: 'Enter a bundled skill name like frontend-design or pdf.',
    footer: 'Enter continues to shelf placement · Esc closes',
    submit: (value, dialog, { show }) =>
      show({ type: 'place-area', pick: { name: value, command: ['add', value] } }),
  },

  'add-from-repo': {
    title: 'Add From Repo',
    subtitle: 'Enter a GitHub repo like openai/skills or anthropics/skills.',
    footer: 'Enter discovers skills · Esc closes',
    submit(value, dialog, { show, fail }) {
      try {
        show({ type: 'repo-skill', source: value, skills: discoverSourceSkillsForCatalog(value) });
      } catch (error) {
        fail(error.message);
      }
    },
  },

  'repo-skill': {
    title: 'Choose upstream skill',
    subtitle: ({ source }) => source,
    footer: 'Enter continues to shelf placement · Esc closes',
    items: ({ source, skills }) =>
      skills.map((skill) => ({
        id: skill.name,
        label: skill.name,
        description: skill.description || 'No description',
        meta: skill.relativeDir && skill.relativeDir !== '.' ? skill.relativeDir : 'repo root',
        pick: { name: skill.name, command: ['catalog', source, '--skill', skill.name] },
      })),
    choose: ({ pick }, { show }) => show({ type: 'place-area', pick }),
  },

  'place-area': {
    title: 'Choose shelf',
    subtitle: ({ pick }) => `Skill: ${pick.name}`,
    footer: 'Enter continues · Esc closes',
    submit: (value, { pick }, { show }) => show({ type: 'place-branch', pick, workArea: value }),
  },

  'place-branch': {
    title: 'Choose branch',
    subtitle: ({ workArea }) => `Shelf: ${workArea}`,
    footer: 'Enter continues · Esc closes',
    submit: (value, { pick, workArea }, { show }) =>
      show({ type: 'place-why', pick, workArea, branch: value }),
  },

  'place-why': {
    title: 'Why it belongs',
    subtitle: 'The note people read before they install it.',
    footer: 'Enter adds the skill · Esc closes',
    submit(value, { pick, workArea, branch }, { mutate, open }) {
      const args = [...pick.command, '--area', workArea, '--branch', branch, '--why', value];
      if (mutate(args, `Added ${pick.name}.`)) open({ type: 'skill', skillName: pick.name });
    },
  },
};

const resolve = (value, dialog) => (typeof value === 'function' ? value(dialog) : value);

/** Combine a dialog in state with its definition, ready to draw and to drive from the keyboard. */
export function describeDialog(dialog, context) {
  const definition = DIALOGS[dialog.type];
  const isMenu = Boolean(definition.items);
  return {
    type: dialog.type,
    isMenu,
    title: resolve(definition.title, dialog),
    subtitle: resolve(definition.subtitle, dialog),
    footerLines: [definition.footer],
    items: isMenu ? definition.items(dialog, context) : [],
    choose: (item) => definition.choose(item, context),
    submit() {
      const value = (dialog.value || '').trim();
      if (value || resolve(definition.allowBlank, dialog)) definition.submit(value, dialog, context);
    },
  };
}
