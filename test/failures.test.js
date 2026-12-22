import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { copyDir } from '../src/security/files.js';
import { prepareSource } from '../src/sources/checkout.js';
import { createWorkspaceFixture, runCommandResult } from './helpers.js';

for (const args of [
  ['install', 'no-such-skill'],
  ['install', '--collection', 'no-such-set'],
  ['sync', 'no-such-skill'],
  ['uninstall', 'no-such-skill'],
  ['info', 'no-such-skill'],
  ['preview', 'no-such-skill'],
]) {
  test(`\`${args.join(' ')}\` exits with an error`, () => {
    const { status, stdout, stderr } = runCommandResult(args);
    assert.equal(status, 1);
    assert.match(stdout + stderr, /not found|not installed|Unknown collection/);
  });
}

test('a failed copy keeps the version that is installed', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'failed-copy-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const installed = path.join(root, 'skill');
  fs.mkdirSync(installed);
  fs.writeFileSync(path.join(installed, 'SKILL.md'), 'installed');

  assert.throws(() => copyDir(path.join(root, 'missing'), installed));
  assert.equal(fs.readFileSync(path.join(installed, 'SKILL.md'), 'utf8'), 'installed');
  assert.deepEqual(fs.readdirSync(root), ['skill']);
});

test('a failed download does not print the password in its URL', () => {
  const secret = 'not-a-real-password';
  assert.throws(
    () => prepareSource(`https://someone:${secret}@127.0.0.1:9/skills`),
    ({ message }) => !message.includes(secret),
  );
});

test('init-library --dry-run --import changes nothing', () => {
  const workspace = createWorkspaceFixture('Dry Run Test');
  try {
    const { status } = runCommandResult(['init-library', 'planned', '--import', '--dry-run'], {
      cwd: workspace.parentDir,
    });
    assert.equal(status, 0);
    assert.ok(!fs.existsSync(path.join(workspace.parentDir, 'planned')));
  } finally {
    workspace.cleanup();
  }
});

for (const args of [
  ['list', '--collection', 'no-such-set'],
  ['search', 'pdf', '--collection', 'no-such-set'],
]) {
  test(`\`${args.join(' ')}\` names the unknown collection in JSON`, () => {
    const { status, stdout } = runCommandResult([...args, '--format', 'json']);
    assert.equal(status, 1);
    assert.match(stdout, /Unknown collection \\"no-such-set\\"/);
  });
}
