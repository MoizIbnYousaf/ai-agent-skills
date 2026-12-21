import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { createLibraryContext } from '../src/library/context.js';
import { buildCatalog } from '../src/tui/catalog.js';
import {
  ROOT,
  assertContains,
  assertNotContains,
  createWorkspaceFixture,
  runCommandResult,
  runModule,
  seedWorkspaceCatalog,
} from './helpers.js';

test('workspace buildCatalog exposes install state and dependency relationships for the TUI', () => {
  const fixture = createWorkspaceFixture();
  const tempHome = fs.mkdtempSync(path.join(os.tmpdir(), 'workspace-catalog-home-'));
  try {
    seedWorkspaceCatalog(fixture.workspaceDir);
    const skillsJsonPath = path.join(fixture.workspaceDir, 'skills.json');
    const data = JSON.parse(fs.readFileSync(skillsJsonPath, 'utf8'));
    data.skills.push({
      name: 'parent-link',
      description: 'Use when testing dependency rendering in the TUI.',
      category: 'development',
      workArea: 'frontend',
      branch: 'Testing',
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
      whyHere: 'This parent skill exists so the TUI can show dependency relationships.',
      vendored: true,
      installSource: '',
      tier: 'house',
      distribution: 'bundled',
      requires: ['local-skill'],
      notes: '',
      labels: [],
      path: 'skills/parent-link',
    });
    data.total = data.skills.length;
    fs.writeFileSync(skillsJsonPath, `${JSON.stringify(data, null, 2)}\n`);
    const parentDir = path.join(fixture.workspaceDir, 'skills', 'parent-link');
    fs.mkdirSync(parentDir, { recursive: true });
    fs.writeFileSync(
      path.join(parentDir, 'SKILL.md'),
      '---\nname: parent-link\ndescription: Use when testing dependency rendering in the TUI.\n---\n# parent-link',
    );
    runCommandResult(['install', 'local-skill'], {
      cwd: fixture.workspaceDir,
      env: { ...process.env, HOME: tempHome },
    });

    const previousHome = process.env.HOME;
    let catalog;
    try {
      process.env.HOME = tempHome;
      catalog = buildCatalog(createLibraryContext(fixture.workspaceDir, 'workspace'));
    } finally {
      process.env.HOME = previousHome;
    }
    const localSkill = catalog.skills.find((candidate) => candidate.name === 'local-skill');
    const parentSkill = catalog.skills.find((candidate) => candidate.name === 'parent-link');
    assert.equal(localSkill.installStateLabel, 'installed globally');
    assert(
      parentSkill.requiresTitles.includes('Local Skill'),
      'Expected TUI catalog to resolve dependency titles',
    );
    assert(
      localSkill.requiredByTitles.includes('Parent Link'),
      'Expected TUI catalog to resolve reverse dependency titles',
    );
  } finally {
    fs.rmSync(tempHome, { recursive: true, force: true });
    fixture.cleanup();
  }
});

test('viewport profile classifies small terminals correctly', () => {
  const output = runModule(`
    import * as layout from './src/tui/layout.js';
    import {formatPreviewLines} from './src/tui/text.js';
    console.log(JSON.stringify({
      micro: layout.getViewportProfile({columns: 80, rows: 24}),
      tooSmall: layout.getViewportProfile({columns: 50, rows: 16})
    }));
  `);
  const data = JSON.parse(output);
  assert.equal(data.micro.tier, 'micro');
  assert.equal(data.micro.compact, true);
  assert.equal(data.tooSmall.tooSmall, true);
});

test('atlas grid uses one shared tile height for layout math and rendering', () => {
  const output = runModule(`
    import * as layout from './src/tui/layout.js';
    import {formatPreviewLines} from './src/tui/text.js';
    const compactHeight = layout.getAtlasTileHeight('default', true);
    const skillCompactHeight = layout.getAtlasTileHeight('skills', true);
    const viewport = layout.getViewportState({
      items: Array.from({length: 12}, (_, index) => ({id: String(index)})),
      selectedIndex: 0,
      columns: 100,
      rows: 30,
      mode: 'default',
      compact: true,
      reservedRows: layout.getReservedRows('home-grid', layout.getViewportProfile({columns: 100, rows: 30}), {showInspector: false}),
    });
    console.log(JSON.stringify({compactHeight, skillCompactHeight, viewport}));
  `);
  const data = JSON.parse(output);
  assert.equal(data.compactHeight, 8);
  assert.equal(data.skillCompactHeight, 7);
  assert.equal(data.viewport.tileHeight, data.compactHeight);
  assert.equal(data.viewport.visibleRows, 2);
});

test('vendored catalog skills carry real markdown into the TUI catalog', () => {
  const catalog = buildCatalog();
  const skill = catalog.skills.find((candidate) => candidate.name === 'best-practices');
  assert(skill, 'Expected best-practices in catalog');
  assert(
    typeof skill.markdown === 'string' && skill.markdown.includes('#'),
    'Expected vendored markdown to be loaded',
  );
});

test('workspace catalogs load house-copy markdown from the workspace root', () => {
  const fixture = createWorkspaceFixture();
  try {
    seedWorkspaceCatalog(fixture.workspaceDir);
    const catalog = buildCatalog(createLibraryContext(fixture.workspaceDir, 'workspace'));
    const skill = catalog.skills.find((candidate) => candidate.name === 'local-skill');
    assert.equal(catalog.mode, 'workspace');
    assert(skill, 'Expected local-skill in workspace catalog');
    assert(
      typeof skill.markdown === 'string' && skill.markdown.includes('workspace-local house copy'),
      'Expected workspace house copy markdown to be loaded',
    );
  } finally {
    fixture.cleanup();
  }
});

test('npm pack --dry-run excludes tmp reports from the tarball', () => {
  const output = execSync('npm pack --dry-run 2>&1', { encoding: 'utf8', cwd: ROOT });
  assertNotContains(output, 'tmp/live-test-report.json');
  assertNotContains(output, 'tmp/live-quick-report.json');
  assertContains(output, 'FOR_YOUR_AGENT.md');
  assertContains(output, 'docs/workflows/start-a-library.md');
  assertNotContains(output, 'docs/library-experience-plan.md');
  assertNotContains(output, 'docs/video-transcript-gap-analysis.md');
});

test('preview formatter handles missing markdown for upstream skills', () => {
  const output = runModule(`
    import * as layout from './src/tui/layout.js';
    import {formatPreviewLines} from './src/tui/text.js';
    console.log(JSON.stringify(formatPreviewLines(null, 4)));
  `);
  const data = JSON.parse(output);
  assert(Array.isArray(data), 'Expected preview formatter to return an array');
  assert.equal(data.length, 0, 'Expected no preview lines for missing markdown');
});
