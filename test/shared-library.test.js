import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import {
  ROOT,
  assertContains,
  createLocalSkillRepo,
  createWorkspaceFixture,
  parseJsonLines,
  runCommandResult,
  seedWorkspaceCatalog,
} from './helpers.js';

test('workspace installs include dependencies unless --no-deps is used', () => {
  const fixture = createWorkspaceFixture();
  const tempHome = fs.mkdtempSync(path.join(os.tmpdir(), 'workspace-deps-home-'));
  try {
    const data = JSON.parse(fs.readFileSync(path.join(fixture.workspaceDir, 'skills.json'), 'utf8'));
    data.skills = [
      {
        name: 'dep-skill',
        description: 'Use when testing dependency installs.',
        category: 'development',
        workArea: 'frontend',
        branch: 'Dependencies',
        author: 'workspace',
        source: 'example/workspace-library',
        license: 'MIT',
        tags: [],
        featured: false,
        verified: false,
        origin: 'authored',
        trust: 'reviewed',
        syncMode: 'snapshot',
        sourceUrl: 'https://github.com/example/workspace-library',
        whyHere: 'This is the dependency that should install first inside the workspace.',
        vendored: true,
        installSource: '',
        tier: 'house',
        distribution: 'bundled',
        requires: [],
        notes: '',
        labels: [],
        path: 'skills/dep-skill',
      },
      {
        name: 'parent-skill',
        description: 'Use when testing dependency installs.',
        category: 'development',
        workArea: 'frontend',
        branch: 'Dependencies',
        author: 'workspace',
        source: 'example/workspace-library',
        license: 'MIT',
        tags: [],
        featured: false,
        verified: false,
        origin: 'authored',
        trust: 'reviewed',
        syncMode: 'snapshot',
        sourceUrl: 'https://github.com/example/workspace-library',
        whyHere: 'This parent skill should pull in its dependency during install.',
        vendored: true,
        installSource: '',
        tier: 'house',
        distribution: 'bundled',
        requires: ['dep-skill'],
        notes: '',
        labels: [],
        path: 'skills/parent-skill',
      },
    ];
    data.total = data.skills.length;
    fs.writeFileSync(path.join(fixture.workspaceDir, 'skills.json'), `${JSON.stringify(data, null, 2)}\n`);

    ['dep-skill', 'parent-skill'].forEach((skillName) => {
      const skillDir = path.join(fixture.workspaceDir, 'skills', skillName);
      fs.mkdirSync(skillDir, { recursive: true });
      fs.writeFileSync(
        path.join(skillDir, 'SKILL.md'),
        `---\nname: ${skillName}\ndescription: Use when testing dependency installs.\n---\n# ${skillName}`,
      );
    });

    runCommandResult(['build-docs'], { cwd: fixture.workspaceDir });

    const dryRun = runCommandResult(['install', 'parent-skill', '--project', '--dry-run'], {
      cwd: fixture.workspaceDir,
      env: { ...process.env, HOME: tempHome },
    });
    assertContains(`${dryRun.stdout}${dryRun.stderr}`, 'Dependency order: dep-skill -> parent-skill');

    const result = runCommandResult(['install', 'parent-skill', '--project'], {
      cwd: fixture.workspaceDir,
      env: { ...process.env, HOME: tempHome },
    });
    assert.equal(result.status, 0, `dependency install should succeed: ${result.stdout}${result.stderr}`);
    assert(
      fs.existsSync(path.join(fixture.workspaceDir, '.agents', 'skills', 'dep-skill', 'SKILL.md')),
      'Expected dependency to be installed',
    );
    assert(
      fs.existsSync(path.join(fixture.workspaceDir, '.agents', 'skills', 'parent-skill', 'SKILL.md')),
      'Expected parent skill to be installed',
    );

    fs.rmSync(path.join(fixture.workspaceDir, '.agents'), { recursive: true, force: true });

    const noDeps = runCommandResult(['install', 'parent-skill', '--project', '--no-deps'], {
      cwd: fixture.workspaceDir,
      env: { ...process.env, HOME: tempHome },
    });
    assert.equal(noDeps.status, 0, `no-deps install should succeed: ${noDeps.stdout}${noDeps.stderr}`);
    assert(
      !fs.existsSync(path.join(fixture.workspaceDir, '.agents', 'skills', 'dep-skill')),
      'Expected dependency to be skipped with --no-deps',
    );
    assert(
      fs.existsSync(path.join(fixture.workspaceDir, '.agents', 'skills', 'parent-skill', 'SKILL.md')),
      'Expected parent skill to be installed with --no-deps',
    );
  } finally {
    fs.rmSync(tempHome, { recursive: true, force: true });
    fixture.cleanup();
  }
});

