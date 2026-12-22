import { getCollectionStartHere } from '../catalog/collections.js';
import { resolveCatalogSkillSelection } from '../catalog/search.js';
import {
  formatCount,
  formatWorkAreaTitle,
  getSkillMeta,
  getSkillWorkArea,
  getTier,
  getTierBadge,
  getWorkAreaMeta,
  getWorkAreas,
  serializeSkillForJson,
} from '../catalog/skill.js';
import { getInstalledSkillsInPath } from '../install/installed.js';
import { loadSkillsJson } from '../library/active.js';
import { sanitizeSkillContent } from '../security/content.js';
import { colors } from '../ui/colors.js';
import { DEFAULT_LIST_JSON_FIELDS } from '../ui/fields.js';
import { emitJsonRecord, info, log, warn } from '../ui/output.js';
import { announceCollection, formatSkillBadges, truncate } from './catalog-text.js';
import { emitCollectionError, emitPage, selectPage } from './read-json.js';

export function listInstalledSkillsInPath(destDir, label = 'global') {
  const installed = getInstalledSkillsInPath(destDir);

  if (installed.length === 0) {
    warn(`No skills installed in ${label}`);
    info(`Location: ${destDir}`);
    return;
  }

  log(`\n${colors.bold}Installed Skills${colors.reset} (${installed.length} in ${label})\n`);
  log(`${colors.dim}Location: ${destDir}${colors.reset}\n`);
  for (const name of installed) log(`  ${colors.green}${name}${colors.reset}`);

  const target = label === 'global' || label === 'project' ? `--${label}` : `--agent ${label}`;
  log(`\n${colors.dim}Sync:      npx ai-agent-skills sync <name> ${target}${colors.reset}`);
  log(`${colors.dim}Uninstall: npx ai-agent-skills uninstall <name> ${target}${colors.reset}`);
}

export function emitInstalledSkillsJson(targets) {
  for (const { label, path } of targets) {
    const installed = getInstalledSkillsInPath(path);
    emitJsonRecord('list', { kind: 'scope', scope: label, path, total: installed.length });
    for (const name of installed) {
      emitJsonRecord('list', { kind: 'item', scope: label, skill: { name, installState: 'installed' } });
    }
  }
}

export function emitListJson(
  category = null,
  tags = null,
  collectionId = null,
  workArea = null,
  options = {},
) {
  const { data, installStateIndex, collectionResult, skills } = resolveCatalogSkillSelection(
    category,
    tags,
    collectionId,
    workArea,
  );
  const { collection } = collectionResult;
  const fields = options.fields ?? DEFAULT_LIST_JSON_FIELDS;
  const filters = { category, tags, collection: collectionId, workArea };

  if (collectionId && !collection) {
    emitCollectionError(
      'list',
      { filters, fields, limit: options.limit ?? null, offset: options.offset ?? 0 },
      collectionResult,
    );
    return;
  }

  const page = selectPage(skills, (skill) => serializeSkillForJson(data, skill, installStateIndex), {
    ...options,
    fields,
  });
  const summary = {
    ...page.counts,
    filters,
    collection: collection && {
      id: collection.id,
      title: collection.title,
      description: collection.description,
    },
  };
  emitPage('list', summary, 'skill', page.items);
}

export function listSkills(category = null, tags = null, collectionId = null, workArea = null) {
  if (!announceCollection(loadSkillsJson(), collectionId)) return;

  const selection = resolveCatalogSkillSelection(category, tags, collectionId, workArea);
  if (selection.skills.length === 0) {
    if (category || workArea || tags || collectionId) {
      warn('No skills found matching filters');
      log(`\n${colors.dim}Try: npx ai-agent-skills list${colors.reset}`);
    } else {
      warn('No skills found in skills.json');
    }
    return;
  }

  if (selection.collectionResult.collection) printCollection(selection);
  else printShelves(selection);

  log(`${colors.dim}* = featured  ✓ = verified${colors.reset}`);
  log(`\nInstall: ${colors.cyan}npx ai-agent-skills install <skill-name>${colors.reset}`);
  log(`Work areas: ${colors.cyan}npx ai-agent-skills list --work-area frontend${colors.reset}`);
  log(`Filter:  ${colors.cyan}npx ai-agent-skills list --category development${colors.reset}`);
  log(`Collections: ${colors.cyan}npx ai-agent-skills collections${colors.reset}`);
}

