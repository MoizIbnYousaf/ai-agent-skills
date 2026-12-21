import fs from 'node:fs';
import path from 'node:path';

import { isManagedWorkspaceRoot } from '../library/context.js';
import { copyDir, isSafePath } from '../security/files.js';
import { findDiscoveredSkill, openSource, uniqueSkillFilters } from '../sources/discover.js';
import { parseSource, sanitizeGitUrl } from '../sources/parse.js';
import { colors } from '../ui/colors.js';
import {
  DEFAULT_INSTALL_LIST_JSON_FIELDS,
  paginateItems,
  parseFieldMask,
  selectObjectFields,
} from '../ui/fields.js';
import {
  emitActionableError,
  emitJsonRecord,
  error,
  info,
  isJsonOutput,
  isMachineReadableOutput,
  log,
  success,
  warn,
} from '../ui/output.js';
import { writeInstalledMeta } from './metadata.js';
import { buildInstallSourceRef, buildRepoId, getSourceLabel } from './provenance.js';
import { installFromWorkspaceSource } from './shared-library.js';
import { resolveScopeLabel } from './targets.js';

export function isImplicitSourceCommand(command) {
  return parseSource(command).type !== 'catalog';
}

/**
 * Install skills from a GitHub repository, a git URL or a local folder.
 *
 * A source that is itself a library built with this CLI installs through its own catalog.
 *
 * `fromCatalog` marks one skill out of a larger install plan: its folder is used as it is, and
 * only its result is printed. `prefetchSubpaths` lists the other folders of the same repository
 * in that plan, so one download covers them all.
 */
export async function installFromSource(
  source,
  {
    targets,
    skillFilters = [],
    collectionId = null,
    listMode = false,
    yes = false,
    dryRun = false,
    noDeps = false,
    readOptions = {},
    fromCatalog = false,
    libraryRepo = null,
    prefetchSubpaths,
  },
) {
  const parsed = parseSource(source);
  try {
    const showProgress = !fromCatalog && !(isMachineReadableOutput() && (listMode || dryRun));
    if (parsed.type !== 'local' && showProgress) info(`Cloning ${source}...`);

    const prepared = openSource(source, { parsed, prefetchSubpaths });
    if (!fromCatalog && isManagedWorkspaceRoot(prepared.rootDir)) {
      return await installFromWorkspaceSource(source, prepared, {
        targets,
        skillFilters,
        collectionId,
        listMode,
        yes,
        dryRun,
        noDeps,
        readOptions,
      });
    }

    const discovered = prepared.skills;
    if (discovered.length === 0) {
      warn('No skills found in source');
      return false;
    }

    if (listMode) {
      listDiscoveredSkills(source, parsed, discovered, readOptions);
      return true;
    }

    const selected = selectSkills(discovered, [...skillFilters, parsed.skillFilter]);
    if (!selected) return false;

    if (dryRun) {
      printDryRun(selected, { parsed, targets, usedSparse: prepared.usedSparse });
      return true;
    }
    return copySkills(selected, { parsed, targets, libraryRepo, printTotal: !fromCatalog });
  } catch (cause) {
    reportSourceError(cause);
    return false;
  }
}

function listDiscoveredSkills(source, parsed, discovered, readOptions) {
  if (isJsonOutput()) {
    emitDiscoveredSkillsJson(getSourceLabel(parsed, source), discovered, readOptions);
    return;
  }

  log(`\n${colors.bold}Available Skills${colors.reset} (${discovered.length} found)\n`);
  for (const { name, description } of discovered) {
    log(`  ${colors.green}${name}${colors.reset}`);
    if (description) log(`    ${colors.dim}${description}${colors.reset}`);
  }
  log(`\n${colors.dim}Install: npx ai-agent-skills ${source} --skill <name>${colors.reset}`);
}