test('remote workspace source --list emits parseable rows in non-interactive mode', () => {
  const fixture = createWorkspaceFixture('Remote Workspace List');
  try {
    seedWorkspaceCatalog(fixture.workspaceDir);
    const result = runCommandResult(['install', fixture.workspaceDir, '--list'], { rawFormat: true });
    assert.equal(result.status, 0, `remote workspace list should succeed: ${result.stdout}${result.stderr}`);
    const records = parseJsonLines(`${result.stdout}${result.stderr}`);
    assert.equal(records.length, 2, 'Expected summary plus one skill record');
    assert.equal(records[0].command, 'install');
    assert.equal(records[0].status, 'ok');
    assert.equal(records[0].data.kind, 'summary');
    assert.equal(records[0].data.source, fixture.workspaceDir);
    assert.equal(records[0].data.total, 1);
    assert.equal(records[1].command, 'install');
    assert.equal(records[1].status, 'ok');
    assert.equal(records[1].data.kind, 'item');
    assert.equal(records[1].data.skill.name, 'local-skill');
    assert.equal(records[1].data.skill.tier, 'house');
    assert.equal(records[1].data.skill.workArea, 'frontend');
    assert.equal(records[1].data.skill.branch, 'Testing');
  } finally {
    fixture.cleanup();
  }
});

test('remote workspace source dry-run emits parseable plan rows in non-interactive mode', () => {
  const fixture = createWorkspaceFixture('Remote Workspace Plan');
  const upstreamRepo = createLocalSkillRepo('remote-upstream', 'Upstream dependency from a shared library.');
  try {
    const data = JSON.parse(fs.readFileSync(path.join(fixture.workspaceDir, 'skills.json'), 'utf8'));
    data.collections = [
      {
        id: 'remote-pack',
        title: 'Remote Pack',
        description: 'A mixed remote workspace pack.',
        skills: ['remote-parent', 'remote-upstream'],
      },
    ];
    data.skills = [
      {
        name: 'remote-parent',
        description: 'House copy in the shared workspace.',
        category: 'development',
        workArea: 'frontend',
        branch: 'Shared',
        author: 'workspace',
        source: 'example/shared-library',
        license: 'MIT',
        tags: [],
        featured: false,
        verified: false,
        origin: 'authored',
        trust: 'reviewed',
        syncMode: 'snapshot',
        sourceUrl: 'https://github.com/example/shared-library',
        whyHere: 'This shared house copy should install from the remote workspace.',
        vendored: true,
        installSource: '',
        tier: 'house',
        distribution: 'bundled',
        requires: ['remote-upstream'],
        notes: '',
        labels: [],
        path: 'skills/remote-parent',
      },
      {
        name: 'remote-upstream',
        description: 'Upstream dependency from another source.',
        category: 'development',
        workArea: 'backend',
        branch: 'Shared',
        author: 'workspace',
        source: upstreamRepo,
        license: 'MIT',
        tags: [],
        featured: false,
        verified: false,
        origin: 'curated',
        trust: 'listed',
        syncMode: 'live',
        sourceUrl: '',
        whyHere: 'This dependency should resolve from its own upstream source.',
        vendored: false,
        installSource: upstreamRepo,
        tier: 'upstream',
        distribution: 'catalog',
        requires: [],
        notes: '',
        labels: [],
      },
    ];
    data.total = data.skills.length;
    fs.writeFileSync(path.join(fixture.workspaceDir, 'skills.json'), `${JSON.stringify(data, null, 2)}\n`);

    const parentDir = path.join(fixture.workspaceDir, 'skills', 'remote-parent');
    fs.mkdirSync(parentDir, { recursive: true });
    fs.writeFileSync(
      path.join(parentDir, 'SKILL.md'),
      '---\nname: remote-parent\ndescription: House copy in the shared workspace.\n---\n\n# remote-parent\n\nShared house copy.\n',
    );

    const buildDocs = runCommandResult(['build-docs'], { cwd: fixture.workspaceDir });
    assert.equal(
      buildDocs.status,
      0,
      `build-docs should succeed for remote workspace plan fixture: ${buildDocs.stdout}${buildDocs.stderr}`,
    );

    const result = runCommandResult(
      ['install', fixture.workspaceDir, '--project', '--collection', 'remote-pack', '--dry-run'],
      { rawFormat: true },
    );
    assert.equal(
      result.status,
      0,
      `remote workspace dry-run should succeed: ${result.stdout}${result.stderr}`,
    );
    const records = parseJsonLines(`${result.stdout}${result.stderr}`);
    assert.equal(records.length, 3, 'Expected one plan record plus two install records');
    assert.equal(records[0].command, 'install');
    assert.equal(records[0].status, 'ok');
    assert.equal(records[0].data.kind, 'plan');
    assert.equal(records[0].data.requested, 2);
    assert.equal(records[0].data.resolved, 2);
    assert.equal(records[0].data.targets.length, 1);
    assert.equal(records[0].data.targets[0], path.join(ROOT, '.agents', 'skills'));
    assert.equal(records[1].data.kind, 'install');
    assert.equal(records[1].data.skill.name, 'remote-upstream');
    assert.equal(records[1].data.skill.tier, 'upstream');
    assert.equal(records[1].data.skill.source, upstreamRepo);
    assert.equal(records[2].data.kind, 'install');
    assert.equal(records[2].data.skill.name, 'remote-parent');
    assert.equal(records[2].data.skill.tier, 'house');
    assert.equal(records[2].data.skill.source, path.join(fixture.workspaceDir, 'skills', 'remote-parent'));
  } finally {
    fs.rmSync(upstreamRepo, { recursive: true, force: true });
    fixture.cleanup();
  }
});

