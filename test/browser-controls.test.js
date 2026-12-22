import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';

import { CLI, ROOT, createTempDir, createWorkspaceFixture, seedWorkspaceCatalog } from './helpers.js';
import { createLibraryContext } from '../src/library/context.js';
import { cleanUpAfter, copyText, runProgram } from '../src/tui/actions.js';
import { createBrowser } from '../src/tui/app.js';
import { buildCatalog } from '../src/tui/catalog.js';
import { fitHints } from '../src/tui/chrome.js';
import { toPlainReason } from '../src/tui/jobs.js';
import { MOVES, SHORTCUTS, getAllActions, getHints } from '../src/tui/keys.js';
import { createAgent } from '../vendor/tui/agent.js';
import { createTestApp } from '../vendor/tui/index.js';

const INSTALLED = { installStateLabel: 'Installed for every project', installedGlobally: true };

/** A copy of a skill that this tool installed for every project. */
const copyOf = (name, change = {}) => ({
  label: 'Every project',
  args: ['--global'],
  done: 'for every project',
  from: 'from every project',
  folder: `~/.claude/skills/${name}`,
  isManaged: true,
  isLink: false,
  source: [name],
  ...change,
});

/** The browser without a terminal or a network. `installed` are names of skills. */
function openBrowser({
  columns = 120,
  rows = 36,
  context = createLibraryContext(ROOT),
  installed = [],
  results = [],
  ...options
} = {}) {
  const calls = { cli: [], opened: [], closed: 0, signals: [] };
  const names = new Set(installed);
  const clock = { time: 0, step: 1000 };
  const services = {
    loadCatalog() {
      const catalog = buildCatalog(context);
      for (const skill of catalog.skills) {
        const none = { installStateLabel: null, installedGlobally: false, installedInProject: false };
        Object.assign(skill, names.has(skill.name) ? INSTALLED : none);
      }
      return catalog;
    },
    loadSkillFile: async (skill) => ({ markdown: `# File of ${skill.name}`, suspicious: false }),
    listRepoSkills: async () => [{ name: 'from-github', description: 'Found in the repository.' }],
    async runCli(args, { signal } = {}) {
      calls.cli.push(args);
      calls.signals.push(signal);
      if (args[0] === 'check') return { ok: true, message: '', results: [{ data: { results } }] };
      return { ok: true, results: [], message: '' };
    },
    findCopies: (name) => (names.has(name) ? [copyOf(name)] : []),
    copyText: async () => true,
    openUrl: (url) => calls.opened.push(url),
    reviewQueue: () => [],
    close: () => {
      calls.closed += 1;
    },
    ...options.services,
  };
  const now = () => (clock.time += clock.step);
  const browser = createBrowser({ title: 'Test library', now, ...options, services });
  const app = createTestApp({
    columns,
    rows,
    background: '#1e1e2e',
    mouse: { motion: true },
    view: browser.view,
    keys: browser.keys,
    onFocusChange: browser.focusChanged,
  });
  const { state } = browser;
  const screen = () => app.screen().join('\n');
  const clickOn = (label) => {
    const at = app.find(label);
    assert.ok(at, `${label} is on the screen:\n${screen()}`);
    app.click(at.x, at.y);
  };
  return {
    app,
    browser,
    state,
    calls,
    names,
    clock,
    screen,
    clickOn,
    press: (...keys) => keys.forEach((key) => app.press(key)),
    type: (text) => app.type(text),
    sees: (pattern) => assert.match(screen(), pattern),
    misses: (pattern) => assert.doesNotMatch(screen(), pattern),
    async settle() {
      await browser.settle();
      await sleep(10);
      app.settle();
    },
  };
}

/** The list with every shelf on it. */
function openList(options) {
  const opened = openBrowser(options);
  opened.press('enter', 'escape');
  while (opened.state.shelf !== 'all') opened.press('[');
  return opened;
}

