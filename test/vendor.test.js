import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import {
  assertContains,
  createLocalSkillRepo,
  createRepoCopy,
  createWorkspaceFixture,
  restoreCatalogFiles,
  snapshotCatalogFiles,
} from './helpers.js';

// These tests edit the catalog, so they run against a private copy of the repository.
const { CLI, ROOT, runCommandResult } = createRepoCopy();

test('vendor --json reads payload from stdin', () => {
  const fixture = createWorkspaceFixture();
  const repoDir = createLocalSkillRepo('vendor-json-input', 'Vendor JSON input fixture skill');

  try {
    const result = runCommandResult(['vendor', '--json'], {
      cwd: fixture.workspaceDir,
      rawFormat: true,
      input: JSON.stringify({
        source: repoDir,
        name: 'vendor-json-input',
        workArea: 'workflow',
        branch: 'Testing',
        whyHere: 'This JSON payload proves vendor can create a house copy without bespoke flags.',
      }),
    });
    assert.equal(result.status, 0, `vendor --json should succeed: ${result.stdout}${result.stderr}`);

    const parsed = JSON.parse(result.stdout);
    const data = JSON.parse(fs.readFileSync(path.join(fixture.workspaceDir, 'skills.json'), 'utf8'));
    const skill = data.skills.find((entry) => entry.name === 'vendor-json-input');

    assert.equal(parsed.command, 'vendor');
    assert.equal(parsed.status, 'ok');
    assert(skill, 'Expected vendor-json-input to be added to the workspace catalog');
    assert(
      fs.existsSync(path.join(fixture.workspaceDir, 'skills', 'vendor-json-input', 'SKILL.md')),
      'Expected vendored house copy files',
    );
  } finally {
    fs.rmSync(repoDir, { recursive: true, force: true });
    fixture.cleanup();
  }
});