test('remote workspace installs house copies from the shared library and upstream dependencies from their own source', () => {
  const fixture = createWorkspaceFixture('Remote Workspace Install');
  const upstreamRepo = createLocalSkillRepo('remote-upstream', 'Upstream dependency from a shared library.');
  const projectDir = fs.mkdtempSync(path.join(os.tmpdir(), 'remote-workspace-project-'));
  const tempHome = fs.mkdtempSync(path.join(os.tmpdir(), 'remote-workspace-home-'));
  try {
    const data = JSON.parse(fs.readFileSync(path.join(fixture.workspaceDir, 'skills.json'), 'utf8'));
    data.skills = [
      {
        name: 'remote-parent',
        description: 'House copy in the shared workspace.',
        category: 'development',
        workArea: 'frontend',
        branch: 'Shared',
        author: 'workspace',
        source: 'example/shared-library',
        license: 'MIT',
        tags: [],
        featured: false,
        verified: false,
        origin: 'authored',
        trust: 'reviewed',
        syncMode: 'snapshot',
        sourceUrl: 'https://github.com/example/shared-library',
        whyHere: 'This shared house copy should install from the remote workspace.',
        vendored: true,
        installSource: '',
        tier: 'house',
        distribution: 'bundled',
        requires: ['remote-upstream'],
        notes: '',
        labels: [],
        path: 'skills/remote-parent',
      },
      {
        name: 'remote-upstream',
        description: 'Upstream dependency from another source.',
        category: 'development',
        workArea: 'backend',
        branch: 'Shared',
        author: 'workspace',
        source: upstreamRepo,
        license: 'MIT',
        tags: [],
        featured: false,
        verified: false,
        origin: 'curated',
        trust: 'listed',
        syncMode: 'live',
        sourceUrl: '',
        whyHere: 'This dependency should resolve from its own upstream source.',
        vendored: false,
        installSource: upstreamRepo,
        tier: 'upstream',
        distribution: 'catalog',
        requires: [],
        notes: '',
        labels: [],
      },
    ];
    data.total = data.skills.length;
    fs.writeFileSync(path.join(fixture.workspaceDir, 'skills.json'), `${JSON.stringify(data, null, 2)}\n`);

    const parentDir = path.join(fixture.workspaceDir, 'skills', 'remote-parent');
    fs.mkdirSync(parentDir, { recursive: true });
    fs.writeFileSync(
      path.join(parentDir, 'SKILL.md'),
      '---\nname: remote-parent\ndescription: House copy in the shared workspace.\n---\n\n# remote-parent\n\nInstalled from the shared workspace.\n',
    );

    const buildDocs = runCommandResult(['build-docs'], { cwd: fixture.workspaceDir });
    assert.equal(
      buildDocs.status,
      0,
      `build-docs should succeed for remote workspace install fixture: ${buildDocs.stdout}${buildDocs.stderr}`,
    );

    const result = runCommandResult(
      ['install', fixture.workspaceDir, '--project', '--skill', 'remote-parent'],
      {
        cwd: projectDir,
        env: { ...process.env, HOME: tempHome },
      },
    );
    assert.equal(
      result.status,
      0,
      `remote workspace install should succeed: ${result.stdout}${result.stderr}`,
    );

    const parentInstallDir = path.join(projectDir, '.agents', 'skills', 'remote-parent');
    const upstreamInstallDir = path.join(projectDir, '.agents', 'skills', 'remote-upstream');
    assert(
      fs.existsSync(path.join(parentInstallDir, 'SKILL.md')),
      'Expected remote workspace house copy to be installed',
    );
    assert(
      fs.existsSync(path.join(upstreamInstallDir, 'SKILL.md')),
      'Expected upstream dependency to be installed',
    );

    const parentMeta = JSON.parse(fs.readFileSync(path.join(parentInstallDir, '.skill-meta.json'), 'utf8'));
    assert.equal(parentMeta.sourceType, 'local');
    assert.equal(parentMeta.path, path.join(fixture.workspaceDir, 'skills', 'remote-parent'));
    assert.equal(parentMeta.scope, 'project');
    assert.equal(parentMeta.libraryRepo, undefined);

    const upstreamMeta = JSON.parse(
      fs.readFileSync(path.join(upstreamInstallDir, '.skill-meta.json'), 'utf8'),
    );
    assert.equal(upstreamMeta.sourceType, 'local');
    assert.equal(upstreamMeta.path, path.join(upstreamRepo, 'skills', 'remote-upstream'));
    assert.equal(upstreamMeta.scope, 'project');
    assert.equal(upstreamMeta.libraryRepo, undefined);
  } finally {
    fs.rmSync(tempHome, { recursive: true, force: true });
    fs.rmSync(projectDir, { recursive: true, force: true });
    fs.rmSync(upstreamRepo, { recursive: true, force: true });
    fixture.cleanup();
  }
});

