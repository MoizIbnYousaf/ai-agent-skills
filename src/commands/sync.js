import fs from 'node:fs';
import path from 'node:path';

import { findSkillByName, loadCatalogData } from '../catalog/data.js';
import { resolveCatalogSkillSourcePath } from '../catalog/paths.js';
import { getInstalledSkillsInPath } from '../install/installed.js';
import { readInstalledMeta, writeInstalledMeta } from '../install/metadata.js';
import { buildCatalogInstallMeta, buildInstallSourceRef, buildRepoId } from '../install/provenance.js';
import { getCatalogContextFromMeta } from '../library/active.js';
import { copyDir } from '../security/files.js';
import { validateSkillName } from '../security/input.js';
import { findDiscoveredSkill, openSource } from '../sources/discover.js';
import { sanitizeGitUrl, validateGitUrl } from '../sources/parse.js';
import { colors } from '../ui/colors.js';
import { error, info, log, success, warn } from '../ui/output.js';

/** Refresh one installed skill from wherever it came from. Returns whether that worked. */
export function updateSkillInPath(skillName, destDir, targetLabel = 'global', dryRun = false) {
  try {
    validateSkillName(skillName);
  } catch (cause) {
    error(cause.message);
    return false;
  }

  const destPath = path.join(destDir, skillName);
  if (!fs.existsSync(destPath)) {
    error(`Skill "${skillName}" is not installed in ${targetLabel}.`);
    log(`\nUse 'install' to add it first.`);
    return false;
  }

  const meta = readInstalledMeta(destPath);
  const installed = { skillName, destPath, targetLabel, meta };
  switch (meta?.sourceType) {
    case 'github':
    case 'git':
      return updateFromRemote(installed, dryRun);
    case 'local':
      return updateFromLocalPath(installed, dryRun);
    default:
      // Skills installed before metadata existed can only have come from the catalog.
      return updateFromCatalog(installed, dryRun);
  }
}

/** Returns whether every skill was refreshed. */
export function updateAllSkillsInPath(destDir, targetLabel = 'global', dryRun = false) {
  const names = getInstalledSkillsInPath(destDir);
  if (names.length === 0) {
    warn(`No skills installed in ${targetLabel}`);
    return true;
  }

  log(`\n${colors.bold}Syncing ${names.length} skill(s) in ${targetLabel}...${colors.reset}\n`);
  const updated = names.filter((name) => updateSkillInPath(name, destDir, targetLabel, dryRun)).length;
  log(`\n${colors.bold}Summary:${colors.reset} ${updated} refreshed, ${names.length - updated} failed`);
  return updated === names.length;
}

function updateFromCatalog(installed, dryRun) {
  const { skillName, destPath, meta } = installed;
  const sourceContext = getCatalogContextFromMeta(meta);
  if (!sourceContext) {
    error('The workspace library for this installed skill is unavailable.');
    log(`${colors.dim}Run this command from inside the workspace or reinstall the skill.${colors.reset}`);
    return false;
  }

  const skill = findSkillByName(loadCatalogData(sourceContext), skillName);
  const sourcePath = skill
    ? resolveCatalogSkillSourcePath(skillName, { sourceContext, skill })
    : path.join(sourceContext.skillsDir, skillName);
  if (!fs.existsSync(sourcePath)) {
    error(`Skill "${skillName}" not found in ${sourceContext.mode} library.`);
    return false;
  }

  if (dryRun) return reportDryRun(installed, 'catalog');

  try {
    copyDir(sourcePath, destPath);
    writeInstalledMeta(destPath, {
      ...meta,
      ...buildCatalogInstallMeta(skillName, path.dirname(destPath), sourceContext),
    });
    return reportUpdated(installed);
  } catch (cause) {
    error(`Failed to update skill: ${cause.message}`);
    return false;
  }
}

