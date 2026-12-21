import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { CLI, assertContains, runCommandResult } from './helpers.js';

test('init creates SKILL.md with valid frontmatter', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-init-'));
  try {
    execSync(`node ${CLI} init test-init-skill`, {
      encoding: 'utf8',
      cwd: tmpDir,
    });
    const skillMd = fs.readFileSync(path.join(tmpDir, 'test-init-skill', 'SKILL.md'), 'utf8');
    assertContains(skillMd, 'name: test-init-skill');
    assertContains(skillMd, 'description:');
    assertContains(skillMd, '## Gotchas');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('init --format json emits structured skill scaffold payload', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-init-json-'));
  try {
    const result = runCommandResult(['init', 'test-init-skill', '--format', 'json'], {
      cwd: tmpDir,
      rawFormat: true,
    });
    assert.equal(result.status, 0, `init json should succeed: ${result.stdout}${result.stderr}`);
    const parsed = JSON.parse(`${result.stdout}${result.stderr}`);
    assert.equal(parsed.command, 'init');
    assert.equal(parsed.status, 'ok');
    assert.equal(parsed.data.name, 'test-init-skill');
    assert.equal(
      fs.realpathSync(parsed.data.skillMdPath),
      fs.realpathSync(path.join(tmpDir, 'test-init-skill', 'SKILL.md')),
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('init with no argument uses current directory name', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'my-cool-skill-'));
  try {
    execSync(`node ${CLI} init`, {
      encoding: 'utf8',
      cwd: tmpDir,
    });
    const skillMd = fs.readFileSync(path.join(tmpDir, 'SKILL.md'), 'utf8');
    assertContains(skillMd, 'name:');
    assertContains(skillMd, '## When to Use');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('init on existing skill shows error', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-initdup-'));
  try {
    // Create first
    execSync(`node ${CLI} init`, { encoding: 'utf8', cwd: tmpDir });
    // Try again, should fail
    let output;
    try {
      output = execSync(`node ${CLI} init`, { encoding: 'utf8', cwd: tmpDir });
    } catch (e) {
      output = e.stdout || e.stderr || e.message;
    }
    assertContains(output, 'already exists');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('init-library sandboxes output to CWD', () => {
  const tmpParent = fs.mkdtempSync(path.join(os.tmpdir(), 'sandbox-init-lib-'));
  try {
    const result = runCommandResult(['init-library', 'Safe Library'], {
      cwd: tmpParent,
      rawFormat: true,
    });
    assert.equal(result.status, 0, `init-library should succeed: ${result.stdout}${result.stderr}`);
    assert(
      fs.existsSync(path.join(tmpParent, 'safe-library', 'skills.json')),
      'workspace should be created inside CWD',
    );
  } finally {
    fs.rmSync(tmpParent, { recursive: true, force: true });
  }
});

test('init --dry-run previews skill creation without writing files', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'init-dryrun-'));
  try {
    const result = runCommandResult(['init', 'test-skill', '--dry-run', '--format', 'json'], {
      cwd: tmpDir,
      rawFormat: true,
    });
    assert.equal(result.status, 0, `init --dry-run should succeed: ${result.stdout}${result.stderr}`);
    const parsed = JSON.parse(result.stdout);
    assert.equal(parsed.data.dryRun, true);
    assert(Array.isArray(parsed.data.actions), 'Expected actions array');
    assert(
      !fs.existsSync(path.join(tmpDir, 'test-skill', 'SKILL.md')),
      'init --dry-run should not create SKILL.md',
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
