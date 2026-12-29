'use strict';

// Tests bin/cli.js with the program of test/stand-in. Build that first: scripts/build.sh --stand-in

const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { after, before, describe, test } = require('node:test');

const windows = process.platform === 'win32';
const machine = `${process.platform}-${process.arch}`;

let folder;
let launcher;

before(() => {
  folder = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'launcher-')));
  launcher = path.join(folder, 'bin', 'cli.js');
  fs.mkdirSync(path.join(folder, 'bin'));
  fs.copyFileSync(path.join(__dirname, '../bin/cli.js'), launcher);
  fs.cpSync(path.join(__dirname, 'stand-in/bin', machine), path.join(folder, 'bin', machine), { recursive: true });
  fs.writeFileSync(path.join(folder, 'skills.json'), '{}');
});

after(() => fs.rmSync(folder, { recursive: true, force: true }));

/** Options for Node that change what the launcher sees of the machine. */
function pretend(name, code) {
  const file = path.join(folder, `${name}.js`);
  fs.writeFileSync(file, code);
  return ['--require', file];
}

const ways = {
  'in place of Node': () => [],
  'as a child, for older Node': () => pretend('old', 'delete process.execve;'),
};

for (const [way, options] of Object.entries(ways)) {
  describe(way, { skip: way === 'in place of Node' && (windows || !process.execve) }, () => {
    const start = (args, standIn = '') =>
      spawnSync(process.execPath, [...options(), launcher, ...args], {
        encoding: 'utf8',
        env: { ...process.env, STAND_IN: standIn },
      });
    const startSlow = (standIn) =>
      spawn(process.execPath, [...options(), launcher], {
        env: { ...process.env, STAND_IN: standIn },
        stdio: ['ignore', 'pipe', 'inherit'],
      });

    test('arguments arrive as they were given', () => {
      const args = ['two words', '', 'ü 日本', '"quoted"', "it's", 'a\\b\\', '*', '%PATH%', '$HOME', '--', '-x'];
      const { stdout, stderr, status } = start(args);
      assert.equal(stderr, '');
      assert.equal(status, 0);
      assert.deepEqual(JSON.parse(stdout), { args, library: path.join(folder, 'skills.json') });
    });

    test('the exit code comes back', () => {
      for (const code of [1, 7, 255]) assert.equal(start([], `exit=${code}`).status, code);
    });

    test('signals reach the program', { skip: windows }, async () => {
      const child = startSlow('listen');
      const next = ['SIGHUP', 'SIGINT', 'SIGTERM'];
      let heard = '';
      for await (const chunk of child.stdout) {
        heard += chunk;
        if (next.length) child.kill(next.shift());
      }
      assert.equal(heard, 'ready\n1\n2\n15\n');
    });

    test('a signal that ends the program ends the command the same way', { skip: windows }, async () => {
      for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
        const child = startSlow('sleep');
        child.stdout.once('data', () => child.kill(signal));
        assert.equal(await new Promise((resolve) => child.on('exit', (_, by) => resolve(by))), signal);
      }
    });

    test('a reader that stops early, such as head, causes no error', { skip: windows }, () => {
      const command = [process.execPath, ...options(), launcher].map((word) => `'${word}'`).join(' ');
      assert.equal(spawnSync('sh', ['-c', `${command} | true`], { encoding: 'utf8' }).stderr, '');
    });
  });
}

// There, passing a signal on would end the program at once. The console tells it about Ctrl-C itself.
test('on Windows the launcher passes no signal on', { skip: windows }, async () => {
  const programs = path.join(folder, 'bin', `win32-${process.arch}`);
  fs.mkdirSync(programs);
  fs.copyFileSync(path.join(folder, 'bin', machine, 'ai-agent-skills'), path.join(programs, 'ai-agent-skills.exe'));
  const options = pretend('windows', `Object.defineProperty(process, 'platform', { value: 'win32' });`);
  const child = spawn(process.execPath, [...options, launcher], {
    env: { ...process.env, STAND_IN: 'listen' },
    stdio: ['ignore', 'pipe', 'inherit'],
    detached: true,
  });
  let heard = '';
  for await (const chunk of child.stdout) {
    heard += chunk;
    if (heard !== 'ready\n') continue;
    for (const signal of ['SIGINT', 'SIGHUP']) child.kill(signal);
    // To the whole group, so that the program hears this one without the launcher.
    setTimeout(() => process.kill(-child.pid, 'SIGTERM'), 300);
  }
  assert.equal(heard, 'ready\n15\n');
});

describe('without a program that runs here', () => {
  const start = (options) => spawnSync(process.execPath, [...options, launcher, 'list'], { encoding: 'utf8' });

  test('an unknown machine', () => {
    const { stdout, stderr, status } = start(
      pretend(
        'riscv',
        `Object.defineProperties(process, { platform: { value: 'linux' }, arch: { value: 'riscv64' } });`,
      ),
    );
    assert.equal(stderr, 'ai-agent-skills has no program for linux-riscv64. Use npx ai-agent-skills@5 instead.\n');
    assert.equal(stdout, '');
    assert.equal(status, 1);
  });

  test('macOS before 15', () => {
    const { stderr, status } = start(
      pretend(
        'sonoma',
        `Object.defineProperty(process, 'platform', { value: 'darwin' });
        require('node:os').release = () => '23.6.0';`,
      ),
    );
    assert.equal(stderr, 'ai-agent-skills 6 needs macOS 15 or newer. Use npx ai-agent-skills@5 instead.\n');
    assert.equal(status, 1);
  });

  test('a program that may not be started', { skip: windows || process.getuid() === 0 }, () => {
    const program = path.join(folder, 'bin', machine, 'ai-agent-skills');
    fs.chmodSync(program, 0o644);
    const { stderr, status } = start([]);
    fs.chmodSync(program, 0o755);
    assert.equal(stderr, `ai-agent-skills cannot start ${program} (EACCES). Use npx ai-agent-skills@5 instead.\n`);
    assert.equal(status, 1);
  });
});
