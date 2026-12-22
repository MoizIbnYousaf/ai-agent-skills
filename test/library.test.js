import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import {
  ROOT,
  assertContains,
  assertNotContains,
  createFlatSkillLibraryFixture,
  createWorkspaceFixture,
  runArgsWithOptions,
  runCommandResult,
  seedWorkspaceCatalog,
  slugifyName,
} from './helpers.js';

test('init-library creates a managed workspace scaffold', () => {
  const fixture = createWorkspaceFixture();
  try {
    assert.equal(
      fixture.result.status,
      0,
      `init-library should succeed: ${fixture.result.stdout}${fixture.result.stderr}`,
    );
    const initOutput = `${fixture.result.stdout}${fixture.result.stderr}`;
    assert(fs.existsSync(path.join(fixture.workspaceDir, 'skills.json')), 'skills.json should exist');
    assert(fs.existsSync(path.join(fixture.workspaceDir, 'README.md')), 'README.md should exist');
    assert(fs.existsSync(path.join(fixture.workspaceDir, 'WORK_AREAS.md')), 'WORK_AREAS.md should exist');
    assert(fs.existsSync(path.join(fixture.workspaceDir, 'skills')), 'skills/ should exist');
    assert(
      fs.existsSync(path.join(fixture.workspaceDir, '.ai-agent-skills', 'config.json')),
      'workspace config should exist',
    );

    const config = JSON.parse(
      fs.readFileSync(path.join(fixture.workspaceDir, '.ai-agent-skills', 'config.json'), 'utf8'),
    );
    assert.equal(config.mode, 'workspace');
    assert.equal(config.librarySlug, fixture.slug);

    const data = JSON.parse(fs.readFileSync(path.join(fixture.workspaceDir, 'skills.json'), 'utf8'));
    assert.equal(data.workAreas.length, 5, 'Expected init-library to seed all 5 work areas');
    assert.equal(
      data.workAreas.map((area) => area.id).join(','),
      'frontend,backend,mobile,workflow,agent-engineering',
    );

    const readme = fs.readFileSync(path.join(fixture.workspaceDir, 'README.md'), 'utf8');
    assertContains(readme, '0 skills · 5 shelves · 0 collections');
    assertNotContains(readme, 'GitHub stars');

    assertContains(initOutput, 'npx ai-agent-skills list --area frontend');
    assertContains(initOutput, 'npx ai-agent-skills search react-native');
    assertContains(initOutput, 'git init');
    assertContains(initOutput, 'gh repo create <owner>/');
    assertContains(initOutput, 'npx ai-agent-skills install <owner>/');
    assertContains(initOutput, '--collection starter-pack -p');
  } finally {
    fixture.cleanup();
  }
});

test('init-library --format json emits structured workspace payload', () => {
  const parentDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-init-library-json-'));
  try {
    const result = runCommandResult(['init-library', 'JSON Library', '--format', 'json'], {
      cwd: parentDir,
      rawFormat: true,
    });
    assert.equal(result.status, 0, `init-library json should succeed: ${result.stdout}${result.stderr}`);
    const parsed = JSON.parse(`${result.stdout}${result.stderr}`);
    assert.equal(parsed.command, 'init-library');
    assert.equal(parsed.status, 'ok');
    assert.equal(parsed.data.librarySlug, 'json-library');
    assert(parsed.data.workAreas.includes('agent-engineering'), 'Expected all 5 work areas in JSON payload');
    assert(
      fs.existsSync(path.join(parentDir, 'json-library', 'skills.json')),
      'Expected workspace scaffold to be created',
    );
  } finally {
    fs.rmSync(parentDir, { recursive: true, force: true });
  }
});

test('init-library --json reads payload from stdin and applies custom work areas and collections', () => {
  const parentDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-init-library-json-stdin-'));
  const payload = {
    name: 'JSON Input Library',
    workAreas: ['frontend', 'mobile'],
    collections: ['starter-pack'],
  };

  try {
    const result = runCommandResult(['init-library', '--json'], {
      cwd: parentDir,
      rawFormat: true,
      input: JSON.stringify(payload),
    });
    assert.equal(result.status, 0, `init-library --json should succeed: ${result.stdout}${result.stderr}`);

    const parsed = JSON.parse(result.stdout);
    const slug = slugifyName(payload.name);
    const data = JSON.parse(fs.readFileSync(path.join(parentDir, slug, 'skills.json'), 'utf8'));

    assert.equal(parsed.command, 'init-library');
    assert.equal(parsed.status, 'ok');
    assert.equal(parsed.data.librarySlug, slug);
    assert.equal(data.workAreas.map((area) => area.id).join(','), 'frontend,mobile');
    assert.equal(data.collections.length, 1);
    assert.equal(data.collections[0].id, 'starter-pack');
  } finally {
    fs.rmSync(parentDir, { recursive: true, force: true });
  }
});

