import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { createTempDir, createWorkspaceFixture, runCommandResult, writeSkill } from './helpers.js';

function createLibrary(t) {
  const { workspaceDir, cleanup } = createWorkspaceFixture();
  t.after(cleanup);
  return {
    workspaceDir,
    cli: (...args) => runCommandResult(args, { cwd: workspaceDir }),
    readCatalog: () => JSON.parse(fs.readFileSync(path.join(workspaceDir, 'skills.json'), 'utf8')),
  };
}

const PLACE = ['--area', 'frontend', '--branch', 'Testing', '--why', 'We use this one in every project.'];

test('the first use of a collection creates it', (t) => {
  const { cli, readCatalog } = createLibrary(t);
  assert.equal(cli('add', 'frontend-design', ...PLACE, '--collection', 'starter-pack').status, 0);
  assert.equal(cli('add', 'best-practices', ...PLACE, '--collection', 'starter-pack').status, 0);
  assert.deepEqual(
    readCatalog().collections.map(({ id, title, skills }) => ({ id, title, skills })),
    [{ id: 'starter-pack', title: 'Starter Pack', skills: ['frontend-design', 'best-practices'] }],
  );
  assert.equal(cli('add', 'pdf', ...PLACE, '--collection', 'Not An Id').status, 1);
  assert.match(cli('install', '--collection', 'starter-pack', '--dry-run').stdout, /frontend-design/);
});

test('curate changes the category and the featured mark', (t) => {
  const { cli, readCatalog } = createLibrary(t);
  assert.equal(cli('add', 'frontend-design', ...PLACE).status, 0);
  assert.equal(cli('curate', 'frontend-design', '--category', 'business', '--feature').status, 0);
  const [skill] = readCatalog().skills;
  assert.equal(skill.category, 'business');
  assert.equal(skill.featured, true);
  assert.equal(cli('curate', 'frontend-design', '--category', 'nonsense').status, 1);
});

test('a license that nobody stated is not made up', (t) => {
  const { cli, readCatalog } = createLibrary(t);
  const source = createTempDir(t);
  writeSkill(path.join(source, 'skills', 'plain-skill'), 'plain-skill');
  const { status, stdout, stderr } = cli('vendor', source, '--skill', 'plain-skill', ...PLACE);
  assert.equal(status, 0, stdout + stderr);
  assert.equal(readCatalog().skills[0].license, 'Not stated');
});

test('validate checks the whole library when it runs inside one', (t) => {
  const { workspaceDir, cli } = createLibrary(t);
  const source = createTempDir(t);
  writeSkill(path.join(source, 'skills', 'plain-skill'), 'plain-skill');
  assert.equal(cli('vendor', source, '--skill', 'plain-skill', ...PLACE).status, 0);
  assert.match(cli('validate').stdout, /Library is valid/);

  fs.writeFileSync(path.join(workspaceDir, 'skills', 'plain-skill', 'SKILL.md'), 'No frontmatter.');
  const broken = cli('validate');
  assert.equal(broken.status, 1);
  assert.match(broken.stdout, /plain-skill: /);
  assert.equal(cli('validate', path.join(source, 'skills', 'plain-skill')).status, 0);
});
