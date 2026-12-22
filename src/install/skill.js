import fs from 'node:fs';

import { resolveCatalogSkillSourcePath } from '../catalog/paths.js';
import { levenshteinDistance } from '../catalog/search.js';
import { getActiveLibraryContext, getAvailableSkills } from '../library/active.js';
import { getDirectorySize } from '../security/files.js';
import { validateSkillName } from '../security/input.js';
import { colors } from '../ui/colors.js';
import { emitActionableError, error, info, log, success, warn } from '../ui/output.js';
import { isForeignFolder, placeSkill, resolveSkillFolder } from './place.js';
import { buildHouseSkillInstallMeta } from './provenance.js';
import { resolveScopeLabel } from './targets.js';

const MAX_SUGGESTIONS = 3;
const MAX_TYPO_DISTANCE = 3;

/**
 * Copy one skill whose files live in a library into `targetDir`.
 *
 * `sourceParsed` and `libraryRepo` describe the shared library it came from, if any, so
 * that `sync` can find it again.
 */
export function installSkill(
  skillName,
  targetDir,
  {
    dryRun = false,
    force = false,
    skill = null,
    sourceContext = getActiveLibraryContext(),
    sourceParsed = null,
    libraryRepo = null,
  } = {},
) {
  try {
    validateSkillName(skillName);
    const sourcePath = resolveCatalogSkillSourcePath(skillName, { sourceContext, skill });
    if (!fs.existsSync(sourcePath)) {
      reportMissingSkill(skillName, skill, sourceContext);
      return false;
    }

    const destination = resolveSkillFolder(targetDir, skillName);
    const summary = { skillName, sourcePath, destination, scope: resolveScopeLabel(targetDir) };
    if (dryRun) {
      printDryRun(summary, force);
      return true;
    }

    const origin = { sourceContext, skill, sourceParsed, libraryRepo };
    const meta = buildHouseSkillInstallMeta(skillName, targetDir, origin);
    placeSkill(sourcePath, destination, meta, { force });
    printInstalled(summary);
    return true;
  } catch (cause) {
    error(`Failed to install skill: ${cause.message}`);
    return false;
  }
}

function formatSize(sourcePath) {
  return `${(getDirectorySize(sourcePath) / 1024).toFixed(1)} KB`;
}

function printDryRun({ skillName, sourcePath, destination, scope }, force) {
  log(`\n${colors.bold}Dry Run${colors.reset} (no changes made)\n`);
  info(`Would install: ${skillName}`);
  info(`Scope: ${scope}`);
  info(`Source: ${sourcePath}`);
  info(`Destination: ${destination}`);
  info(`Size: ${formatSize(sourcePath)}`);
  if (!force && isForeignFolder(destination)) {
    warn('Note: This folder was not installed by ai-agent-skills. It is only replaced with --force.');
  } else if (fs.existsSync(destination)) {
    warn('Note: Would overwrite existing installation');
  }
}

function printInstalled({ skillName, sourcePath, destination, scope }) {
  success(`\nInstalled: ${skillName}`);
  info(`Scope: ${scope}`);
  info(`Location: ${destination}`);
  info(`Size: ${formatSize(sourcePath)}`);
  log('');
}

function reportMissingSkill(skillName, skill, sourceContext) {
  if (skill) {
    emitActionableError(
      `House copy files for "${skillName}" are missing in ${sourceContext.rootDir}`,
      'Check the `path` in skills.json and commit the vendored files to the shared library.',
      { code: 'HOUSE_PATH' },
    );
    return;
  }

  error(`Skill "${skillName}" not found.`);
  const similar = getAvailableSkills().filter(
    (name) =>
      name.includes(skillName) ||
      skillName.includes(name) ||
      levenshteinDistance(name, skillName) <= MAX_TYPO_DISTANCE,
  );
  if (similar.length > 0) {
    const suggestions = similar.slice(0, MAX_SUGGESTIONS).join(', ');
    log(`\n${colors.dim}Did you mean: ${suggestions}?${colors.reset}`);
  }
}
