import { getCollectionSkillsInOrder, resolveCollection } from '../catalog/collections.js';
import { findSkillByName, loadCatalogData } from '../catalog/data.js';
import { buildDependencyGraph } from '../catalog/dependencies.js';
import { shouldTreatCatalogSkillAsHouse } from '../catalog/paths.js';
import { createLibraryContext } from '../library/context.js';
import { uniqueSkillFilters } from '../sources/discover.js';
import { sanitizeGitUrl } from '../sources/parse.js';
import { colors } from '../ui/colors.js';
import {
  DEFAULT_REMOTE_INSTALL_LIST_JSON_FIELDS,
  paginateItems,
  parseFieldMask,
  selectObjectFields,
} from '../ui/fields.js';
import {
  emitActionableError,
  emitJsonRecord,
  emitMachineLine,
  isJsonOutput,
  isMachineReadableOutput,
  log,
  warn,
} from '../ui/output.js';
import { promptConfirm } from '../ui/prompts.js';
import { getCatalogInstallPlan, installCatalogPlan } from './plan.js';
import { getLibraryRepoProvenance, getSourceLabel } from './provenance.js';

/** Install from a source that is itself a library, using its catalog to choose and order skills. */
export async function installFromWorkspaceSource(
  source,
  { parsed, rootDir },
  { targets, skillFilters, collectionId, listMode, yes, dryRun, force, noDeps, readOptions },
) {
  const context = createLibraryContext(rootDir, 'workspace');
  const data = loadCatalogData(context);
  const sourceLabel = getSourceLabel(parsed, source);

  const problem = findCatalogProblem(data);
  if (problem) {
    return refuse(
      `Remote library catalog is invalid: ${sourceLabel}`,
      `Run \`npx ai-agent-skills validate\` inside the shared library and fix: ${problem}`,
      'CATALOG',
    );
  }

  const selected = selectLibrarySkills(data, { source, sourceLabel, skillFilters, collectionId });
  if (!selected) return false;

  if (listMode) {
    const skills = selected.map((skill) => ({
      ...skill,
      tier: shouldTreatCatalogSkillAsHouse(skill, context) ? 'house' : 'upstream',
    }));
    printLibrarySkills(sourceLabel, skills, readOptions);
    return true;
  }
  if (selected.length === 0) {
    return refuse(
      `No installable skills found in ${sourceLabel}`,
      'Add skills to the shared library first, then retry.',
      'EMPTY',
    );
  }

  const isWholeLibrary = !collectionId && skillFilters.length === 0 && selected.length > 1;
  if (isWholeLibrary && !yes && process.stdin.isTTY) {
    const confirmed = await promptConfirm(`Install all ${selected.length} skills from ${sourceLabel}`, true);
    if (!confirmed) {
      warn('Install cancelled.');
      return false;
    }
  }

  const names = selected.map((skill) => skill.name);
  return installCatalogPlan(getCatalogInstallPlan(data, names, noDeps), targets, {
    dryRun,
    force,
    title: `Installing ${sourceLabel}`,
    summaryLine: dryRun ? `Would install from ${sourceLabel}` : null,
    sourceContext: context,
    sourceParsed: parsed,
    libraryRepo: getLibraryRepoProvenance(parsed),
    parseable: isMachineReadableOutput(),
  });
}

function refuse(message, hint, code) {
  emitActionableError(message, hint, { code });
  process.exitCode = 1;
  return false;
}

function findCatalogProblem(data) {
  const names = data.skills.map((skill) => skill.name);
  const duplicate = names.find((name, index) => names.indexOf(name) !== index);
  return duplicate ? `Duplicate skill name: ${duplicate}` : buildDependencyGraph(data).errors[0];
}

/** Returns null, after explaining why, when the request does not match the catalog. */
function selectLibrarySkills(data, { source, sourceLabel, skillFilters, collectionId }) {
  const listHint = `Run: npx ai-agent-skills install ${sanitizeGitUrl(source)} --list`;

  if (collectionId && skillFilters.length > 0) {
    refuse(
      'Cannot combine --collection and --skill',
      'Choose one selection mode and retry.',
      'INVALID_FLAGS',
    );
    return null;
  }

  if (collectionId) {
    const { collection, message } = resolveCollection(data, collectionId);
    if (collection) return getCollectionSkillsInOrder(data, collection);
    refuse(message, listHint, 'COLLECTION');
    return null;
  }

  if (skillFilters.length === 0) return data.skills;

  const filters = uniqueSkillFilters(skillFilters);
  const missing = filters.find((filter) => !findSkillByName(data, filter));
  if (missing) {
    refuse(`Skill "${missing}" not found in ${sourceLabel}`, listHint, 'SKILL');
    return null;
  }
  return filters.map((filter) => findSkillByName(data, filter));
}

function printLibrarySkills(sourceLabel, skills, readOptions) {
  if (isJsonOutput()) {
    emitLibrarySkillsJson(sourceLabel, skills, readOptions);
    return;
  }

  if (isMachineReadableOutput()) {
    emitMachineLine('LIBRARY', [sourceLabel, skills.length]);
    for (const { name, tier, workArea, branch, whyHere } of skills) {
      emitMachineLine('SKILL', [name, tier, workArea, branch, whyHere]);
    }
    return;
  }

  log(`\n${colors.bold}${sourceLabel}${colors.reset} (${skills.length} skills)\n`);
  for (const { name, tier, workArea, whyHere } of skills) {
    log(
      `  ${colors.green}${name}${colors.reset}\t${colors.dim}${tier}${colors.reset}\t${workArea}\t${whyHere}`,
    );
  }
}

function emitLibrarySkillsJson(sourceLabel, skills, { fields: requestedFields, limit, offset }) {
  const fields = parseFieldMask(requestedFields, DEFAULT_REMOTE_INSTALL_LIST_JSON_FIELDS);
  const records = skills.map(({ name, tier, workArea, branch, whyHere, description }) =>
    selectObjectFields({ name, tier, workArea, branch, whyHere, description }, fields),
  );
  const { items, ...page } = paginateItems(records, limit, offset);

  emitJsonRecord('install', {
    kind: 'summary',
    source: sourceLabel,
    total: page.total,
    returned: page.returned,
    limit: page.limit,
    offset: page.offset,
    fields,
  });
  for (const skill of items) emitJsonRecord('install', { kind: 'item', skill });
}
