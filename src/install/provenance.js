import path from 'node:path';

import {
  getCatalogSkillRelativePath,
  resolveCatalogSkillSourcePath,
  shouldTreatCatalogSkillAsHouse,
} from '../catalog/paths.js';
import { getActiveLibraryContext, getLibraryDisplayName } from '../library/active.js';
import { readWorkspaceConfig } from '../library/context.js';
import { expandPath, sanitizeGitUrl } from '../sources/parse.js';
import { resolveScopeLabel } from './targets.js';

export function buildCatalogInstallMeta(skillName, targetDir, context = getActiveLibraryContext()) {
  const workspaceConfig = context.mode === 'workspace' ? readWorkspaceConfig(context) : null;
  return {
    sourceType: 'catalog',
    source: 'catalog',
    skillName,
    scope: resolveScopeLabel(targetDir),
    libraryMode: context.mode,
    libraryRoot: context.rootDir,
    librarySlug:
      workspaceConfig?.librarySlug || (context.mode === 'workspace' ? path.basename(context.rootDir) : null),
    libraryName: getLibraryDisplayName(context),
  };
}

export function buildHouseSkillInstallMeta(
  skillName,
  destDir,
  { sourceContext = getActiveLibraryContext(), skill = null, sourceParsed = null, libraryRepo = null } = {},
) {
  const relativePath = getCatalogSkillRelativePath(skill || { name: skillName });

  if (!sourceParsed) {
    return buildCatalogInstallMeta(skillName, destDir, sourceContext);
  }

  if (sourceParsed.type === 'local') {
    return {
      sourceType: 'local',
      source: 'local',
      path: resolveCatalogSkillSourcePath(skillName, { sourceContext, skill }),
      skillName,
      scope: resolveScopeLabel(destDir),
      ...(libraryRepo ? { libraryRepo } : {}),
    };
  }

  return {
    sourceType: sourceParsed.type,
    source: sourceParsed.type,
    url: sourceParsed.type === 'git' ? sanitizeGitUrl(sourceParsed.url) : sourceParsed.url,
    repo: buildRepoId(sourceParsed),
    ref: sourceParsed.ref || null,
    subpath: relativePath,
    installSource: buildInstallSourceRef(sourceParsed, relativePath),
    skillName,
    scope: resolveScopeLabel(destDir),
    ...(libraryRepo ? { libraryRepo } : {}),
  };
}

export function buildRepoId(parsed) {
  if (parsed.type === 'github' && parsed.owner && parsed.repo) {
    return `${parsed.owner}/${parsed.repo}`;
  }
  return null;
}

export function buildInstallSourceRef(parsed, relativeDir = null) {
  const cleanRelativeDir = relativeDir && relativeDir !== '.' ? relativeDir.replace(/\\/g, '/') : null;

  if (parsed.type === 'github') {
    const repoId = buildRepoId(parsed);
    if (parsed.ref) {
      return cleanRelativeDir
        ? `https://github.com/${repoId}/tree/${parsed.ref}/${cleanRelativeDir}`
        : `https://github.com/${repoId}/tree/${parsed.ref}`;
    }
    return cleanRelativeDir ? `${repoId}/${cleanRelativeDir}` : repoId;
  }

  if (parsed.type === 'git') {
    const baseUrl = sanitizeGitUrl(parsed.url);
    const withPath = cleanRelativeDir ? `${baseUrl}/${cleanRelativeDir}` : baseUrl;
    return parsed.ref ? `${withPath}#${parsed.ref}` : withPath;
  }

  if (parsed.type === 'local') {
    const basePath = expandPath(parsed.url);
    return cleanRelativeDir ? path.join(basePath, cleanRelativeDir) : basePath;
  }

  return null;
}

export function getLibraryRepoProvenance(parsed) {
  if (!parsed) return null;
  if (parsed.type === 'github') {
    return buildRepoId(parsed);
  }
  return null;
}

export function getCatalogSkillSourceRef(
  skill,
  { sourceContext = getActiveLibraryContext(), sourceParsed = null } = {},
) {
  if (shouldTreatCatalogSkillAsHouse(skill, sourceContext)) {
    if (sourceParsed) {
      return buildInstallSourceRef(sourceParsed, getCatalogSkillRelativePath(skill));
    }
    return resolveCatalogSkillSourcePath(skill.name, { sourceContext, skill });
  }
  return skill.installSource || skill.source || '';
}

export function buildSourceUrl(parsed, relativeDir = null) {
  if (!parsed.url) return '';
  const cleanRelativeDir = relativeDir && relativeDir !== '.' ? relativeDir.replace(/\\/g, '/') : '';

  if (parsed.type === 'github') {
    const ref = parsed.ref || 'main';
    return cleanRelativeDir ? `${parsed.url}/tree/${ref}/${cleanRelativeDir}` : `${parsed.url}/tree/${ref}`;
  }

  return sanitizeGitUrl(parsed.url);
}

export function getSourceLabel(parsed, fallbackSource = '') {
  if (!parsed) return String(fallbackSource || '');
  if (parsed.type === 'github') {
    return buildRepoId(parsed) || String(fallbackSource || '');
  }
  if (parsed.type === 'git') {
    return sanitizeGitUrl(parsed.url);
  }
  if (parsed.type === 'local') {
    return expandPath(parsed.url);
  }
  return String(fallbackSource || '');
}
