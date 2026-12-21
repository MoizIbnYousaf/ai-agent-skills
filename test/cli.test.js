import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { ROOT, assertContains, parseJsonLines, run, runArgs, runCommandResult } from './helpers.js';

test('help command works', () => {
  const output = run('help');
  assertContains(output, 'AI Agent Skills');
  assertContains(output, 'install');
  assertContains(output, 'uninstall');
  assertContains(output, 'collections');
  assertContains(output, 'preview');
});

test('package exposes only the ai-agent-skills binary', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.equal(Object.keys(pkg.bin).length, 1);
  assert(pkg.bin['ai-agent-skills'], 'Expected ai-agent-skills binary to exist');
  assert(!pkg.bin.skills, 'skills binary alias should be removed');
});

test('package uses a positive files allowlist', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert(Array.isArray(pkg.files), 'Expected package.json to declare files');
  for (const entry of ['bin/', 'src/', 'skills/', 'skills.json']) {
    assert(pkg.files.includes(entry), `Expected ${entry} in the package`);
  }
});

test('list command works', () => {
  const output = run('list');
  assertContains(output, 'Curated Library');
  assertContains(output, 'FRONTEND');
  assertContains(output, 'Browse by shelf first.');
});

test('list --format json supports field masks and pagination', () => {
  const output = runArgs([
    'list',
    '--format',
    'json',
    '--fields',
    'name,tier',
    '--limit',
    '2',
    '--offset',
    '1',
  ]);
  const records = parseJsonLines(output);
  const summary = records[0];
  const items = records.slice(1);

  assert.equal(summary.command, 'list');
  assert.equal(summary.data.kind, 'summary');
  assert.equal(summary.data.limit, 2);
  assert.equal(summary.data.offset, 1);
  assert.equal(summary.data.returned, 2);
  assert.equal(summary.data.fields.join(','), 'name,tier');
  assert.equal(items.length, 2);
  for (const item of items) {
    assert.equal(Object.keys(item.data.skill).sort().join(','), 'name,tier');
  }
});

test('no-arg command falls back to help outside a TTY', () => {
  const output = runArgs([]);
  assertContains(output, 'AI Agent Skills');
  assertContains(output, 'browse');
});

test('browse command shows tty guidance outside a TTY', () => {
  const output = runArgs(['browse']);
  assertContains(output, 'requires a TTY terminal');
});

test('help output shows scope-based targets and legacy agent support', () => {
  const output = run('help');
  assertContains(output, '-p, --project');
  assertContains(output, '.agents/skills/');
  assertContains(output, 'Legacy agents');
  assertContains(output, '--agent');
  assertContains(output, '--collection');
  assertContains(output, 'Direct repo install (default global targets)');
  assertContains(output, 'agent with shell access');
  assertContains(output, '--area, --branch, and --why');
  assertContains(output, 'npx ai-agent-skills swift');
  assertContains(output, 'swift-agent-skills');
});

test('invalid skill name rejected', () => {
  const output = run('install "test;echo hacked"');
  assertContains(output, 'Invalid skill name');
});

test('config command works', () => {
  const output = run('config');
  assertContains(output, 'Configuration');
  assertContains(output, 'defaultAgent');
});

test('config defaults to JSON in non-TTY mode when no explicit format is passed', () => {
  const result = runCommandResult(['config'], { rawFormat: true });
  assert.equal(result.status, 0, `config should succeed: ${result.stdout}${result.stderr}`);
  const parsed = JSON.parse(`${result.stdout}${result.stderr}`);
  assert.equal(parsed.command, 'config');
  assert.equal(parsed.status, 'ok');
  assert(parsed.data.path.includes('.agent-skills.json'), 'Expected config path in JSON payload');
  assert(parsed.data.config.defaultAgent, 'Expected defaultAgent in config JSON payload');
});

test('doctor command works', () => {
  const output = run('doctor --agent project');
  assertContains(output, 'AI Agent Skills Doctor');
  assertContains(output, 'Bundled library');
  assertContains(output, 'project target');
});

test('doctor --format json emits structured checks', () => {
  const output = runArgs(['doctor', '--agent', 'project', '--format', 'json']);
  const parsed = JSON.parse(output);
  assert.equal(parsed.command, 'doctor');
  assert.equal(parsed.status, 'ok');
  assert(Array.isArray(parsed.data.checks), 'Expected doctor checks array');
  assert(
    parsed.data.checks.some((check) => check.name === 'Bundled library'),
    'Expected bundled library check',
  );
  assert(
    parsed.data.checks.some((check) => check.name === 'project target'),
    'Expected project target check',
  );
  assert(typeof parsed.data.summary.passed === 'number', 'Expected passed summary count');
});

test('validate command works on a bundled skill', () => {
  const output = runArgs(['validate', 'skills/best-practices']);
  assertContains(output, 'Validate Skill');
  assertContains(output, 'PASS');
  assertContains(output, 'Name:');
  assertContains(output, 'best-practices');
});

test('validate --format json emits structured validation results', () => {
  const output = runArgs(['validate', 'skills/best-practices', '--format', 'json']);
  const parsed = JSON.parse(output);
  assert.equal(parsed.command, 'validate');
  assert.equal(parsed.status, 'ok');
  assert.equal(parsed.data.ok, true);
  assert.equal(parsed.data.summary.name, 'best-practices');
  assert(Array.isArray(parsed.data.warnings), 'Expected warnings array');
});

test('unknown command shows error', () => {
  const output = run('notacommand');
  assertContains(output, 'Unknown command');
});

test('help shows scope-based targets, not full agent list', () => {
  const output = run('help');
  assertContains(output, '--project');
  assertContains(output, '--global');
  assertContains(output, '.agents/skills/');
  assertContains(output, '.claude/skills/');
});