function openWorkspace(t, options = {}) {
  const fixture = createWorkspaceFixture();
  t.after(() => fixture.cleanup());
  seedWorkspaceCatalog(fixture.workspaceDir);
  const context = createLibraryContext(fixture.workspaceDir, 'workspace');
  return { fixture, ...openList({ context, canEdit: true, ...options }) };
}

/** A command that ends when `answer` is called, or when it is canceled. */
function createSlowCli() {
  const slow = { calls: [], answer: null };
  slow.runCli = (args, { signal }) =>
    new Promise((resolve) => {
      slow.calls.push(args);
      slow.answer = (result = { ok: true, results: [], message: '' }) => resolve(result);
      signal.addEventListener('abort', () => resolve({ ok: false, results: [], message: 'Killed.' }));
    });
  return slow;
}

// Dialogs

test('a menu goes by arrows, page keys, first letters and numbers', () => {
  const { press, state } = openList();
  press('i');
  const at = () => state.dialog.items[state.dialog.index].label;
  press('end');
  assert.equal(at(), 'Cancel');
  press('home');
  assert.equal(at(), 'Every project');
  press('a');
  assert.equal(at(), 'Another agent');
  press('j');
  assert.equal(at(), 'Cancel');
  press('k', 'k');
  assert.equal(at(), 'This project only');
  press('3');
  assert.equal(state.dialog.note, 'Which agent is it for?');
  press('escape');
  assert.equal(state.dialog.note, 'Where should it go?');
  press('q');
  assert.equal(state.dialog, null);
});

test('the hints in a dialog can be clicked', () => {
  const { press, clickOn, state } = openList();
  press('i', '3');
  clickOn('esc back');
  assert.equal(state.dialog.note, 'Where should it go?');
  clickOn('esc cancel');
  assert.equal(state.dialog, null);
});

test('a skill goes to several agents with one command', async () => {
  const { press, clickOn, settle, calls } = openList();
  press('i', '3', 'space');
  clickOn('Codex');
  clickOn('⏎ install');
  await settle();
  assert.deepEqual(calls.cli, [['install', 'frontend-design', '--agents', 'cursor,codex']]);
});

test('one form changes several fields with one command, by keys', async (t) => {
  const { press, type, settle, calls, state } = openWorkspace(t);
  press('c');
  const { fields } = state.dialog;
  assert.deepEqual(
    fields.map(({ name }) => name),
    ['shelf', 'group', 'why', 'description', 'tags', 'labels', 'trust', 'featured', 'notes'],
  );
  press('tab', 'ctrl+a', 'ctrl+k');
  type('New group');
  press('tab', 'tab', 'tab', 'tab', 'tab', 'right');
  assert.equal(state.dialog.focus, 'trust');
  press('tab', 'space');
  assert.equal(state.dialog.values.featured, true);
  press('ctrl+s');
  await settle();
  assert.equal(calls.cli.length, 1);
  const [args] = calls.cli;
  assert.deepEqual([args[0], ...args.slice(2)].slice(0, 3), ['curate', '--branch', 'New group']);
  assert.ok(args.includes('--trust') && args.includes('--feature'));
  assert.ok(!args.includes('--why'));
});

test('the same form works with the mouse', async (t) => {
  const { clickOn, press, settle, calls, state } = openWorkspace(t);
  press('c');
  clickOn('verified');
  assert.equal(state.dialog.values.trust, 'verified');
  clickOn('○──');
  assert.equal(state.dialog.values.featured, true);
  const shelf = state.dialog.fields[0].options.at(-1);
  press('tab');
  state.dialog.focus = 'shelf';
  clickOn('▾');
  clickOn('Save');
  await settle();
  assert.ok(shelf);
  assert.ok(calls.cli[0].includes('verified') && calls.cli[0].includes('--feature'));
});

test('a form that failed to save comes back with what was typed', async (t) => {
  const runCli = async () => ({ ok: false, results: [], message: 'The file is locked.' });
  const { press, type, settle, state, sees } = openWorkspace(t, { services: { runCli } });
  press('c', 'tab');
  type(' more');
  press('ctrl+s');
  await settle();
  sees(/The file is locked/);
  press('enter');
  assert.match(state.dialog.values.group, / more$/);
});