function emitDiscoveredSkillsJson(sourceLabel, discovered, { fields: requestedFields, limit, offset }) {
  const fields = parseFieldMask(requestedFields, DEFAULT_INSTALL_LIST_JSON_FIELDS);
  const skills = discovered.map(({ name, description, relativeDir }) =>
    selectObjectFields({ name, description, relativeDir: getSubpath(relativeDir) }, fields),
  );
  const { items, ...page } = paginateItems(skills, limit, offset);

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

/** Pick the skills named by `--skill` or `owner/repo@skill`. With no names, take them all. */
function selectSkills(discovered, requestedFilters) {
  const filters = uniqueSkillFilters(requestedFilters);

  if (filters.length === 0) {
    const [first] = discovered;
    if (discovered.length > 1) info(`Installing all ${discovered.length} skills`);
    else info(`Found: ${first.name}${first.description ? ` - ${first.description}` : ''}`);
    return discovered;
  }
  if (filters.includes('*')) return discovered;

  const missing = filters.find((filter) => !findDiscoveredSkill(discovered, filter));
  if (missing) {
    error(`Skill "${missing}" not found in source`);
    log(`\n${colors.dim}Available skills:${colors.reset}`);
    for (const { name } of discovered) log(`  ${colors.green}${name}${colors.reset}`);
    process.exitCode = 1;
    return null;
  }
  return filters.map((filter) => findDiscoveredSkill(discovered, filter));
}

function printDryRun(skills, { parsed, targets, usedSparse }) {
  log(`\n${colors.bold}Dry Run${colors.reset} (no changes made)\n`);
  info(`Would install ${skills.length} skill(s) to ${targets.length} target(s)`);
  info(`Source: ${describeSource(parsed)}`);
  info(`Targets: ${targets.join(', ')}`);
  if (usedSparse) info('Clone mode: sparse checkout');

  for (const { name, relativeDir } of skills) {
    const sourceRef = buildInstallSourceRef(parsed, relativeDir);
    log(`  ${colors.green}${name}${colors.reset} ${colors.dim}(${sourceRef})${colors.reset}`);
  }
}

function describeSource(parsed) {
  if (parsed.type === 'local') return 'local path';
  if (parsed.type === 'github') {
    return `live upstream from ${buildInstallSourceRef(parsed, parsed.subpath)}`;
  }
  return `git source ${sanitizeGitUrl(parsed.url)}`;
}

function copySkills(skills, { parsed, targets, libraryRepo, printTotal }) {
  let installed = 0;
  for (const skill of skills) {
    try {
      for (const target of targets) copySkill(skill, target, { parsed, libraryRepo });
      log(`  ${colors.green}✓${colors.reset} ${skill.name}`);
      installed++;
    } catch (cause) {
      log(`  ${colors.red}✗${colors.reset} ${skill.name}: ${cause.message}`);
    }
  }

  const failed = skills.length - installed;
  if (printTotal && installed > 0) success(`\nInstalled ${installed} skill(s)`);
  if (failed > 0) {
    warn(`${failed} failed`);
    process.exitCode = 1;
  }
  return failed === 0;
}

function copySkill(skill, target, { parsed, libraryRepo }) {
  const destination = path.join(target, skill.name);
  if (!isSafePath(target, destination)) {
    throw new Error(`Unsafe install path rejected: ${destination}`);
  }

  fs.mkdirSync(target, { recursive: true });
  copyDir(skill.dir, destination);
  writeInstalledMeta(destination, {
    ...(libraryRepo && { libraryRepo }),
    sourceType: parsed.type,
    url: parsed.type === 'local' ? null : sanitizeGitUrl(parsed.url),
    repo: buildRepoId(parsed),
    ref: parsed.ref || null,
    subpath: getSubpath(skill.relativeDir),
    installSource: buildInstallSourceRef(parsed, skill.relativeDir),
    skillName: skill.name,
    path: parsed.type === 'local' ? skill.dir : undefined,
    scope: resolveScopeLabel(target),
  });
}

function getSubpath(relativeDir) {
  return relativeDir && relativeDir !== '.' ? relativeDir : null;
}

function reportSourceError({ message }) {
  const isAuthProblem = /credential|authentication/i.test(message);
  emitActionableError(
    message,
    isAuthProblem
      ? 'Check your GitHub credentials or repo access.'
      : 'Retry with --dry-run or --list to inspect the source first.',
    { code: isAuthProblem ? 'AUTH' : 'SOURCE' },
  );
  process.exitCode = 1;
}