test('remote workspace source rejects --collection with --skill using actionable machine output', () => {
  const fixture = createWorkspaceFixture('Remote Workspace Flags');
  try {
    seedWorkspaceCatalog(fixture.workspaceDir);
    const result = runCommandResult(
      ['install', fixture.workspaceDir, '--collection', 'workspace-pack', '--skill', 'local-skill'],
      { rawFormat: true },
    );
    assert(result.status !== 0, 'Expected invalid selection mode to fail');
    const parsed = JSON.parse(`${result.stdout}${result.stderr}`);
    assert.equal(parsed.command, 'install');
    assert.equal(parsed.status, 'error');
    assert(
      parsed.errors.some(
        (entry) =>
          entry.code === 'INVALID_FLAGS' && entry.message === 'Cannot combine --collection and --skill',
      ),
      'Expected INVALID_FLAGS actionable error',
    );
    assert(
      parsed.errors.some(
        (entry) => entry.code === 'INVALID_FLAGS' && entry.hint === 'Choose one selection mode and retry.',
      ),
      'Expected INVALID_FLAGS hint',
    );
  } finally {
    fixture.cleanup();
  }
});

test('remote workspace transitive upstream resolution stops after one level', () => {
  const parentFixture = createWorkspaceFixture('Remote Workspace Parent');
  const childFixture = createWorkspaceFixture('Remote Workspace Child');
  const projectDir = fs.mkdtempSync(path.join(os.tmpdir(), 'remote-workspace-no-recursion-project-'));
  const tempHome = fs.mkdtempSync(path.join(os.tmpdir(), 'remote-workspace-no-recursion-home-'));
  try {
    seedWorkspaceCatalog(childFixture.workspaceDir);

    const data = JSON.parse(fs.readFileSync(path.join(parentFixture.workspaceDir, 'skills.json'), 'utf8'));
    data.skills = [
      {
        name: 'proxy-skill',
        description: 'Points at another managed workspace.',
        category: 'development',
        workArea: 'frontend',
        branch: 'Shared',
        author: 'workspace',
        source: childFixture.workspaceDir,
        license: 'MIT',
        tags: [],
        featured: false,
        verified: false,
        origin: 'curated',
        trust: 'listed',
        syncMode: 'live',
        sourceUrl: '',
        whyHere: 'This proves transitive resolution stops after one source hop.',
        vendored: false,
        installSource: childFixture.workspaceDir,
        tier: 'upstream',
        distribution: 'catalog',
        requires: [],
        notes: '',
        labels: [],
      },
    ];
    data.total = data.skills.length;
    fs.writeFileSync(
      path.join(parentFixture.workspaceDir, 'skills.json'),
      `${JSON.stringify(data, null, 2)}\n`,
    );

    const buildDocs = runCommandResult(['build-docs'], { cwd: parentFixture.workspaceDir });
    assert.equal(
      buildDocs.status,
      0,
      `build-docs should succeed for no-recursion fixture: ${buildDocs.stdout}${buildDocs.stderr}`,
    );

    const result = runCommandResult(
      ['install', parentFixture.workspaceDir, '--project', '--skill', 'proxy-skill'],
      {
        cwd: projectDir,
        env: { ...process.env, HOME: tempHome },
        rawFormat: true,
      },
    );
    assert(result.status !== 0, 'Expected nested workspace upstream install to fail');
    const parsed = JSON.parse(`${result.stdout}${result.stderr}`);
    assert.equal(parsed.command, 'install');
    assert.equal(parsed.status, 'error');
    assert(
      parsed.errors.some(
        (entry) => entry.code === 'INSTALL' && entry.message === '1 skill failed during install',
      ),
      'Expected INSTALL failure summary',
    );
    assert(
      parsed.errors.some(
        (entry) =>
          entry.code === 'INSTALL' &&
          entry.hint ===
            'Run the source again with --dry-run or --list to inspect the install plan and failing source.',
      ),
      'Expected INSTALL failure hint',
    );
    assert(
      !fs.existsSync(path.join(projectDir, '.agents', 'skills', 'proxy-skill')),
      'Expected no skill to install when the upstream source is another workspace catalog',
    );
  } finally {
    fs.rmSync(tempHome, { recursive: true, force: true });
    fs.rmSync(projectDir, { recursive: true, force: true });
    childFixture.cleanup();
    parentFixture.cleanup();
  }
});

