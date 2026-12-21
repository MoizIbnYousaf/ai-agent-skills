import fs from 'node:fs';
import path from 'node:path';

import { loadCatalogData } from '../catalog/data.js';
import { colors } from '../ui/colors.js';
import { error, log } from '../ui/output.js';
import {
  createLibraryContext,
  getBundledLibraryContext,
  isManagedWorkspaceRoot,
  readWorkspaceConfig,
  resolveLibraryContext,
} from './context.js';

let ACTIVE_LIBRARY_CONTEXT = getBundledLibraryContext();

export function setActiveLibraryContext(context) {
  ACTIVE_LIBRARY_CONTEXT = context || getBundledLibraryContext();
  return ACTIVE_LIBRARY_CONTEXT;
}

export function getActiveLibraryContext() {
  return ACTIVE_LIBRARY_CONTEXT || getBundledLibraryContext();
}

export function getActiveSkillsDir() {
  return getActiveLibraryContext().skillsDir;
}

export function getLibraryDisplayName(context = getActiveLibraryContext()) {
  if (context.mode === 'workspace') {
    const config = readWorkspaceConfig(context);
    return config?.libraryName || path.basename(context.rootDir);
  }
  return 'AI Agent Skills';
}

export function getLibraryModeHint(context = getActiveLibraryContext()) {
  if (context.mode === 'workspace') {
    return `${colors.dim}Using workspace library at ${context.rootDir}${colors.reset}`;
  }
  return null;
}

export function requireWorkspaceContext(actionLabel = 'This command') {
  const context = getActiveLibraryContext();
  if (context.mode !== 'workspace') {
    error(`${actionLabel} only works inside an initialized library workspace.`);
    log(`${colors.dim}Create one with: npx ai-agent-skills init-library <name>${colors.reset}`);
    process.exitCode = 1;
    return null;
  }
  return context;
}

export function slugifyLibraryName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function isInsideDirectory(targetPath, candidatePath) {
  const relative = path.relative(path.resolve(targetPath), path.resolve(candidatePath));
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

function isMaintainerRepoContext(context) {
  return (
    context.mode === 'bundled' &&
    fs.existsSync(path.join(context.rootDir, '.git')) &&
    isInsideDirectory(context.rootDir, process.cwd())
  );
}

export function requireEditableLibraryContext(actionLabel = 'This command') {
  const context = getActiveLibraryContext();
  if (context.mode === 'workspace') {
    return context;
  }

  if (isMaintainerRepoContext(context)) {
    return context;
  }

  error(`${actionLabel} only works inside a managed workspace or the maintainer repo.`);
  log(`${colors.dim}Create one with: npx ai-agent-skills init-library <name>${colors.reset}`);
  process.exitCode = 1;
  return null;
}

export function getCatalogContextFromMeta(meta) {
  if (!meta || !meta.libraryMode) {
    return getBundledLibraryContext();
  }

  if (meta.libraryMode === 'workspace') {
    if (meta.libraryRoot && isManagedWorkspaceRoot(meta.libraryRoot)) {
      return createLibraryContext(meta.libraryRoot, 'workspace');
    }

    const currentContext = resolveLibraryContext(process.cwd());
    if (currentContext.mode === 'workspace') {
      const currentConfig = readWorkspaceConfig(currentContext);
      const currentSlug = currentConfig?.librarySlug || path.basename(currentContext.rootDir);
      if (!meta.librarySlug || meta.librarySlug === currentSlug) {
        return currentContext;
      }
    }

    return null;
  }

  return getBundledLibraryContext();
}

export function loadSkillsJson() {
  try {
    return loadCatalogData(getActiveLibraryContext());
  } catch (cause) {
    throw new Error(`Failed to load skills.json: ${cause.message}`, { cause });
  }
}

export function getAvailableSkills() {
  const skills = [];
  const skillsDir = getActiveSkillsDir();

  // Vendored skills (local folders)
  if (fs.existsSync(skillsDir)) {
    try {
      skills.push(
        ...fs.readdirSync(skillsDir).filter((name) => {
          const skillPath = path.join(skillsDir, name);
          return fs.statSync(skillPath).isDirectory() && fs.existsSync(path.join(skillPath, 'SKILL.md'));
        }),
      );
    } catch (e) {
      error(`Failed to read skills directory: ${e.message}`);
    }
  }

  // Non-vendored cataloged skills (from skills.json)
  try {
    const data = loadSkillsJson();
    for (const skill of data.skills) {
      if (skill.vendored === false && !skills.includes(skill.name)) {
        skills.push(skill.name);
      }
    }
  } catch {}

  return skills;
}
