import fs from 'node:fs';
import path from 'node:path';

import { AGENT_PATHS } from '../paths.js';
import { listInstalledSkillNamesInDir } from './state.js';

export function getInstalledSkills(agent = 'claude') {
  const destDir = AGENT_PATHS[agent] || AGENT_PATHS.claude;
  return getInstalledSkillsInPath(destDir);
}

export function getInstalledSkillsInPath(destDir) {
  return listInstalledSkillNamesInDir(destDir);
}

export function getBrokenInstalledEntries(agent = 'claude') {
  const destDir = AGENT_PATHS[agent] || AGENT_PATHS.claude;
  if (!fs.existsSync(destDir)) return [];

  try {
    return fs.readdirSync(destDir).filter((name) => {
      const skillPath = path.join(destDir, name);
      try {
        return fs.statSync(skillPath).isDirectory() && !fs.existsSync(path.join(skillPath, 'SKILL.md'));
      } catch {
        return false;
      }
    });
  } catch {
    return [];
  }
}
