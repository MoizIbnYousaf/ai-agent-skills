import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function getStandardInstallTargets(cwd = process.cwd()) {
  const homeDir = process.env.HOME || os.homedir();
  return [
    {
      scope: 'global',
      label: 'global',
      path: path.join(homeDir, '.claude', 'skills'),
    },
    {
      scope: 'project',
      label: 'project',
      path: path.join(cwd, '.agents', 'skills'),
    },
  ];
}

/** The folders in `dirPath` that hold a skill. A missing or unreadable `dirPath` holds none. */
export function listInstalledSkillNamesInDir(dirPath) {
  let names;
  try {
    names = fs.readdirSync(dirPath);
  } catch {
    return [];
  }
  // Dot-folders are copies that are still being made, or that could not be deleted.
  return names.filter((name) => !name.startsWith('.') && fs.existsSync(path.join(dirPath, name, 'SKILL.md')));
}

export function buildInstallStateIndex(options = {}) {
  const cwd = options.cwd || process.cwd();
  const targets = getStandardInstallTargets(cwd).map((target) => ({
    ...target,
    names: listInstalledSkillNamesInDir(target.path),
  }));

  const bySkill = new Map();

  for (const target of targets) {
    for (const name of target.names) {
      if (!bySkill.has(name)) {
        bySkill.set(name, {
          global: false,
          project: false,
        });
      }
      bySkill.get(name)[target.scope] = true;
    }
  }

  return {
    cwd,
    targets,
    bySkill,
  };
}

export function getInstallState(index, skillName) {
  const empty = {
    global: false,
    project: false,
    installed: false,
    label: null,
  };

  if (!index || !skillName) return empty;

  const state = index.bySkill.get(skillName);
  if (!state) return empty;

  const label =
    state.global && state.project
      ? 'installed globally + project'
      : state.global
        ? 'installed globally'
        : state.project
          ? 'installed in project'
          : null;

  return {
    global: Boolean(state.global),
    project: Boolean(state.project),
    installed: Boolean(state.global || state.project),
    label,
  };
}

export function formatInstallStateLabel(state) {
  return state?.label || null;
}

export function getInstalledSkillNames(index, scope = null) {
  if (!index) return [];

  if (!scope) {
    return [...index.bySkill.keys()].sort();
  }

  const target = index.targets.find((entry) => entry.scope === scope);
  return target ? [...target.names].sort() : [];
}