test('init-library --dry-run previews workspace creation without writing files', () => {
  const parentDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-init-library-dry-run-'));
  try {
    const result = runCommandResult(['init-library', 'Dry Run Library', '--dry-run'], {
      cwd: parentDir,
      rawFormat: true,
    });
    assert.equal(result.status, 0, `init-library --dry-run should succeed: ${result.stdout}${result.stderr}`);
    assertContains(result.stdout, 'Dry Run');
    assertContains(result.stdout, 'Create workspace dry-run-library');
    assert(
      !fs.existsSync(path.join(parentDir, 'dry-run-library', 'skills.json')),
      'dry-run should not create workspace files',
    );
  } finally {
    fs.rmSync(parentDir, { recursive: true, force: true });
  }
});

test('init-library supports current-directory bootstrap with custom work areas and preserves existing docs', () => {
  const fixture = createFlatSkillLibraryFixture([
    {
      name: 'halaali-ops',
      description: 'Halaali operations helper',
      body: 'Halaali deployment and data management.',
    },
  ]);

  try {
    const readmePath = path.join(fixture.rootDir, 'README.md');
    const workAreasPath = path.join(fixture.rootDir, 'WORK_AREAS.md');
    fs.writeFileSync(readmePath, '# Existing Repo\n\nKeep this intro.\n');
    fs.writeFileSync(workAreasPath, '# Existing Work Areas\n\nDo not replace on init.\n');

    const result = runCommandResult(
      ['init-library', '.', '--areas', 'halaali,browser,workflow', '--format', 'json'],
      {
        cwd: fixture.rootDir,
        rawFormat: true,
      },
    );
    assert.equal(result.status, 0, `init-library . should succeed: ${result.stdout}${result.stderr}`);

    const config = JSON.parse(
      fs.readFileSync(path.join(fixture.rootDir, '.ai-agent-skills', 'config.json'), 'utf8'),
    );
    const skillsJson = JSON.parse(fs.readFileSync(path.join(fixture.rootDir, 'skills.json'), 'utf8'));
    const readme = fs.readFileSync(readmePath, 'utf8');
    const workAreas = fs.readFileSync(workAreasPath, 'utf8');

    assert.equal(config.librarySlug, slugifyName(path.basename(fixture.rootDir)));
    assert.equal(skillsJson.workAreas.map((area) => area.id).join(','), 'halaali,browser,workflow');
    assertContains(readme, 'Keep this intro.');
    assertContains(readme, '## Managed Library');
    assertContains(readme, '<!-- GENERATED:library-stats:start -->');
    assert.equal(workAreas, '# Existing Work Areas\n\nDo not replace on init.\n');
  } finally {
    fixture.cleanup();
  }
});

test('init-library . --import --auto-classify imports flat skills in place', () => {
  const fixture = createFlatSkillLibraryFixture([
    {
      name: 'halaali-ops',
      description: 'Use when handling Halaali operations.',
      body: 'Halaali deployment and data management.',
    },
    {
      name: 'browser-bot',
      description: 'Use when automating Chrome browser flows.',
      body: 'Browser automation with Playwright and Chrome.',
    },
    { name: 'general-helper', description: 'Use when doing general helper work.', body: 'Generic helper.' },
  ]);

  try {
    const result = runCommandResult(
      [
        'init-library',
        '.',
        '--areas',
        'halaali,browser,workflow',
        '--import',
        '--auto-classify',
        '--format',
        'json',
      ],
      {
        cwd: fixture.rootDir,
        rawFormat: true,
      },
    );
    assert.equal(
      result.status,
      0,
      `init-library . --import should succeed: ${result.stdout}${result.stderr}`,
    );

    const parsed = JSON.parse(result.stdout);
    const data = JSON.parse(fs.readFileSync(path.join(fixture.rootDir, 'skills.json'), 'utf8'));
    const halaaliOps = data.skills.find((skill) => skill.name === 'halaali-ops');
    const browserBot = data.skills.find((skill) => skill.name === 'browser-bot');
    const generalHelper = data.skills.find((skill) => skill.name === 'general-helper');

    assert.equal(parsed.command, 'init-library');
    assert.equal(parsed.data.importedCount, 3);
    assert.equal(halaaliOps.path, 'halaali-ops');
    assert.equal(browserBot.path, 'browser-bot');
    assert.equal(generalHelper.path, 'general-helper');
    assert.equal(halaaliOps.workArea, 'halaali');
    assert.equal(browserBot.workArea, 'browser');
    assert.equal(generalHelper.workArea, 'workflow');
    assert(
      generalHelper.labels.includes('needs-curation'),
      'Expected fallback imports to carry needs-curation label',
    );
    assert(!halaaliOps.sourceUrl, 'Imported private skills should not synthesize a sourceUrl');
  } finally {
    fixture.cleanup();
  }
});