test('vendor --list discovers skills from local repo with skills/ dir', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vendor-list-'));
  try {
    const skillDir = path.join(tmpDir, 'skills', 'test-alpha');
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(
      path.join(skillDir, 'SKILL.md'),
      '---\nname: test-alpha\ndescription: Alpha\n---\n# Alpha',
    );

    const skillDir2 = path.join(tmpDir, 'skills', 'test-beta');
    fs.mkdirSync(skillDir2, { recursive: true });
    fs.writeFileSync(
      path.join(skillDir2, 'SKILL.md'),
      '---\nname: test-beta\ndescription: Beta\n---\n# Beta',
    );

    const output = execSync(`node ${CLI} vendor --format text ${tmpDir} --list`, {
      encoding: 'utf8',
      cwd: ROOT,
    });
    assertContains(output, 'test-alpha');
    assertContains(output, 'test-beta');
    assertContains(output, '2 found');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('vendor --list discovers skills from top-level dirs', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vendor-topdir-'));
  try {
    // Skill in a top-level dir (not under skills/)
    const skillDir = path.join(tmpDir, 'my-cool-skill');
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(
      path.join(skillDir, 'SKILL.md'),
      '---\nname: my-cool-skill\ndescription: Cool\n---\n# Cool',
    );

    const output = execSync(`node ${CLI} vendor --format text ${tmpDir} --list`, {
      encoding: 'utf8',
      cwd: ROOT,
    });
    assertContains(output, 'my-cool-skill');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('vendor --list discovers single root skill', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vendor-root-'));
  try {
    fs.writeFileSync(path.join(tmpDir, 'SKILL.md'), '---\nname: root-skill\ndescription: Root\n---\n# Root');

    const output = execSync(`node ${CLI} vendor --format text ${tmpDir} --list`, {
      encoding: 'utf8',
      cwd: ROOT,
    });
    assertContains(output, 'root-skill');
    assertContains(output, '1 found');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('vendor --dry-run describes the new entry and writes nothing', () => {
  const skillName = 'dry-run-skill';
  const source = createLocalSkillRepo(skillName);
  const collection = 'build-apps';
  try {
    const args = ['--skill', skillName, '--area', 'frontend', '--branch', 'Swift', '--tags', 'swift,ios'];
    const { stdout } = runCommandResult([
      ...['vendor', source, ...args, '--why', 'A real curator note for the dry run.'],
      ...['--collection', collection, '--feature', '--dry-run', '--format', 'json'],
    ]);
    const { dryRun, entry, collections } = JSON.parse(stdout).data;

    assert.equal(dryRun, true);
    assert.deepEqual(collections, [collection]);
    assert.equal(entry.collections, undefined);
    assert.equal(entry.name, skillName);
    assert.equal(entry.workArea, 'frontend');
    assert.equal(entry.branch, 'Swift');
    assert.equal(entry.featured, true);
    assert.deepEqual(entry.tags, ['swift', 'ios']);
    assert.equal(entry.addedDate, new Date().toISOString().slice(0, 10));
    assert.equal(entry.trust, 'listed');
    assert.equal(entry.origin, 'curated');
    assert.equal(entry.syncMode, 'snapshot');
    assert.ok(!fs.existsSync(path.join(ROOT, 'skills', skillName)));
  } finally {
    fs.rmSync(source, { recursive: true, force: true });
  }
});

test('vendor actually copies skill folder and updates skills.json', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vendor-real-'));
  const skillName = `vendor-test-${Date.now()}`;
  const destFolder = path.join(ROOT, 'skills', skillName);
  const snapshot = snapshotCatalogFiles(ROOT);

  try {
    // Create source skill
    const skillDir = path.join(tmpDir, 'skills', skillName);
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(
      path.join(skillDir, 'SKILL.md'),
      `---\nname: ${skillName}\ndescription: Vendor end-to-end test\n---\n# Test`,
    );
    fs.writeFileSync(path.join(skillDir, 'extra.txt'), 'reference content');

    // Take a snapshot of current catalog
    const beforeData = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));
    const beforeCount = beforeData.skills.length;

    // Run vendor
    execSync(
      `node ${CLI} vendor --format text ${tmpDir} --skill ${skillName} --area frontend --branch Test --why "A real curator note for the end to end vendor test."`,
      { cwd: ROOT, encoding: 'utf8' },
    );

    // Verify folder was created
    assert(fs.existsSync(destFolder), 'Skill folder should exist after vendor');
    assert(fs.existsSync(path.join(destFolder, 'SKILL.md')), 'SKILL.md should be copied');
    assert(fs.existsSync(path.join(destFolder, 'extra.txt')), 'Extra files should be copied');

    // Verify skills.json was updated
    const afterData = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));
    assert.equal(afterData.skills.length, beforeCount + 1, 'Should have one more skill');
    assert.equal(afterData.total, afterData.skills.length, 'total should match skill count');

    const added = afterData.skills.find((s) => s.name === skillName);
    assert(added, 'New skill should be in skills.json');
    assert.equal(added.workArea, 'frontend');
    assert.equal(added.branch, 'Test');
    assert.equal(added.trust, 'listed');
    assert.equal(added.origin, 'curated');
  } finally {
    // Revert: remove the vendored skill from catalog and disk
    if (fs.existsSync(destFolder)) {
      fs.rmSync(destFolder, { recursive: true, force: true });
    }
    restoreCatalogFiles(snapshot);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('vendor can add a house skill to a collection', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vendor-collection-'));
  const skillName = `vendor-collection-${Date.now()}`;
  const destFolder = path.join(ROOT, 'skills', skillName);
  const snapshot = snapshotCatalogFiles(ROOT);

  try {
    const skillDir = path.join(tmpDir, 'skills', skillName);
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(
      path.join(skillDir, 'SKILL.md'),
      `---\nname: ${skillName}\ndescription: Vendor collection test\n---\n# Test`,
    );

    const result = runCommandResult([
      'vendor',
      tmpDir,
      '--skill',
      skillName,
      '--area',
      'frontend',
      '--branch',
      'Testing',
      '--collection',
      'build-apps',
      '--why',
      'This is a real whyHere long enough to verify vendor collection membership.',
    ]);
    assert.equal(result.status, 0, 'vendor with collection should succeed');

    const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));
    const collection = data.collections.find((entry) => entry.id === 'build-apps');
    assert(
      collection.skills.includes(skillName),
      'vendored skill should be added to the requested collection',
    );
  } finally {
    if (fs.existsSync(destFolder)) {
      fs.rmSync(destFolder, { recursive: true, force: true });
    }
    restoreCatalogFiles(snapshot);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('vendor rejects skill that already exists in catalog', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vendor-dup-'));
  try {
    // Use a skill name that already exists: frontend-design
    const skillDir = path.join(tmpDir, 'skills', 'frontend-design');
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(
      path.join(skillDir, 'SKILL.md'),
      '---\nname: frontend-design\ndescription: Dupe\n---\n# Dupe',
    );

    let output;
    try {
      output = execSync(
        `node ${CLI} vendor --format text ${tmpDir} --skill frontend-design --area frontend --branch Test --why "A real curator note for the duplicate test."`,
        { encoding: 'utf8', cwd: ROOT, stdio: 'pipe' },
      );
    } catch (e) {
      output = (e.stdout || '') + (e.stderr || '');
    }
    assertContains(output, 'already exists');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('vendor rejects nonexistent skill name', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vendor-noexist-'));
  try {
    const skillDir = path.join(tmpDir, 'skills', 'real-one');
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(path.join(skillDir, 'SKILL.md'), '---\nname: real-one\ndescription: Real\n---\n# Real');

    let output;
    try {
      output = execSync(`node ${CLI} vendor --format text ${tmpDir} --skill ghost-skill`, {
        encoding: 'utf8',
        cwd: ROOT,
        stdio: 'pipe',
      });
    } catch (e) {
      output = (e.stdout || '') + (e.stderr || '');
    }
    assertContains(output, 'not found');
    assertContains(output, 'real-one');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('vendor exits with error when no source given', () => {
  let output;
  try {
    output = execSync(`node ${CLI} vendor --format text`, { encoding: 'utf8', cwd: ROOT, stdio: 'pipe' });
  } catch (e) {
    output = (e.stdout || '') + (e.stderr || '');
  }
  assertContains(output, 'Provide a source');
});

test('vendor exits with error when no --skill and no --list', () => {
  let output;
  try {
    output = execSync(`node ${CLI} vendor --format text /tmp`, {
      encoding: 'utf8',
      cwd: ROOT,
      stdio: 'pipe',
    });
  } catch (e) {
    output = (e.stdout || '') + (e.stderr || '');
  }
  assertContains(output, '--skill');
});

test('vendor does not copy .git directory', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vendor-nogit-'));
  const skillName = `nogit-test-${Date.now()}`;
  const destFolder = path.join(ROOT, 'skills', skillName);
  const snapshot = snapshotCatalogFiles(ROOT);

  try {
    const skillDir = path.join(tmpDir, 'skills', skillName);
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(
      path.join(skillDir, 'SKILL.md'),
      `---\nname: ${skillName}\ndescription: Git test\n---\n# Test`,
    );
    // Simulate a .git dir inside the skill
    fs.mkdirSync(path.join(skillDir, '.git'));
    fs.writeFileSync(path.join(skillDir, '.git', 'HEAD'), 'ref: refs/heads/main');

    execSync(
      `node ${CLI} vendor --format text ${tmpDir} --skill ${skillName} --area frontend --branch Test --why "A real curator note for the dot git copy test."`,
      { cwd: ROOT, encoding: 'utf8' },
    );

    assert(fs.existsSync(destFolder), 'Skill folder should exist');
    assert(!fs.existsSync(path.join(destFolder, '.git')), '.git should NOT be copied');
  } finally {
    if (fs.existsSync(destFolder)) fs.rmSync(destFolder, { recursive: true, force: true });
    restoreCatalogFiles(snapshot);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('vendor copies nested reference files', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vendor-nested-'));
  const skillName = `nested-test-${Date.now()}`;
  const destFolder = path.join(ROOT, 'skills', skillName);
  const snapshot = snapshotCatalogFiles(ROOT);

  try {
    const skillDir = path.join(tmpDir, 'skills', skillName);
    const refsDir = path.join(skillDir, 'references');
    fs.mkdirSync(refsDir, { recursive: true });
    fs.writeFileSync(
      path.join(skillDir, 'SKILL.md'),
      `---\nname: ${skillName}\ndescription: Nested test\n---\n# Test`,
    );
    fs.writeFileSync(path.join(refsDir, 'api-guide.md'), '# API Guide');
    fs.writeFileSync(path.join(refsDir, 'patterns.md'), '# Patterns');

    execSync(
      `node ${CLI} vendor --format text ${tmpDir} --skill ${skillName} --area frontend --branch Test --why "A real curator note for the nested reference copy test."`,
      { cwd: ROOT, encoding: 'utf8' },
    );

    assert(
      fs.existsSync(path.join(destFolder, 'references', 'api-guide.md')),
      'Nested reference files should be copied',
    );
    assert(
      fs.existsSync(path.join(destFolder, 'references', 'patterns.md')),
      'All nested files should be copied',
    );
  } finally {
    if (fs.existsSync(destFolder)) fs.rmSync(destFolder, { recursive: true, force: true });
    restoreCatalogFiles(snapshot);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