test('a form checks what the command would refuse', async (t) => {
  const { press, type, calls, sees, state } = openWorkspace(t);
  press('c', 'tab', 'tab', 'ctrl+a', 'ctrl+k');
  type('Short');
  press('enter');
  sees(/Write at least 20 characters/);
  assert.equal(state.dialog.focus, 'why');
  assert.deepEqual(calls.cli, []);
});

test('every field of a form can be reached in the smallest window', (t) => {
  const { press, state, app } = openWorkspace(t, { columns: 40, rows: 12 });
  press('c');
  const count = state.dialog.fields.length + state.dialog.buttons.length;
  for (let step = 0; step < count; step++) {
    const field = state.dialog.fields.find(({ name }) => name === state.dialog.focus);
    if (field) assert.ok(app.find(field.label), `${field.label} is in view`);
    press('tab');
  }
  assert.equal(state.dialog.focus, 'shelf');
});

// Many at once

test('several skills are chosen by keys and installed one by one', async () => {
  const { press, sees, settle, calls, state } = openList();
  press('space', 'shift+down', 'shift+down');
  assert.equal(state.picked.size, 3);
  sees(/3 chosen .*i install.* esc clear/);
  press('i');
  sees(/Install 3 skills/);
  press('enter');
  await settle();
  assert.deepEqual(
    calls.cli.map(([command, , where]) => [command, where]),
    Array(3).fill(['install', '--global']),
  );
  assert.equal(new Set(calls.cli.map(([, name]) => name)).size, 3);
  assert.equal(state.picked.size, 0);
  sees(/Installed 3 skills for every project/);
});

test('what failed of several is named, stays chosen and can be tried again', async () => {
  let isOnline = false;
  const runCli = async (args) => {
    const ok = isOnline || args[1] !== 'webapp-testing';
    return { ok, results: [], message: ok ? '' : 'fatal: Could not resolve host: github.com' };
  };
  const { press, settle, state, sees } = openList({ services: { runCli } });
  press('space', 'shift+down', 'shift+down', 'i', 'enter');
  await settle();
  sees(/2 installed, 1 failed: webapp-testing/);
  sees(/Check your internet/);
  assert.deepEqual([...state.picked], ['webapp-testing']);
  isOnline = true;
  press('enter');
  await settle();
  sees(/Installed webapp-testing/);
});

test('space on the bookcase chooses a book and does not search', () => {
  const { press, type, state, sees } = openBrowser();
  press('space', 'right', 'space');
  assert.equal(state.picked.size, 2);
  assert.equal(state.query, '');
  sees(/2 chosen/);
  press('escape');
  assert.equal(state.picked.size, 0);
  type('web app');
  assert.equal(state.query, 'web app');
});

test('all of a set can be chosen, and let go', () => {
  const { press, state, browser } = openList();
  press('f', 'down', 'enter', 'a');
  assert.ok(browser.state.set !== 'all');
  const { size } = state.picked;
  assert.ok(size > 1);
  press('a');
  assert.equal(state.picked.size, 0);
});

// Remove and undo

test('a copy is removed after a question that names its folder, and undo puts it back', async () => {
  const { press, sees, settle, calls, names, state } = openList({ installed: ['frontend-design'] });
  press('x');
  sees(/~\/\.claude\/skills\/frontend-design/);
  press('enter');
  assert.deepEqual(calls.cli, []);
  press('x', '2');
  names.clear();
  await settle();
  sees(/Removed frontend-design from every project\. .*z undo/);
  press('z');
  await settle();
  assert.deepEqual(calls.cli, [
    ['uninstall', 'frontend-design', '--global'],
    ['install', 'frontend-design', '--global', '--no-deps'],
  ]);
  assert.equal(state.undo, null);
});

