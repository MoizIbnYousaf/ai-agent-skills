import { searchSkills } from './search.js';

export const ALL = 'all';
export const INSTALLED = 'installed';

/** The shelf filters above the list. */
export function getShelves(catalog) {
  const installed = catalog.skills.filter((skill) => skill.installStateLabel).length;
  return [
    { id: ALL, title: 'All', count: catalog.skills.length },
    ...catalog.areas
      .filter((area) => area.skillCount > 0)
      .map((area) => ({ id: area.id, title: area.title, count: area.skillCount })),
    ...(installed > 0 ? [{ id: INSTALLED, title: 'Installed', count: installed }] : []),
  ];
}

/** The set filters above the list. */
export function getSets(catalog) {
  const sets = catalog.collections.filter((collection) => collection.skills.length > 0);
  if (sets.length === 0) return [];
  return [
    { id: ALL, title: 'Any set' },
    ...sets.map(({ id, title, skills }) => ({ id, title, count: skills.length })),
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
 * A search is ranked and a set keeps its own order, so neither has headings.
 */
export function buildRows(catalog, { query, shelf, set }) {
  const members = set === ALL ? catalog.skills : catalog.collections.find(({ id }) => id === set).skills;
  const skills = members.filter((skill) => isOnShelf(skill, shelf));

  if (query.trim()) return searchSkills(skills, query).map((skill) => ({ skill }));
  if (set !== ALL) return skills.map((skill) => ({ skill }));
  return groupUnderHeadings(catalog, skills, shelf);
}
