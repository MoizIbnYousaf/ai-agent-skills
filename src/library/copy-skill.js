import fs from 'node:fs';
import path from 'node:path';

import { copySkillFiles } from '../security/files.js';

/** Copy a skill into a library's skills/ folder and return its new path. */
export function copySkillIntoLibrary(sourceDir, skillName, { rootDir, skillsDir }) {
  const destDir = path.join(skillsDir, skillName);
  // Copy under a temporary name so that a failure never leaves half a skill behind.
  const tempDir = path.join(skillsDir, `.${skillName}.tmp-${Date.now()}`);
  try {
    copySkillFiles(sourceDir, tempDir, rootDir);
    fs.renameSync(tempDir, destDir);
  } catch (cause) {
    fs.rmSync(tempDir, { recursive: true, force: true });
    throw cause;
  }
  return destDir;
}
