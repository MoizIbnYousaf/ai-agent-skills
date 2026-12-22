import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { createTempDir, runCommandResult, writeSkill } from './helpers.js';

function createProject(t) {
  const project = createTempDir(t);
  const env = { ...process.env, HOME: createTempDir(t) };
  return { project, cli: (...args) => runCommandResult(args, { cwd: project, env }) };
}

test('check compares every installed skill with its source', (t) => {
  const { project, cli } = createProject(t);
  const source = createTempDir(t);
  writeSkill(path.join(source, 'skills', 'local-skill'), 'local-skill');
  writeSkill(path.join(source, 'skills', 'gone-skill'), 'gone-skill');
  assert.equal(cli('install', 'best-practices', '-p').status, 0);
  assert.equal(cli('install', source, '-p').status, 0);
  writeSkill(path.join(project, '.agents', 'skills', 'mine'), 'mine');

  const check = () => {
    const { data } = JSON.parse(cli('check', '--format', 'json').stdout);
    return { data, status: Object.fromEntries(data.results.map((result) => [result.name, result.status])) };
  };
  assert.deepEqual(check().status, {
    'best-practices': 'ok',
    'gone-skill': 'ok',
    'local-skill': 'ok',
    mine: 'unknown',
  });

  writeSkill(path.join(source, 'skills', 'local-skill'), 'local-skill', 'A newer version.');
  fs.rmSync(path.join(source, 'skills', 'gone-skill'), { recursive: true });
  const { data, status } = check();
  assert.equal(data.updatesAvailable, 1);
  assert.equal(status['local-skill'], 'warning');
  assert.equal(status['gone-skill'], 'unknown');

  const text = cli('check').stdout;
  assert.match(text, /local-skill\s+differs from its source/);
  assert.match(text, /sync --all --project/);
  assert.equal(cli('sync', 'local-skill', '-p').status, 0);
  assert.equal(check().status['local-skill'], 'ok');
});

test('check -g looks at the global folder only', (t) => {
  const { cli } = createProject(t);
  assert.equal(cli('install', 'best-practices', '-p').status, 0);
  assert.match(cli('check').stdout, /best-practices/);
  assert.match(cli('check', '-g').stdout, /No installed skills found/);
});
