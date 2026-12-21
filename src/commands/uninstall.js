import fs from 'node:fs';
import path from 'node:path';

import { validateSkillName } from '../security/input.js';
import { colors } from '../ui/colors.js';
import { error, info, log, success } from '../ui/output.js';
import { listInstalledSkillsInPath } from './list.js';

export function uninstallSkillFromPath(skillName, destDir, targetLabel = 'global', dryRun = false) {
  try {
    validateSkillName(skillName);
  } catch (e) {
    error(e.message);
    return false;
  }

  const skillPath = path.join(destDir, skillName);

  if (!fs.existsSync(skillPath)) {
    error(`Skill "${skillName}" is not installed in ${targetLabel}.`);
    log(`\nInstalled skills in ${targetLabel}:`);
    listInstalledSkillsInPath(destDir, targetLabel);
    return false;
  }

  if (dryRun) {
    log(`\n${colors.bold}Dry Run${colors.reset} (no changes made)\n`);
    info(`Would uninstall: ${skillName}`);
    info(`Target: ${targetLabel}`);
    info(`Path: ${skillPath}`);
    return true;
  }

  try {
    fs.rmSync(skillPath, { recursive: true });
    success(`\nUninstalled: ${skillName}`);
    info(`Target: ${targetLabel}`);
    info(`Removed from: ${skillPath}`);
    return true;
  } catch (e) {
    error(`Failed to uninstall skill: ${e.message}`);
    return false;
  }
}
