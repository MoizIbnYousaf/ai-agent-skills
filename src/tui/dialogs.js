import { MIN_WHY_HERE_LENGTH } from '../catalog/data.js';
import { getMainTargets, getOtherAgentTargets } from './install-targets.js';
import { ALL } from './rows.js';

/*
 * A dialog is data, and views/dialog.js draws it with the native parts of tui:
 * - a menu has `items`, each with what it does in `choose`;
 * - a list of boxes has `checks`, and `value` holds the ones that are checked;
 * - a form has `fields`, their `values` and `buttons`;
 * - a line of text has only a `value`.
 * The last three `submit` what they hold. `library` is what dialog-control.js lets a dialog do.
 */

const CANCEL = { label: 'Cancel' };

const joinNames = (names) => new Intl.ListFormat('en').format(names);

function agentsDialog(library, { name, install }) {
  const agents = getOtherAgentTargets(library);
  return {
    title: `Install ${name}`,
    note: 'Which agent is it for?',
    verb: 'install',
    checks: agents.map(({ agent, label, note }) => ({ value: agent, label, note })),
    value: [],
    submit(chosen) {
      const labels = agents.filter(({ agent }) => chosen.includes(agent)).map(({ label }) => label);
      return install({
        args: [chosen.length > 1 ? '--agents' : '--agent', chosen.join(',')],
        done: `for ${joinNames(labels)}`,
      });
    },
  };
}

/** Ask where something goes. `install` gets the place: the options for the command, and how to say it. */
function placeDialog(library, { name, note, install }) {
  return {
    title: `Install ${name}`,
    note,
    items: [
      ...getMainTargets(library).map((target) => ({ ...target, choose: () => install(target) })),
      {
        label: 'Another agent',
        note: 'Codex, Cursor, Gemini and more, one or several',
        choose: () => library.show(agentsDialog(library, { name, install })),
      },
      CANCEL,
    ],
  };
}

/** `args` is what to install: a skill name, or a set. */
export const installDialog = (library, { name, args }) =>
  placeDialog(library, {
    name,
    note: 'Where should it go?',
    install: (target) => library.install({ name, args: [...args, ...target.args], done: target.done }),
  });

export const countSkills = (count) => `${count} ${count === 1 ? 'skill' : 'skills'}`;

/** Ask once for all the skills that were chosen. */
export const installManyDialog = (library, names, install) =>
  placeDialog(library, {
    name: countSkills(names.length),
    note: `${joinNames(names)}. Where should they go?`,
    install,
  });

/** Ask before a copy is deleted, and name the folder. Only copies that this tool installed can be. */
export function removeCopyDialog(name, copies, remove) {
  const managed = copies.filter((copy) => copy.isManaged);
  if (managed.length === 0) {
    const places = joinNames(copies.map(({ folder }) => folder));
    return {
      title: `${name} stays`,
      note: `This tool did not install the copy in ${places}, so it does not delete it.`,
      items: [{ label: 'Close' }],
    };
  }
  // Every folder in full: this is the last look before it is gone.
  const folders = managed.map(({ folder, isLink }) => (isLink ? `${folder} (a link)` : folder));
  const what = managed.length === 1 ? 'This deletes' : 'This deletes the one you choose of';
  return {
    title: `Remove ${name}?`,
    note: `${what} ${joinNames(folders)}, with any changes made there. Undo installs it again from its source.`,
    items: [
      { label: 'Keep it' },
      ...managed.map((copy) => ({
        label: `Remove it ${copy.from}`,
        note: managed.length > 1 ? copy.folder : '',
        choose: () => remove(copy),
      })),
    ],
  };
}

/** Choose a set. The one that is on now is selected. */
export function setDialog(sets, active, choose) {
  return {
    title: 'Sets',
    note: 'Skills that go together.',
    index: Math.max(
      0,
      sets.findIndex(({ id }) => id === active),
    ),
    items: sets.map(({ id, title, description, count }) => ({
      label: title,
      note: count === undefined ? description : `${String(count).padStart(3)}  ${description}`,
      choose: () => choose(id),
    })),
  };
}

const TRUST_LEVELS = [
  { value: 'listed', label: 'listed', note: 'In the library. Not checked yet.' },
  { value: 'reviewed', label: 'reviewed', note: 'Read, and good enough to recommend.' },
  { value: 'verified', label: 'verified', note: 'Tested by you. Records today as the date.' },
];