test('empty remote workspace library lists zero skills and fails installs with actionable output', () => {
  const fixture = createWorkspaceFixture('Remote Workspace Empty');
  try {
    const listResult = runCommandResult(['install', fixture.workspaceDir, '--list'], { rawFormat: true });
    assert.equal(
      listResult.status,
      0,
      `empty remote workspace list should succeed: ${listResult.stdout}${listResult.stderr}`,
    );
    const listRecords = parseJsonLines(`${listResult.stdout}${listResult.stderr}`);
    assert.equal(listRecords.length, 1, 'Expected only a summary record for an empty library');
    assert.equal(listRecords[0].command, 'install');
    assert.equal(listRecords[0].status, 'ok');
    assert.equal(listRecords[0].data.kind, 'summary');
    assert.equal(listRecords[0].data.source, fixture.workspaceDir);
    assert.equal(listRecords[0].data.total, 0);

    const installResult = runCommandResult(['install', fixture.workspaceDir], { rawFormat: true });
    assert(installResult.status !== 0, 'Expected empty remote workspace install to fail');
    const parsed = JSON.parse(`${installResult.stdout}${installResult.stderr}`);
    assert.equal(parsed.command, 'install');
    assert.equal(parsed.status, 'error');
    assert(
      parsed.errors.some(
        (entry) =>
          entry.code === 'EMPTY' &&
          entry.message === `No installable skills found in ${fixture.workspaceDir}`,
      ),
      'Expected EMPTY actionable error',
    );
    assert(
      parsed.errors.some(
        (entry) =>
          entry.code === 'EMPTY' && entry.hint === 'Add skills to the shared library first, then retry.',
      ),
      'Expected EMPTY hint',
    );
  } finally {
    fixture.cleanup();
  }
});