test('init-library . --import skips invalid skill names and still imports valid ones', () => {
  const fixture = createFlatSkillLibraryFixture([
    { name: 'good-one', description: 'Good one', body: 'Good one body.' },
    { name: 'good-two', description: 'Good two', body: 'Good two body.' },
    { dirName: 'bad-colon', name: 'ce:brainstorm', description: 'Bad colon name', body: 'Bad colon body.' },
    {
      dirName: 'bad-underscore',
      name: 'generate_command',
      description: 'Bad underscore name',
      body: 'Bad underscore body.',
    },
  ]);

  try {
    const result = runCommandResult(
      [
        'init-library',
        '.',
        '--areas',
        'workflow,agent-engineering',
        '--import',
        '--auto-classify',
        '--format',
        'json',
      ],
      {
        cwd: fixture.rootDir,
        rawFormat: true,
      },
    );
    assert.equal(
      result.status,
      0,
      `init-library . --import should skip invalid names, not fail: ${result.stdout}${result.stderr}`,
    );

    const parsed = JSON.parse(result.stdout);
    const data = JSON.parse(fs.readFileSync(path.join(fixture.rootDir, 'skills.json'), 'utf8'));

    assert.equal(parsed.data.importedCount, 2);
    assert.equal(parsed.data.skippedInvalidNameCount, 2);
    assert.equal(parsed.data.failedCount, 0);
    assert(parsed.data.skippedInvalidNames.some((entry) => entry.name === 'ce:brainstorm'));
    assert(parsed.data.skippedInvalidNames.some((entry) => entry.name === 'generate_command'));
    assert(data.skills.some((skill) => skill.name === 'good-one'));
    assert(data.skills.some((skill) => skill.name === 'good-two'));
    assert(!data.skills.some((skill) => skill.name === 'ce:brainstorm'));
  } finally {
    fixture.cleanup();
  }
});

test('init-library . --import succeeds with all-invalid names and reports zero imported', () => {
  const fixture = createFlatSkillLibraryFixture([
    { dirName: 'bad-colon', name: 'ce:brainstorm', description: 'Bad colon name', body: 'Bad colon body.' },
    {
      dirName: 'bad-underscore',
      name: 'generate_command',
      description: 'Bad underscore name',
      body: 'Bad underscore body.',
    },
  ]);

  try {
    const result = runCommandResult(
      ['init-library', '.', '--areas', 'workflow,agent-engineering', '--import', '--format', 'json'],
      {
        cwd: fixture.rootDir,
        rawFormat: true,
      },
    );
    assert.equal(
      result.status,
      0,
      `all-invalid import should still initialize workspace: ${result.stdout}${result.stderr}`,
    );

    const parsed = JSON.parse(result.stdout);
    const data = JSON.parse(fs.readFileSync(path.join(fixture.rootDir, 'skills.json'), 'utf8'));

    assert.equal(parsed.data.importedCount, 0);
    assert.equal(parsed.data.skippedInvalidNameCount, 2);
    assert.equal(data.skills.length, 0);
  } finally {
    fixture.cleanup();
  }
});

test('import fails outside a workspace with a bootstrap hint', () => {
  const fixture = createFlatSkillLibraryFixture([
    { name: 'flat-skill', description: 'Flat skill', body: 'Skill body.' },
  ]);

  try {
    const result = runCommandResult(['import'], { cwd: fixture.rootDir, rawFormat: true });
    const combined = `${result.stdout}${result.stderr}`;
    assert(result.status !== 0, 'import should fail outside a workspace');
    assertContains(combined, 'only works inside an initialized library workspace');
    assertContains(combined, 'init-library . --import');
  } finally {
    fixture.cleanup();
  }
});

