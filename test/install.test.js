import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import {
  ROOT,
  assertContains,
  assertNotContains,
  parseJsonLines,
  run,
  runArgs,
  runArgsWithOptions,
  runCommandResult,
} from './helpers.js';

test('dry-run shows preview', () => {
  const output = run('install pdf --dry-run');
  assertContains(output, 'Dry Run');
  assertContains(output, 'Would install');
});

test('collection dry-run shows resolved Swift pack', () => {
  const output = run('install --collection swift-agent-skills --dry-run -p');
  assertContains(output, 'Dry Run');
  assertContains(output, 'Would install collection: Swift Agent Skills [swift-agent-skills]');
  assertContains(output, 'Requested: 24 skills');
  assertContains(output, 'Resolved: 24 skills');
  assertContains(output, 'swiftui-pro');
  assertContains(output, 'ios-simulator-skill');
});

test('swift shortcut installs the Swift hub to Claude and Codex by default', () => {
  const output = run('swift --dry-run');
  assertContains(output, 'Would install collection: Swift Agent Skills [swift-agent-skills]');
  assertContains(output, path.join(os.homedir(), '.claude', 'skills'));
  assertContains(output, path.join(os.homedir(), '.codex', 'skills'));
});

test('swift shortcut honors explicit project scope', () => {
  const output = run('swift --dry-run -p');
  assertContains(output, 'Would install collection: Swift Agent Skills [swift-agent-skills]');
  assertContains(output, `Targets: ${path.join(ROOT, '.agents', 'skills')}`);
  assertNotContains(output, path.join(os.homedir(), '.codex', 'skills'));
});

test('swift shortcut supports list mode', () => {
  const output = run('swift --list');
  assertContains(output, 'Swift Agent Skills');
  assertContains(output, '24 picks');
  assertContains(output, 'swiftui-pro');
});

test('mktg shortcut installs the marketing pack to Claude and Codex by default', () => {
  const output = run('mktg --dry-run');
  assertContains(output, 'Would install collection: mktg Marketing Pack [mktg]');
  assertContains(output, path.join(os.homedir(), '.claude', 'skills'));
  assertContains(output, path.join(os.homedir(), '.codex', 'skills'));
});

test('mktg shortcut honors explicit project scope', () => {
  const output = run('mktg --dry-run -p');
  assertContains(output, 'Would install collection: mktg Marketing Pack [mktg]');
  assertContains(output, `Targets: ${path.join(ROOT, '.agents', 'skills')}`);
  assertNotContains(output, path.join(os.homedir(), '.codex', 'skills'));
});

test('mktg shortcut supports list mode', () => {
  const output = run('mktg --list');
  assertContains(output, 'mktg Marketing Pack');
  assertContains(output, ' picks');
  assertContains(output, 'brand-voice');
});

test('marketing-cli alias installs the same marketing pack', () => {
  const output = run('marketing-cli --dry-run');
  assertContains(output, 'Would install collection: mktg Marketing Pack [mktg]');
  assertContains(output, path.join(os.homedir(), '.claude', 'skills'));
  assertContains(output, path.join(os.homedir(), '.codex', 'skills'));
});

test('collection install honors legacy aliases', () => {
  const output = run('install --collection web-product --dry-run');
  assertContains(output, 'now maps to "build-apps"');
  assertContains(output, 'Would install collection: Build Apps [build-apps]');
});

test('collection install reports retired collections cleanly', () => {
  const output = run('install --collection creative-media --dry-run');
  assertContains(output, 'no longer a top-level collection');
});

test('collection install reports unknown collections cleanly', () => {
  const output = run('install --collection totally-not-real --dry-run');
  assertContains(output, 'Unknown collection "totally-not-real"');
  assertContains(output, 'Available collections:');
  assertContains(output, 'swift-agent-skills');
});