const hasReason = (value) =>
  value.trim().length < MIN_WHY_HERE_LENGTH ? `Write at least ${MIN_WHY_HERE_LENGTH} characters.` : null;

/** Everything a library says about a skill. `flag` is the option of `curate`, `catalog` and `add`. */
const FIELDS = {
  shelf: { label: 'Shelf', type: 'select', flag: '--area' },
  group: {
    label: 'Group',
    type: 'text',
    flag: '--branch',
    required: true,
    note: 'The heading it sits under on that shelf, like Testing.',
  },
  why: {
    label: 'Why it is here',
    type: 'textarea',
    rows: 3,
    flag: '--why',
    validate: hasReason,
    note: 'What people read before they install it.',
  },
  description: {
    label: 'Description',
    type: 'textarea',
    rows: 3,
    flag: '--description',
    required: true,
    note: 'What it does, in a sentence.',
  },
  tags: { label: 'Tags', type: 'text', flag: '--tags', note: 'Search words, separated by commas.' },
  labels: { label: 'Labels', type: 'text', flag: '--labels', note: 'Your own labels, separated by commas.' },
  trust: { label: 'Trust', type: 'choice', flag: '--trust', options: TRUST_LEVELS },
  featured: { label: 'Featured', type: 'switch', note: 'Featured skills come first in lists.' },
  notes: { label: 'Private notes', type: 'textarea', rows: 2, flag: '--notes', note: 'Only you see these.' },
};

const NAME_FIELD = {
  name: 'name',
  label: 'Name',
  type: 'text',
  required: true,
  note: 'Its name, like frontend-design or pdf.',
};

function getFields(library, names) {
  return names.map((name) => ({
    ...FIELDS[name],
    name,
    ...(name === 'shelf'
      ? {
          options: library
            .shelves()
            .map(({ id, title, description }) => ({ value: id, label: title, note: description })),
        }
      : {}),
  }));
}

const listed = (value) => [value || ''].flat().join(', ');

const valuesOf = (skill) => ({
  shelf: skill.workArea,
  group: skill.branch || '',
  why: skill.whyHere || '',
  description: skill.description || '',
  tags: listed(skill.tags),
  labels: listed(skill.labels),
  trust: skill.trust,
  featured: Boolean(skill.featured),
  notes: skill.notes || '',
});

/** The options for the fields that differ from `before`. */
function toOptions(values, before = {}) {
  return Object.keys(FIELDS)
    .filter((name) => values[name] !== undefined && values[name] !== before[name])
    .flatMap((name) => {
      if (name === 'featured') return [values.featured ? '--feature' : '--unfeature'];
      return [FIELDS[name].flag, values[name].trim()];
    });
}

const removeDialog = (library, { name }) => ({
  title: `Remove ${name}?`,
  note: 'This edits skills.json. Copies people installed stay where they are.',
  items: [
    { label: 'Keep it' },
    {
      label: 'Remove it',
      choose: () => library.change(['curate', name, '--remove', '--yes'], `Removed ${name}`),
    },
  ],
});

/** Edit one entry of a library: every field at once, and one command to save what changed. */
export function editDialog(library, skill) {
  const before = valuesOf(skill);
  return {
    title: `Edit ${skill.name}`,
    fields: getFields(library, Object.keys(FIELDS)),
    values: before,
    buttons: [
      { name: 'save', label: 'Save' },
      {
        name: 'remove',
        label: 'Remove from the library',
        run: () => library.show(removeDialog(library, skill)),
      },
    ],
    submit(values) {
      const options = toOptions(values, before);
      if (options.length === 0) return library.say('ok', 'Nothing changed.');
      return library.change(['curate', skill.name, ...options], `Saved ${skill.name}`);
    },
  };
}

/** Add a skill, with where it goes and why. Without `name` the form asks for that too. */
function addDialog(library, { title, name, command }) {
  const fields = getFields(library, ['shelf', 'group', 'why', 'tags', 'trust', 'notes']);
  const empty = Object.fromEntries(fields.map((field) => [field.name, '']));
  const before = { ...empty, trust: 'listed' };
  return {
    title,
    fields: name ? fields : [NAME_FIELD, ...fields],
    values: { ...before, shelf: library.shelves()[0]?.id, ...(name ? {} : { name: '' }) },
    buttons: [{ name: 'save', label: 'Add it' }],
    submit(values) {
      const added = name || values.name.trim();
      return library.change([...command(added), ...toOptions(values, before)], `Added ${added}`, added);
    },
  };
}

