import { levenshteinDistance, resolveCatalogSkillSelection, sortSkillsForSearch } from '../catalog/search.js';
import {
  formatWorkAreaTitle,
  getOrigin,
  getSkillBranch,
  getSkillWorkArea,
  getTrust,
  serializeSkillForJson,
} from '../catalog/skill.js';
import { loadSkillsJson } from '../library/active.js';
import { sanitizeSkillContent } from '../security/content.js';
import { colors } from '../ui/colors.js';
import { DEFAULT_LIST_JSON_FIELDS } from '../ui/fields.js';
import { log, warn } from '../ui/output.js';
import { announceCollection, formatSkillBadges, truncate } from './catalog-text.js';
import { emitCollectionError, emitPage, selectPage } from './read-json.js';

export function emitSearchJson(query, category = null, collectionId = null, workArea = null, options = {}) {
  const selection = resolveCatalogSkillSelection(category, null, collectionId, workArea);
  const { data, installStateIndex, collectionResult } = selection;
  const fields = options.fields ?? DEFAULT_LIST_JSON_FIELDS;
  const filters = { category, collection: collectionId, workArea };

  if (collectionId && !collectionResult.collection) {
    emitCollectionError(
      'search',
      { query, filters, fields, limit: options.limit ?? null, offset: options.offset ?? 0 },
      collectionResult,
    );
    return;
  }

  const matches = findMatches(selection, query);
  const page = selectPage(matches, (skill) => serializeSkillForJson(data, skill, installStateIndex), {
    ...options,
    fields,
  });
  const suggestions = matches.length === 0 ? suggestSkillNames(data, query) : [];
  emitPage('search', { query, ...page.counts, filters, suggestions }, 'skill', page.items);
}

export function searchSkills(query, category = null, collectionId = null, workArea = null) {
  if (!announceCollection(loadSkillsJson(), collectionId)) return;

  const selection = resolveCatalogSkillSelection(category, null, collectionId, workArea);
  const matches = findMatches(selection, query);

  if (matches.length === 0) {
    warn(`No skills found matching "${query}"`);
    const suggestions = suggestSkillNames(selection.data, query);
    if (suggestions.length > 0) {
      log(`\n${colors.dim}Did you mean: ${suggestions.join(', ')}?${colors.reset}`);
    }
    return;
  }

  const { collection } = selection.collectionResult;
  const scope = collection ? ` in ${collection.title}` : '';
  log(`\n${colors.bold}Search Results${colors.reset} (${matches.length} matches${scope})\n`);
  for (const skill of matches) printMatch(selection, skill);
}

function findMatches({ data, skills }, query) {
  const needle = query.toLowerCase();
  const matches = skills.filter((skill) =>
    [skill.name, skill.description, skill.workArea, skill.branch, skill.category, ...(skill.tags || [])].some(
      (text) => text?.toLowerCase().includes(needle),
    ),
  );
  return sortSkillsForSearch(data, matches, query);
}

function suggestSkillNames(data, query) {
  return data.skills
    .map(({ name }) => ({ name, distance: levenshteinDistance(name, query) }))
    .filter(({ distance }) => distance <= 4)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 3)
    .map(({ name }) => name);
}

function printMatch(selection, skill) {
  const workArea = getSkillWorkArea(skill);
  const branch = getSkillBranch(skill);
  const shelf = workArea && branch ? `${formatWorkAreaTitle(workArea)} / ${branch}` : skill.category;
  const badges = formatSkillBadges(selection, skill, colors.magenta);

  log(`${colors.green}${skill.name}${colors.reset} ${colors.dim}[${shelf}]${colors.reset}${badges}`);
  log(`  ${colors.dim}${getOrigin(skill)} · ${getTrust(skill)} · ${skill.source}${colors.reset}`);
  log(`  ${truncate(sanitizeSkillContent(skill.description).content, 75)}`);
  log('');
}