test('git url install works', () => {
  // Use mkdtempSync for both temp directories
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-work-'));
  const skillFile = path.join(workDir, 'SKILL.md');
  fs.writeFileSync(skillFile, '# Test Skill');

  execSync('git init', { cwd: workDir, stdio: 'pipe' });
  execSync('git add SKILL.md', { cwd: workDir, stdio: 'pipe' });
  execSync('git -c user.email="test@example.com" -c user.name="Test User" commit -m "init"', {
    cwd: workDir,
    stdio: 'pipe',
  });

  // Use mkdtempSync for bare repo too (more secure than Date.now())
  const bareRepoBase = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-bare-'));
  const bareRepo = bareRepoBase + '.git';
  fs.renameSync(bareRepoBase, bareRepo);
  execSync(`git clone --bare ${workDir} ${bareRepo}`, { stdio: 'pipe' });

  const gitUrl = `file://${bareRepo}`;
  const expectedSkillName = path
    .basename(bareRepo)
    .replace(/\.git$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  const installedPath = path.join(ROOT, '.skills', expectedSkillName);

  // Ensure clean slate
  fs.rmSync(installedPath, { recursive: true, force: true });

  const output = runArgs(['install', gitUrl, '--agent', 'project']);
  assertContains(output, 'Installed');

  assert(
    fs.existsSync(path.join(installedPath, 'SKILL.md')),
    `Skill should be installed from git url. Expected ${installedPath}, got output: ${output}`,
  );
  const metaPath = path.join(installedPath, '.skill-meta.json');
  assert(fs.existsSync(metaPath), 'Metadata file should exist for git install');
  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  assert.equal(meta.source, 'git');
  assertContains(meta.url, 'file://');

  // Cleanup
  fs.rmSync(installedPath, { recursive: true, force: true });
  fs.rmSync(bareRepo, { recursive: true, force: true });
  fs.rmSync(workDir, { recursive: true, force: true });
});

test('install defaults to global scope (dry-run)', () => {
  const output = run('install pdf --dry-run');
  assertContains(output, 'Dry Run');
  assertContains(output, 'Targets:');
  assertContains(output, path.join('.claude', 'skills'));
});

test('install -p targets project scope (dry-run)', () => {
  const output = run('install pdf -p --dry-run');
  assertContains(output, 'Dry Run');
  assertContains(output, 'Targets:');
  assertContains(output, path.join('.agents', 'skills'));
});

test('install --agent cursor still works (legacy path)', () => {
  const output = runArgs(['install', 'pdf', '--agent', 'cursor', '--dry-run']);
  assertContains(output, 'Dry Run');
  assertContains(output, 'Targets:');
  assertContains(output, '.cursor');
});

test('install --all targets both global and project scopes (dry-run)', () => {
  const output = run('install pdf --all --dry-run');
  assertContains(output, 'Dry Run');
  assertContains(output, 'Targets:');
  assertContains(output, '.claude');
  assertContains(output, '.agents');
});

test('list --installed --project shows project-scope installs', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'project-installed-list-'));
  const tempHome = fs.mkdtempSync(path.join(os.tmpdir(), 'project-installed-home-'));
  try {
    runArgsWithOptions(['install', 'best-practices', '--project'], {
      cwd: tmpDir,
      env: { ...process.env, HOME: tempHome },
    });

    const output = runArgsWithOptions(['list', '--installed', '--project'], {
      cwd: tmpDir,
      env: { ...process.env, HOME: tempHome },
    });

    assertContains(output, 'best-practices');
    assertContains(output, '.agents/skills');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(tempHome, { recursive: true, force: true });
  }
});

test('list --installed --project --format json emits scope and item rows', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'project-installed-json-list-'));
  const tempHome = fs.mkdtempSync(path.join(os.tmpdir(), 'project-installed-json-home-'));
  try {
    runArgsWithOptions(['install', 'best-practices', '--project'], {
      cwd: tmpDir,
      env: { ...process.env, HOME: tempHome },
    });

    const output = runArgsWithOptions(['list', '--installed', '--project', '--format', 'json'], {
      cwd: tmpDir,
      env: { ...process.env, HOME: tempHome },
      rawFormat: true,
    });
    const records = parseJsonLines(output);
    assert(records.length >= 2, 'Expected scope summary and installed item rows');
    assert.equal(records[0].command, 'list');
    assert.equal(records[0].data.kind, 'scope');
    assert.equal(records[0].data.scope, 'project');
    assert(
      records.some((record) => record.data.kind === 'item' && record.data.skill.name === 'best-practices'),
      'Expected best-practices installed row',
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(tempHome, { recursive: true, force: true });
  }
});

test('uninstall --project removes project-scope installs', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'project-scope-uninstall-'));
  const tempHome = fs.mkdtempSync(path.join(os.tmpdir(), 'project-scope-home-'));
  try {
    runArgsWithOptions(['install', 'best-practices', '--project'], {
      cwd: tmpDir,
      env: { ...process.env, HOME: tempHome },
    });

    const output = runArgsWithOptions(['uninstall', 'best-practices', '--project'], {
      cwd: tmpDir,
      env: { ...process.env, HOME: tempHome },
    });

    assertContains(output, 'Uninstalled: best-practices');
    assert(
      !fs.existsSync(path.join(tmpDir, '.agents', 'skills', 'best-practices')),
      'Expected project-scope uninstall to remove the skill',
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(tempHome, { recursive: true, force: true });
  }
});

