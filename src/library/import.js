import fs from 'node:fs';
import path from 'node:path';

import { getCatalogSkillNameValidationError } from '../catalog/data.js';
import { formatWorkAreaTitle } from '../catalog/skill.js';
import { parseSkillMarkdown } from '../skills/frontmatter.js';

/** Folders at the root of a repository that never hold a skill themselves. */
const NON_SKILL_DIRS = new Set(['node_modules', 'dist', 'build', 'skills']);

const AREA_KEYWORDS = {
  mobile: ['react native', 'expo', 'ios', 'android', 'simulator', 'testflight', 'swiftui'],
  backend: ['api', 'database', 'supabase', 'auth', 'postgres', 'server', 'backend'],
  frontend: ['browser', 'playwright', 'chrome', 'figma', 'frontend', 'ui', 'webapp'],
  workflow: ['deploy', 'release', 'ota', 'shipping', 'workflow', 'testflight', 'planning'],
  'agent-engineering': ['agent', 'mcp', 'prompt', 'orchestrat', 'tooling', 'eval'],
};

const AREA_ALIASES = {
  halaali: ['ha', 'halaali'],
  browser: ['ply', 'browser', 'chrome', 'playwright'],
  'app-store': ['asc', 'app store', 'testflight', 'metadata', 'submission', 'review'],
  research: ['research', 'exa', 'firecrawl', 'competitive', 'intel'],
  personal: ['my', 'resume', 'calendar', 'job', 'personal'],
  mobile: ['mobile', 'expo', 'react native', 'ios', 'android', 'simulator'],
  workflow: ['workflow', 'ship', 'deploy', 'release', 'write', 'docs'],
  'agent-engineering': ['agent', 'mcp', 'prompt', 'orchestrat', 'compound'],
};

const BRANCHES_BY_PREFIX = {
  ha: 'Halaali / Ops',
  ply: 'Browser / Profile',
  asc: 'App Store / Submission',
  ce: 'Agent Engineering / Compound',
  gh: 'Workflow / GitHub',
};

/**
 * Find the skills in a repository, both in its root and in skills/. When a name appears
 * twice the first copy wins, except that one in skills/ replaces one in the root.
 */
export function discoverImportCandidates(rootDir) {
  const candidatesByName = new Map();
  const skippedDuplicates = [];
  const skippedInvalidNames = [];
  const failures = [];

  for (const { relativeDir, layout } of listSkillFolders(rootDir)) {
    const dirPath = path.join(rootDir, relativeDir);
    const { problem, ...skill } = readSkill(dirPath);
    if (problem) {
      failures.push({ path: relativeDir, layout, reason: problem });
      continue;
    }

    const { name } = skill;
    const nameError = getCatalogSkillNameValidationError(name);
    if (nameError) {
      skippedInvalidNames.push({ name, path: relativeDir, reason: nameError });
      continue;
    }

    const candidate = { ...skill, dirPath, layout, relativeDir };
    const existing = candidatesByName.get(name);
    if (!existing) {
      candidatesByName.set(name, candidate);
    } else if (layout === 'nested' && existing.layout === 'flat') {
      const reason = `Duplicate skill name. Preferred nested skills/ copy at ${relativeDir}.`;
      skippedDuplicates.push({ name, path: existing.relativeDir, reason });
      candidatesByName.set(name, candidate);
    } else {
      const reason = `Duplicate skill name. Kept ${existing.relativeDir}.`;
      skippedDuplicates.push({ name, path: relativeDir, reason });
    }
  }

  return {
    discovered: [...candidatesByName.values()].sort((a, b) => a.name.localeCompare(b.name)),
    skippedDuplicates,
    skippedInvalidNames,
    failures,
  };
}

function listSkillFolders(rootDir) {
  const flat = listChildDirectories(rootDir)
    .filter((name) => !NON_SKILL_DIRS.has(name))
    .map((name) => ({ relativeDir: name, layout: 'flat' }));
  const nested = listChildDirectories(path.join(rootDir, 'skills')).map((name) => ({
    relativeDir: `skills/${name}`,
    layout: 'nested',
  }));
  return [...flat, ...nested].filter(({ relativeDir }) =>
    fs.existsSync(path.join(rootDir, relativeDir, 'SKILL.md')),
  );
}

/** Visible folders only. A folder that is missing or unreadable has none. */
function listChildDirectories(dir) {
  try {
    return fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
      .map((entry) => entry.name);
  } catch {
    return [];
  }
}

