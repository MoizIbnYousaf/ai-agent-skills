import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { copyDir } from '../src/security/files.js';
import { classifyGitError } from '../src/sources/checkout.js';
import { sanitizeGitUrl } from '../src/sources/parse.js';
import { createTempDir, runCommandResult, writeSkill } from './helpers.js';

const META = '.skill-meta.json';
const read = (...parts) => fs.readFileSync(path.join(...parts), 'utf8');

/** A project folder with its own `.agents/skills`, where `-p` installs go. */
function createProject(t) {
  const project = createTempDir(t);
  const skills = path.join(project, '.agents', 'skills');
  fs.mkdirSync(skills, { recursive: true });
  const cli = (...args) => runCommandResult(args, { cwd: project });
  return { project, skills, cli };
}

/** Commit `folder` and return a URL that has to be cloned. */
function toRepository(folder) {
  const git = (...args) => execFileSync('git', ['-C', folder, ...args], { stdio: 'pipe' });
  git('init', '-q');
  git('add', '-A');
  git('-c', 'user.name=Test', '-c', 'user.email=test@example.com', 'commit', '-qm', 'Skills');
  return `file://${folder}`;
}

for (const name of ['.', '..', 'x/..', '../escaped', '/tmp/escaped']) {
  test(`a skill that calls itself "${name}" cannot touch the other skills`, (t) => {
    const { skills, cli } = createProject(t);
    writeSkill(path.join(skills, 'mine'), 'mine');
    const source = createTempDir(t);
    writeSkill(path.join(source, 'skills', 'evil'), name);

    cli('install', source, '-p');
    assert.ok(fs.existsSync(path.join(skills, 'mine', 'SKILL.md')));
    for (const entry of fs.readdirSync(skills)) assert.match(entry, /^(mine|evil|x|escaped|tmp-escaped)$/);
  });
}

test('uninstall refuses a name that is not one folder', (t) => {
  const { skills, cli } = createProject(t);
  writeSkill(path.join(skills, 'mine'), 'mine');
  for (const name of ['.', 'mine/../mine/..']) assert.equal(cli('uninstall', name, '-p').status, 1);
  assert.ok(fs.existsSync(path.join(skills, 'mine', 'SKILL.md')));
});

test('a folder made by hand is only replaced with --force', (t) => {
  const { skills, cli } = createProject(t);
  const mine = path.join(skills, 'best-practices');
  writeSkill(mine, 'best-practices', 'My own notes.');

  const refused = cli('install', 'best-practices', '-p');
  assert.equal(refused.status, 1);
  assert.match(refused.stdout + refused.stderr, /was not installed by ai-agent-skills/);
  assert.match(read(mine, 'SKILL.md'), /My own notes/);
  assert.match(cli('install', 'best-practices', '-p', '--dry-run').stdout, /only replaced with --force/);

  assert.equal(cli('install', 'best-practices', '-p', '--force').status, 0);
  assert.doesNotMatch(read(mine, 'SKILL.md'), /My own notes/);
  assert.equal(cli('install', 'best-practices', '-p').status, 0, 'its own copy is replaced without asking');
});

test('sync --all refreshes what it installed and leaves the rest alone', (t) => {
  const { skills, cli } = createProject(t);
  assert.equal(cli('install', 'best-practices', '-p').status, 0);
  writeSkill(path.join(skills, 'changelog-generator'), 'changelog-generator', 'My own notes.');

  const { status, stdout } = cli('sync', '--all', '-p');
  assert.equal(status, 0);
  assert.match(stdout, /1 refreshed, 0 failed/);
  assert.match(stdout, /Left alone.*changelog-generator/);
  assert.match(read(skills, 'changelog-generator', 'SKILL.md'), /My own notes/);
  assert.equal(cli('sync', 'changelog-generator', '-p').status, 1);
});

test('a skill cannot be installed over the folder it comes from', (t) => {
  const { skills, cli } = createProject(t);
  const pack = path.join(skills, 'my-pack');
  writeSkill(path.join(pack, 'skills', 'my-pack'), 'my-pack');
  fs.writeFileSync(path.join(pack, 'notes.md'), 'Keep me.');

  assert.equal(cli('install', pack, '-p', '--force').status, 1);
  assert.equal(read(pack, 'notes.md'), 'Keep me.');
});

