#!/usr/bin/env node

/**
 * Install every skill in the catalog for real, then sync and uninstall them all.
 *
 * Everything happens in a temporary folder. The skills from each source repository become a
 * small library, so every command takes the path it takes for a library shared on GitHub.
 * The installed files are compared with the files their authors published.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

import { loadCatalogData } from '../src/catalog/data.js';
import { ROOT_DIR, SKILLS_DIR, SKILL_META_FILE } from '../src/paths.js';
import { parseSource } from '../src/sources/parse.js';

const CLI = path.join(ROOT_DIR, 'bin', 'cli.js');
const LIBRARIES_AT_ONCE = 6;
const NOT_COPIED = new Set(['.git', '.github', 'node_modules', '.DS_Store', SKILL_META_FILE]);

const execute = promisify(execFile);
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-skills-live-'));
const catalog = loadCatalogData();
const problems = [];

try {
  const queue = groupBySource(catalog.skills);
  const testNext = async () => {
    while (queue.length > 0) await testSource(...queue.shift());
  };
  await Promise.all(Array.from({ length: LIBRARIES_AT_ONCE }, testNext));
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}

if (problems.length > 0) {
  console.error(`\n${problems.join('\n')}`);
  process.exitCode = 1;
} else {
  console.log(`\n${catalog.skills.length} skills installed, synced and uninstalled.`);
}

/** Largest first, so that no long one is left running alone at the end. */
function groupBySource(skills) {
  const groups = Map.groupBy(skills, (skill) => (skill.tier === 'house' ? 'house copies' : skill.source));
  return [...groups].sort(([, a], [, b]) => b.length - a.length);
}

async function testSource(source, skills) {
  const folder = path.join(root, source.replaceAll(/\W+/g, '-'));
  const project = path.join(folder, 'project');
  const installed = path.join(project, '.agents', 'skills');
  const run = (...args) => runCli(args, project, path.join(folder, 'home'));
  const check = (step, sourceRoot) => {
    for (const skill of skills) {
      if (hasSameFiles(findSourceFolder(skill, sourceRoot), path.join(installed, skill.name))) continue;
      problems.push(`${skill.name}: files differ from ${source} after ${step}`);
    }
  };

  try {
    const library = createLibrary(path.join(folder, 'library'), skills);
    fs.mkdirSync(project);
    const [sourceRoot] = await Promise.all([
      downloadSource(skills[0], path.join(folder, 'source')),
      run('install', library, '--yes', '-p'),
    ]);
    check('install', sourceRoot);

    await run('sync', '--all', '-p');
    check('sync', sourceRoot);

    for (const { name } of skills) await run('uninstall', name, '-p');
    for (const name of fs.readdirSync(installed)) problems.push(`${name}: still there after uninstall`);
    console.log(`${source}: ${skills.length} checked`);
  } catch (cause) {
    problems.push(`${source}: ${cause.message}\n${cause.stdout || ''}${cause.stderr || ''}`);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
}

function createLibrary(library, skills) {
  fs.mkdirSync(path.join(library, '.ai-agent-skills'), { recursive: true });
  fs.cpSync(SKILLS_DIR, path.join(library, 'skills'), { recursive: true });
  fs.writeFileSync(
    path.join(library, 'skills.json'),
    JSON.stringify({
      ...catalog,
      skills: skills.map((skill) => ({ ...skill, requires: [] })),
      collections: [],
    }),
  );
  fs.writeFileSync(
    path.join(library, '.ai-agent-skills', 'config.json'),
    JSON.stringify({ libraryName: 'Live test', librarySlug: 'live-test', mode: 'workspace' }),
  );
  return library;
}

function runCli(args, cwd, home) {
  return execute(process.execPath, [CLI, ...args, '--format', 'text'], {
    cwd,
    env: { ...process.env, HOME: home },
    maxBuffer: 50 * 1024 * 1024,
  });
}

async function downloadSource(skill, destination) {
  if (skill.tier === 'house') return ROOT_DIR;
  const { url, ref } = parseSource(skill.installSource);
  await execute('git', [
    'clone',
    '--quiet',
    '--depth',
    '1',
    ...(ref ? ['--branch', ref] : []),
    url,
    destination,
  ]);
  return destination;
}

function findSourceFolder(skill, sourceRoot) {
  const subpath = skill.tier === 'house' ? skill.path : parseSource(skill.installSource).subpath;
  return path.join(sourceRoot, subpath || '');
}

function hasSameFiles(expectedFolder, actualFolder) {
  const expected = readFiles(expectedFolder);
  const actual = readFiles(actualFolder);
  return (
    expected.size > 0 &&
    expected.size === actual.size &&
    [...expected].every(([file, content]) => actual.get(file)?.equals(content))
  );
}

function readFiles(folder, prefix = '', files = new Map()) {
  if (!fs.existsSync(folder)) return files;
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    if (NOT_COPIED.has(entry.name)) continue;
    const file = path.join(folder, entry.name);
    if (entry.isDirectory()) readFiles(file, `${prefix}${entry.name}/`, files);
    else if (entry.isFile()) files.set(prefix + entry.name, fs.readFileSync(file));
  }
  return files;
}
