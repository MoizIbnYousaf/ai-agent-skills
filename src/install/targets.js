import fs from 'node:fs';
import path from 'node:path';

import { AGENT_PATHS, SCOPES } from '../paths.js';

export const UNIVERSAL_DEFAULT_AGENTS = ['claude', 'codex'];

function uniquePaths(paths) {
  return [...new Set((paths || []).filter(Boolean))];
}
export function resolveInstallPath(parsed, options = {}) {
  // 1. Explicit legacy --agent override
  if (parsed.explicitAgent && parsed.agents.length > 0) {
    return uniquePaths(parsed.agents.map((a) => AGENT_PATHS[a] || SCOPES.global));
  }
  // 2. --all installs to both scopes
  if (parsed.all) {
    return uniquePaths([SCOPES.global, SCOPES.project]);
  }
  // 3. Explicit scope flag
  if (parsed.scope === 'project') return [SCOPES.project];
  if (parsed.scope === 'global') return [SCOPES.global];
  // 4. The agents chosen with `config`
  if (parsed.configuredAgent) return uniquePaths(parsed.agents.map((agent) => AGENT_PATHS[agent]));
  // 5. Optional default agents for direct source shortcuts
  if (Array.isArray(options.defaultAgents) && options.defaultAgents.length > 0) {
    return uniquePaths(options.defaultAgents.map((agent) => AGENT_PATHS[agent] || SCOPES.global));
  }
  // 6. Default: global
  return [SCOPES.global];
}

export function resolveManagedTargets(parsed) {
  if (parsed.explicitAgent && parsed.agents.length > 0) {
    return parsed.agents.map((agent) => ({
      label: agent,
      path: AGENT_PATHS[agent] || SCOPES.global,
    }));
  }

  if (parsed.scope === 'project') {
    return [{ label: 'project', path: SCOPES.project }];
  }

  if (parsed.scope === 'global') {
    return [{ label: 'global', path: SCOPES.global }];
  }

  return parsed.agents.map((agent) => ({
    label: agent,
    path: AGENT_PATHS[agent] || SCOPES.global,
  }));
}
export function resolveScopeLabel(targetPath) {
  if (targetPath === SCOPES.global) return 'global';
  if (targetPath === SCOPES.project) return 'project';
  return 'legacy';
}

function findNearestExistingParent(targetPath) {
  let current = targetPath;
  while (!fs.existsSync(current)) {
    const parent = path.dirname(current);
    if (parent === current) {
      return null;
    }
    current = parent;
  }
  return current;
}

export function getPathAccessStatus(targetPath) {
  const existing = fs.existsSync(targetPath);
  const inspectPath = existing ? targetPath : findNearestExistingParent(targetPath);

  if (!inspectPath) {
    return {
      pass: false,
      detail: `Cannot resolve writable parent for ${targetPath}`,
    };
  }

  try {
    fs.accessSync(inspectPath, fs.constants.W_OK);
    return {
      pass: true,
      detail: existing ? `Writable at ${targetPath}` : `Missing but creatable under ${inspectPath}`,
    };
  } catch {
    return {
      pass: false,
      detail: existing ? `Not writable: ${targetPath}` : `Parent is not writable: ${inspectPath}`,
    };
  }
}
