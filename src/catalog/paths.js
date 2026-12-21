import fs from 'node:fs';
import path from 'node:path';

export function getCatalogSkillRelativePath(skill) {
  const customPath = (skill.path || '').trim().replace(/\\/g, '/');
  return customPath || `skills/${skill.name}`;
}

export function resolveCatalogSkillSourcePath(skillName, { sourceContext, skill = null }) {
  return path.join(sourceContext.rootDir, getCatalogSkillRelativePath(skill || { name: skillName }));
}

/** A skill counts as a house copy when its files are here, whatever its catalog entry says. */
export function shouldTreatCatalogSkillAsHouse(skill, sourceContext) {
  if (fs.existsSync(resolveCatalogSkillSourcePath(skill.name, { sourceContext, skill }))) return true;
  return skill.tier !== 'upstream' || !skill.source;
}