function printCollection(selection) {
  const { skills } = selection;
  const { collection } = selection.collectionResult;
  const counts = [
    formatCount(skills.length, 'pick'),
    formatCount(countDistinct(skills.map(getSkillWorkArea)), 'shelf', 'shelves'),
    formatCount(countDistinct(skills.map((skill) => skill.source)), 'source repo', 'source repos'),
  ];

  log(
    `${colors.blue}${colors.bold}${collection.title}${colors.reset} ${colors.dim}[${collection.id}]${colors.reset}`,
  );
  log(`${colors.dim}${collection.description}${colors.reset}\n`);
  log(`${colors.dim}Start here:${colors.reset} ${getCollectionStartHere(collection).join(', ')}`);
  log(`${colors.dim}${counts.join(' · ')}${colors.reset}\n`);

  for (const skill of skills) printSkill(selection, skill);
}

function printShelves(selection) {
  const { data, skills } = selection;
  const skillsByShelf = Object.groupBy(skills, (skill) => getSkillWorkArea(skill) ?? 'other');
  const knownShelves = getWorkAreas(data).map((area) => area.id);
  const shelves = [...new Set([...knownShelves, ...Object.keys(skillsByShelf).sort()])].filter(
    (id) => skillsByShelf[id],
  );
  const { house, upstream } = countTiers(skills);
  const counts = [
    `${formatCount(skills.length, 'pick')} on ${formatCount(shelves.length, 'shelf', 'shelves')}`,
    formatCount(house, 'house copy', 'house copies'),
    formatCount(upstream, 'cataloged upstream pick'),
  ];

  log(`\n${colors.bold}Curated Library${colors.reset}`);
  log(`${colors.dim}${counts.join(' · ')}${colors.reset}`);
  log(`${colors.dim}Browse by shelf first.${colors.reset}\n`);

  for (const id of shelves) printShelf(selection, id, skillsByShelf[id]);
}

function printShelf(selection, id, skills) {
  const meta = getWorkAreaMeta(selection.data, id);
  const title = meta ? meta.title : formatWorkAreaTitle(id);
  const { house, upstream } = countTiers(skills);
  const counts = [
    formatCount(skills.length, 'pick'),
    formatCount(house, 'house copy', 'house copies'),
    formatCount(upstream, 'upstream pick'),
  ];

  log(
    `${colors.blue}${colors.bold}${title.toUpperCase()}${colors.reset} ${colors.dim}${counts.join(' · ')}${colors.reset}`,
  );
  if (meta?.description) log(`${colors.dim}${meta.description}${colors.reset}`);
  for (const skill of skills) printSkill(selection, skill);
  log('');
}

function printSkill(selection, skill) {
  const note = sanitizeSkillContent(skill.whyHere || skill.description).content;
  const featured = skill.featured ? ` ${colors.yellow}*${colors.reset}` : '';
  const verified = skill.verified ? ` ${colors.green}✓${colors.reset}` : '';
  const badges = `${getTierBadge(skill)}${formatSkillBadges(selection, skill, colors.dim)}`;

  log(`  ${colors.green}${skill.name}${colors.reset}${featured}${verified} ${badges}`);
  log(`    ${colors.dim}${getSkillMeta(skill, false)}${colors.reset}`);
  log(`    ${colors.dim}Why:${colors.reset} ${truncate(note, 88)}`);
}

function countDistinct(values) {
  return new Set(values.filter(Boolean)).size;
}

function countTiers(skills) {
  const house = skills.filter((skill) => getTier(skill) === 'house').length;
  return { house, upstream: skills.length - house };
}
