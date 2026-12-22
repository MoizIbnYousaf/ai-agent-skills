import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { ROOT, assertContains, assertNotContains } from './helpers.js';

test('every relative link in the documentation points to a real file', () => {
  const documents = ['README.md', 'CONTRIBUTING.md', 'CURATION.md', 'FOR_YOUR_AGENT.md', 'WORK_AREAS.md'];
  for (const document of documents) {
    const text = fs.readFileSync(path.join(ROOT, document), 'utf8');
    for (const [, link] of text.matchAll(/\]\((\.\/[^)#]+)/g)) {
      assert(fs.existsSync(path.join(ROOT, link)), `${document} links to ${link}, which does not exist`);
    }
  }
});

test('the changelog covers the current package version', () => {
  const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assertContains(fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8'), `## [${version}]`);
});

test('authored workflow skills use the current workspace marker and review command', () => {
  const buildWorkspaceDocs = fs.readFileSync(
    path.join(ROOT, 'skills', 'build-workspace-docs', 'SKILL.md'),
    'utf8',
  );
  const auditLibraryHealth = fs.readFileSync(
    path.join(ROOT, 'skills', 'audit-library-health', 'SKILL.md'),
    'utf8',
  );

  assertContains(buildWorkspaceDocs, '.ai-agent-skills/config.json');
  assertNotContains(buildWorkspaceDocs, '.workspace.json');
  assertContains(auditLibraryHealth, 'npx ai-agent-skills curate review --format json');
  assertNotContains(auditLibraryHealth, 'curate --review');
});

test('phase 4 workflow skills ship as vendored catalog entries', () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));
  const expected = ['install-from-remote-library', 'curate-a-team-library', 'share-a-library'];

  expected.forEach((name) => {
    const entry = data.skills.find((skill) => skill.name === name);
    assert(entry, `Expected ${name} in skills.json`);
    assert.equal(entry.tier, 'house');
    assert.equal(entry.vendored, true);
    assert.equal(entry.distribution, 'bundled');

    const skillMdPath = path.join(ROOT, 'skills', name, 'SKILL.md');
    assert(fs.existsSync(skillMdPath), `Expected ${skillMdPath}`);

    const skillMd = fs.readFileSync(skillMdPath, 'utf8');
    assertContains(skillMd, `name: ${name}`);
    assertContains(skillMd, 'category: workflow');
  });
});

test('start-a-library workflow doc supports the agent-first flow', () => {
  const workflow = fs.readFileSync(path.join(ROOT, 'docs', 'workflows', 'start-a-library.md'), 'utf8');
  assertContains(workflow, 'Paste this into your agent');
  assertContains(workflow, 'Use `init-library`, `import`, `add`, `install`, `sync`, and `build-docs`.');
  assertContains(workflow, '../../FOR_YOUR_AGENT.md');
  assertContains(workflow, 'https://github.com/MoizIbnYousaf/Ai-Agent-Skills');
  assertContains(workflow, 'Do not ask me to open the repo or link you to anything else.');
});

test('9 workflow skill files ship with the package', () => {
  const expected = [
    'install-from-remote-library',
    'curate-a-team-library',
    'share-a-library',
    'browse-and-evaluate',
    'update-installed-skills',
    'build-workspace-docs',
    'review-a-skill',
    'audit-library-health',
    'migrate-skills-between-libraries',
  ];
  for (const name of expected) {
    const skillPath = path.join(ROOT, 'skills', name, 'SKILL.md');
    assert(fs.existsSync(skillPath), `Expected workflow skill file: ${skillPath}`);
  }
});

test('all vendored skill files have version frontmatter', () => {
  const skillsDir = path.join(ROOT, 'skills');
  const dirs = fs.readdirSync(skillsDir, { withFileTypes: true }).filter((d) => d.isDirectory());
  for (const dir of dirs) {
    const skillMd = path.join(skillsDir, dir.name, 'SKILL.md');
    if (!fs.existsSync(skillMd)) continue;
    const content = fs.readFileSync(skillMd, 'utf8');
    assertContains(content, 'version:', `${dir.name} should have version frontmatter`);
  }
});

test('all workflow skills are cataloged in skills.json', () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));
  const workflowSkills = [
    'browse-and-evaluate',
    'update-installed-skills',
    'build-workspace-docs',
    'review-a-skill',
    'audit-library-health',
    'migrate-skills-between-libraries',
  ];
  for (const name of workflowSkills) {
    const found = data.skills.find((s) => s.name === name);
    assert(found, `Expected ${name} to be cataloged in skills.json`);
    assert.equal(found.tier, 'house', `${name} should be a house skill`);
    assert(found.path, `${name} should have a path`);
  }
});

test('workflow skill files contain guardrail instructions', () => {
  const skillNames = [
    'browse-and-evaluate',
    'update-installed-skills',
    'build-workspace-docs',
    'review-a-skill',
    'audit-library-health',
    'migrate-skills-between-libraries',
  ];
  for (const name of skillNames) {
    const content = fs.readFileSync(path.join(ROOT, 'skills', name, 'SKILL.md'), 'utf8');
    assert(
      content.includes('--dry-run') || content.includes('dry-run'),
      `${name} should mention --dry-run as a guardrail`,
    );
    assert(
      content.includes('Guardrail') || content.includes('Invariant') || content.includes('Gotcha'),
      `${name} should have guardrails or gotchas section`,
    );
  }
});