test('a copy that this tool did not install is never removed', async () => {
  const findCopies = (name) => [copyOf(name, { isManaged: false, source: null })];
  const { press, sees, settle, calls } = openList({
    installed: ['frontend-design'],
    services: { findCopies },
  });
  press('x');
  sees(/This tool did not install the copy/);
  press('enter', 'u');
  await settle();
  assert.deepEqual(calls.cli, []);
});

// What differs

const RESULTS = [
  { name: 'frontend-design', scope: 'global', status: 'warning', sourceType: 'github', detail: 'differs' },
  { name: 'webapp-testing', scope: 'global', status: 'ok', sourceType: 'github', detail: 'same' },
  { name: 'shadcn', scope: 'global', status: 'unknown', sourceType: null, detail: 'not ours' },
];
const THREE = RESULTS.map(({ name }) => name);

test('the installed skills are compared only when they are looked at, once', async () => {
  const { press, clickOn, settle, calls, state, sees } = openList({ installed: THREE, results: RESULTS });
  await settle();
  assert.deepEqual(calls.cli, []);
  clickOn('3 installed');
  await settle();
  assert.deepEqual(calls.cli, [['check']]);
  assert.deepEqual(
    [...state.updates],
    [
      ['frontend-design', 'changed'],
      ['webapp-testing', 'current'],
      ['shadcn', 'unknown'],
    ],
  );
  sees(/1 skill differs from the source\. .*U update all/);
  press('[', ']');
  await sleep(350);
  assert.equal(calls.cli.length, 1);
  press('U');
  await settle();
  assert.deepEqual(calls.cli[1], ['sync', 'frontend-design', '--global']);
  assert.equal(state.updates.get('frontend-design'), 'current');
});

test('offline, the comparison says so and claims nothing', async () => {
  const results = [
    {
      name: 'frontend-design',
      scope: 'global',
      status: 'unknown',
      sourceType: 'github',
      detail: 'could not compare: fatal: unable to access: Could not resolve host: github.com',
    },
  ];
  const { press, settle, state, sees } = openList({ installed: ['frontend-design'], results });
  press('=');
  await settle();
  sees(/Could not compare\. Its source could not be reached/);
  assert.equal(state.updates.size, 0);
});

test('keys still work while the comparison runs, and it can be stopped', async () => {
  const slow = createSlowCli();
  const { press, settle, state, sees, clickOn } = openList({
    installed: THREE,
    services: { runCli: slow.runCli },
  });
  press('=');
  sees(/Comparing/);
  press('down');
  assert.equal(state.selected, 1);
  clickOn('cancel');
  await settle();
  assert.equal(state.check, null);
  assert.equal(state.updates.size, 0);
});

// Jobs

test('a job shows its time and the queue, and the hints stay', async () => {
  const slow = createSlowCli();
  const { press, sees, state, app, settle } = openList({ services: { runCli: slow.runCli } });
  press('i', 'enter');
  await sleep(5);
  press('down', 'i', 'enter');
  app.settle();
  sees(/Installing frontend-design… · \d+s · 1 waiting .*cancel .*More/);
  assert.equal(state.queued, 1);
  slow.answer();
  await sleep(5);
  slow.answer();
  await settle();
  assert.equal(state.job, null);
  assert.equal(slow.calls.length, 2);
});

test('a job is canceled by a key, and can be tried again', async () => {
  const slow = createSlowCli();
  const { press, sees, settle, state } = openList({ services: { runCli: slow.runCli } });
  press('i', 'enter');
  await sleep(5);
  press('ctrl+x');
  await settle();
  sees(/Canceled: Installing frontend-design/);
  assert.equal(state.dialog, null);
});

