import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  assertContains,
  assertNotContains,
  createWorkspaceFixture,
  parseJsonLines,
  run,
  runArgs,
  runCommandResult,
} from './helpers.js';

test('path traversal blocked in skill names', () => {
  // Path traversal in skill names should be rejected
  const output = run('install "..passwd"');
  assertContains(output, 'Invalid skill name');
});

test('backslash path traversal blocked', () => {
  const output = run('install ..\\..\\etc');
  assertContains(output, 'path traversal is not allowed');
});

test('subpath with .. segments is rejected in source', () => {
  const output = runArgs(['install', 'owner/repo/../../../etc/passwd', '--dry-run']);
  const combined = output.toLowerCase();
  assert(
    combined.includes('invalid') ||
      combined.includes('rejected') ||
      combined.includes('path traversal') ||
      combined.includes('error'),
    'Subpath with .. should be rejected or sanitized',
  );
});

test('skill names with shell metacharacters are rejected', () => {
  const dangerous = ['test$(whoami)', 'test`id`', 'test|cat', 'test;ls'];
  for (const name of dangerous) {
    const output = runArgs(['install', name, '--dry-run']);
    assertContains(output, 'Invalid skill name', `Shell metachar "${name}" should be rejected`);
  }
});

test('percent-encoded path segments are rejected in source inputs', () => {
  const result = runCommandResult(['install', 'owner/repo/%2e%2e/secret', '--dry-run'], { rawFormat: true });
  const combined = `${result.stdout}${result.stderr}`;
  assert(result.status !== 0, 'percent-encoded source should be rejected');
  assertContains(combined, 'percent-encoded');
});

test('embedded query params are rejected in source inputs', () => {
  const result = runCommandResult(['install', 'https://github.com/openai/skills?tab=readme', '--dry-run'], {
    rawFormat: true,
  });
  const combined = `${result.stdout}${result.stderr}`;
  assert(result.status !== 0, 'query-param source should be rejected');
  assertContains(combined, 'embedded query parameters or fragments');
});

test('control characters are rejected in freeform inputs', () => {
  const result = runCommandResult(['search', `front\u0007end`], { rawFormat: true });
  const combined = `${result.stdout}${result.stderr}`;
  assert(result.status !== 0, 'control-character query should be rejected');
  assertContains(combined, 'control characters are not allowed');
});

test('json payload validation rejects unsafe source values', () => {
  const fixture = createWorkspaceFixture();
  try {
    const result = runCommandResult(['add', '--json'], {
      cwd: fixture.workspaceDir,
      rawFormat: true,
      input: JSON.stringify({
        source: 'frontend-design?tab=readme',
        workArea: 'frontend',
        branch: 'Implementation',
        whyHere: 'This payload should be rejected before the add command runs.',
      }),
    });
    assert(result.status !== 0, 'unsafe JSON payload should be rejected');
    assertContains(result.stdout, 'embedded query parameters or fragments');
  } finally {
    fixture.cleanup();
  }
});

test('search results sanitize descriptions containing suspicious content (NDJSON)', () => {
  const output = runArgs(['search', 'best-practices', '--format', 'json']);
  const lines = parseJsonLines(output);
  const items = lines.filter((line) => line.data && line.data.kind === 'item');
  assert(items.length > 0, 'Expected at least one search result');
  for (const item of items) {
    const desc = (item.data.skill && item.data.skill.description) || '';
    assertNotContains(desc, '<system>', 'Descriptions should not contain <system> tags');
    assertNotContains(desc, 'ignore previous', 'Descriptions should not contain injection patterns');
  }
});

test('info --format json sanitizes all text fields', () => {
  const output = runArgs(['info', 'best-practices', '--format', 'json']);
  const parsed = JSON.parse(output);
  const desc = parsed.data.description || '';
  const whyHere = (parsed.data.skill && parsed.data.skill.whyHere) || parsed.data.whyHere || '';
  assertNotContains(desc, '<system>');
  assertNotContains(whyHere, '<system>');
});

test('sandboxOutputPath rejects paths that escape the allowed root', () => {
  const result = runCommandResult(['init', '../../../tmp/escape-test'], { rawFormat: true });
  const combined = `${result.stdout}${result.stderr}`;
  assert(
    result.status !== 0 || combined.includes('escapes the allowed root'),
    'init with traversal path should be rejected by sandbox',
  );
});

test('HTTP-layer percent-encoded traversal in skill name is rejected', () => {
  const result = runCommandResult(['install', '%2e%2e/%2e%2e/etc/passwd', '--dry-run'], { rawFormat: true });
  const combined = `${result.stdout}${result.stderr}`;
  assert(result.status !== 0, 'percent-encoded traversal skill name should be rejected');
  assert(
    combined.includes('percent-encoded') || combined.includes('Invalid skill name'),
    'Should mention percent-encoding or invalid name',
  );
});