test('remote workspace missing collection emits actionable error', () => {
  const fixture = createWorkspaceFixture('Remote Workspace Missing Collection');
  try {
    seedWorkspaceCatalog(fixture.workspaceDir);
    const result = runCommandResult(['install', fixture.workspaceDir, '--collection', 'does-not-exist'], {
      rawFormat: true,
    });
    assert(result.status !== 0, 'Expected missing remote collection to fail');
    const parsed = JSON.parse(`${result.stdout}${result.stderr}`);
    assert.equal(parsed.command, 'install');
    assert.equal(parsed.status, 'error');
    assert(
      parsed.errors.some(
        (entry) => entry.code === 'COLLECTION' && entry.message === 'Unknown collection "does-not-exist"',
      ),
      'Expected COLLECTION actionable error',
    );
    assert(
      parsed.errors.some(
        (entry) =>
          entry.code === 'COLLECTION' &&
          entry.hint === `Run: npx ai-agent-skills install ${fixture.workspaceDir} --list`,
      ),
      'Expected COLLECTION hint',
    );
  } finally {
    fixture.cleanup();
  }
});

test('remote workspace missing house copy path emits actionable error', () => {
  const fixture = createWorkspaceFixture('Remote Workspace Missing House Copy');
  const projectDir = fs.mkdtempSync(path.join(os.tmpdir(), 'remote-workspace-missing-house-project-'));
  const tempHome = fs.mkdtempSync(path.join(os.tmpdir(), 'remote-workspace-missing-house-home-'));
  try {
    const data = JSON.parse(fs.readFileSync(path.join(fixture.workspaceDir, 'skills.json'), 'utf8'));
    data.skills = [
      {
        name: 'missing-house',
        description: 'House copy entry with a missing path.',
        category: 'development',
        workArea: 'mobile',
        branch: 'Broken',
        author: 'workspace',
        source: 'example/shared-library',
        license: 'MIT',
        tags: [],
        featured: false,
        verified: false,
        origin: 'authored',
        trust: 'reviewed',
        syncMode: 'snapshot',
        sourceUrl: 'https://github.com/example/shared-library',
        whyHere: 'This intentionally broken entry verifies missing house copy path handling.',
        vendored: true,
        installSource: '',
        tier: 'house',
        distribution: 'bundled',
        requires: [],
        notes: '',
        labels: [],
        path: 'skills/does-not-exist',
      },
    ];
    data.total = data.skills.length;
    fs.writeFileSync(path.join(fixture.workspaceDir, 'skills.json'), `${JSON.stringify(data, null, 2)}\n`);

    const buildDocs = runCommandResult(['build-docs'], { cwd: fixture.workspaceDir });
    assert.equal(
      buildDocs.status,
      0,
      `build-docs should succeed for missing house copy fixture: ${buildDocs.stdout}${buildDocs.stderr}`,
    );

    const result = runCommandResult(
      ['install', fixture.workspaceDir, '--project', '--skill', 'missing-house'],
      {
        cwd: projectDir,
        env: { ...process.env, HOME: tempHome },
        rawFormat: true,
      },
    );
    assert(result.status !== 0, 'Expected missing house copy install to fail');
    const parsed = JSON.parse(`${result.stdout}${result.stderr}`);
    assert.equal(parsed.command, 'install');
    assert.equal(parsed.status, 'error');
    assert(
      parsed.errors.some(
        (entry) =>
          entry.code === 'HOUSE_PATH' &&
          entry.message === `House copy files for "missing-house" are missing in ${fixture.workspaceDir}`,
      ),
      'Expected HOUSE_PATH actionable error',
    );
    assert(
      parsed.errors.some(
        (entry) =>
          entry.code === 'HOUSE_PATH' &&
          entry.hint ===
            'Check the `path` in skills.json and commit the vendored files to the shared library.',
      ),
      'Expected HOUSE_PATH hint',
    );
    assert(
      parsed.errors.some(
        (entry) => entry.code === 'INSTALL' && entry.message === '1 skill failed during install',
      ),
      'Expected INSTALL summary error',
    );
    assert(
      !fs.existsSync(path.join(projectDir, '.agents', 'skills', 'missing-house')),
      'Expected missing house copy to leave no installed files',
    );
  } finally {
    fs.rmSync(tempHome, { recursive: true, force: true });
    fs.rmSync(projectDir, { recursive: true, force: true });
    fixture.cleanup();
  }
});