test('uninstall --project --dry-run previews removal without deleting installed files', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'project-scope-uninstall-dry-'));
  const tempHome = fs.mkdtempSync(path.join(os.tmpdir(), 'project-scope-uninstall-dry-home-'));
  try {
    runArgsWithOptions(['install', 'best-practices', '--project'], {
      cwd: tmpDir,
      env: { ...process.env, HOME: tempHome },
    });

    const output = runArgsWithOptions(['uninstall', 'best-practices', '--project', '--dry-run'], {
      cwd: tmpDir,
      env: { ...process.env, HOME: tempHome },
    });

    assertContains(output, 'Would uninstall: best-practices');
    assert(
      fs.existsSync(path.join(tmpDir, '.agents', 'skills', 'best-practices', 'SKILL.md')),
      'Expected dry-run uninstall to preserve installed files',
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(tempHome, { recursive: true, force: true });
  }
});

test('uninstall --json reads payload from stdin', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'project-scope-uninstall-json-'));
  const tempHome = fs.mkdtempSync(path.join(os.tmpdir(), 'project-scope-uninstall-json-home-'));
  try {
    runArgsWithOptions(['install', 'best-practices', '--project'], {
      cwd: tmpDir,
      env: { ...process.env, HOME: tempHome },
    });

    const result = runCommandResult(['uninstall', '--project', '--json'], {
      cwd: tmpDir,
      env: { ...process.env, HOME: tempHome },
      rawFormat: true,
      input: JSON.stringify({ name: 'best-practices' }),
    });

    assert.equal(result.status, 0, `uninstall --json should succeed: ${result.stdout}${result.stderr}`);
    const parsed = JSON.parse(result.stdout);
    assert.equal(parsed.command, 'uninstall');
    assert.equal(parsed.status, 'ok');
    assert(
      !fs.existsSync(path.join(tmpDir, '.agents', 'skills', 'best-practices')),
      'Expected JSON uninstall to remove the installed skill',
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(tempHome, { recursive: true, force: true });
  }
});

test('--agent rovo manages the standalone Rovo CLI skill separately from Claude', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'rovo-home-'));
  const options = { cwd: home, env: { ...process.env, HOME: home, USERPROFILE: home } };
  const skill = 'best-practices';
  const target = path.join(home, '.rovo', 'skills');
  const claude = path.join(home, '.claude', 'skills', skill, 'SKILL.md');
  try {
    fs.mkdirSync(path.dirname(claude), { recursive: true });
    fs.writeFileSync(claude, 'Existing Claude copy');

    const preview = runCommandResult(['install', skill, '--agent', 'rovo', '--dry-run'], options);
    assert.equal(preview.status, 0);
    assertContains(preview.stdout, target);
    assert(!fs.existsSync(target), 'Dry run should not create the Rovo target');

    const install = runCommandResult(['install', skill, '--agent', 'rovo'], options);
    assert.equal(install.status, 0);
    assert(fs.existsSync(path.join(target, skill, 'SKILL.md')), 'Expected the Rovo skill');
    const list = runCommandResult(['list', '--installed', '--agent', 'rovo', '--format', 'json'], options);
    assert.equal(list.status, 0);
    const records = parseJsonLines(list.stdout);
    assert.equal(records[0].data.scope, 'rovo');
    assert.equal(records[0].data.path, target);
    assert(records.some((row) => row.data.kind === 'item' && row.data.skill.name === skill));

    const uninstall = runCommandResult(['uninstall', skill, '--agent', 'rovo'], options);
    assert.equal(uninstall.status, 0);
    assert(!fs.existsSync(path.join(target, skill)), 'Expected the Rovo skill to be removed');
    assert.equal(fs.readFileSync(claude, 'utf8'), 'Existing Claude copy');
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('an unknown agent is an error and never touches the Claude copy', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'unknown-agent-'));
  const options = { cwd: home, env: { ...process.env, HOME: home, USERPROFILE: home } };
  const installed = path.join(home, '.claude', 'skills', 'best-practices', 'SKILL.md');
  try {
    assert.equal(runCommandResult(['install', 'best-practices'], options).status, 0);
    const result = runCommandResult(['uninstall', 'best-practices', '--agent', 'typo'], options);
    assert.equal(result.status, 1);
    assertContains(`${result.stdout}${result.stderr}`, 'Unknown agent: typo');
    assert(fs.existsSync(installed), 'The Claude copy should still be there');
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});
