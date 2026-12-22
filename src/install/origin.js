import fs from 'node:fs';
import path from 'node:path';

import { findSkillByName, loadCatalogData } from '../catalog/data.js';
import { resolveCatalogSkillSourcePath } from '../catalog/paths.js';
import { getCatalogContextFromMeta } from '../library/active.js';
import { findDiscoveredSkill, openSource } from '../sources/discover.js';
import { sanitizeGitUrl, validateGitUrl } from '../sources/parse.js';
import { buildCatalogInstallMeta, buildInstallSourceRef, buildRepoId } from './provenance.js';

/**
 * Find where an installed skill came from, using the record saved with it.
 *
 * Returns a `label` to show and `open()`, which gives the skill's current folder and its new
 * record. Only `open()` downloads. Throws a readable reason when the source cannot be used.
 */
export function findOrigin(skillName, destPath, meta) {
  switch (meta.sourceType) {
    case 'github':
      return findRemoteOrigin(skillName, meta, readGitHubSource(meta));
    case 'git':
      return findRemoteOrigin(skillName, meta, readGitSource(meta));
    case 'local':
      return findLocalOrigin(meta);
    default:
      return findCatalogOrigin(skillName, destPath, meta);
  }
}

function findCatalogOrigin(skillName, destPath, meta) {
  const sourceContext = getCatalogContextFromMeta(meta);
  if (!sourceContext) {
    throw new Error(
      'The workspace library for this installed skill is unavailable. Run this from inside the workspace, or install the skill again.',
    );
  }

  const skill = findSkillByName(loadCatalogData(sourceContext), skillName);
  const dir = resolveCatalogSkillSourcePath(skillName, { sourceContext, skill });
  if (!fs.existsSync(dir)) {
    throw new Error(`Skill "${skillName}" not found in ${sourceContext.mode} library.`);
  }
  const record = buildCatalogInstallMeta(skillName, path.dirname(destPath), sourceContext);
  return { label: 'catalog', open: () => ({ dir, meta: { ...meta, ...record } }) };
}

function findLocalOrigin(meta) {
  const dir = meta.path;
  if (!dir || typeof dir !== 'string') {
    throw new Error('Invalid path in metadata. Install the skill from its folder again.');
  }
  if (!fs.existsSync(dir)) throw new Error(`Source path no longer exists: ${dir}`);
  if (!fs.existsSync(path.join(dir, 'SKILL.md'))) {
    throw new Error(`Source is no longer a valid skill (missing SKILL.md): ${dir}`);
  }
  return { label: `local:${dir}`, open: () => ({ dir, meta }) };
}

function findRemoteOrigin(skillName, meta, source) {
  const label = formatSourceLabel(source);
  return {
    label,
    open() {
      const match = findRemoteSkill(source, skillName);
      if (!match) throw new Error(`Skill "${skillName}" not found in source ${label}`);
      return {
        dir: match.dir,
        meta: {
          ...meta,
          url: sanitizeGitUrl(source.url),
          repo: buildRepoId(source) || meta.repo,
          subpath: match.relativeDir || null,
          installSource: buildInstallSourceRef(source, match.relativeDir),
          skillName: match.name,
        },
      };
    },
  };
}

/** The record is a file anyone can edit, so it is checked again before Git sees it. */
function readGitHubSource({ repo: repoId, ref, subpath }) {
  if (typeof repoId !== 'string' || !/^[\w.-]+\/[\w.-]+$/.test(repoId)) {
    throw new Error(`Invalid repository in metadata: ${repoId}. Install the skill from GitHub again.`);
  }
  const [owner, repo] = repoId.split('/');
  return { type: 'github', url: `https://github.com/${repoId}`, owner, repo, ref, subpath };
}

function readGitSource({ url, ref, subpath }) {
  if (!url || typeof url !== 'string') {
    throw new Error('Invalid git URL in metadata. Install the skill again.');
  }
  try {
    validateGitUrl(url);
  } catch (cause) {
    throw new Error(`Invalid git URL in metadata: ${cause.message}. Install the skill again.`, { cause });
  }
  return { type: 'git', url, ref, subpath };
}

function formatSourceLabel({ type, url, ref }) {
  if (type === 'github') return `github:${url.replace('https://github.com/', '')}`;
  return `git:${sanitizeGitUrl(url)}${ref ? `#${ref}` : ''}`;
}

/** Find the skill by name, then by its recorded folder, then as the only skill there is. */
function findRemoteSkill(source, skillName) {
  const { skills } = openSource(source.url, { parsed: source });
  return (
    findDiscoveredSkill(skills, skillName) ||
    skills.find((skill) => skill.relativeDir === source.subpath) ||
    (skills.length === 1 ? skills[0] : null)
  );
}
