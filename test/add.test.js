import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import {
  assertContains,
  createLocalSkillRepo,
  createWorkspaceFixture,
  runArgsWithOptions,
  runCommandResult,
} from './helpers.js';

test('workspace add imports a bundled library pick into the active workspace', () => {
  const fixture = createWorkspaceFixture();
  try {
    const result = runCommandResult(
      [
        'add',
        'frontend-design',
        '--area',
        'frontend',
        '--branch',
        'Implementation',
        '--why',
        'I want this on my shelf because it matches how I build frontend work.',
      ],
      { cwd: fixture.workspaceDir },
    );
    assert.equal(result.status, 0, `workspace add should succeed: ${result.stdout}${result.stderr}`);

    const data = JSON.parse(fs.readFileSync(path.join(fixture.workspaceDir, 'skills.json'), 'utf8'));
    const skill = data.skills.find((entry) => entry.name === 'frontend-design');
    assert(skill, 'Expected frontend-design to be added to workspace skills.json');
    assert.equal(skill.tier, 'upstream');
    assert.equal(skill.distribution, 'live');
    assert.equal(skill.workArea, 'frontend');
    assert.equal(skill.branch, 'Implementation');
  } finally {
    fixture.cleanup();
  }
});

test('workspace add --json reads payload from stdin for bundled picks', () => {
  const fixture = createWorkspaceFixture();
  const payload = {
    name: 'frontend-design',
    workArea: 'frontend',
    branch: 'Implementation',
    whyHere: 'This gives the React-facing shelf a stronger frontend implementation baseline.',
  };

  try {
    const result = runCommandResult(['add', '--json'], {
      cwd: fixture.workspaceDir,
      rawFormat: true,
      input: JSON.stringify(payload),
    });
    assert.equal(result.status, 0, `workspace add --json should succeed: ${result.stdout}${result.stderr}`);

    const parsed = JSON.parse(result.stdout);
    const data = JSON.parse(fs.readFileSync(path.join(fixture.workspaceDir, 'skills.json'), 'utf8'));
    const skill = data.skills.find((entry) => entry.name === 'frontend-design');

    assert.equal(parsed.command, 'add');
    assert.equal(parsed.status, 'ok');
    assert(skill, 'Expected frontend-design to be added from JSON payload');
    assert.equal(skill.branch, 'Implementation');
  } finally {
    fixture.cleanup();
  }
});

test('workspace add --dry-run previews bundled adds without mutating the workspace catalog', () => {
  const fixture = createWorkspaceFixture();
  try {
    const before = JSON.parse(fs.readFileSync(path.join(fixture.workspaceDir, 'skills.json'), 'utf8'));
    const output = runArgsWithOptions(
      [
        'add',
        'frontend-design',
        '--area',
        'frontend',
        '--branch',
        'Implementation',
        '--why',
        'This dry run should stay read-only while previewing the workspace add.',
        '--dry-run',
      ],
      { cwd: fixture.workspaceDir },
    );
    assertContains(output, 'Dry Run');
    assertContains(output, 'Add frontend-design to workspace catalog');

    const after = JSON.parse(fs.readFileSync(path.join(fixture.workspaceDir, 'skills.json'), 'utf8'));
    assert.equal(
      JSON.stringify(after),
      JSON.stringify(before),
      'workspace add dry-run should not change skills.json',
    );
  } finally {
    fixture.cleanup();
  }
});

test('workspace add wraps vendor for local sources', () => {
  const fixture = createWorkspaceFixture();
  const sourceDir = fs.mkdtempSync(path.join(os.tmpdir(), 'workspace-add-local-'));
  try {
    const skillDir = path.join(sourceDir, 'skills', 'local-house');
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(
      path.join(skillDir, 'SKILL.md'),
      '---\nname: local-house\ndescription: Use when testing workspace add from local path.\n---\n# local-house',
    );

    const result = runCommandResult(
      [
        'add',
        sourceDir,
        '--skill',
        'local-house',
        '--area',
        'workflow',
        '--branch',
        'Local',
        '--why',
        'I want a local house copy in this workspace so I can edit it directly.',
      ],
      { cwd: fixture.workspaceDir },
    );
    assert.equal(
      result.status,
      0,
      `workspace add from local source should succeed: ${result.stdout}${result.stderr}`,
    );
    assert(
      fs.existsSync(path.join(fixture.workspaceDir, 'skills', 'local-house', 'SKILL.md')),
      'Expected vendored workspace copy',
    );

    const data = JSON.parse(fs.readFileSync(path.join(fixture.workspaceDir, 'skills.json'), 'utf8'));
    const skill = data.skills.find((entry) => entry.name === 'local-house');
    assert(skill, 'Expected local-house in workspace catalog');
    assert.equal(skill.tier, 'house');
  } finally {
    fs.rmSync(sourceDir, { recursive: true, force: true });
    fixture.cleanup();
  }
});

test('workspace add routes GitHub sources through catalog semantics', () => {
  const fixture = createWorkspaceFixture();
  try {
    const result = runCommandResult(['add', 'anthropics/skills'], { cwd: fixture.workspaceDir });
    assert(result.status !== 0, 'GitHub add should require --skill');
    assertContains(`${result.stdout}${result.stderr}`, 'requires --skill');
  } finally {
    fixture.cleanup();
  }
});

test('catalog --json reads source from stdin before normal validation', () => {
  const fixture = createWorkspaceFixture();
  const repoDir = createLocalSkillRepo('catalog-json-input', 'Catalog JSON input fixture skill');

  try {
    const result = runCommandResult(['catalog', '--json'], {
      cwd: fixture.workspaceDir,
      rawFormat: true,
      input: JSON.stringify({
        source: repoDir,
        name: 'catalog-json-input',
        workArea: 'workflow',
        branch: 'Testing',
        whyHere: 'This payload proves catalog reads stdin before it validates upstream-only sources.',
      }),
    });
    assert(result.status !== 0, 'catalog --json should still reject non-GitHub sources');
    assertContains(result.stdout, 'Catalog only accepts upstream GitHub repos');
  } finally {
    fs.rmSync(repoDir, { recursive: true, force: true });
    fixture.cleanup();
  }
});
