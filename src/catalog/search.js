import { buildInstallStateIndex } from '../install/state.js';
import { loadSkillsJson } from '../library/active.js';
import { filterSkillsByCollection } from './collections.js';
import { sortSkillsByCuration } from './curation.js';

function scoreName(name, needle) {
  if (name === needle) return 5000;
  if (name.startsWith(needle)) return 3000;
  return name.includes(needle) ? 1800 : 0;
}

function scoreTags(tags, needle) {
  if (tags.includes(needle)) return 900;
  return tags.some((tag) => tag.includes(needle)) ? 300 : 0;
}

function getSearchMatchScore(skill, needle) {
  const lower = (field) => (skill[field] || '').toLowerCase();
  const tags = (skill.tags || []).map((tag) => tag.toLowerCase());

  let score = scoreName(lower('name'), needle) + scoreTags(tags, needle);
  if (lower('workArea') === needle) score += 1200;
  if (lower('branch') === needle) score += 1200;
  if (lower('category') === needle) score += 1000;
  if (lower('description').includes(needle)) score += 500;
  return score;
}

/** Best matches first. Equal matches stay in curation order. */
export function sortSkillsForSearch(data, skills, query) {
  const needle = query.toLowerCase();
  return sortSkillsByCuration(data, skills)
    .map((skill) => ({ skill, score: getSearchMatchScore(skill, needle) }))
    .sort((left, right) => right.score - left.score)
    .map(({ skill }) => skill);
}

export function resolveCatalogSkillSelection(category, tags, collectionId, workArea) {
  const data = loadSkillsJson();
  let { skills } = data;

  if (category) {
    skills = skills.filter((skill) => skill.category === category.toLowerCase());
  }
  if (workArea) {
    skills = skills.filter((skill) => (skill.workArea || '').toLowerCase() === workArea.toLowerCase());
  }
  if (tags) {
    const wanted = tags.split(',').map((tag) => tag.trim().toLowerCase());
    skills = skills.filter((skill) => skill.tags && wanted.some((tag) => skill.tags.includes(tag)));
  }

  const collectionResult = filterSkillsByCollection(data, skills, collectionId);
  return {
    data,
    installStateIndex: buildInstallStateIndex(),
    collectionResult,
    // A collection has its own order. An unknown one has no skills to sort.
    skills: collectionId ? collectionResult.skills : sortSkillsByCuration(data, skills),
  };
}

/** How many single-letter edits turn one word into the other, for "did you mean" suggestions. */
export function levenshteinDistance(a, b) {
  let previous = Array.from({ length: a.length + 1 }, (_, index) => index);

  for (let i = 1; i <= b.length; i++) {
    const current = [i];
    for (let j = 1; j <= a.length; j++) {
      const substitution = previous[j - 1] + (a[j - 1] === b[i - 1] ? 0 : 1);
      current[j] = Math.min(substitution, current[j - 1] + 1, previous[j] + 1);
    }
    previous = current;
  }

  return previous[a.length];
}