test('of several, what was canceled is named and can be tried again', async () => {
  const slow = createSlowCli();
  const { press, sees, settle, state, browser } = openList({ services: { runCli: slow.runCli } });
  press('space', 'shift+down', 'shift+down', 'i', 'enter');
  const [first, ...rest] = state.picked;
  await sleep(5);
  slow.answer();
  await sleep(5);
  press('ctrl+x');
  await settle();
  sees(/1 installed, then canceled\. Not done:/);
  assert.deepEqual([...state.picked], rest);
  assert.equal(slow.calls.length, 2);
  press('r');
  await sleep(5);
  slow.answer();
  await sleep(5);
  slow.answer();
  await settle();
  assert.deepEqual(
    slow.calls.map(([, name]) => name),
    [first, rest[0], ...rest],
  );
  assert.equal(state.picked.size, 0);
  assert.equal(browser.finished.length, 2);
});

test('many at once show how far they are', async () => {
  const slow = createSlowCli();
  const { press, sees, settle, app } = openList({ services: { runCli: slow.runCli } });
  press('space', 'shift+down', 'i', 'enter');
  await sleep(5);
  slow.answer();
  await sleep(5);
  app.settle();
  sees(/█.*░.* Installing 2 skills… · 1 of 2/);
  slow.answer();
  await settle();
  sees(/Installed 2 skills/);
});

test('leaving while something runs asks first', async () => {
  const slow = createSlowCli();
  const { press, sees, state, calls, settle } = openList({ services: { runCli: slow.runCli } });
  press('i', 'enter');
  await sleep(5);
  press('q');
  sees(/Leave now\?/);
  press('enter');
  assert.equal(calls.closed, 0);
  press('q', '3');
  assert.equal(calls.closed, 1);
  await settle();
  assert.equal(state.job, null);
});

test('errors from git come in plain words', () => {
  const offline = 'fatal: unable to access x: Could not resolve host: github.com';
  assert.match(toPlainReason(offline), /internet/);
  assert.equal(toPlainReason('The name is taken.'), 'The name is taken.');
});

test('stopping a program stops what it started too', async () => {
  const controller = new AbortController();
  const child = "const { spawn } = require('child_process');";
  const script = `${child} const c = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 20000)']); console.log(c.pid); setTimeout(() => {}, 20000)`;
  const run = runProgram(process.execPath, ['-e', script], { signal: controller.signal });
  await sleep(700);
  controller.abort();
  const { ok, stdout } = await run;
  assert.equal(ok, false);
  await sleep(100);
  assert.throws(() => process.kill(Number(stdout.trim()), 0), { code: 'ESRCH' });
});

test('a stopped copy leaves the skill that was there', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-skills-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const name of ['.one.new-77', '.two.old-77', '.other.new-78']) fs.mkdirSync(path.join(root, name));
  cleanUpAfter(77, [root]);
  assert.deepEqual(fs.readdirSync(root).toSorted(), ['.other.new-78', 'two']);
});

test('nothing offers to update or remove a copy that this tool did not install', () => {
  const findCopies = (name) => [copyOf(name, { isManaged: false })];
  const { press, sees, misses, state } = openList({
    installed: ['frontend-design'],
    services: { findCopies },
  });
  sees(/i install elsewhere/);
  misses(/u update|x remove/);
  press('.');
  assert.equal(state.dialog.title, 'frontend-design');
  misses(/Update it|Remove the installed copy/);
});

test('update all stays in the footer of the installed skills while something differs', async () => {
  const results = [
    { scope: 'global', name: 'frontend-design', status: 'warning', detail: '', sourceType: 'github' },
  ];
  for (const columns of [60, 80, 120]) {
    const { press, settle, state, sees, app } = openBrowser({
      columns,
      installed: ['frontend-design'],
      results,
    });
    press('enter', 'escape', '=');
    await settle();
    assert.equal(state.updates.get('frontend-design'), 'changed');
    state.status = null;
    app.resize(columns, 30);
    sees(/U update all/);
    sees(/⋯ More/);
  }
});

// Menus and hints