test('import copies external skills into the current workspace', () => {
  const workspace = createWorkspaceFixture('Import Workspace');
  const external = createFlatSkillLibraryFixture([
    { name: 'external-skill', description: 'External skill', body: 'External import body.' },
  ]);

  try {
    const result = runCommandResult(['import', external.rootDir, '--format', 'json'], {
      cwd: workspace.workspaceDir,
      rawFormat: true,
    });
    assert.equal(result.status, 0, `external import should succeed: ${result.stdout}${result.stderr}`);

    const parsed = JSON.parse(result.stdout);
    const data = JSON.parse(fs.readFileSync(path.join(workspace.workspaceDir, 'skills.json'), 'utf8'));
    const imported = data.skills.find((skill) => skill.name === 'external-skill');

    assert.equal(parsed.command, 'import');
    assert.equal(parsed.data.copiedCount, 1);
    assert.equal(imported.path, 'skills/external-skill');
    assert(
      fs.existsSync(path.join(workspace.workspaceDir, 'skills', 'external-skill', 'SKILL.md')),
      'Expected copied skill files in workspace/skills',
    );
  } finally {
    external.cleanup();
    workspace.cleanup();
  }
});

test('import prefers nested skills copy and reports the flat duplicate', () => {
  const workspace = createWorkspaceFixture('Import Duplicate Workspace');
  const externalRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'duplicate-import-'));

  try {
    const flat = path.join(externalRoot, 'duplicate-skill');
    const nested = path.join(externalRoot, 'skills', 'duplicate-skill');
    fs.mkdirSync(flat, { recursive: true });
    fs.mkdirSync(nested, { recursive: true });
    fs.writeFileSync(
      path.join(flat, 'SKILL.md'),
      '---\nname: duplicate-skill\ndescription: Flat duplicate\n---\n\n# duplicate-skill\n\nFlat body\n',
    );
    fs.writeFileSync(
      path.join(nested, 'SKILL.md'),
      '---\nname: duplicate-skill\ndescription: Nested duplicate\n---\n\n# duplicate-skill\n\nNested body\n',
    );

    const result = runCommandResult(['import', externalRoot, '--format', 'json'], {
      cwd: workspace.workspaceDir,
      rawFormat: true,
    });
    assert.equal(result.status, 0, `duplicate import should succeed: ${result.stdout}${result.stderr}`);

    const parsed = JSON.parse(result.stdout);
    const importedMarkdown = fs.readFileSync(
      path.join(workspace.workspaceDir, 'skills', 'duplicate-skill', 'SKILL.md'),
      'utf8',
    );
    assert.equal(parsed.data.importedCount, 1);
    assert.equal(parsed.data.skippedDuplicateCount, 1);
    assert(
      parsed.data.skippedDuplicates.some((entry) => entry.reason.includes('Preferred nested skills/ copy')),
    );
    assertContains(importedMarkdown, 'Nested body');
  } finally {
    fs.rmSync(externalRoot, { recursive: true, force: true });
    workspace.cleanup();
  }
});

test('import --dry-run reports planned in-place imports without mutating the workspace', () => {
  const fixture = createFlatSkillLibraryFixture([
    { name: 'dry-run-skill', description: 'Dry-run skill', body: 'Dry-run import body.' },
  ]);

  try {
    runCommandResult(['init-library', '.', '--areas', 'workflow'], { cwd: fixture.rootDir });
    const before = JSON.parse(fs.readFileSync(path.join(fixture.rootDir, 'skills.json'), 'utf8'));
    const result = runCommandResult(['import', '--dry-run', '--format', 'json'], {
      cwd: fixture.rootDir,
      rawFormat: true,
    });
    assert.equal(result.status, 0, `import --dry-run should succeed: ${result.stdout}${result.stderr}`);
    const parsed = JSON.parse(result.stdout);
    const after = JSON.parse(fs.readFileSync(path.join(fixture.rootDir, 'skills.json'), 'utf8'));

    assert.equal(parsed.data.importedCount, 1);
    assert.equal(parsed.data.inPlaceCount, 1);
    assert.equal(before.skills.length, after.skills.length, 'dry-run import should not change skills.json');
  } finally {
    fixture.cleanup();
  }
});

