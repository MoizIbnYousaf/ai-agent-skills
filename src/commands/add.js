import { findSkillByName, loadCatalogData, normalizeSkill } from '../catalog/data.js';
import {
  addSkillToCollections,
  commitCatalogData,
  currentCatalogTimestamp,
  currentIsoDay,
  ensureCollectionIdsExist,
  normalizeListInput,
} from '../catalog/mutations.js';
import { requireWorkspaceContext } from '../library/active.js';
import { getBundledLibraryContext } from '../library/context.js';
import { parseSource } from '../sources/parse.js';
import { colors } from '../ui/colors.js';
import { log, success } from '../ui/output.js';
import { promptForEditorialFields } from '../ui/prompts.js';
import { emitNewEntryDryRun, formatPlacement, getEditorialFields } from './catalog-entry.js';
import { catalogSkills } from './catalog.js';
import { vendorSkill } from './vendor.js';

export async function addSkillToWorkspace(source, options = {}) {
  const context = requireWorkspaceContext('add');
  if (!context) return false;

  const { type } = parseSource(source);
  if (type === 'catalog') return addBundledSkill(source, options, context);
  if (type === 'github') return catalogSkills(source, options);
  return vendorSkill(source, options);
}

async function addBundledSkill(skillName, options, context) {
  const skill = findSkillByName(loadCatalogData(getBundledLibraryContext()), skillName);
  if (!skill) throw new Error(`Bundled skill "${skillName}" not found.`);

  const catalog = loadCatalogData(context);
  if (findSkillByName(catalog, skill.name)) {
    throw new Error(`Skill "${skill.name}" already exists in this workspace.`);
  }

  const fields = await promptForEditorialFields(
    {
      ...getEditorialFields(options, skill),
      category: options.category || skill.category,
      tags: options.tags || skill.tags,
      labels: options.labels || skill.labels,
    },
    {
      command: 'add',
      title: 'Add bundled skill to this workspace',
      skillName: skill.name,
      sourceLabel: skill.source,
    },
  );
  const collectionIds = ensureCollectionIdsExist(fields.collections, catalog, context);
  const entry = buildWorkspaceEntry(skill, fields);

  if (options.dryRun) {
    emitNewEntryDryRun('add', `Add ${entry.name} to workspace catalog`, entry, collectionIds);
    return true;
  }

  commitCatalogData(
    {
      ...catalog,
      updated: currentCatalogTimestamp(),
      skills: [...catalog.skills, entry],
      collections: addSkillToCollections(catalog.collections, entry.name, collectionIds),
    },
    context,
  );
  success(`Added ${entry.name} to the workspace library`);
  log(`${colors.dim}${formatPlacement(entry)} · ${entry.source}${colors.reset}`);
  return true;
}

/** The workspace points at the skill's source instead of holding its files, so it is an upstream entry. */
function buildWorkspaceEntry(skill, fields) {
  return normalizeSkill({
    name: skill.name,
    description: fields.description,
    category: String(fields.category).trim(),
    workArea: String(fields.workArea).trim(),
    branch: String(fields.branch).trim(),
    author: skill.author,
    source: skill.source,
    license: skill.license,
    tier: 'upstream',
    distribution: 'live',
    vendored: false,
    installSource: skill.installSource || `${skill.source}/${skill.path}`,
    tags: normalizeListInput(fields.tags),
    labels: normalizeListInput(fields.labels),
    requires: skill.requires,
    featured: false,
    verified: false,
    origin: 'curated',
    trust: String(fields.trust).trim(),
    syncMode: 'live',
    sourceUrl: skill.sourceUrl || '',
    whyHere: String(fields.whyHere).trim(),
    lastVerified: '',
    notes: String(fields.notes).trim(),
    addedDate: currentIsoDay(),
    lastCurated: currentCatalogTimestamp(),
  });
}