test('a skill has one menu, by a right click, a key and the footer', () => {
  const { press, app, state, sees, clickOn, calls } = openList({ installed: ['frontend-design'] });
  press('.');
  assert.equal(state.dialog.title, 'frontend-design');
  sees(/Update it/);
  sees(/Install elsewhere/);
  press('escape');
  const rightClick = (text) => {
    const at = app.find(text);
    app.input(`\x1b[<2;${at.x + 1};${at.y + 1}M`);
  };
  rightClick('Why it is here');
  assert.equal(state.dialog.title, 'frontend-design');
  press('escape');
  rightClick('Test library');
  assert.equal(state.dialog.title, 'Everything you can do here');
  press('escape');
  clickOn('⋯');
  assert.equal(state.dialog.title, 'Everything you can do here');
  assert.deepEqual(calls.cli, []);
});

test('in the smallest window a menu keeps its words and loses its notes', () => {
  const { press, sees, misses } = openList({ columns: 40, rows: 12, canEdit: true });
  press('.');
  sees(/Copy the install command/);
  misses(/To insta/);
  press('escape', 'c');
  sees(/esc cancel/);
});

test('every action has a place to click at every size', () => {
  const contexts = [
    { set: {}, hasSets: true, canEdit: true, query: '', picked: 0, escape: 'quit' },
    { set: {}, hasSets: true, canEdit: true, query: 'pdf', picked: 2, escape: 'clear' },
  ].map((context) => ({
    ...context,
    skill: { sourceUrl: 'x', installStateLabel: 'yes' },
    hasInstalled: true,
    changed: 1,
    canUndo: true,
    canRetry: true,
    canCancel: true,
  }));
  const { state } = openBrowser({ canEdit: true });
  assert.ok(state);
  for (const scope of ['home', 'search', 'list', 'skill']) {
    for (const context of contexts) {
      const inMore = getAllActions(scope, context).map(({ action }) => action);
      const active = SHORTCUTS.filter(
        ({ scopes, when }) => scopes.includes(scope) && (!when || when(context)),
      );
      for (const { action } of active) assert.ok(MOVES.has(action) || inMore.includes(action), action);
      for (const columns of [36, 56, 76]) {
        const more = { action: 'more', label: 'More', keys: [{ key: '⋯', action: 'more' }] };
        const shown = fitHints([...getHints(scope, context), more], columns);
        assert.ok(
          shown.some(({ action }) => action === 'more'),
          `${scope} at ${columns}`,
        );
      }
    }
  }
});

test('every action exists', () => {
  const { browser } = openBrowser();
  for (const { action, pair } of SHORTCUTS) {
    assert.equal(typeof browser.actions[action], 'function', action);
    if (pair) assert.equal(typeof browser.actions[pair], 'function', pair);
  }
});

test('hints say what the keys do now', () => {
  const { press, sees, type } = openBrowser({ installed: ['frontend-design'], columns: 160 });
  sees(/esc quit/);
  type('frontend-design');
  sees(/esc clear/);
  press('enter');
  sees(/install elsewhere/);
  sees(/esc back/);
});

test('the two arrows of a hint are two places to click', () => {
  const { app, state } = openBrowser({ columns: 160 });
  const at = app.find('← →');
  const first = state.book;
  app.click(at.x + 2, at.y);
  assert.notEqual(state.book, first);
  const second = state.book;
  app.click(at.x, at.y);
  assert.notEqual(state.book, second);
});

test('help scrolls in a small window, and explains the mouse', () => {
  const { press, sees, state, app } = openList({ columns: 80, rows: 18 });
  press('?', 'end');
  sees(/Select text to copy/);
  app.wheel(10, 8, 'up');
  assert.ok(state.help.offset < state.help.last);
  press('x');
  assert.equal(state.help, null);
});

// Copy, focus and numbers

test('it says copied only when that is certain, and else shows the command', async () => {
  const { press, sees, misses, settle } = openList({ services: { copyText: async () => false } });
  press('y');
  await settle();
  misses(/Copied/);
  sees(/npx ai-agent-skills install frontend-design/);
});

