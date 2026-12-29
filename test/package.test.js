'use strict';

// Packs what npm would publish, installs it and starts it the ways people do. Build first: scripts/build.sh
// TARBALL=file tests that one instead, which then has to hold a program for every system.

const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { after, before, test } = require('node:test');

const root = path.join(__dirname, '..');
const windows = process.platform === 'win32';
const machine = `${process.platform}-${process.arch}`;
const { version } = require('../package.json');

const PLATFORMS = ['darwin-arm64', 'darwin-x64', 'linux-arm64', 'linux-x64', 'win32-x64'];
const MAX_PACKED = 8_000_000;
const MAX_PROGRAM = 3_000_000;

let folder;
let tarball;
let files;
let installed;
let env;

/** npm, with nothing from this machine's settings and without the network. Windows only starts it through a shell. */
const npm = (command, args, cwd) =>
  execFileSync(command, windows ? args.map((arg) => `"${arg}"`) : args, {
    cwd,
    env,
    encoding: 'utf8',
    shell: windows,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

before(() => {
  folder = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'package-')));
  const home = path.join(folder, 'home');
  const project = path.join(folder, 'project');
  for (const each of [home, project]) fs.mkdirSync(each);
  env = {
    ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^npm_/i.test(name))),
    HOME: home,
    USERPROFILE: home,
    npm_config_cache: path.join(folder, 'cache'),
    npm_config_offline: 'true',
    npm_config_update_notifier: 'false',
  };

  tarball = process.env.TARBALL && path.resolve(process.env.TARBALL);
  if (!tarball) {
    npm('npm', ['pack', '--pack-destination', folder], root);
    tarball = path.join(folder, `ai-agent-skills-${version}.tgz`);
  }
  // Beside the file, because GNU tar takes C: for the name of another machine.
  files = execFileSync('tar', ['-tvzf', path.basename(tarball)], { cwd: path.dirname(tarball), encoding: 'utf8' })
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => ({ mode: line.slice(0, 10), name: line.slice(line.indexOf(' package/') + 9) }));

  npm('npm', ['init', '--yes'], project);
  npm('npm', ['install', '--no-audit', '--no-fund', tarball], project);
  installed = path.join(project, 'node_modules', 'ai-agent-skills');
});

after(() => fs.rmSync(folder, { recursive: true, force: true }));

test('the package holds what it should, and nothing else', () => {
  const names = files.map(({ name }) => name);
  const programs = names.filter((name) => /^bin\/[^/]+\/(ai-agent-skills(\.exe)?|vcruntime140\.dll)$/.test(name));
  const platforms = [...new Set(programs.map((name) => name.split('/')[1]))].sort();
  if (process.env.TARBALL) assert.deepEqual(platforms, PLATFORMS);
  else assert.ok(platforms.includes(machine), `No program for ${machine}. Run scripts/build.sh first.`);

  const kept = execFileSync('git', ['ls-files', 'skills', 'docs/workflows'], { cwd: root, encoding: 'utf8' });
  assert.deepEqual(
    names.sort(),
    [
      ...['LICENSE', 'README.md', 'THIRD_PARTY_LICENSES.md', 'FOR_YOUR_AGENT.md'],
      ...['package.json', 'skills.json', 'bin/cli.js'],
      ...programs,
      ...kept.split('\n').filter(Boolean),
    ].sort(),
  );
});

test('programs may be started, and there are no links', { skip: windows && !process.env.TARBALL }, () => {
  for (const { mode, name } of files) assert.match(mode, name.startsWith('bin/') ? /^-rwxr-xr-x$/ : /^-rw/, name);
});

test('it stays small', () => {
  assert.ok(fs.statSync(tarball).size < MAX_PACKED, `${fs.statSync(tarball).size} bytes packed`);
  for (const { name } of files.filter(({ name }) => /^bin\/.+\//.test(name))) {
    const { size } = fs.statSync(path.join(installed, name));
    assert.ok(size < MAX_PROGRAM, `${name} has ${size} bytes`);
  }
});

test('installing it runs nothing and brings nothing else', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(installed, 'package.json'), 'utf8'));
  for (const field of ['dependencies', 'optionalDependencies', 'peerDependencies', 'devDependencies', 'os', 'cpu']) {
    assert.equal(manifest[field], undefined, field);
  }
  for (const script of ['preinstall', 'install', 'postinstall', 'prepare']) {
    assert.equal(manifest.scripts?.[script], undefined, script);
  }
  assert.deepEqual(manifest.bin, { 'ai-agent-skills': 'bin/cli.js' });
  assert.deepEqual(fs.readdirSync(path.join(installed, '..')).sort(), ['.bin', '.package-lock.json', 'ai-agent-skills']);
});

/** The command starts and finds the library that came with it. */
function works(start) {
  const said = start(['--version', '--format', 'text']).trim();
  const library = path.join(installed, 'skills.json');
  if (said === 'stand-in') {
    const found = JSON.parse(start([])).library;
    assert.equal(path.basename(found), 'skills.json');
    assert.equal(fs.readFileSync(found, 'utf8'), fs.readFileSync(library, 'utf8'));
  } else {
    assert.equal(said, `ai-agent-skills v${version}`);
    const { skills } = JSON.parse(fs.readFileSync(library, 'utf8'));
    const listed = start(['list', '--format', 'json', '--fields', 'name', '--limit', '1000']);
    for (const { name } of skills) assert.ok(listed.includes(`"${name}"`), `list does not know ${name}`);
  }
}

test('npx, in a project that has it', () => {
  works((args) => npm('npx', ['--no', '--', 'ai-agent-skills', ...args], path.join(folder, 'project')));
});

test('npx, in a folder that has nothing', () => {
  const empty = path.join(folder, 'empty');
  fs.mkdirSync(empty);
  works((args) => npm('npx', ['--yes', `--package=${tarball}`, '--', 'ai-agent-skills', ...args], empty));
  assert.deepEqual(fs.readdirSync(empty), []);
});

test('links to the command and to the program itself', { skip: windows }, () => {
  const targets = {
    command: path.join(installed, '../.bin/ai-agent-skills'),
    program: path.join(installed, 'bin', machine, 'ai-agent-skills'),
  };
  for (const [name, target] of Object.entries(targets)) {
    const link = path.join(folder, name);
    fs.symlinkSync(target, link);
    works((args) => {
      const { stdout, stderr } = spawnSync(link, args, { cwd: folder, env, encoding: 'utf8' });
      assert.equal(stderr, '');
      return stdout;
    });
  }
});