function updateFromLocalPath(installed, dryRun) {
  const { destPath, meta } = installed;
  const sourcePath = meta.path;

  if (!sourcePath || typeof sourcePath !== 'string') {
    error('Invalid path in metadata.');
    error('Try reinstalling the skill from the local path.');
    return false;
  }
  if (!fs.existsSync(sourcePath)) {
    error(`Source path no longer exists: ${sourcePath}`);
    return false;
  }
  if (!fs.existsSync(path.join(sourcePath, 'SKILL.md'))) {
    error(`Source is no longer a valid skill (missing SKILL.md): ${sourcePath}`);
    return false;
  }

  const sourceLabel = `local:${sourcePath}`;
  if (dryRun) return reportDryRun(installed, sourceLabel);

  try {
    copyDir(sourcePath, destPath);
    writeInstalledMeta(destPath, meta);
    return reportUpdated(installed, sourceLabel);
  } catch (cause) {
    error(`Failed to update from local path: ${cause.message}`);
    return false;
  }
}

function updateFromRemote(installed, dryRun) {
  const { skillName, destPath, meta } = installed;
  const source = meta.sourceType === 'github' ? readGitHubSource(meta) : readGitSource(meta);
  if (!source) return false;

  const sourceLabel = formatSourceLabel(source);
  if (dryRun) return reportDryRun(installed, sourceLabel);

  try {
    info(`Updating ${skillName} from ${sourceLabel}...`);
    const match = downloadSkill(source, skillName);
    if (!match) {
      error(`Skill "${skillName}" not found in source ${sourceLabel}`);
      return false;
    }

    copyDir(match.dir, destPath);
    writeInstalledMeta(destPath, {
      ...meta,
      url: sanitizeGitUrl(source.url),
      repo: buildRepoId(source) || meta.repo,
      subpath: match.relativeDir || null,
      installSource: buildInstallSourceRef(source, match.relativeDir),
      skillName: match.name,
    });
    return reportUpdated({ ...installed, skillName: match.name }, sourceLabel);
  } catch (cause) {
    error(`Failed to update from ${source.type}: ${cause.message}`);
    return false;
  }
}

/** Metadata is a file anyone can edit, so it is checked again before Git sees it. */
function readGitHubSource({ repo: repoId, ref, subpath }) {
  if (typeof repoId !== 'string' || !repoId.includes('/')) {
    error(`Invalid repository in metadata: ${repoId}`);
    error('Try reinstalling the skill from GitHub.');
    return null;
  }
  const [owner, repo] = repoId.split('/');
  return { type: 'github', url: `https://github.com/${repoId}`, owner, repo, ref, subpath };
}

function readGitSource({ url, ref, subpath }) {
  if (!url || typeof url !== 'string') {
    error('Invalid git URL in metadata. Try reinstalling the skill.');
    return null;
  }
  try {
    validateGitUrl(url);
  } catch (cause) {
    error(`Invalid git URL in metadata: ${cause.message}. Try reinstalling the skill.`);
    return null;
  }
  return { type: 'git', url, ref, subpath };
}

function formatSourceLabel({ type, url, ref }) {
  if (type === 'github') return `github:${url.replace('https://github.com/', '')}`;
  return `git:${sanitizeGitUrl(url)}${ref ? `#${ref}` : ''}`;
}

/** Find the skill by name, then by its recorded folder, then as the only skill there is. */
function downloadSkill(source, skillName) {
  const { skills } = openSource(source.url, { parsed: source });
  return (
    findDiscoveredSkill(skills, skillName) ||
    skills.find((skill) => skill.relativeDir === source.subpath) ||
    (skills.length === 1 ? skills[0] : null)
  );
}

function reportDryRun({ skillName, targetLabel, destPath }, sourceLabel) {
  log(`\n${colors.bold}Dry Run${colors.reset} (no changes made)\n`);
  info(`Would update: ${skillName} (from ${sourceLabel})`);
  info(`Target: ${targetLabel}`);
  info(`Path: ${destPath}`);
  return true;
}

function reportUpdated({ skillName, targetLabel, destPath }, sourceLabel = null) {
  success(`\nUpdated: ${skillName}`);
  if (sourceLabel) info(`Source: ${sourceLabel}`);
  info(`Target: ${targetLabel}`);
  info(`Location: ${destPath}`);
  return true;
}
