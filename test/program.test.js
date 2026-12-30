'use strict';

// Does with the program what people do with it, the same on every system. Build it first: scripts/build.sh
// The browser runs in a terminal that nobody sees, which test/typist makes with Blood.
// Each test has a home folder of its own and the small library of test/fixtures, whatever our own library holds, and git
// answers for github.com from test/fixtures/upstream.

const assert = require('node:assert/strict');
const { execFileSync, spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { afterEach, beforeEach, test } = require('node:test');
const { pathToFileURL } = require('node:url');

const launcher = path.join(__dirname, '../npm/cli.js');
const { version } = require('../package.json');

let folder;
let home;
let project;
let downloads;
let env;

beforeEach(() => {
  folder = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'Zoë M ')));
  [home, project, downloads] = ['home', 'my project', 'downloads'].map((name) => path.join(folder, name));
  for (const each of [home, project, downloads]) fs.mkdirSync(each);
  for (const each of ['library', 'upstream']) fs.cpSync(path.join(__dirname, 'fixtures', each), path.join(folder, each), { recursive: true });
  const settings = path.join(folder, 'git-settings');
  fs.writeFileSync(settings, `[url "${pathToFileURL(folder)}/upstream/"]
    insteadOf = https://github.com/
[protocol "file"]
    allow = always
[safe]
    directory = *
[core]
    autocrlf = false
[user]
    name = Ada
    email = ada@example.com
`);
  env = {
    ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(GIT_|AI_AGENT_SKILLS_|NO_COLOR|FORCE_COLOR)/.test(name))),
    HOME: home,
    USERPROFILE: home,
    AI_AGENT_SKILLS_ROOT: path.join(folder, 'library'),
    ...Object.fromEntries(['TMPDIR', 'TEMP', 'TMP'].map((name) => [name, downloads])),
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: settings,
  };
});

// Unlike `rmSync`, this one also removes read-only files on Windows.
afterEach(() => fs.promises.rm(folder, { recursive: true, force: true, maxRetries: 3 }));

const run = (args, cwd = project, input = '') => spawnSync(process.execPath, [launcher, ...args], { cwd, env, input, encoding: 'utf8' });

/** The `data` of a command that has to work. */
function done(args, cwd) {
  const { stdout, stderr, status } = run([...args, '--format', 'json'], cwd);
  assert.equal(status, 0, `${args.join(' ')}: ${stdout}${stderr}`);
  return JSON.parse(stdout).data;
}

/** Puts test/fixtures/upstream/acme/skills on our GitHub, and returns its folder. */
function publish() {
  const repository = path.join(folder, 'upstream/acme/skills.git');
  fs.renameSync(path.join(folder, 'upstream/acme/skills'), repository);
  execFileSync('git', ['init', '-q', '-b', 'main', repository], { env });
  commit(repository);
  return repository;
}

function commit(repository) {
  for (const args of [['add', '-A'], ['commit', '-q', '-m', 'Change']]) execFileSync('git', ['-C', repository, ...args], { env });
}

const read = (...parts) => fs.readFileSync(path.join(...parts), 'utf8');
const statuses = (args) => done(args).results.map(({ name, status }) => `${name} ${status}`);

test('a skill of the library is installed, checked, refreshed and removed', () => {
  const place = path.join(home, '.claude/skills/release-notes');
  const [result] = done(['install', 'release-notes', '--no-deps']).results;
  assert.equal(result.status, 'installed');
  assert.equal(path.resolve(result.path), place);
  assert.equal(read(place, 'SKILL.md'), read(folder, 'library/skills/release-notes/SKILL.md'));

  assert.deepEqual(statuses(['check']), ['release-notes ok']);
  fs.appendFileSync(path.join(place, 'SKILL.md'), 'More\n');
  assert.deepEqual(statuses(['check']), ['release-notes warning']);
  done(['sync', 'release-notes']);
  assert.deepEqual(statuses(['check']), ['release-notes ok']);

  // Git keeps its files like this, and Windows does not delete them without more ado.
  fs.chmodSync(path.join(place, 'SKILL.md'), 0o444);
  done(['uninstall', 'release-notes']);
  assert.deepEqual(fs.readdirSync(path.dirname(place)), []);
});

