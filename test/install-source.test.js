import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { assertContains, assertNotContains, parseJsonLines, run, runArgs } from './helpers.js';

test('direct source shortcut installs a local skill repo to Claude and Codex by default', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-direct-install-'));
  try {
    const skillDir = path.join(tmpDir, 'skills', 'direct-shortcut');
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(
      path.join(skillDir, 'SKILL.md'),
      '---\nname: direct-shortcut\ndescription: Shortcut install\n---\n# Direct Shortcut',
    );

    const output = runArgs([tmpDir, '--dry-run']);
    assertContains(output, 'Dry Run');
    assertContains(output, 'Would install 1 skill(s) to 2 target(s)');
    assertContains(output, path.join(os.homedir(), '.claude', 'skills'));
    assertContains(output, path.join(os.homedir(), '.codex', 'skills'));
    assertContains(output, 'direct-shortcut');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('direct source shortcut supports list mode for local skill repos', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-direct-list-'));
  try {
    const skillDir = path.join(tmpDir, 'skills', 'direct-list');
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(
      path.join(skillDir, 'SKILL.md'),
      '---\nname: direct-list\ndescription: Shortcut list\n---\n# Direct List',
    );

    const output = runArgs([tmpDir, '--list']);
    assertContains(output, 'Available Skills');
    assertContains(output, 'direct-list');
    assertNotContains(output, 'Unknown command');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('source-repo --list flag shows available skills', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-list-'));
  try {
    const skillDir = path.join(tmpDir, 'skills', 'test-alpha');
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(
      path.join(skillDir, 'SKILL.md'),
      '---\nname: test-alpha\ndescription: Alpha skill\n---\n# Test Alpha',
    );
    execSync('git init', { cwd: tmpDir, stdio: 'pipe' });
    execSync('git add -A', { cwd: tmpDir, stdio: 'pipe' });
    execSync('git -c user.email="test@test.com" -c user.name="Test" commit -m "init"', {
      cwd: tmpDir,
      stdio: 'pipe',
    });
    const output = runArgs(['install', tmpDir, '--list']);
    assertContains(output, 'test-alpha');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('source-repo --list --format json supports field masks and pagination', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-list-json-'));
  try {
    for (const [name, description] of [
      ['alpha-one', 'Alpha one'],
      ['beta-two', 'Beta two'],
    ]) {
      const skillDir = path.join(tmpDir, 'skills', name);
      fs.mkdirSync(skillDir, { recursive: true });
      fs.writeFileSync(
        path.join(skillDir, 'SKILL.md'),
        `---\nname: ${name}\ndescription: ${description}\n---\n# ${name}`,
      );
    }

    const output = runArgs([
      'install',
      tmpDir,
      '--list',
      '--format',
      'json',
      '--fields',
      'name',
      '--limit',
      '1',
      '--offset',
      '1',
    ]);
    const records = parseJsonLines(output);
    const summary = records[0];
    const items = records.slice(1);

    assert.equal(summary.command, 'install');
    assert.equal(summary.data.kind, 'summary');
    assert.equal(summary.data.limit, 1);
    assert.equal(summary.data.offset, 1);
    assert.equal(summary.data.returned, 1);
    assert.equal(summary.data.fields.join(','), 'name');
    assert.equal(items.length, 1);
    assert.equal(Object.keys(items[0].data.skill).join(','), 'name');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('source-repo --skill flag installs only the named skill', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-filter-'));
  const installBase = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-target-'));
  try {
    // Create two skills in a local repo
    for (const name of ['alpha-skill', 'beta-skill']) {
      const dir = path.join(tmpDir, 'skills', name);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(
        path.join(dir, 'SKILL.md'),
        `---\nname: ${name}\ndescription: ${name} desc\n---\n# ${name}`,
      );
    }
    execSync('git init', { cwd: tmpDir, stdio: 'pipe' });
    execSync('git add -A', { cwd: tmpDir, stdio: 'pipe' });
    execSync('git -c user.email="test@test.com" -c user.name="Test" commit -m "init"', {
      cwd: tmpDir,
      stdio: 'pipe',
    });

    const output = runArgs(['install', tmpDir, '--skill', 'alpha-skill', '--yes']);
    assertContains(output, 'alpha-skill');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(installBase, { recursive: true, force: true });
  }
});

test('source-repo install from local git repo discovers skills', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-discover-'));
  try {
    const skillDir = path.join(tmpDir, 'skills', 'discover-test');
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(
      path.join(skillDir, 'SKILL.md'),
      '---\nname: discover-test\ndescription: Discoverable\n---\n# Discover',
    );
    execSync('git init', { cwd: tmpDir, stdio: 'pipe' });
    execSync('git add -A', { cwd: tmpDir, stdio: 'pipe' });
    execSync('git -c user.email="test@test.com" -c user.name="Test" commit -m "init"', {
      cwd: tmpDir,
      stdio: 'pipe',
    });

    const output = runArgs(['install', tmpDir, '--list']);
    assertContains(output, 'discover-test');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('source-repo --skill nonexistent shows error with available names', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-noexist-'));
  try {
    const skillDir = path.join(tmpDir, 'skills', 'real-skill');
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(
      path.join(skillDir, 'SKILL.md'),
      '---\nname: real-skill\ndescription: Real\n---\n# Real',
    );
    execSync('git init', { cwd: tmpDir, stdio: 'pipe' });
    execSync('git add -A', { cwd: tmpDir, stdio: 'pipe' });
    execSync('git -c user.email="test@test.com" -c user.name="Test" commit -m "init"', {
      cwd: tmpDir,
      stdio: 'pipe',
    });

    const output = runArgs(['install', tmpDir, '--skill', 'nonexistent-xyz', '--yes']);
    const combined = output.toLowerCase();
    assert(
      combined.includes('not found') || combined.includes('no matching') || combined.includes('available'),
      'Should show error when skill filter matches nothing',
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('source-repo install writes .skill-meta.json', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-meta-'));
  try {
    // Create a single-skill local repo
    fs.writeFileSync(
      path.join(tmpDir, 'SKILL.md'),
      '---\nname: meta-test\ndescription: Meta test\n---\n# Meta',
    );
    execSync('git init', { cwd: tmpDir, stdio: 'pipe' });
    execSync('git add -A', { cwd: tmpDir, stdio: 'pipe' });
    execSync('git -c user.email="test@test.com" -c user.name="Test" commit -m "init"', {
      cwd: tmpDir,
      stdio: 'pipe',
    });

    const output = runArgs(['install', tmpDir, '--yes']);
    // Check that install succeeded
    assertContains(output, 'meta-test');

    // Check .skill-meta.json was written at the install target
    const globalSkillDir = path.join(os.homedir(), '.claude', 'skills', 'meta-test');
    if (fs.existsSync(globalSkillDir)) {
      const metaPath = path.join(globalSkillDir, '.skill-meta.json');
      assert(fs.existsSync(metaPath), '.skill-meta.json should be written after install');
      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      assert(meta.installedAt, 'meta should include installedAt');
      assert(meta.source, 'meta should include source');
      // Cleanup installed skill
      fs.rmSync(globalSkillDir, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('cataloged upstream dry-run reports sparse checkout path', () => {
  const output = run('install figma-implement-design --dry-run');
  assertContains(output, 'Clone mode: sparse checkout');
  assertContains(output, 'openai/skills/skills/.curated/figma-implement-design');
});