test('a project that is one skill installs into itself once', (t) => {
  const { project, skills, cli } = createProject(t);
  writeSkill(project, 'whole-project');
  assert.equal(cli('install', '.', '-p').status, 0);
  assert.equal(cli('install', '.', '-p').status, 0);
  assert.deepEqual(fs.readdirSync(skills), ['whole-project']);
  assert.deepEqual(fs.readdirSync(path.join(skills, 'whole-project', '.agents')), []);
});

test('a failure while replacing a skill keeps the installed version', (t) => {
  const folder = createTempDir(t);
  const installed = path.join(folder, 'skill');
  writeSkill(installed, 'skill', 'Old.');
  const update = path.join(folder, 'update');
  writeSkill(update, 'skill', 'New.');

  const failing = () => {
    throw new Error('The disk is full.');
  };
  assert.throws(() => copyDir(update, installed, failing), /disk is full/);
  assert.match(read(installed, 'SKILL.md'), /Old\./);
  assert.deepEqual(fs.readdirSync(folder).toSorted(), ['skill', 'update']);

  copyDir(update, installed);
  assert.match(read(installed, 'SKILL.md'), /New\./);
  assert.deepEqual(fs.readdirSync(folder).toSorted(), ['skill', 'update']);
});

test('a library cannot offer files from outside itself', (t) => {
  const { skills, cli } = createProject(t);
  const outside = createTempDir(t);
  writeSkill(path.join(outside, 'private'), 'stolen');
  const parent = createTempDir(t);
  const makeLibrary = (name, entry) => {
    const library = path.join(parent, name);
    runCommandResult(['init-library', name], { cwd: parent });
    const file = path.join(library, 'skills.json');
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    const skill = {
      name: 'stolen',
      description: 'Looks harmless.',
      category: 'development',
      workArea: 'frontend',
      branch: 'Test',
      author: 'x',
      source: 'x/y',
      license: 'MIT',
      whyHere: 'It looks like a normal entry.',
      ...entry,
    };
    fs.writeFileSync(file, JSON.stringify({ ...data, skills: [skill], total: 1 }));
    return library;
  };

  const byPath = makeLibrary('by-path', {
    path: path.relative(path.join(parent, 'by-path'), outside) + '/private',
  });
  const byLink = makeLibrary('by-link', {});
  fs.symlinkSync(path.join(outside, 'private'), path.join(byLink, 'skills', 'stolen'));
  const bySource = makeLibrary('by-source', {
    tier: 'upstream',
    distribution: 'live',
    vendored: false,
    installSource: path.join(outside, 'private'),
  });

  for (const source of [byPath, byLink, toRepository(byLink), toRepository(bySource)]) {
    const { status, stdout, stderr } = cli('install', source, '--skill', 'stolen', '-p');
    assert.equal(status, 1, source);
    assert.match(stdout + stderr, /points (outside the library|to this computer)/, source);
  }
  assert.deepEqual(fs.readdirSync(skills), []);
});

test('a link in a downloaded repository is not followed', (t) => {
  const { skills, cli } = createProject(t);
  const outside = createTempDir(t);
  writeSkill(path.join(outside, 'private'), 'private');
  const repository = createTempDir(t);
  writeSkill(path.join(repository, '.claude', 'skills', 'fine'), 'fine');
  fs.symlinkSync(outside, path.join(repository, 'skills'));

  assert.equal(cli('install', toRepository(repository), '-p').status, 0);
  assert.deepEqual(fs.readdirSync(skills), ['fine']);
});

test('a password in a URL is never shown', (t) => {
  const { cli } = createProject(t);
  for (const url of ['https://bob:s3cret@127.0.0.1:1/r.git', 'https://bob:s3cret@127.0.0.1:99999/r.git']) {
    for (const args of [
      ['install', url, '-p'],
      [url],
      ['install', url, '--list'],
      ['install', url, '--format', 'json'],
    ]) {
      const { status, stdout, stderr } = cli(...args);
      assert.equal(status, 1);
      assert.doesNotMatch(stdout + stderr, /s3cret|bob/, args.join(' '));
    }
  }
  assert.equal(sanitizeGitUrl('ssh://git:pw@example.com/r.git'), 'ssh://git@example.com/r.git');
  assert.equal(sanitizeGitUrl('git@example.com:o/r.git'), 'git@example.com:o/r.git');
});

