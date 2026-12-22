import assert from 'node:assert/strict';
import { execSync, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { ROOT, assertContains, copyValidateFixtureFiles, writeFixtureDocs } from './helpers.js';

test('validate script catches version mismatch', () => {
  // Create a temporary skills.json with wrong version
  const tmpDir = fs.mkdtempSync(path.join(ROOT, '.validate-ver-'));
  const tmpCatalog = path.join(tmpDir, 'skills.json');
  const tmpPkg = path.join(tmpDir, 'package.json');
  const tmpSkills = path.join(tmpDir, 'skills');

  try {
    copyValidateFixtureFiles(tmpDir);

    // Create minimal skills dir with one skill
    const skillDir = path.join(tmpSkills, 'test-skill');
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(
      path.join(skillDir, 'SKILL.md'),
      '---\nname: test-skill\ndescription: Test\n---\n# Test',
    );

    // Write mismatched version
    const fixtureData = {
      version: '0.0.0',
      updated: '2026-01-01T00:00:00Z',
      total: 1,
      workAreas: [{ id: 'test', title: 'Test', description: 'Test area' }],
      collections: [],
      skills: [
        {
          name: 'test-skill',
          description: 'Use when testing',
          category: 'development',
          workArea: 'test',
          branch: 'Test',
          author: 'test',
          license: 'MIT',
          source: 'test/test',
          sourceUrl: 'https://github.com/test/test',
          origin: 'authored',
          trust: 'verified',
          syncMode: 'authored',
          whyHere: 'This is a real whyHere with enough length to pass validation.',
        },
      ],
    };
    fs.writeFileSync(tmpCatalog, JSON.stringify(fixtureData, null, 2));
    writeFixtureDocs(tmpDir, fixtureData);
    fs.writeFileSync(tmpPkg, JSON.stringify({ version: '9.9.9' }));

    let output;
    try {
      output = execSync(`node scripts/validate.js`, { encoding: 'utf8', cwd: tmpDir, stdio: 'pipe' });
    } catch (e) {
      output = (e.stdout || '') + (e.stderr || '');
    }
    assertContains(output, 'does not match');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('validate script catches total mismatch', () => {
  const tmpDir = fs.mkdtempSync(path.join(ROOT, '.validate-total-'));
  const tmpSkills = path.join(tmpDir, 'skills');

  try {
    copyValidateFixtureFiles(tmpDir);

    const skillDir = path.join(tmpSkills, 'test-skill');
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(
      path.join(skillDir, 'SKILL.md'),
      '---\nname: test-skill\ndescription: Test\n---\n# Test',
    );

    const fixtureData = {
      version: '1.0.0',
      updated: '2026-01-01T00:00:00Z',
      total: 999,
      workAreas: [{ id: 'test', title: 'Test', description: 'Test area' }],
      collections: [],
      skills: [
        {
          name: 'test-skill',
          description: 'Use when testing',
          category: 'development',
          workArea: 'test',
          branch: 'Test',
          author: 'test',
          license: 'MIT',
          source: 'test/test',
          sourceUrl: 'https://github.com/test/test',
          origin: 'authored',
          trust: 'verified',
          syncMode: 'authored',
          whyHere: 'This is a real whyHere with enough length to pass validation.',
        },
      ],
    };
    fs.writeFileSync(path.join(tmpDir, 'skills.json'), JSON.stringify(fixtureData, null, 2));
    writeFixtureDocs(tmpDir, fixtureData);
    fs.writeFileSync(path.join(tmpDir, 'package.json'), JSON.stringify({ version: '1.0.0' }));

    let output;
    try {
      output = execSync(`node scripts/validate.js`, { encoding: 'utf8', cwd: tmpDir, stdio: 'pipe' });
    } catch (e) {
      output = (e.stdout || '') + (e.stderr || '');
    }
    assertContains(output, 'total');
    assertContains(output, '999');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('validate script passes on the real catalog', () => {
  try {
    const output = execSync('node scripts/validate.js', { encoding: 'utf8', cwd: ROOT, stdio: 'pipe' });
    assertContains(output, 'Validation passed');
  } catch (e) {
    const output = (e.stdout || '') + (e.stderr || '');
    assert(false, `Validate should pass on real catalog. Output: ${output.slice(0, 200)}`);
  }
});

test('validate script catches generated doc drift', () => {
  const tmpDir = fs.mkdtempSync(path.join(ROOT, '.validate-docs-'));
  const tmpSkills = path.join(tmpDir, 'skills');

  try {
    copyValidateFixtureFiles(tmpDir);
    const skillDir = path.join(tmpSkills, 'test-skill');
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(
      path.join(skillDir, 'SKILL.md'),
      '---\nname: test-skill\ndescription: Test\n---\n# Test',
    );

    const fixtureData = {
      version: '1.0.0',
      updated: '2026-01-01T00:00:00Z',
      total: 1,
      workAreas: [{ id: 'test', title: 'Test', description: 'Test area' }],
      collections: [],
      skills: [
        {
          name: 'test-skill',
          description: 'Use when testing',
          category: 'development',
          workArea: 'test',
          branch: 'Test',
          author: 'test',
          license: 'MIT',
          source: 'test/test',
          sourceUrl: 'https://github.com/test/test',
          origin: 'authored',
          trust: 'verified',
          syncMode: 'authored',
          whyHere: 'This is a real whyHere with enough length to pass validation.',
        },
      ],
    };
    fs.writeFileSync(path.join(tmpDir, 'skills.json'), JSON.stringify(fixtureData, null, 2));
    writeFixtureDocs(tmpDir, fixtureData);
    fs.writeFileSync(path.join(tmpDir, 'package.json'), JSON.stringify({ version: '1.0.0' }));
    const readmePath = path.join(tmpDir, 'README.md');
    const driftedReadme = fs
      .readFileSync(readmePath, 'utf8')
      .replace(
        '<p align="center"><sub>1 copies kept here · 0 installed from their authors</sub></p>',
        '<p align="center"><sub>999 copies kept here · 0 installed from their authors</sub></p>',
      );
    fs.writeFileSync(readmePath, driftedReadme);

    let output = '';
    let status = 0;
    try {
      output = execFileSync(process.execPath, ['scripts/validate.js'], {
        encoding: 'utf8',
        cwd: tmpDir,
        stdio: 'pipe',
      });
    } catch (e) {
      status = typeof e.status === 'number' ? e.status : 1;
      output = `${e.stdout || ''}${e.stderr || ''}`;
    }
    assert(status !== 0, 'validate should fail on README drift');
    assertContains(output, 'README.md generated sections are out of sync');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
