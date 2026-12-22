import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { createTempDir, parseJsonLines, runCommandResult } from './helpers.js';

function createHome(t) {
  const home = createTempDir(t);
  const env = { ...process.env, HOME: home, NO_COLOR: '', FORCE_COLOR: '' };
  const cli = (...args) => runCommandResult(args, { cwd: home, env });
  return { home, env, cli };
}

test('installs go to the agent chosen with config', (t) => {
  const { home, cli } = createHome(t);
  assert.equal(cli('config', '--default-agent', 'cursor').status, 0);
  assert.equal(cli('install', 'best-practices', '-g').status, 0);
  assert.ok(
    fs.existsSync(path.join(home, '.claude', 'skills', 'best-practices')),
    '-g wins over the setting',
  );

  assert.equal(cli('install', 'changelog-generator').status, 0);
  assert.ok(!fs.existsSync(path.join(home, '.claude', 'skills', 'changelog-generator')));
  assert.match(cli('list', '--installed').stdout, /changelog-generator/);
  assert.equal(cli('uninstall', 'changelog-generator').status, 0);
  assert.doesNotMatch(cli('list', '--installed').stdout, /changelog-generator/);
});

test('broken settings are ignored and never mixed into the JSON', (t) => {
  const { home, cli } = createHome(t);
  for (const settings of ['null', '{ not json', '[]']) {
    fs.writeFileSync(path.join(home, '.agent-skills.json'), settings);
    const { status, stdout } = cli('list', '--format', 'json', '--limit', '1');
    assert.equal(status, 0, settings);
    assert.equal(parseJsonLines(stdout)[0].command, 'list', settings);
  }
});

test('piped output has no color codes unless they are asked for', (t) => {
  const { home, env, cli } = createHome(t);
  assert.doesNotMatch(cli('list').stdout, /\x1b\[/);
  const colored = runCommandResult(['list'], { cwd: home, env: { ...env, FORCE_COLOR: '1' } });
  assert.match(colored.stdout, /\x1b\[/);
});

test('the JSON help spells every option as it is typed', (t) => {
  const { cli } = createHome(t);
  const { data } = JSON.parse(cli('help', 'install', '--format', 'json').stdout);
  const options = data.commands[0].flags.map(({ option }) => option);
  assert.ok(options.includes('--dry-run'));
  assert.ok(options.includes('--force'));
  for (const option of options) {
    const { stdout } = cli('install', option, '--help');
    assert.doesNotMatch(stdout, /Unknown option/, option);
  }
});

test('an unknown collection is an error in text and in JSON', (t) => {
  const { cli } = createHome(t);
  assert.equal(cli('list', '--collection', 'bogus').status, 1);
  assert.equal(cli('list', '--collection', 'bogus', '--format', 'json').status, 1);
});
