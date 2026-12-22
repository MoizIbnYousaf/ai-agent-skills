import { searchSkills } from './search.js';

export const ALL = 'all';
export const INSTALLED = 'installed';

/** The skills that a search and a set leave, on every shelf. */
export function findSkills(catalog, { query, set }) {
  const members = set === ALL ? catalog.skills : catalog.collections.find(({ id }) => id === set).skills;
  return query.trim() ? searchSkills(members, query) : members;
}

/** The shelf filters above the list, each with how many of `skills` it has. */
export function getShelves(catalog, skills = catalog.skills) {
  const countOn = (shelf) => skills.filter((skill) => isOnShelf(skill, shelf)).length;
  return [
    { id: ALL, title: 'All', count: skills.length },
    ...catalog.areas
      .filter((area) => area.skillCount > 0)
      .map(({ id, title }) => ({ id, title, count: countOn(id) })),
    ...(catalog.skills.some((skill) => skill.installStateLabel)
      ? [{ id: INSTALLED, title: 'Installed', count: countOn(INSTALLED) }]
      : []),
  ];
}

/** The sets to choose from. */
export function getSets(catalog) {
  const sets = catalog.collections.filter((collection) => collection.skills.length > 0);
  if (sets.length === 0) return [];
  return [
    { id: ALL, title: 'Every skill', description: 'The whole library' },
    ...sets.map(({ id, title, description, skills }) => ({ id, title, description, count: skills.length })),
  ];
}

function isOnShelf(skill, shelf) {
  if (shelf === ALL) return true;
  return shelf === INSTALLED ? Boolean(skill.installStateLabel) : skill.workArea === shelf;
}

function groupUnderHeadings(catalog, skills, shelf) {
  const isOneShelf = shelf !== ALL && shelf !== INSTALLED;
  const groups = Map.groupBy(skills, (skill) => (isOneShelf ? skill.branchTitle : skill.workAreaTitle));
  const order = isOneShelf
    ? catalog.areas.find((area) => area.id === shelf).branches.map((branch) => branch.title)
    : catalog.areas.map((area) => area.title);

  return [...groups]
    .sort(([left], [right]) => order.indexOf(left) - order.indexOf(right))
    .flatMap(([title, members], index) => [
      ...(index > 0 ? [{ gap: true }] : []),
      { heading: title, count: members.length, workArea: members[0].workArea },
      ...members.map((skill) => ({ skill })),
    ]);
}

/**
 * The list for the current filters: skills in order, with a heading and a gap around each group.
 * A search is ranked and a set keeps its own order, so neither is split up.
 */
export function buildRows(catalog, { query, shelf, set }) {
  const skills = findSkills(catalog, { query, set }).filter((skill) => isOnShelf(skill, shelf));

  if (query.trim()) return skills.map((skill) => ({ skill }));
  if (set !== ALL && skills.length > 0) {
    const { title } = catalog.collections.find(({ id }) => id === set);
    return [{ heading: title, count: skills.length }, ...skills.map((skill) => ({ skill }))];
  }
  return groupUnderHeadings(catalog, skills, shelf);
}