test('skills come from a repository, and nothing of a download stays', () => {
  const repository = publish();
  done(['install', 'acme/skills', '--agent', 'project']);
  assert.deepEqual(fs.readdirSync(path.join(project, '.skills')).sort(), ['api-review', 'plain-words']);
  assert.equal(read(project, '.skills/api-review/checklist.md'), read(repository, 'skills/api-review/checklist.md'));

  fs.appendFileSync(path.join(repository, 'skills/plain-words/SKILL.md'), 'Short sentences.\n');
  commit(repository);
  assert.deepEqual(statuses(['check']).sort(), ['api-review ok', 'plain-words warning']);
  done(['sync', '--all']);
  assert.match(read(project, '.skills/plain-words/SKILL.md'), /Short sentences\.\n$/);

  done(['install', 'acme/skills/skills/api-review', '--agent', 'cursor']);
  assert.deepEqual(fs.readdirSync(path.join(project, '.cursor/skills')), ['api-review']);
  assert.deepEqual(fs.readdirSync(downloads), []);
});

test('skills come from a folder, however its path is written', () => {
  const skill = path.join('upstream', 'beta', 'tools', 'log-reader');
  fs.cpSync(path.join(folder, skill), path.join(home, 'log-reader'), { recursive: true });
  for (const typed of [path.join(folder, skill), path.join('..', skill), `.${path.sep}..${path.sep}${skill}`, `~${path.sep}log-reader`]) {
    done(['install', typed, '-p']);
    done(['sync', 'log-reader', '-p']);
    assert.equal(read(project, '.agents/skills/log-reader/SKILL.md'), read(folder, skill, 'SKILL.md'));
    done(['uninstall', 'log-reader', '-p']);
  }
});

test('a library takes what several commands add at once', async () => {
  done(['init-library', 'Team']);
  const library = path.join(project, 'team');
  // Pointers to skills of our library, and copies of folders.
  const added = { 'plain-words': 'plain-words', 'api-review': 'api-review', 'log-reader': 'log-reader' };
  for (const name of ['one', 'two', 'three']) {
    added[name] = path.join(project, name);
    fs.mkdirSync(added[name]);
    fs.writeFileSync(path.join(added[name], 'SKILL.md'), `---\nname: ${name}\ndescription: Use it when a test needs a skill.\n---\n`);
  }
  const names = Object.keys(added);
  const adding = names.map((name) => {
    const child = spawn(process.execPath, [launcher, 'add', added[name], '--area', 'workflow', '--branch', 'Team', '--why', 'We use it every week.'], { cwd: library, env });
    let said = '';
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk) => (said += chunk));
    return new Promise((resolve) => child.on('close', (code) => resolve({ code, said })));
  });
  for (const { code, said } of await Promise.all(adding)) assert.equal(code, 0, said);
  assert.deepEqual(JSON.parse(read(library, 'skills.json')).skills.map(({ name }) => name).sort(), names.sort());
  for (const name of names) assert.ok(read(library, 'WORK_AREAS.md').includes(name), name);
  assert.equal(run(['validate'], library).status, 0);
  assert.deepEqual(fs.readdirSync(library).filter((name) => /new-/.test(name)), []);
});

test('text is for people, and what goes wrong is told on standard error', () => {
  const { stdout, stderr, status } = run(['install', 'relase-notes', '--format', 'text']);
  assert.equal(status, 1);
  assert.equal(stdout.trim(), '');
  assert.match(stderr, /relase-notes.*\n.*release-notes/);
  assert.match(run(['info', 'plain-words', '--format', 'text']).stdout, /plain-words/);
  assert.doesNotMatch(run(['list', '--format', 'text']).stdout, /\x1b/);
});

test('mcp answers a program', () => {
  const ask = { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } } };
  const { stdout } = run(['mcp'], project, `${JSON.stringify(ask)}\n`);
  assert.equal(JSON.parse(stdout.split('\n')[0]).result.serverInfo.version, version);
});

test('the browser finds a skill, installs it and ends with Ctrl-C', () => {
  const typist = path.join(folder, 'typist.exe');
  execFileSync('blood', ['build', '--dev', '-o', typist], { cwd: path.join(__dirname, 'typist'), stdio: 'pipe' });
  publish();
  const steps = ['see Writing', 'type plain-w', 'see results', 'type \r', 'see Why it is here'];
  steps.push('type i', 'see Every project', 'type \r', 'see 1 installed', 'type \x03');
  const { stderr, status } = spawnSync(typist, [...steps, '--', process.execPath, launcher], { cwd: project, env, encoding: 'utf8' });
  assert.equal(status, 0, stderr);
  assert.ok(fs.existsSync(path.join(home, '.claude/skills/plain-words/SKILL.md')));
  assert.deepEqual(fs.readdirSync(downloads), []);
});
