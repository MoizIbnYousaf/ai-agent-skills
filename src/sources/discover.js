import fs from 'node:fs';
import path from 'node:path';

import { isReallyInside } from '../security/files.js';
import { parseSkillMarkdown } from '../skills/frontmatter.js';
import { prepareSource } from './checkout.js';
import { getRepoNameFromUrl, parseSource } from './parse.js';

const SKILL_FOLDERS = [
  'skills',
  'skills/.curated',
  'skills/.experimental',
  'skills/.system',
  '.agents/skills',
  '.augment/skills',
  '.claude/skills',
];
const IGNORED_FOLDERS = new Set(['.git', 'node_modules', 'dist', 'build', '__pycache__']);
const MAX_SEARCH_DEPTH = 5;

/** Download a source if it is remote, and find its skills. Takes the options of `prepareSource`. */
export function openSource(
  source,
  { parsed = parseSource(source), sparseSubpath = parsed.subpath, ...rest } = {},
) {
  const prepared = prepareSource(source, { parsed, sparseSubpath, ...rest });
  const { rootDir, repoRoot } = prepared;
  // A link in someone else's repository could lead to any folder on this computer.
  const discovered = discoverSkills(rootDir, repoRoot).filter(
    ({ dir }) => parsed.type === 'local' || isReallyInside(repoRoot, dir),
  );
  return { ...prepared, skills: maybeRenameRootSkill(discovered, parsed, rootDir, repoRoot) };
}

/**
 * Find the skills in a folder: the folder itself if it is one, otherwise the usual places,
 * otherwise anywhere up to a few levels down. When two skills share a name, the first wins.
 */
function discoverSkills(rootDir, repoRoot = rootDir) {
  if (isSkillFolder(rootDir)) return [readSkill(rootDir, repoRoot, { isRoot: true })];

  const inUsualPlaces = SKILL_FOLDERS.flatMap((folder) =>
    listFolders(path.join(rootDir, folder)).filter(isSkillFolder),
  );
  const folders = inUsualPlaces.length > 0 ? inUsualPlaces : searchFolders(rootDir);

  const skills = new Map();
  for (const folder of folders) {
    const skill = readSkill(folder, repoRoot);
    const key = skill.name.toLowerCase();
    if (!skills.has(key)) skills.set(key, skill);
  }
  return [...skills.values()];
}

const isSkillFolder = (folder) => fs.existsSync(path.join(folder, 'SKILL.md'));

function listFolders(parent) {
  try {
    return fs
      .readdirSync(parent, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !IGNORED_FOLDERS.has(entry.name))
      .map((entry) => path.join(parent, entry.name));
  } catch {
    // Missing or unreadable folders hold no skills.
    return [];
  }
}

function searchFolders(parent, depth = 0) {
  if (depth > MAX_SEARCH_DEPTH) return [];
  return listFolders(parent).flatMap((folder) =>
    isSkillFolder(folder) ? [folder] : searchFolders(folder, depth + 1),
  );
}

function readSkill(dir, repoRoot, { isRoot = false } = {}) {
  const frontmatter =
    parseSkillMarkdown(fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8'))?.frontmatter || {};
  const dirName = path.basename(dir);
  const text = (value) => (typeof value === 'string' ? value.trim() : '');
  const title = text(frontmatter.name);
  return {
    name: toFolderName(title) || dirName,
    title,
    description: text(frontmatter.description),
    dirName,
    dir,
    isRoot,
    relativeDir: path.relative(repoRoot, dir).replace(/\\/g, '/'),
    frontmatter,
  };
}

/** "My Skill" becomes `my-skill`, the form that agents and the other commands expect. */
function toFolderName(title) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** A repository that is itself one skill is installed under the repository's name. */
function maybeRenameRootSkill(discovered, parsed, rootDir, repoRoot) {
  const [skill] = discovered;
  const isWholeRepository = parsed.type !== 'local' && !parsed.subpath && rootDir === repoRoot;
  if (discovered.length !== 1 || !skill.isRoot || !isWholeRepository) return discovered;

  const name = toFolderName(parsed.repo || getRepoNameFromUrl(parsed.url) || '');
  return name ? [{ ...skill, name }] : discovered;
}

export function findDiscoveredSkill(discovered, filter) {
  const needle = String(filter || '')
    .trim()
    .toLowerCase();
  if (!needle) return null;

  return (
    discovered.find((skill) => skill.name.toLowerCase() === needle) ||
    discovered.find((skill) => skill.title.toLowerCase() === needle) ||
    discovered.find((skill) => skill.dirName.toLowerCase() === needle) ||
    discovered.find((skill) => skill.relativeDir.toLowerCase() === needle) ||
    null
  );
}

export function uniqueSkillFilters(filters) {
  const unique = new Map();
  for (const filter of filters) {
    const value = (filter || '').trim();
    if (value && !unique.has(value.toLowerCase())) unique.set(value.toLowerCase(), value);
  }
  return [...unique.values()];
}