test('import auto-classify routes custom shelf aliases and improves whyHere/branch defaults', () => {
  const fixture = createFlatSkillLibraryFixture([
    { name: 'my-resume', description: 'Resume helper', body: 'resume personal profile cv' },
    { name: 'firecrawl', description: 'Web scraping search crawling', body: 'web search scraping api cli' },
    {
      name: 'ply-akhi',
      description: 'Browser profile automation',
      body: 'chrome browser profile playwright automation',
    },
    { name: 'ha-sync-docs', description: 'Halaali docs sync', body: 'halaali deployment docs' },
  ]);

  try {
    const result = runCommandResult(
      [
        'init-library',
        '.',
        '--areas',
        'halaali,browser,app-store,mobile,workflow,agent-engineering,research,personal',
        '--import',
        '--auto-classify',
        '--format',
        'json',
      ],
      {
        cwd: fixture.rootDir,
        rawFormat: true,
      },
    );
    assert.equal(result.status, 0, `custom shelf import should succeed: ${result.stdout}${result.stderr}`);
    const parsed = JSON.parse(result.stdout);
    const data = JSON.parse(fs.readFileSync(path.join(fixture.rootDir, 'skills.json'), 'utf8'));
    const byName = Object.fromEntries(data.skills.map((skill) => [skill.name, skill]));

    assert.equal(byName['my-resume'].workArea, 'personal');
    assert.equal(byName['firecrawl'].workArea, 'research');
    assert.equal(byName['ply-akhi'].workArea, 'browser');
    assert.equal(byName['ha-sync-docs'].workArea, 'halaali');
    assert.equal(byName['ply-akhi'].branch, 'Browser / Profile');
    assert.equal(byName['ha-sync-docs'].branch, 'Halaali / Ops');
    assertContains(byName['my-resume'].whyHere, 'because it helps with');
    assertNotContains(byName['my-resume'].whyHere, 'Imported from an existing private skill library');
    assert.equal(parsed.data.distribution.personal, 1);
    assert.equal(parsed.data.distribution.research, 1);
    assert.equal(parsed.data.distribution.browser, 1);
    assert.equal(parsed.data.distribution.halaali, 1);
  } finally {
    fixture.cleanup();
  }
});

test('import summary reports workflow fallback explicitly', () => {
  const fixture = createFlatSkillLibraryFixture([
    { name: 'general-helper', description: 'General helper', body: 'generic helper body' },
  ]);

  try {
    const result = runCommandResult(
      ['init-library', '.', '--areas', 'workflow,agent-engineering', '--import', '--format', 'json'],
      {
        cwd: fixture.rootDir,
        rawFormat: true,
      },
    );
    assert.equal(result.status, 0, `fallback import should succeed: ${result.stdout}${result.stderr}`);
    const parsed = JSON.parse(result.stdout);
    const imported = parsed.data.imported.find((entry) => entry.name === 'general-helper');

    assert.equal(parsed.data.fallbackWorkflowCount, 1);
    assert.equal(parsed.data.needsCurationCount, 1);
    assert.equal(imported.workArea, 'workflow');
    assert.equal(imported.needsCuration, true);
  } finally {
    fixture.cleanup();
  }
});

test('build-docs is workspace-only', () => {
  const result = runCommandResult(['build-docs']);
  assert(result.status !== 0, 'build-docs should fail outside a workspace');
  assertContains(`${result.stdout}${result.stderr}`, 'only works inside an initialized library workspace');
});

test('build-docs --format json emits structured output in a workspace', () => {
  const fixture = createWorkspaceFixture('Workspace Build Docs Json');
  try {
    const result = runCommandResult(['build-docs', '--format', 'json'], {
      cwd: fixture.workspaceDir,
      rawFormat: true,
    });
    assert.equal(result.status, 0, `build-docs json should succeed: ${result.stdout}${result.stderr}`);
    const parsed = JSON.parse(`${result.stdout}${result.stderr}`);
    assert.equal(parsed.command, 'build-docs');
    assert.equal(parsed.status, 'ok');
    assert.equal(
      fs.realpathSync(parsed.data.readmePath),
      fs.realpathSync(path.join(fixture.workspaceDir, 'README.md')),
    );
    assert.equal(
      fs.realpathSync(parsed.data.workAreasPath),
      fs.realpathSync(path.join(fixture.workspaceDir, 'WORK_AREAS.md')),
    );
  } finally {
    fixture.cleanup();
  }
});

