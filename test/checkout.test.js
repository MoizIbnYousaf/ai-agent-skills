import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, test } from 'node:test';

import { prepareSource } from '../src/sources/checkout.js';
import { createFlatSkillLibraryFixture, initGitRepo } from './helpers.js';

const fixture = createFlatSkillLibraryFixture([
  { name: 'first-skill', description: 'Use when testing the first folder.' },
  { name: 'second-skill', description: 'Use when testing the second folder.' },
  { name: 'third-skill', description: 'Use when testing the third folder.' },
]);
initGitRepo(fixture.rootDir);
after(() => fixture.cleanup());

// Git reads the fixture whenever something asks GitHub for acme/skills.
Object.assign(process.env, {
  GIT_CONFIG_COUNT: '1',
  GIT_CONFIG_KEY_0: `url.file://${fixture.rootDir}.insteadOf`,
  GIT_CONFIG_VALUE_0: 'https://github.com/acme/skills.git',
});

function prepare(folder, prefetchSubpaths) {
  const url = `https://github.com/acme/skills/tree/HEAD/${folder}`;
  const parsed = { type: 'github', url: 'https://github.com/acme/skills', owner: 'acme', repo: 'skills' };
  return prepareSource(url, {
    parsed: { ...parsed, subpath: folder },
    sparseSubpath: folder,
    prefetchSubpaths,
  });
}

test('skills from one repository share a single download', () => {
  const first = prepare('first-skill', ['second-skill']);
  assert.equal(first.usedSparse, true);
  assert(fs.existsSync(path.join(first.repoRoot, 'second-skill', 'SKILL.md')), 'prefetched with the first');
  assert(!fs.existsSync(path.join(first.repoRoot, 'third-skill')), 'not asked for yet');

  const third = prepare('third-skill');
  assert.equal(third.repoRoot, first.repoRoot);
  assert(fs.existsSync(path.join(third.rootDir, 'SKILL.md')), 'added to the same download');
});

test('a missing folder is reported by name', () => {
  assert.throws(() => prepare('missing-skill'), /Subpath "missing-skill" not found in repository/);
});