test('over SSH the clipboard of this machine is left alone', async (t) => {
  const before = process.env.SSH_CONNECTION;
  process.env.SSH_CONNECTION = 'test';
  t.after(() => {
    if (before === undefined) delete process.env.SSH_CONNECTION;
    else process.env.SSH_CONNECTION = before;
  });
  assert.equal(await copyText('x'), false);
});

test('back in the window, the library is read again only when something changed', async () => {
  let stamp = 'one';
  const opened = openList({ services: { installedStamp: () => stamp } });
  const { app, names, sees, misses, press, state } = opened;
  names.add('frontend-design');
  const visit = async () => {
    app.input('\x1b[O');
    app.input('\x1b[I');
    await sleep(200);
    app.settle();
  };
  await visit();
  misses(/1 installed/);
  stamp = 'two';
  press('i');
  await visit();
  assert.ok(state.dialog);
  misses(/1 installed/);
  press('escape');
  await visit();
  sees(/1 installed/);
});

test('the numbers of the library lead to its skills', () => {
  const { clickOn, press, sees, state, browser } = openList();
  clickOn(' skills');
  sees(/The library in numbers/);
  const [first] = state.dialog.items;
  const count = Number(first.note);
  press('enter');
  assert.equal(state.dialog, null);
  assert.equal(browser.shown().length, count);
  press('#', 'tab');
  assert.equal(state.dialog.tab, 1);
  const source = state.dialog.items[0];
  press('enter');
  assert.ok(browser.shown().length >= Number(source.note));
});

// Agents

/** What the agent server of tui does with a step, without its socket. */
function openForAgent(options) {
  const opened = openBrowser(options);
  const agent = createAgent(opened.app, { allow: opened.browser.mayAgent });
  const act = (action, ...args) => agent.act({ steps: [{ ref: '', action, args }] });
  return { ...opened, agent, act };
}

test('an agent can look around', () => {
  const { act, agent, state } = openForAgent();
  assert.equal(act('type', 'webapp').ok, true);
  assert.equal(state.query, 'webapp');
  assert.equal(act('press', 'enter').ok, true);
  assert.equal(state.mode, 'skill');
  assert.match(agent.snapshot().screen.join('\n'), /webapp-testing/);
  assert.equal(act('press', 'down').ok, true);
  assert.equal(act('press', 'escape').ok, true);
  assert.equal(state.mode, 'list');
});

test('an agent can start nothing that installs, removes, updates, edits, opens or quits', () => {
  const looks = new Set(
    'left right up down toList pageUp pageDown first last open search nextShelf previousShelf back help'.split(
      ' ',
    ),
  );
  const modes = {
    home: () => {},
    search: ({ press }) => press('enter', 'escape', '/'),
    list: ({ press }) => press('enter', 'escape'),
    skill: ({ press }) => press('enter', 'escape', 'enter'),
  };
  const refused = new Set();
  for (const [mode, enter] of Object.entries(modes)) {
    const keys = new Set(SHORTCUTS.filter(({ scopes }) => scopes.includes(mode)).flatMap(({ keys }) => keys));
    for (const key of [...keys, 'ctrl+c', 'q']) {
      const opened = openForAgent({ canEdit: true, installed: ['frontend-design'] });
      enter(opened);
      assert.equal(opened.state.mode, mode);
      const { state, calls, act } = opened;
      const shortcut = key === ' ' ? 'space' : key;
      const { ok, error } = act('press', shortcut);
      const context = `${mode} ${shortcut}`;
      assert.equal(state.dialog, null, context);
      assert.deepEqual([calls.cli, calls.opened, calls.closed, state.picked.size], [[], [], 0, 0], context);
      if (!ok) {
        assert.match(error, /refused/, context);
        refused.add(shortcut);
      }
      const { action } =
        SHORTCUTS.find(({ scopes, keys: own }) => scopes.includes(mode) && own.includes(key)) || {};
      if (!looks.has(action)) assert.equal(ok, false, context);
    }
  }
  for (const key of ['i', 'x', 'u', 'U', 'c', 'o', ':', 'q', 'ctrl+c', 'space'])
    assert.ok(refused.has(key), key);
});

