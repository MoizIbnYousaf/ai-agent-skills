import { getMainTargets, getOtherAgentTargets } from './install-targets.js';

/*
 * A dialog is data. A menu has `items` and `choose`; a text dialog has `value` and `submit`.
 * `library` is what app.js lets a dialog do: show, close, install, change, open and find.
 */

const CANCEL = { label: 'Cancel' };

/** Ask where to install. `args` is what to install: a skill name, or a set. */
export function installDialog(library, { name, args }) {
  const install = (target) => library.install({ name, args: [...args, ...target.args], done: target.done });
  const others = {
    label: 'Another agent',
    note: 'Codex, Cursor, Gemini and more',
    choose: () =>
      library.show({
        title: `Install ${name}`,
        note: 'Which agent is it for?',
        items: getOtherAgentTargets(library).map((target) => ({ ...target, choose: () => install(target) })),
      }),
  };
  return {
    title: `Install ${name}`,
    note: 'Where should it go?',
    items: [
      ...getMainTargets(library).map((target) => ({ ...target, choose: () => install(target) })),
      others,
      CANCEL,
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

const shelfItems = (library, choose) =>
  library.shelves().map(({ id, title, description }) => ({
    label: title,
    note: description,
    choose: () => choose(id),
  }));

function placeDialog(library, { name, branch = '', place }) {
  return {
    title: `Shelf for ${name}`,
    note: 'Which shelf does it belong on?',
    items: shelfItems(library, (area) =>
      library.show({
        title: `Group for ${name}`,
        note: 'The heading it sits under on that shelf, like Testing.',
        value: branch,
        submit: (group) => place(area, group),
      }),
    ),
  };
}

const TRUST_LEVELS = [
  { id: 'listed', note: 'In the library. Not checked yet.' },
  { id: 'reviewed', note: 'Read, and good enough to recommend.' },
  { id: 'verified', note: 'Tested by you. Records today as the date.' },
];

/** Fields edited as one line of text. Notes, tags and labels may be cleared. */
const TEXT_FIELDS = [
  { id: 'why', label: 'Why it is here', note: 'What people read before they install it.', key: 'whyHere' },
  { id: 'description', label: 'Description', note: 'What it does, in a sentence.', key: 'description' },
  { id: 'tags', label: 'Tags', note: 'Search words, separated by commas.', key: 'tags', optional: true },
  {
    id: 'labels',
    label: 'Labels',
    note: 'Your own labels, separated by commas.',
    key: 'labels',
    optional: true,
  },
  { id: 'notes', label: 'Private notes', note: 'Only you see these.', key: 'notes', optional: true },
];

/** Edit one entry of a library. */
export function editDialog(library, skill) {
  const change = (args, done) => library.change(['curate', skill.name, ...args], done);

  const editField = ({ id, label, note, key, optional }) => ({
    label,
    note,
    choose: () =>
      library.show({
        title: `${label}: ${skill.name}`,
        note,
        value: [skill[key] || ''].flat().join(', '),
        optional,
        submit: (value) => change([`--${id}`, value], `Saved ${label.toLowerCase()} for ${skill.name}`),
      }),
  });

  return {
    title: `Edit ${skill.name}`,
    items: [
      ...TEXT_FIELDS.map(editField),
      {
        label: 'Shelf',
        note: `${skill.workAreaTitle} / ${skill.branchTitle}`,
        choose: () =>
          library.show(
            placeDialog(library, {
              name: skill.name,
              branch: skill.branch,
              place: (area, group) => change(['--area', area, '--branch', group], `Moved ${skill.name}`),
            }),
          ),
      },
      {
        label: 'Trust',
        note: `Now: ${skill.trust}`,
        choose: () =>
          library.show({
            title: `How far do you trust ${skill.name}?`,
            items: TRUST_LEVELS.map(({ id, note }) => ({
              label: id,
              note,
              choose: () => change(['--trust', id], `${skill.name} is now ${id}`),
            })),
          }),
      },
      {
        label: skill.featured ? 'Stop featuring it' : 'Feature it',
        note: 'Featured skills come first in lists.',
        choose: () =>
          change(
            [skill.featured ? '--unfeature' : '--feature'],
            skill.featured ? `${skill.name} is no longer featured` : `${skill.name} is featured`,
          ),
      },
      {
        label: 'Remove from the library',
        note: 'Takes it off its shelf and out of its sets.',
        choose: () =>
          library.show({
            title: `Remove ${skill.name}?`,
            note: 'This edits skills.json. Copies people installed stay where they are.',
            items: [
              { label: 'Keep it' },
              { label: 'Remove it', choose: () => change(['--remove', '--yes'], `Removed ${skill.name}`) },
            ],
          }),
      },
      CANCEL,
    ],
  };
}

function addDialog(library, { name, command }) {
  return placeDialog(library, {
    name,
    place: (area, branch) =>
      library.show({
        title: `Why is ${name} here?`,
        note: 'What people read before they install it.',
        value: '',
        submit: (why) =>
          library.change(
            [...command, '--area', area, '--branch', branch, '--why', why],
            `Added ${name}`,
            name,
          ),
      }),
  });
}

const addFromCollection = (library) => ({
  title: 'Add a skill from AI Agent Skills',
  note: 'Its name, like frontend-design or pdf.',
  value: '',
  submit: (name) => library.show(addDialog(library, { name, command: ['add', name] })),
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
          library.show(addDialog(library, { name, command: ['catalog', source, '--skill', name] })),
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
