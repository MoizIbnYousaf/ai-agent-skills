import fs from 'node:fs';
import path from 'node:path';

import { isReallyInside } from '../security/files.js';

export function getCatalogSkillRelativePath(skill) {
  const customPath = (skill.path || '').trim().replace(/\\/g, '/');
  return customPath || `skills/${skill.name}`;
}

/** Where a library keeps its own copy of a skill. A library cannot offer files from outside itself. */
export function resolveCatalogSkillSourcePath(skillName, { sourceContext: { rootDir }, skill = null }) {
  const sourcePath = path.join(rootDir, getCatalogSkillRelativePath(skill || { name: skillName }));
  if (fs.existsSync(sourcePath) && !isReallyInside(rootDir, sourcePath)) {
    throw new Error(`The library entry for "${skillName}" points outside the library: ${sourcePath}`);
  }
  return sourcePath;
}

/** A skill counts as a house copy when its files are here, whatever its catalog entry says. */
export function shouldTreatCatalogSkillAsHouse(skill, sourceContext) {
  if (fs.existsSync(resolveCatalogSkillSourcePath(skill.name, { sourceContext, skill }))) return true;
  return skill.tier !== 'upstream' || !skill.source;
}
