import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';

import { buildCommandOutputSchema } from '../src/commands/schema/output.js';
import { ROOT, createWorkspaceFixture, parseJsonLines, runCommandResult } from './helpers.js';

const SKILL = path.join(ROOT, 'skills', 'best-practices');

const ENVELOPES = [
  ['info', 'pdf'],
  ['preview', 'best-practices'],
  ['preview', 'pdf'],
  ['check'],
  ['doctor'],
  ['validate', SKILL],
  ['config'],
  ['version'],
  ['help'],
  ['install', 'best-practices', '--dry-run'],
];

const STREAMS = [
  ['list'],
  ['list', '--collection', 'my-picks'],
  ['search', 'pdf'],
  ['collections'],
  ['install', path.join(ROOT, 'skills'), '--list'],
];

for (const args of ENVELOPES) {
  test(`JSON from \`${describe(args)}\` matches its published schema`, () => {
    const output = JSON.parse(runJson(args));
    assertMatches(output, getVariant(args[0], 'json-envelope').schema);
  });
}

for (const args of STREAMS) {
  test(`JSON records from \`${describe(args)}\` match their published schema`, () => {
    const { records } = getVariant(args[0], 'ndjson');
    const [summary, ...items] = parseJsonLines(runJson(args));
    assert.ok(items.length > 0, 'expected at least one item');
    assertMatches(summary.data, records.summary);
    // Fields can be left out of an item on purpose, so only the ones present are checked.
    for (const item of items) assertMatches(item.data, records.item, 'item', { partial: true });
  });
}

test('a new library reports what its schema promises', () => {
  const workspace = createWorkspaceFixture('Schema Test');
  try {
    const { stdout } = runCommandResult(['init-library', 'another', '--format', 'json'], {
      cwd: workspace.parentDir,
    });
    assertMatches(JSON.parse(stdout), getVariant('init-library', 'json-envelope').schema);
  } finally {
    workspace.cleanup();
  }
});

function describe(args) {
  return args.map((arg) => (path.isAbsolute(arg) ? path.basename(arg) : arg)).join(' ');
}

function runJson(args) {
  return runCommandResult([...args, '--format', 'json']).stdout;
}

function getVariant(command, format) {
  const output = buildCommandOutputSchema(command);
  return (output.variants || [output]).find((variant) => variant.format === format);
}

/** The parts of JSON Schema that this project uses. */
function assertMatches(value, schema, at = 'output', { partial = false } = {}) {
  if (!schema.type) return;
  if (value === null) {
    assert.ok(schema.nullable, `${at} is null`);
    return;
  }
  const type = Array.isArray(value) ? 'array' : Number.isInteger(value) ? 'integer' : typeof value;
  assert.equal(type, schema.type, `${at} has the wrong type`);
  if (schema.enum) assert.ok(schema.enum.includes(value), `${at} is "${value}"`);
  if (schema.const !== undefined) assert.equal(value, schema.const, at);

  if (type === 'array') {
    value.forEach((item, index) => assertMatches(item, schema.items, `${at}[${index}]`, { partial }));
  }
  // An object described without properties is open: its keys depend on the data.
  if (type !== 'object' || Object.keys(schema.properties).length === 0) return;
  for (const key of partial ? [] : schema.required) assert.ok(key in value, `${at}.${key} is missing`);
  for (const [key, child] of Object.entries(value)) {
    assert.ok(schema.properties[key], `${at}.${key} is not in the schema`);
    assertMatches(child, schema.properties[key], `${at}.${key}`, { partial });
  }
}
