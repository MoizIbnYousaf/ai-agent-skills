import { getCollections } from './collections.js';
import { humanizeSlug } from './titles.js';

const ORIGIN_SCORES = { authored: 240, adapted: 160 };
const DEFAULT_ORIGIN_SCORE = 80;

/**
 * How strongly the curators back each skill. Being in a collection outweighs everything else,
 * and skills with the same score keep the order the collections list them in.
 */
export function rankByCuration(data) {
  const names = getCollections(data).flatMap((collection) => collection.skills || []);
  const shelfOrder = new Map([...new Set(names)].map((name, index) => [name, index]));

  const score = (skill) => {
    let total = ORIGIN_SCORES[skill.origin] || DEFAULT_ORIGIN_SCORE;
    if (shelfOrder.has(skill.name)) total += 1000;
    if (skill.featured) total += 400;
    if (skill.verified || skill.trust === 'verified') total += 360;
    else if (skill.featured) total += 180;
    return total;
  };

  const compare = (left, right) =>
    score(right) - score(left) ||
    (shelfOrder.get(left.name) ?? 0) - (shelfOrder.get(right.name) ?? 0) ||
    humanizeSlug(left.name).localeCompare(humanizeSlug(right.name));

  return { score, compare };
}

export function sortSkillsByCuration(data, skills) {
  return [...skills].sort(rankByCuration(data).compare);
}

/** Skills worth a look next: from the same shelf first, then from the same collections. */
export function getSiblingRecommendations(data, skill, limit) {
  const companions = new Set(
    getCollections(data)
      .filter((collection) => collection.skills?.includes(skill.name))
      .flatMap((collection) => collection.skills),
  );

  const closeness = (candidate) => {
    let total = 0;
    if (candidate.workArea === skill.workArea) total += 2000;
    if (companions.has(candidate.name)) total += 1400;
    if (candidate.source === skill.source) total += 250;
    return total;
  };

  const siblings = data.skills.filter(
    (candidate) =>
      candidate.name !== skill.name &&
      (candidate.workArea === skill.workArea || companions.has(candidate.name)),
  );
  return sortSkillsByCuration(data, siblings)
    .sort((left, right) => closeness(right) - closeness(left))
    .slice(0, limit);
}
