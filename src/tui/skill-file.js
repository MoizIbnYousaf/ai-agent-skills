import fs from 'node:fs';
import path from 'node:path';

import { SKILL_META_FILE } from '../paths.js';
import { sanitizeSkillContent } from '../security/content.js';
import { isReallyInside } from '../security/files.js';
import { parseSource } from '../sources/parse.js';

export const MAIN_FILE = 'SKILL.md';

const TIMEOUT_MS = 10_000;
const MAX_LENGTH = 200_000;
const MAX_BYTES = 1_000_000;
const MAX_FILES = 400;
const MAX_DEPTH = 8;
const LEFT_OUT = new Set(['.git', 'node_modules', '__pycache__', '.DS_Store', SKILL_META_FILE]);

// Terminal escape codes and characters that reverse the reading direction can hide text or fake it.
const UNSAFE_CHARACTERS = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g;
const FRONT_MATTER = /^---\r?\n[\s\S]*?\r?\n---\r?\n/;

export const isMarkdown = (file) => /\.(md|mdx|markdown)$/i.test(file);

/** Where an upstream skill is on GitHub, or null when it is not there. */
function getGitHubSource(skill) {
  const source = parseSource(skill.installSource || skill.source || '');
  return source.type === 'github' ? source : null;
}

/** The address of a file of an upstream skill, or null when it is not on GitHub. */
export function getSkillFileUrl(skill, file = MAIN_FILE) {
  const source = getGitHubSource(skill);
  if (!source) return null;
  const parts = [source.owner, source.repo, source.ref || 'HEAD', source.subpath].filter(Boolean);
  const name = file.split('/').map(encodeURIComponent).join('/');
  return `https://raw.githubusercontent.com/${parts.join('/')}/${name}`;
}

/** A file ready to draw. `suspicious` is true when a line looks like prompt injection, `isCut` when it goes on. */
export function prepareSkillFile(content, file = MAIN_FILE) {
  if (content.includes('\0')) throw new Error('This is not a text file.');
  const text = content.slice(0, MAX_LENGTH);
  const clean = text.replace(UNSAFE_CHARACTERS, '');
  return {
    markdown: isMarkdown(file) ? clean.replace(FRONT_MATTER, '').trim() : toCodeBlock(clean, file),
    suspicious: sanitizeSkillContent(text).sanitized,
    isCut: content.length > MAX_LENGTH,
  };
}

/** Code as Markdown, in a fence that is longer than any in the code itself. */
function toCodeBlock(code, file) {
  const longest = Math.max(2, ...(code.match(/`+/g) || []).map((ticks) => ticks.length));
  const fence = '`'.repeat(longest + 1);
  const language = path.extname(file).slice(1);
  return `${fence}${language}\n${code.replaceAll('\t', '  ').trimEnd()}\n${fence}`;
}

function assertSize(bytes) {
  if (bytes > MAX_BYTES) throw new Error(`It is too large to show here: ${(bytes / 1e6).toFixed(1)} MB.`);
}

function readLocalFile(folder, file) {
  const target = path.join(folder, file);
  if (!fs.existsSync(target)) throw new Error(`There is no ${file} in ${folder}.`);
  // A link in someone's skill could lead to any file on this computer.
  if (!isReallyInside(folder, target)) throw new Error('It is a link to a place outside the skill.');
  const stat = fs.statSync(target);
  if (!stat.isFile()) throw new Error('It is not a file.');
  assertSize(stat.size);
  return fs.readFileSync(target, 'utf8');
}

async function fetchFromGitHub(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`GitHub answered ${response.status}.`);
  assertSize(Number(response.headers.get('content-length')) || 0);
  return response;
}

/** Read one file of a skill: from its folder on this computer when it has one, otherwise from the author's repository. */
export async function loadSkillFile(skill, file = MAIN_FILE) {
  if (file === MAIN_FILE && skill.markdown) return prepareSkillFile(skill.markdown);
  if (skill.folder) {
    return { ...prepareSkillFile(readLocalFile(skill.folder, file), file), isInstalledCopy: !skill.vendored };
  }

  const url = getSkillFileUrl(skill, file);
  if (!url) throw new Error(`This skill has no ${file} on GitHub.`);
  const response = await fetchFromGitHub(url);
  return prepareSkillFile(await response.text(), file);
}

// Listing files

/** Names that can be drawn and asked for again: nothing hidden in them, and no way out of the folder. */
const isSafeName = (file) =>
  file.length < 300 && file.replace(UNSAFE_CHARACTERS, '') === file && !/[\n\t]|(^|\/)\.\.(\/|$)/.test(file);

/** SKILL.md first, and then the rest by name. */
function arrangeFiles(files) {
  const rest = files.filter((file) => file !== MAIN_FILE && isSafeName(file));
  return [MAIN_FILE, ...rest.sort((left, right) => left.localeCompare(right))].slice(0, MAX_FILES);
}

function listLocalFiles(folder, prefix = '', depth = 0) {
  if (depth > MAX_DEPTH) return [];
  return fs.readdirSync(path.join(folder, prefix), { withFileTypes: true }).flatMap((entry) => {
    if (LEFT_OUT.has(entry.name)) return [];
    const name = `${prefix}${entry.name}`;
    if (entry.isDirectory()) return listLocalFiles(folder, `${name}/`, depth + 1);
    return entry.isFile() ? [name] : [];
  });
}

/** The files of each repository, asked for once. GitHub answers few questions an hour without an account. */
const repositories = new Map();

function listRepository({ owner, repo, ref }) {
  const url = `https://api.github.com/repos/${owner}/${repo}/git/trees/${ref || 'HEAD'}?recursive=1`;
  if (!repositories.has(url)) {
    const files = fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) }).then(async (response) => {
      if (!response.ok) throw new Error(`GitHub answered ${response.status}.`);
      const { tree } = await response.json();
      // A link has a mode of its own. What it leads to is not in this skill.
      return tree.filter(({ type, mode }) => type === 'blob' && mode !== '120000').map((entry) => entry.path);
    });
    files.catch(() => repositories.delete(url));
    repositories.set(url, files);
  }
  return repositories.get(url);
}

/** The names of a skill's files, SKILL.md first. It only reads names. */
export async function listSkillFiles(skill) {
  if (skill.folder) return arrangeFiles(listLocalFiles(skill.folder));
  const source = getGitHubSource(skill);
  if (!source) return [MAIN_FILE];
  const prefix = source.subpath ? `${source.subpath}/` : '';
  const files = await listRepository(source);
  return arrangeFiles(
    files.filter((file) => file.startsWith(prefix)).map((file) => file.slice(prefix.length)),
  );
}
