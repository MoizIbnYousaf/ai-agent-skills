import { test } from 'node:test';

import { runArgs, assertContains } from '../helpers.js';

test('source parser: owner/repo parses as github shorthand (dry-run)', () => {
  const output = runArgs(['install', 'anthropics/skills', '--dry-run']);
  assertContains(output, 'Dry Run');
  assertContains(output, 'Cloning anthropics/skills');
});

test('source parser: full github URL parses correctly (dry-run)', () => {
  const output = runArgs(['install', 'https://github.com/anthropics/skills', '--dry-run']);
  assertContains(output, 'Dry Run');
  assertContains(output, 'github.com/anthropics/skills');
});