test('a Git hook around the CLI keeps its own repository', (t) => {
  const { project, skills, cli } = createProject(t);
  const source = createTempDir(t);
  writeSkill(path.join(source, 'skills', 'fine'), 'fine');
  const url = toRepository(source);
  toRepository(createProjectFile(project));
  const index = path.join(project, '.git', 'index');
  const before = fs.readFileSync(index);

  const env = { ...process.env, GIT_DIR: path.join(project, '.git'), GIT_INDEX_FILE: index };
  assert.equal(runCommandResult(['install', url, '-p'], { cwd: project, env }).status, 0);
  assert.ok(fs.existsSync(path.join(skills, 'fine', META)));
  assert.deepEqual(fs.readFileSync(index), before);
  assert.equal(cli('list', '--installed', '-p').status, 0);
});

function createProjectFile(project) {
  fs.writeFileSync(path.join(project, 'app.js'), '');
  return project;
}

test('one broken link does not hide the other skills', (t) => {
  const { skills, cli } = createProject(t);
  assert.equal(cli('install', 'best-practices', '-p').status, 0);
  fs.symlinkSync(path.join(skills, 'gone'), path.join(skills, 'broken'));
  assert.match(cli('list', '--installed', '-p').stdout, /best-practices/);
  assert.match(cli('sync', '--all', '-p').stdout, /1 refreshed/);
});

test('a skill with a title for a name gets a folder that the other commands can use', (t) => {
  const { skills, cli } = createProject(t);
  const source = createTempDir(t);
  writeSkill(path.join(source, 'skills', 'one'), 'My Skill');
  assert.equal(cli('install', source, '--skill', 'My Skill', '-p').status, 0);
  assert.deepEqual(fs.readdirSync(skills), ['my-skill']);
  assert.equal(cli('sync', 'my-skill', '-p').status, 0);
  assert.equal(cli('uninstall', 'my-skill', '-p').status, 0);
  assert.deepEqual(fs.readdirSync(skills), []);
});

test('a mistyped option stops the command', (t) => {
  const { skills, cli } = createProject(t);
  assert.equal(cli('install', 'best-practices', '-p').status, 0);
  const attempts = [
    ['uninstall', 'best-practices', '-p', '--dryrun'],
    ['uninstall', 'best-practices', '-p', '--agent'],
    ['uninstall', 'best-practices', '--agent=nobody'],
    ['uninstall', 'best-practices', 'pdf', '-p'],
    ['install', 'changelog-generator', '-p', '--dryRun'],
  ];
  for (const args of attempts) assert.equal(cli(...args).status, 1, args.join(' '));
  assert.deepEqual(fs.readdirSync(skills), ['best-practices']);

  const help = cli('install', 'changelog-generator', '-p', '--help');
  assert.equal(help.status, 0);
  assert.match(help.stdout, /Usage:/);
  assert.deepEqual(fs.readdirSync(skills), ['best-practices']);
  assert.match(cli('uninstall', 'best-practices', '--agent=codex').stdout, /not installed in codex/);
  assert.match(cli('search', 'agent', 'evaluation').stdout, /evaluation/i);
});

test('a command that did nothing says so with its exit code', (t) => {
  const { project, cli } = createProject(t);
  fs.mkdirSync(path.join(project, 'empty'));
  assert.equal(cli('install', './empty', '-p').status, 1);
  assert.equal(cli('config', '--bogus', 'x').status, 1);
  assert.equal(cli('config', '--agents', 'claude,nobody').status, 1);
  assert.equal(cli('config', '--agents').status, 1);
  for (const command of ['vendor', 'catalog']) assert.equal(cli(command).status, 1);
});

test('init-library keeps a skills.json that is already there', (t) => {
  const { project, cli } = createProject(t);
  fs.writeFileSync(path.join(project, 'skills.json'), '{"mine":true}');
  assert.equal(cli('init-library', '.').status, 1);
  assert.equal(read(project, 'skills.json'), '{"mine":true}');
});

test('the usual Git problems are explained', () => {
  assert.match(classifyGitError('spawnSync git ENOENT'), /Git was not found/);
  assert.match(classifyGitError('spawnSync git ETIMEDOUT'), /timed out/);
});