/** Read a SKILL.md, or return the `problem` that stops it from being imported. */
function readSkill(dirPath) {
  let markdown;
  try {
    markdown = fs.readFileSync(path.join(dirPath, 'SKILL.md'), 'utf8');
  } catch (cause) {
    return { problem: `Unreadable SKILL.md: ${cause.message}` };
  }

  const parsed = parseSkillMarkdown(markdown);
  if (!parsed) return { problem: 'Could not parse SKILL.md frontmatter.' };

  const { frontmatter, content } = parsed;
  const name = String(frontmatter.name || '').trim();
  const description = String(frontmatter.description || '').trim();
  if (!name || !description) {
    return { problem: 'SKILL.md frontmatter must include name and description.' };
  }
  return { name, description, frontmatter, content };
}

/** Pick a work area from the skill's words. Returns null when no area is clearly ahead. */
export function classifyImportedSkill(candidate, workAreas) {
  const { name, description, content, frontmatter } = candidate;
  const text = [name, description, content, frontmatter.tags, frontmatter.labels]
    .flat()
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  const areaScores = workAreas.map((area) => ({ id: area.id, score: scoreWorkArea(area, name, text) }));
  const keywordScores = Object.entries(AREA_KEYWORDS)
    .filter(([id]) => workAreas.some((area) => area.id === id))
    .map(([id, keywords]) => ({ id, score: sum(keywords, (keyword) => countWord(text, keyword)) }));

  return findClearWinner(areaScores, 3) || findClearWinner(keywordScores, 2);
}

export function getFallbackWorkArea(workAreas) {
  if (workAreas.some((area) => area.id === 'workflow')) return 'workflow';
  return workAreas[0]?.id || 'workflow';
}

function scoreWorkArea({ id, title }, skillName, text) {
  const aliases = AREA_ALIASES[id] || [];
  const words = new Set([id, title || formatWorkAreaTitle(id), ...aliases].flatMap(splitWords));
  const isNamedAfter = (prefix) => skillName === prefix || skillName.startsWith(`${prefix}-`);

  return (
    (isNamedAfter(id) ? 120 : 0) +
    (skillName.split('-').includes(id) ? 20 : 0) +
    sum(aliases, (alias) => (isNamedAfter(alias) ? 100 : 0) + 6 * countOccurrences(text, alias)) +
    sum([...words], (word) => 8 * countWord(text, word))
  );
}

function findClearWinner(scores, margin) {
  const [best, runnerUp] = scores
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  if (!best) return null;
  return !runnerUp || best.score >= runnerUp.score + margin ? best.id : null;
}

function sum(items, getValue) {
  return items.reduce((total, item) => total + getValue(item), 0);
}

function splitWords(value) {
  return value.toLowerCase().match(/[a-z0-9-]+/g) || [];
}

function countOccurrences(text, part) {
  return text.split(part).length - 1;
}

function countWord(text, word) {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.match(new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'g'))?.length || 0;
}

/** Count how many skills share each first word, as in `asc-` or `gh-`. */
export function countNamePrefixes(candidates) {
  const counts = new Map();
  for (const { name } of candidates) {
    const [prefix] = name.split('-');
    counts.set(prefix, (counts.get(prefix) || 0) + 1);
  }
  return counts;
}

export function inferImportedBranch(skillName, workArea, prefixCounts) {
  const [prefix, secondWord] = skillName.split('-').filter(Boolean);
  if (BRANCHES_BY_PREFIX[prefix]) return BRANCHES_BY_PREFIX[prefix];
  if (prefix === 'my') return `Personal / ${formatWorkAreaTitle(secondWord || 'Imported')}`;

  const isFamily = prefixCounts.get(prefix) >= 2;
  return `${formatWorkAreaTitle(workArea)} / ${isFamily ? formatWorkAreaTitle(prefix) : 'Imported'}`;
}

export function buildImportedWhyHere({ name, description }, { workArea, needsCuration }) {
  const purpose = extractPurpose(description).toLowerCase();
  if (needsCuration) {
    return `Imported into the library because it helps with ${purpose}; shelf placement still needs review.`;
  }
  return `Keeps ${name} in the ${formatWorkAreaTitle(workArea).toLowerCase()} shelf because it helps with ${purpose}.`;
}

/** "Use this skill when testing forms." becomes "testing forms". */
function extractPurpose(description) {
  return description
    .replace(/\s+/g, ' ')
    .replace(/[.?!]+$/, '')
    .replace(/^use (?:this skill when|this when|when|this skill for|for)\s+(.*?)\s*$/i, '$1');
}
