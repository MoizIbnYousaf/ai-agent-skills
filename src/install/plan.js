import {
  getCollectionSkillsInOrder,
  printCollectionSuggestions,
  resolveCollection,
} from '../catalog/collections.js';
import { findSkillByName } from '../catalog/data.js';
import { resolveInstallOrder } from '../catalog/dependencies.js';
import { shouldTreatCatalogSkillAsHouse } from '../catalog/paths.js';
import { getActiveLibraryContext, loadSkillsJson } from '../library/active.js';
import { parseSource } from '../sources/parse.js';
import { colors } from '../ui/colors.js';
import {
  emitActionableError,
  emitJsonRecord,
  emitMachineLine,
  info,
  isJsonOutput,
  log,
  success,
  warn,
} from '../ui/output.js';
import { isForeignFolder, resolveSkillFolder } from './place.js';
import { getCatalogSkillSourceRef } from './provenance.js';
import { installSkill } from './skill.js';
import { installFromSource } from './source.js';

const pluralize = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`;

/** The requested skills plus everything they depend on, dependencies first. */
export function getCatalogInstallPlan(data, requestedNames, noDeps = false) {
  const orderedNames = noDeps ? [...new Set(requestedNames)] : resolveInstallOrder(data, requestedNames);
  return {
    orderedNames,
    requested: new Set(requestedNames),
    skills: orderedNames.map((name) => findSkillByName(data, name)).filter(Boolean),
  };
}

/**
 * Install a plan into every target folder.
 *
 * `sourceContext`, `sourceParsed` and `libraryRepo` describe the library the plan came from
 * when it is not the active one. `parseable` prints the dry run as records for other programs.
 * `force` replaces folders that this CLI did not install.
 */
export async function installCatalogPlan(
  plan,
  targets,
  {
    dryRun = false,
    force = false,
    title = 'Installing skills',
    summaryLine = null,
    sourceContext = getActiveLibraryContext(),
    sourceParsed = null,
    libraryRepo = null,
    parseable = false,
  } = {},
) {
  const entries = plan.skills.map((skill) => {
    const isHouse = shouldTreatCatalogSkillAsHouse(skill, sourceContext);
    const sourceRef = getCatalogSkillSourceRef(skill, { sourceContext, sourceParsed });
    if (!isHouse && sourceParsed && sourceParsed.type !== 'local' && isOnThisComputer(sourceRef)) {
      throw new Error(`The library entry for "${skill.name}" points to this computer: ${sourceRef}`);
    }
    return { skill, isHouse, sourceRef };
  });

  if (dryRun && parseable) {
    emitPlanRecords(plan, entries, targets);
    return true;
  }
  printPlan(plan, entries, targets, { dryRun, title, summaryLine });
  if (dryRun) {
    if (!force) warnAboutForeignFolders(entries, targets);
    return true;
  }

  const subpathsByRepo = groupSubpathsByRepo(entries);
  let completed = 0;
  for (const { skill, isHouse, sourceRef } of entries) {
    const installed = isHouse
      ? targets
          .map((target) =>
            installSkill(skill.name, target, { force, skill, sourceContext, sourceParsed, libraryRepo }),
          )
          .every(Boolean)
      : await installFromSource(sourceRef, {
          targets,
          skillFilters: [skill.name],
          force,
          fromCatalog: true,
          libraryRepo,
          prefetchSubpaths: subpathsByRepo.get(getRepoKey(parseSource(sourceRef))),
        });
    if (installed) completed++;
  }

  const failed = entries.length - completed;
  if (completed > 0) success(`\nFinished: ${pluralize(completed, 'skill')} completed`);
  if (failed > 0) {
    emitActionableError(
      `${pluralize(failed, 'skill')} failed during install`,
      'Run the source again with --dry-run or --list to inspect the install plan and failing source.',
      { code: 'INSTALL', machine: parseable },
    );
    process.exitCode = 1;
  }
  return completed > 0;
}

function warnAboutForeignFolders(entries, targets) {
  for (const target of targets) {
    for (const { skill } of entries) {
      const destination = resolveSkillFolder(target, skill.name);
      if (!isForeignFolder(destination)) continue;
      warn(`${destination} was not installed by ai-agent-skills. It is only replaced with --force.`);
    }
  }
}

/** A downloaded library may not pick files from the computer it is installed on. */
const isOnThisComputer = (sourceRef) => parseSource(sourceRef).type === 'local' || /^file:/i.test(sourceRef);

const getRepoKey = ({ url, ref }) => `${url}#${ref || ''}`;