test('an agent cannot answer a question, or do two things in one step', () => {
  const { act, press, state, calls } = openForAgent({ installed: ['frontend-design'] });
  press('enter', 'escape', 'i');
  assert.ok(state.dialog);
  for (const key of ['enter', '1', 'down', 'escape', 'tab', 'space'])
    assert.equal(act('press', key).ok, false);
  assert.equal(act('type', '1').ok, false);
  assert.ok(state.dialog);
  press('escape');
  assert.equal(act('press', 'down', 'i').ok, false);
  assert.equal(act('type', 'i').ok, false);
  assert.equal(state.dialog, null);
  assert.deepEqual(calls.cli, []);
});

test('an agent cannot reach a button by its name', () => {
  const { agent, press, state, calls } = openForAgent({ installed: ['frontend-design'] });
  press('enter', 'escape', 'i');
  const { components } = agent.snapshot();
  assert.ok(components.length > 0);
  for (const { ref, actions } of components) {
    for (const action of [...actions, 'focus', 'press', 'type']) {
      assert.equal(agent.act({ steps: [{ ref, action, args: ['enter'] }] }).ok, false, `${ref} ${action}`);
    }
  }
  assert.ok(state.dialog);
  assert.deepEqual(calls.cli, []);
});

test('mcp prints nothing but the protocol, and needs a browser that was opened for it', (t) => {
  const dir = createTempDir(t);
  const ask = (id, method, params) => JSON.stringify({ jsonrpc: '2.0', id, method, params });
  const client = {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'test', version: '1' },
  };
  const { stdout } = spawnSync(process.execPath, [CLI, 'mcp'], {
    cwd: dir,
    env: { ...process.env, HOME: dir, TMPDIR: dir },
    input: `${ask(1, 'initialize', client)}\n${ask(2, 'tools/call', { name: 'snapshot', arguments: {} })}\n`,
    encoding: 'utf8',
    timeout: 20000,
  });
  const answers = stdout
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
  assert.deepEqual(answers.map(({ id }) => id).sort(), [1, 2]);
  assert.equal(answers.find(({ id }) => id === 2).result.isError, true);
});

test('the program ends when the browser closes, also when an agent may look', async (t) => {
  const home = createTempDir(t);
  // Pipes that say they are a terminal, so that the program starts the way it does for a person.
  const start = `
    for (const stream of [process.stdin, process.stdout]) stream.isTTY = true;
    Object.assign(process.stdout, { columns: 100, rows: 30 });
    process.stdin.setRawMode = () => process.stdin;
    const { launchTui } = await import(${JSON.stringify(path.join(ROOT, 'src/tui/index.js'))});
    await launchTui({ agentAccess: process.env.AGENT_ACCESS === 'yes' });
    // A terminal lets go by itself, and a pipe does not.
    process.stdin.destroy();
  `;
  const quit = async (agentAccess) => {
    const child = spawn(process.execPath, ['--input-type=module', '-e', start], {
      env: { ...process.env, HOME: home, AGENT_ACCESS: agentAccess },
    });
    let warnings = '';
    child.stderr.on('data', (chunk) => (warnings += chunk));
    const ended = once(child, 'exit');
    const late = setTimeout(() => child.kill('SIGKILL'), 10_000);
    let screen = '';
    for await (const chunk of child.stdout) {
      // The first picture is there, so the keys are being read.
      if (!screen) setTimeout(() => child.stdin.write('\x03'), 200);
      screen += chunk;
    }
    const [code, signal] = await ended;
    clearTimeout(late);
    assert.ok(screen, 'something was drawn');
    return { code, signal, warnings };
  };
  assert.deepEqual(await Promise.all([quit('no'), quit('yes')]), [
    { code: 0, signal: null, warnings: '' },
    { code: 0, signal: null, warnings: '' },
  ]);
});