test('workspace mutation commands are blocked outside a workspace or maintainer repo', () => {
  const outsideDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-outside-'));
  try {
    const curateResult = runCommandResult(['curate', 'review'], { cwd: outsideDir });
    assert(curateResult.status !== 0, 'curate should fail outside a workspace');
    assertContains(
      `${curateResult.stdout}${curateResult.stderr}`,
      'only works inside a managed workspace or the maintainer repo',
    );

    const vendorResult = runCommandResult(['vendor', ROOT, '--skill', 'best-practices'], { cwd: outsideDir });
    assert(vendorResult.status !== 0, 'vendor should fail outside a workspace');
    assertContains(
      `${vendorResult.stdout}${vendorResult.stderr}`,
      'only works inside a managed workspace or the maintainer repo',
    );

    const catalogResult = runCommandResult(['catalog', 'anthropics/skills', '--skill', 'frontend-design'], {
      cwd: outsideDir,
    });
    assert(catalogResult.status !== 0, 'catalog should fail outside a workspace');
    assertContains(
      `${catalogResult.stdout}${catalogResult.stderr}`,
      'only works inside a managed workspace or the maintainer repo',
    );
  } finally {
    fs.rmSync(outsideDir, { recursive: true, force: true });
  }
});

test('workspace mode uses the active workspace library instead of the bundled catalog', () => {
  const fixture = createWorkspaceFixture();
  try {
    seedWorkspaceCatalog(fixture.workspaceDir);

    const listOutput = runArgsWithOptions(['list', '--work-area', 'frontend'], { cwd: fixture.nestedDir });
    assertContains(listOutput, 'local-skill');
    assertNotContains(listOutput, 'frontend-design');

    const searchOutput = runArgsWithOptions(['search', 'local-skill'], { cwd: fixture.nestedDir });
    assertContains(searchOutput, 'local-skill');

    const infoOutput = runArgsWithOptions(['info', 'local-skill'], { cwd: fixture.nestedDir });
    assertContains(infoOutput, 'Workspace Pack [workspace-pack]');
    assertNotContains(infoOutput, 'example/workspace-library --agent cursor');

    const collectionsOutput = runArgsWithOptions(['collections'], { cwd: fixture.nestedDir });
    assertContains(collectionsOutput, 'Workspace Pack');
    assertNotContains(collectionsOutput, 'swift-agent-skills');

    const previewOutput = runArgsWithOptions(['preview', 'local-skill'], { cwd: fixture.nestedDir });
    assertContains(previewOutput, 'workspace-local house copy');

    const missingOutput = runArgsWithOptions(['info', 'pdf'], { cwd: fixture.nestedDir });
    assertContains(missingOutput, 'not found');
  } finally {
    fixture.cleanup();
  }
});

test('workspace catalog installs recover after the workspace moves and show a clear message when unavailable', () => {
  const fixture = createWorkspaceFixture();
  const tempHome = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-home-'));
  try {
    seedWorkspaceCatalog(fixture.workspaceDir);

    const installEnv = { ...process.env, HOME: tempHome };
    const installResult = runCommandResult(['install', 'local-skill'], {
      cwd: fixture.nestedDir,
      env: installEnv,
    });
    assert.equal(
      installResult.status,
      0,
      `workspace install should succeed: ${installResult.stdout}${installResult.stderr}`,
    );

    const relocatedWorkspaceDir = path.join(fixture.parentDir, `${fixture.slug}-relocated`);
    fs.renameSync(fixture.workspaceDir, relocatedWorkspaceDir);
    const relocatedNestedDir = path.join(relocatedWorkspaceDir, 'nested', 'deeper');

    const recoveredCheck = runArgsWithOptions(['check', 'global'], {
      cwd: relocatedNestedDir,
      env: installEnv,
    });
    assertContains(recoveredCheck, 'local-skill');
    assertContains(recoveredCheck, 'up to date');

    const unavailableCheck = runArgsWithOptions(['check', 'global'], { cwd: tempHome, env: installEnv });
    assertContains(unavailableCheck, 'workspace library for this installed skill is unavailable');

    const unavailableUpdate = runArgsWithOptions(['update', 'local-skill'], {
      cwd: tempHome,
      env: installEnv,
    });
    assertContains(unavailableUpdate, 'workspace library for this installed skill is unavailable');
  } finally {
    fs.rmSync(tempHome, { recursive: true, force: true });
    fixture.cleanup();
  }
});