function groupSubpathsByRepo(entries) {
  const groups = new Map();
  for (const { isHouse, sourceRef } of entries) {
    if (isHouse) continue;
    const parsed = parseSource(sourceRef);
    if (!parsed.subpath) continue;
    const key = getRepoKey(parsed);
    groups.set(key, [...(groups.get(key) || []), parsed.subpath]);
  }
  return groups;
}

function emitPlanRecords(plan, entries, targets) {
  const counts = { requested: plan.requested.size, resolved: entries.length };
  const tierOf = ({ isHouse }) => (isHouse ? 'house' : 'upstream');

  if (isJsonOutput()) {
    emitJsonRecord('install', { kind: 'plan', ...counts, targets });
    for (const entry of entries) {
      emitJsonRecord('install', {
        kind: 'install',
        skill: { name: entry.skill.name, tier: tierOf(entry), source: entry.sourceRef },
      });
    }
    return;
  }

  emitMachineLine('PLAN', [
    `requested=${counts.requested}`,
    `resolved=${counts.resolved}`,
    `targets=${targets.join(', ')}`,
  ]);
  for (const entry of entries) {
    emitMachineLine('INSTALL', [entry.skill.name, tierOf(entry), entry.sourceRef]);
  }
}

function printPlan({ orderedNames, requested }, entries, targets, { dryRun, title, summaryLine }) {
  log(
    dryRun
      ? `\n${colors.bold}Dry Run${colors.reset} (no changes made)\n`
      : `\n${colors.bold}${title}${colors.reset}`,
  );
  if (summaryLine) info(summaryLine);
  info(`Targets: ${targets.join(', ')}`);
  info(`Requested: ${pluralize(requested.size, 'skill')}`);
  info(`Resolved: ${pluralize(entries.length, 'skill')}`);
  if (entries.length > requested.size) info(`Dependency order: ${orderedNames.join(' -> ')}`);
  if (entries.some(({ isHouse, sourceRef, skill }) => !isHouse && sourceRef !== skill.source)) {
    info('Clone mode: sparse checkout');
  }

  for (const { skill, isHouse, sourceRef } of entries) {
    const origin = isHouse ? `bundled house copy from ${sourceRef}` : `live from ${sourceRef}`;
    const dependency = requested.has(skill.name) ? '' : ` ${colors.dim}(dependency)${colors.reset}`;
    log(`  ${colors.green}${skill.name}${colors.reset}${dependency} ${colors.dim}(${origin})${colors.reset}`);
  }
}

/** Install one skill, and what it depends on, from the active library. */
export async function installCatalogSkill(
  skillName,
  targets,
  { dryRun = false, force = false, noDeps = false } = {},
) {
  const data = loadSkillsJson();
  if (!findSkillByName(data, skillName)) {
    const results = targets.map((target) => installSkill(skillName, target, { dryRun, force }));
    if (results.includes(false)) process.exitCode = 1;
    return;
  }

  await installCatalogPlan(getCatalogInstallPlan(data, [skillName], noDeps), targets, {
    dryRun,
    force,
    title: `Installing ${skillName}`,
    summaryLine: dryRun ? `Would install: ${skillName}` : null,
  });
}

export async function installCollection(
  collectionId,
  targets,
  { dryRun = false, force = false, noDeps = false } = {},
) {
  const data = loadSkillsJson();
  const { collection, message, unknown } = resolveCollection(data, collectionId);

  if (!collection) {
    warn(message);
    if (unknown) printCollectionSuggestions(data);
    process.exitCode = 1;
    return;
  }
  if (message) info(message);

  const names = getCollectionSkillsInOrder(data, collection).map((skill) => skill.name);
  if (names.length === 0) {
    warn(`Collection "${collection.id}" has no installable skills.`);
    return;
  }

  const plan = getCatalogInstallPlan(data, names, noDeps);
  await installCatalogPlan(plan, targets, {
    dryRun,
    force,
    title: 'Installing Collection',
    summaryLine: `${dryRun ? 'Would install collection' : 'Collection'}: ${collection.title} [${collection.id}]`,
  });
}