test('help mentions legacy agent support', () => {
  const output = run('help');
  assertContains(output, 'Legacy');
  assertContains(output, '--agent');
  assertContains(output, 'agent with shell access');
});

test('help examples use -p and -g flags', () => {
  const output = run('help');
  assertContains(output, '-p');
  assertContains(output, '-g');
});

test('help --json emits CLI schema from the runtime command registry', () => {
  const output = runArgs(['help', '--json']);
  const parsed = JSON.parse(output);

  assert.equal(parsed.command, 'help');
  assert.equal(parsed.status, 'ok');
  assert.equal(parsed.data.defaults.nonTtyOutput, 'json');
  assert(Array.isArray(parsed.data.sharedEnums.workArea), 'Expected shared workArea enum');
  assert(parsed.data.sharedEnums.tier.includes('house'), 'Expected tier enum to include house');
  assert(Array.isArray(parsed.data.commands), 'Expected commands array in help schema');
  assert(
    parsed.data.commands.some((command) => command.name === 'install'),
    'Expected install command in help schema',
  );
  const install = parsed.data.commands.find((command) => command.name === 'install');
  assert(
    install.flags.some((flag) => flag.name === 'collection'),
    'Expected install schema to expose collection flag',
  );
  assert(install.outputSchema, 'Expected install schema to expose outputSchema');
  assert(Array.isArray(install.outputSchema.variants), 'Expected install output schema variants');
  const list = parsed.data.commands.find((command) => command.name === 'list');
  assert(
    list.flags.some((flag) => flag.name === 'fields'),
    'Expected list schema to expose fields flag',
  );
  assert.equal(list.outputSchema.format, 'ndjson');
  assert(list.outputSchema.records.summary.properties.limit, 'Expected paginated summary schema');
  const add = parsed.data.commands.find((command) => command.name === 'add');
  assert(add.inputSchema && add.inputSchema.stdin, 'Expected add schema to expose stdin JSON schema');
  assert(add.inputSchema.stdin.properties.whyHere, 'Expected add stdin schema to include whyHere');
  assert.equal(add.inputSchema.stdin.properties.workArea.type, 'string');
  assert(
    parsed.data.commands.some((command) => command.name === 'import'),
    'Expected import command in help schema',
  );
  const importCommand = parsed.data.commands.find((command) => command.name === 'import');
  const importDataSchema = importCommand.outputSchema.schema.properties.data;
  assert(
    importDataSchema.properties.skippedInvalidNames,
    'Expected import output schema to expose skippedInvalidNames',
  );
  assert(
    importDataSchema.properties.skippedDuplicates,
    'Expected import output schema to expose skippedDuplicates',
  );
  assert(importDataSchema.properties.distribution, 'Expected import output schema to expose distribution');
});

test('help <command> --json emits per-command schema', () => {
  const output = runArgs(['help', 'install', '--json']);
  const parsed = JSON.parse(output);

  assert.equal(parsed.command, 'help');
  assert.equal(parsed.status, 'ok');
  assert.equal(parsed.data.commands.length, 1, 'Expected a single command schema');
  assert.equal(parsed.data.commands[0].name, 'install');
  assert(
    parsed.data.commands[0].flags.some((flag) => flag.name === 'format'),
    'Expected install schema to expose format flag',
  );
  assert(
    parsed.data.commands[0].outputSchema.variants.some((variant) => variant.format === 'ndjson'),
    'Expected install schema to describe NDJSON output',
  );
});

test('describe is an alias for help <command> --json', () => {
  const output = runArgs(['describe', 'search']);
  const parsed = JSON.parse(output);

  assert.equal(parsed.command, 'help');
  assert.equal(parsed.status, 'ok');
  assert.equal(parsed.data.commands.length, 1, 'Expected describe to emit one command schema');
  assert.equal(parsed.data.commands[0].name, 'search');
  assert.equal(parsed.data.commands[0].outputSchema.format, 'ndjson');
  assert(
    parsed.data.commands[0].outputSchema.records.item.properties.skill,
    'Expected describe to expose streamed item schema',
  );
});

test('help exposes stdin schemas for uninstall and init-library', () => {
  const output = runArgs(['help', '--json']);
  const parsed = JSON.parse(output);
  const uninstall = parsed.data.commands.find((command) => command.name === 'uninstall');
  const initLibrary = parsed.data.commands.find((command) => command.name === 'init-library');

  assert(uninstall.inputSchema.stdin, 'Expected uninstall stdin schema');
  assert.equal(uninstall.inputSchema.stdin.required.join(','), 'name');
  assert(uninstall.inputSchema.stdin.properties.dryRun, 'Expected uninstall stdin dryRun support');
  assert(initLibrary.inputSchema.stdin, 'Expected init-library stdin schema');
  assert(initLibrary.inputSchema.stdin.properties.workAreas.items.oneOf, 'Expected nested workAreas schema');
  assert(initLibrary.inputSchema.stdin.properties.import, 'Expected init-library stdin import support');
  assert(
    initLibrary.inputSchema.stdin.properties.autoClassify,
    'Expected init-library stdin autoClassify support',
  );
  assert(initLibrary.outputSchema.variants, 'Expected init-library to describe output variants');
  const importCommand = parsed.data.commands.find((command) => command.name === 'import');
  assert(importCommand.outputSchema, 'Expected import command to describe output');
});

test('version --format json emits structured version payload', () => {
  const output = runArgs(['version', '--format', 'json']);
  const parsed = JSON.parse(output);
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

  assert.equal(parsed.command, 'version');
  assert.equal(parsed.status, 'ok');
  assert.equal(parsed.data.version, pkg.version);
});
