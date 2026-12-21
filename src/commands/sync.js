import fs from 'node:fs';
import path from 'node:path';

import { getInstalledSkillsInPath } from '../install/installed.js';
import { readInstalledMeta } from '../install/metadata.js';
import { findOrigin } from '../install/origin.js';
import { placeSkill, resolveSkillFolder } from '../install/place.js';
import { colors } from '../ui/colors.js';
import { error, info, log, success, warn } from '../ui/output.js';

/** Refresh one installed skill from wherever it came from. Returns whether that worked. */
export function updateSkillInPath(skillName, destDir, targetLabel = 'global', dryRun = false) {
  try {
    const destPath = resolveSkillFolder(destDir, skillName);
    if (!fs.existsSync(destPath)) {
      error(`Skill "${skillName}" is not installed in ${targetLabel}.`);
      log(`\nUse 'install' to add it first.`);
      return false;
    }

    const meta = readInstalledMeta(destPath);
    if (!meta) {
      error(`"${skillName}" was not installed by ai-agent-skills, so it was left alone.`);
      log(`\nTo replace it with the library's version, use 'install ${skillName} --force'.`);
      return false;
    }

    const origin = findOrigin(skillName, destPath, meta);
    if (dryRun) {
      log(`\n${colors.bold}Dry Run${colors.reset} (no changes made)\n`);
      info(`Would update: ${skillName} (from ${origin.label})`);
      info(`Target: ${targetLabel}`);
      info(`Path: ${destPath}`);
      return true;
    }

    info(`Updating ${skillName} from ${origin.label}...`);
    const current = origin.open();
    placeSkill(current.dir, destPath, current.meta);
    success(`Updated: ${skillName}`);
    info(`Target: ${targetLabel}`);
    info(`Location: ${destPath}`);
    return true;
  } catch (cause) {
    error(`Failed to update ${skillName}: ${cause.message}`);
    return false;
  }
}

/** Refresh the skills that this CLI installed. Returns whether all of them worked. */
export function updateAllSkillsInPath(destDir, targetLabel = 'global', dryRun = false) {
  const names = getInstalledSkillsInPath(destDir);
  if (names.length === 0) {
    warn(`No skills installed in ${targetLabel}`);
    return true;
  }

  const managed = names.filter((name) => readInstalledMeta(path.join(destDir, name)));
  const others = names.filter((name) => !managed.includes(name));

  log(`\n${colors.bold}Syncing ${managed.length} skill(s) in ${targetLabel}...${colors.reset}\n`);
  const updated = managed.filter((name) => updateSkillInPath(name, destDir, targetLabel, dryRun)).length;
  log(`\n${colors.bold}Summary:${colors.reset} ${updated} refreshed, ${managed.length - updated} failed`);
  if (others.length > 0) info(`Left alone, not installed by ai-agent-skills: ${others.join(', ')}`);
  return updated === managed.length;
}