test('remote workspace duplicate skill names are rejected before listing or install', () => {
  const fixture = createWorkspaceFixture('Remote Workspace Duplicate Names');
  try {
    const data = JSON.parse(fs.readFileSync(path.join(fixture.workspaceDir, 'skills.json'), 'utf8'));
    data.skills = [
      {
        name: 'shared-name',
        description: 'House copy duplicate.',
        category: 'development',
        workArea: 'mobile',
        branch: 'Shared',
        author: 'workspace',
        source: 'example/shared-library',
        license: 'MIT',
        tags: [],
        featured: false,
        verified: false,
        origin: 'authored',
        trust: 'reviewed',
        syncMode: 'snapshot',
        sourceUrl: 'https://github.com/example/shared-library',
        whyHere: 'This duplicate house entry exists only to verify duplicate-name rejection.',
        vendored: true,
        installSource: '',
        tier: 'house',
        distribution: 'bundled',
        requires: [],
        notes: '',
        labels: [],
        path: 'skills/shared-name',
      },
      {
        name: 'shared-name',
        description: 'Upstream duplicate.',
        category: 'development',
        workArea: 'backend',
        branch: 'Shared',
        author: 'workspace',
        source: 'anthropics/skills',
        license: 'MIT',
        tags: [],
        featured: false,
        verified: false,
        origin: 'curated',
        trust: 'listed',
        syncMode: 'live',
        sourceUrl: 'https://github.com/anthropics/skills',
        whyHere: 'This duplicate upstream entry exists only to verify duplicate-name rejection.',
        vendored: false,
        installSource: 'anthropics/skills/skills/frontend-design',
        tier: 'upstream',
        distribution: 'live',
        requires: [],
        notes: '',
        labels: [],
      },
    ];
    data.total = data.skills.length;
    fs.writeFileSync(path.join(fixture.workspaceDir, 'skills.json'), `${JSON.stringify(data, null, 2)}\n`);

    const houseDir = path.join(fixture.workspaceDir, 'skills', 'shared-name');
    fs.mkdirSync(houseDir, { recursive: true });
    fs.writeFileSync(
      path.join(houseDir, 'SKILL.md'),
      '---\nname: shared-name\ndescription: House copy duplicate.\n---\n\n# shared-name\n',
    );

    const buildDocs = runCommandResult(['build-docs'], { cwd: fixture.workspaceDir });
    assert.equal(
      buildDocs.status,
      0,
      `build-docs should succeed for duplicate-name fixture: ${buildDocs.stdout}${buildDocs.stderr}`,
    );

    const result = runCommandResult(['install', fixture.workspaceDir, '--list'], { rawFormat: true });
    assert(result.status !== 0, 'Expected duplicate remote catalog to fail before listing');
    const parsed = JSON.parse(`${result.stdout}${result.stderr}`);
    assert.equal(parsed.command, 'install');
    assert.equal(parsed.status, 'error');
    assert(
      parsed.errors.some(
        (entry) =>
          entry.code === 'CATALOG' &&
          entry.message === `Remote library catalog is invalid: ${fixture.workspaceDir}`,
      ),
      'Expected CATALOG actionable error',
    );
    assert(
      parsed.errors.some(
        (entry) =>
          entry.code === 'CATALOG' && String(entry.hint || '').includes('Duplicate skill name: shared-name'),
      ),
      'Expected duplicate-name detail in hint',
    );
  } finally {
    fixture.cleanup();
  }
});