const addFromCollection = (library) =>
  addDialog(library, {
    title: 'Add a skill from AI Agent Skills',
    command: (name) => ['add', name],
  });

const addFromGitHub = (library) => ({
  title: 'Add a skill from GitHub',
  note: 'A repository, like openai/skills.',
  value: '',
  submit: async (source) => {
    const skills = await library.find(source);
    if (!skills) return;
    library.showNext({
      title: `Skills in ${source}`,
      items: skills.map(({ name, description }) => ({
        label: name,
        note: description,
        choose: () =>
          library.show(
            addDialog(library, {
              title: `Add ${name}`,
              name,
              command: () => ['catalog', source, '--skill', name],
            }),
          ),
      })),
    });
  },
});

/** Tools for the person who looks after the library. */
export function libraryDialog(library) {
  const queue = library.reviewQueue();
  return {
    title: 'Library',
    items: [
      ...(library.isWorkspace
        ? [
            {
              label: 'Add a skill from GitHub',
              note: 'Pick one from any repository',
              choose: () => library.show(addFromGitHub(library)),
            },
            {
              label: 'Add a skill from AI Agent Skills',
              note: 'Pick one from the collection this tool comes with',
              choose: () => library.show(addFromCollection(library)),
            },
            {
              label: 'Rebuild README.md and WORK_AREAS.md',
              choose: () => library.change(['build-docs'], 'Rebuilt README.md and WORK_AREAS.md'),
            },
          ]
        : []),
      {
        label: 'Skills to review',
        note: queue.length === 0 ? 'Nothing to review' : `${queue.length} need a look`,
        choose: () =>
          queue.length === 0
            ? library.close()
            : library.show({
                title: 'Skills to review',
                items: queue.map(({ skill, reasons }) => ({
                  label: skill.name,
                  note: reasons.join(', '),
                  choose: () => library.open(skill.name),
                })),
              }),
      },
      CANCEL,
    ],
  };
}

const byCount = (left, right) => right.count - left.count;

/**
 * How many skills there are on each shelf and from each source. The bars compare with the longest one.
 * A line shows its skills: `open` gets the filters for the list.
 */
export function numbersDialog(catalog, open) {
  const toItems = (rows) => {
    const most = Math.max(1, ...rows.map(({ count }) => count));
    return rows.map(({ label, count, filters }) => ({
      label,
      note: String(count),
      meter: count / most,
      choose: () => open({ query: '', shelf: ALL, set: ALL, ...filters }),
    }));
  };
  const trust = [...Map.groupBy(catalog.skills, (skill) => skill.trust)]
    .map(([level, skills]) => ({ level, count: skills.length }))
    .sort(byCount)
    .map(({ level, count }) => `${count} ${level}`);
  const tabs = [
    {
      title: 'Shelves',
      items: toItems(
        catalog.areas
          .filter(({ skillCount }) => skillCount > 0)
          .map(({ id, title, skillCount }) => ({ label: title, count: skillCount, filters: { shelf: id } }))
          .sort(byCount),
      ),
    },
    {
      title: 'Sources',
      items: toItems(
        catalog.sources.map(({ slug, title, skillCount }) => ({
          // One author can have several repositories.
          label: catalog.sources.filter((source) => source.title === title).length > 1 ? slug : title,
          count: skillCount,
          filters: { query: slug },
        })),
      ),
    },
    {
      title: 'Sets',
      items: toItems(
        catalog.collections
          .filter(({ skills }) => skills.length > 0)
          .map(({ id, title, skills }) => ({ label: title, count: skills.length, filters: { set: id } }))
          .sort(byCount),
      ),
    },
  ].filter(({ items }) => items.length > 0);
  return {
    title: 'The library in numbers',
    note: `${countSkills(catalog.skills.length)}: ${joinNames(trust)}.`,
    tabs,
    tab: 0,
    items: tabs[0]?.items ?? [{ label: 'Close' }],
  };
}
