import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';

import { createLibraryContext } from '../src/library/context.js';
import { createBrowser } from '../src/tui/app.js';
import { buildCatalog } from '../src/tui/catalog.js';
import { explainMatch, matchedLetters, searchSkills } from '../src/tui/search.js';
import { listSkillFiles, loadSkillFile, prepareSkillFile } from '../src/tui/skill-file.js';
import { pickTheme } from '../src/tui/theme.js';
import { renderCode, stackTables } from '../src/tui/views/markdown.js';
import { drawSkillList } from '../src/tui/views/skill-list.js';
import { createTestApp } from '../vendor/tui/index.js';
import { ROOT } from './helpers.js';

const FILES = ['SKILL.md', 'LICENSE.txt', 'references/api.md', 'scripts/run.py'];
const LONG = Array.from({ length: 80 }, (_, index) => `Line ${index}.`).join('\n\n');

const readCatalog = () => {
  const catalog = buildCatalog(createLibraryContext(ROOT));
  // What is installed on the computer that runs the tests must not change them.
  for (const skill of catalog.skills) skill.installStateLabel = null;
  return catalog;
};
const catalog = readCatalog();
const findSkill = (name) => catalog.skills.find((skill) => skill.name === name);

/** The browser with no terminal and no network, with the ways the mouse reports itself. */
function openBrowser({ columns = 120, rows = 36, services, motion = false, change = () => {} } = {}) {
  const calls = { cli: [], opened: [], loaded: [] };
  let time = 0;
  const browser = createBrowser({
    title: 'Test library',
    motion,
    now: () => (time += 1000),
    services: {
      loadCatalog() {
        const fresh = readCatalog();
        change(fresh);
        return fresh;
      },
      async loadSkillFile(skill, file = 'SKILL.md') {
        calls.loaded.push(`${skill.name}/${file}`);
        return { markdown: `# ${file} of ${skill.name}\n\n${LONG}`, suspicious: file.endsWith('.py') };
      },
      listSkillFiles: async () => FILES,
      listRepoSkills: async () => [],
      runCli: async (args) => {
        calls.cli.push(args);
        return { ok: true, results: [], message: '' };
      },
      openUrl: (url) => calls.opened.push(url),
      reviewQueue: () => [],
      close() {},
      ...services,
    },
  });
  const app = createTestApp({
    columns,
    rows,
    background: '#1e1e2e',
    mouse: { motion: true },
    view: browser.view,
    keys: browser.keys,
  });
  const report = (button, { x, y }, end = 'M') => app.input(`\u001b[<${button};${x + 1};${y + 1}${end}`);
  const screen = () => app.screen().join('\n');
  const place = (text) => {
    const found = app.find(text);
    assert.ok(found, `"${text}" is not on the screen:\n${screen()}`);
    return found;
  };
  return {
    app,
    browser,
    calls,
    state: browser.state,
    screen,
    place,
    press: (...keys) => keys.forEach((key) => app.press(key)),
    click: (text) => app.click(place(text).x, place(text).y),
    hover: (at) => report(35, at),
    drag(from, to) {
      report(0, from);
      report(32, to);
      report(0, to, 'm');
    },
    sees: (pattern) => assert.match(screen(), pattern),
    misses: (pattern) => assert.doesNotMatch(screen(), pattern),
    async settle() {
      await browser.settle();
      await sleep(10);
      app.settle();
    },
  };
}

/** A skill that is open, found by its whole name. */
async function openSkill(name, options) {
  const opened = openBrowser(options);
  opened.app.type(name);
  opened.press('enter');
  await opened.settle();
  assert.equal(opened.state.mode, 'skill');
  return opened;
}

/** The list next to a skill, with every shelf on it. */
function openWholeList(options) {
  const opened = openBrowser(options);
  opened.press('enter', 'escape');
  while (opened.state.shelf !== 'all') opened.press('[');
  return opened;
}

// Search

const isBy = (author) => (skill) => skill.sourceTitle === author;
const isNamed = (pattern) => (skill) => pattern.test(skill.name);

for (const [query, isRight, what] of [
  ['pdf', isNamed(/^pdf$/), 'the skill of that name'],
  ['xlsx', isNamed(/^xlsx$/), 'the skill of that name'],
  ['frontend design', isNamed(/^frontend-design$/), 'the name in two words'],
  ['frontend-design', isNamed(/^frontend-design$/), 'the whole name'],
  ['code review', isNamed(/code-review/), 'a name with both words'],
  ['commit', isNamed(/^code-review$/), 'a word of its text, over a part of a word'],
  ['motion', (skill) => skill.branchTitle === 'Motion', 'its shelf'],
  ['animate', isNamed(/^animate$/), 'the whole name before longer ones'],
  ['seo', isNamed(/seo/), 'a word of the name'],
  ['swift testing', isNamed(/swift-testing/), 'a name with both words'],
  ['figma', isNamed(/figma/), 'the name before the text'],
  ['ui', isNamed(/(^|-)ui(-|$)/), 'a short word of the name'],
  ['Emil Kowalski', isBy('Emil Kowalski'), 'an author'],
  ['react', (skill) => skill.tags.includes('react'), 'a tag, when no name has the word'],
  ['frntnd-dsgn', isNamed(/^frontend-design$/), 'missing letters'],
]) {
  test(`searching for "${query}" starts with ${what}`, () => {
    const [first] = searchSkills(catalog.skills, query);
    assert.ok(first && isRight(first), first?.name);
  });
}

test('names that match come before skills that only mention the word', () => {
  for (const query of ['design', 'video', 'git', 'seo', 'animation']) {
    const found = searchSkills(catalog.skills, query).map((skill) =>
      skill.name.split('-').some((word) => word === query),
    );
    assert.ok(found.includes(true), query);
    assert.equal(found.lastIndexOf(true), found.filter(Boolean).length - 1, query);
  }
});

test('only what matched is underlined, and a match outside the name is shown', () => {
  assert.equal(matchedLetters('text-to-speech', 'motion').size, 0);
  assert.deepEqual([...matchedLetters('pdf-tools', 'pdf')], [0, 1, 2]);
  assert.equal(explainMatch(findSkill('pdf'), 'pdf'), null);
  assert.equal(explainMatch(findSkill('webapp-testing'), 'react').text, 'tag react');

  const { app, sees } = openBrowser();
  app.type('react');
  app.press('enter');
  app.press('escape');
  sees(/webapp-testing .*tag react/);
});

test('a set that is on says so, and one key or click searches everything', () => {
  for (const widen of [({ press }) => press('ctrl+l'), ({ click }) => click('search all')]) {
    const opened = openBrowser();
    const set = catalog.collections.find(({ skills }) => skills.length > 0 && skills.length < 20);
    const outside = catalog.skills.find((skill) => !set.skills.some(({ name }) => name === skill.name));
    opened.state.set = set.id;
    opened.app.type(outside.name);
    opened.sees(/search all \d+/);
    opened.sees(new RegExp(`in ${set.title}`));
    widen(opened);
    assert.equal(opened.state.set, 'all');
    opened.misses(/search all/);
    opened.sees(new RegExp(outside.name));
  }
});

test('the first click on a set lights it up, and the second opens it', () => {
  const { app, place, state } = openBrowser();
  const { x, y } = place('My Picks');
  app.click(x, y);
  assert.equal(state.mode, 'home');
  assert.notEqual(state.set, 'all');
  app.click(x, y);
  assert.deepEqual([state.mode, state.dialog], ['list', null]);
  assert.notEqual(state.set, 'all');
});

test('the cross clears the search', () => {
  const { app, click, state } = openBrowser();
  app.type('pdf');
  click('✕');
  assert.equal(state.query, '');
});

// The open skill

test('the open skill starts with what is known about it, and only that', async () => {
  const verified = catalog.skills.find((skill) => skill.trust === 'verified' && skill.syncMode === 'live');
  const { sees } = await openSkill(verified.name);
  sees(/✓ Verified \d+ \w{3} \d{4} · live from /);

  const listed = catalog.skills.find((skill) => skill.trust === 'listed' && skill.syncMode === 'live');
  const other = await openSkill(listed.name);
  other.sees(/Listed, not checked yet · live from /);
  other.misses(/Verified/);
});

test('it says when an installed skill differs from its source', async () => {
  const change = ({ skills }) => {
    skills.find(({ name }) => name === 'pdf').installStateLabel = 'Installed for every project';
  };
  const opened = await openSkill('pdf', { change });
  opened.misses(/differs from its source/);
  opened.state.updates = new Map([['pdf', 'changed']]);
  opened.press('down', 'up');
  opened.sees(/! Installed for every project, differs from its source/);
});

test('similar skills and sets are links, by key and by click', async () => {
  const opened = await openSkill('animate');
  const { state, press, click, browser, place, app } = opened;
  press('enter', 'escape');
  await opened.settle();
  const linked = state.reader.name;
  assert.notEqual(linked, 'animate');
  assert.equal(state.mode, 'skill');
  // Esc goes back the way it came, and then to the list.
  press('escape');
  assert.deepEqual([state.mode, state.reader.name], ['skill', 'animate']);
  press('escape');
  assert.equal(state.mode, 'list');

  press('enter');
  const at = place(linked === 'animate-expo' ? 'animate-expo  ' : linked);
  assert.ok(at);
  const row = app.screen().findIndex((line) => line.includes('In sets'));
  const line = app.screen()[row];
  app.click(line.indexOf('In sets') + 10, row);
  assert.notEqual(state.set, 'all');
  assert.equal(state.mode, 'list');
  assert.ok(browser && click);
});

test('the files of a skill are in a tree, by key', async () => {
  const { press, sees, misses, settle, state, calls } = await openSkill('pdf');
  sees(/4 files {2}f/);
  press('f');
  sees(/● SKILL\.md/);
  sees(/▾ references\//);
  press('down', 'enter');
  await settle();
  assert.equal(state.reader.path, 'LICENSE.txt');
  sees(/LICENSE\.txt of pdf/);
  // The page about the skill makes room for the file.
  misses(/Install {2}i/);
  press('escape');
  assert.equal(state.reader.path, 'SKILL.md');
  sees(/Install {2}i/);
  assert.deepEqual(calls.cli, []);
});

test('the files of a skill are in a tree, by click, with the warning on each', async () => {
  const { click, sees, settle, state, misses } = await openSkill('pdf');
  misses(/prompt injection/);
  click('4 files');
  click('run.py');
  await settle();
  assert.equal(state.reader.path, 'scripts/run.py');
  sees(/look like prompt injection/);
  click('‹ Back');
  assert.equal(state.reader.path, 'SKILL.md');
  click('4 files');
  click('references/');
  misses(/api\.md/);
  click('SKILL.md');
  assert.deepEqual([state.reader.path, state.reader.isInFiles], ['SKILL.md', false]);
  click('‹ Back');
  assert.equal(state.mode, 'list');
  // In the list `f` is for the sets.
  misses(/4 files/);
});

test('a wide window has the files next to the text', async () => {
  const { sees, click, settle, state } = await openSkill('pdf', { columns: 180, rows: 50 });
  sees(/Files 4/);
  sees(/SKILL\.md of pdf/);
  click('api.md');
  await settle();
  assert.equal(state.reader.path, 'references/api.md');
  sees(/references\/api\.md of pdf/);
  sees(/run\.py/);
});

test('without a list of files there is still SKILL.md', async () => {
  const { sees, misses } = await openSkill('pdf', {
    services: {
      listSkillFiles: async () => {
        throw new Error('GitHub answered 403.');
      },
    },
  });
  sees(/SKILL\.md of pdf/);
  misses(/files {2}f/);
});

test('a file that failed to load can be tried again', async () => {
  for (const again of [({ press }) => press('r'), ({ click }) => click('Try again')]) {
    let isDown = true;
    const opened = await openSkill('pdf', {
      services: {
        async loadSkillFile() {
          if (isDown) throw new Error('GitHub answered 500.');
          return { markdown: 'It is here now.', suspicious: false };
        },
      },
    });
    opened.sees(/Could not load it\. GitHub answered 500\./);
    isDown = false;
    again(opened);
    await opened.settle();
    opened.sees(/It is here now\./);
  }
});

test('at 80 by 24 the file of every kind of skill starts without scrolling', async () => {
  const opened = await openSkill('pdf', { columns: 80, rows: 24 });
  for (const { name } of catalog.skills.filter((_, index) => index % 6 === 0)) {
    opened.press('escape', 'escape', 'escape');
    opened.press('/', 'ctrl+u');
    opened.app.type(name);
    opened.press('enter');
    await opened.settle();
    assert.equal(opened.state.reader?.name, name);
    opened.sees(/SKILL\.md ─/);
  }
});

test('m unfolds what is said about a skill, and folds it again', async () => {
  const { press, sees, misses, click } = await openSkill('animate', { columns: 80, rows: 24 });
  sees(/More about it/);
  misses(/Why it is here/);
  press('m');
  sees(/Why it is here/);
  press('m');
  misses(/Why it is here/);
  click('More about it');
  sees(/Why it is here/);
});

// The mouse

test('the wheel scrolls what is under it, three rows, and chooses nothing', async () => {
  const { app, state } = openWholeList();
  const { selected } = state;
  app.wheel(4, 14, 'down');
  assert.deepEqual([state.listOffset, state.cardOffset, state.selected], [3, 0, selected]);
  await sleep(0);
  app.wheel(80, 20, 'down');
  assert.deepEqual([state.listOffset, state.selected], [3, selected]);
  app.wheel(4, 14, 'up');
  assert.equal(state.listOffset, 0);
});

test('the scroll bars can be clicked and dragged', async () => {
  const { app, state, place, drag } = await openSkill('pdf');
  const bar = place('┃');
  app.click(bar.x, 30);
  assert.ok(state.cardOffset > 0);
  const { cardOffset } = state;
  drag(place('┃'), { x: bar.x, y: 0 });
  assert.ok(state.cardOffset < cardOffset);
  assert.equal(state.cardOffset, 0);
});

test('the line next to the list can be dragged, and moved with < and >', () => {
  const { app, state, press, drag, place } = openBrowser();
  press('enter', 'escape');
  const handle = place('╎');
  drag(handle, { x: handle.x + 6, y: handle.y });
  const wide = state.listColumns;
  assert.equal(place('╎').x, handle.x + 6);
  press('<');
  assert.equal(state.listColumns, wide - 4);
  press('>');
  assert.equal(state.listColumns, wide);
  for (let step = 0; step < 40; step++) press('<');
  assert.equal(state.listColumns, 24);
  assert.ok(app);
});

/** Only the list, with the parts that another part of the browser adds: picking and the menu. */
function drawListAlone({ picked = new Set(), hovered = null }) {
  const skills = ['pdf', 'xlsx'].map(findSkill);
  const calls = [];
  const note = (kind) => (skill) => calls.push(`${kind} ${skill.name}`);
  let hits = [];
  const app = createTestApp({
    columns: 40,
    rows: 4,
    view(frame) {
      hits = [];
      drawSkillList(frame, frame.rect, {
        rows: skills.map((skill) => ({ skill })),
        selectedSkill: skills[0],
        offset: 0,
        query: '',
        theme: pickTheme(null),
        hueOf: () => 0,
        picked,
        hovered,
        hits,
        select: note('select'),
        pick: note('pick'),
        menu: note('menu'),
      });
    },
  });
  const hitAt = (x, y) => hits.findLast((hit) => hit.y === y && x >= hit.x && x < hit.x + hit.columns);
  return { screen: app.screen(), hitAt, calls };
}

test('a row under the pointer has a box to pick it with', () => {
  const plain = drawListAlone({});
  assert.doesNotMatch(plain.screen.join('\n'), /[◻◼]/);
  plain.hitAt(0, 1).run();
  plain.hitAt(9, 1).menu();
  assert.deepEqual(plain.calls, ['select xlsx', 'menu xlsx']);

  const { screen, hitAt, calls } = drawListAlone({ hovered: findSkill('xlsx') });
  assert.match(screen[0], /^█ pdf/);
  assert.match(screen[1], /^◻ xlsx/);
  hitAt(0, 1).run();
  hitAt(5, 1).run();
  assert.deepEqual(calls, ['pick xlsx', 'select xlsx']);
});

test('with something picked every row has a box, and the picked ones are filled', () => {
  const { screen } = drawListAlone({ picked: new Set(['pdf']) });
  assert.match(screen[0], /^◼ pdf/);
  assert.match(screen[1], /^◻ xlsx/);
});

test('links and buttons are underlined under the pointer', async () => {
  const { app, place, hover } = await openSkill('pdf');
  const at = place('Install  i');
  assert.equal(app.cell(at.x, at.y).underline, false);
  hover(at);
  assert.equal(app.cell(at.x, at.y).underline, true);
});

test('v gives the mouse to the terminal until a key is pressed', async () => {
  const { app, press, sees, misses, state } = await openSkill('pdf');
  press('v');
  assert.equal(app.frame.mouse, false);
  sees(/The mouse now selects text/);
  press('q');
  assert.equal(app.frame.mouse, true);
  misses(/The mouse now selects text/);
  assert.equal(state.mode, 'skill');
});

// Opening a book

test('a book grows out of its row, goes back into it, and then stands still', async () => {
  const { app, press, state } = openBrowser({ motion: true });
  press('enter', 'escape');
  for (let step = 0; step < 20; step++) app.advance(50);
  press('enter');
  assert.equal(state.mode, 'skill');
  app.advance(60);
  assert.equal(app.frame.animating, true);
  for (let step = 0; step < 10; step++) app.advance(40);
  assert.equal(app.frame.animating, false);
  press('escape');
  app.advance(60);
  assert.equal(app.frame.animating, true);
  for (let step = 0; step < 10; step++) app.advance(40);
  assert.equal(app.frame.animating, false);
});

test('without motion a book opens at once', async () => {
  const { app, press, sees } = openBrowser();
  press('tab', 'enter', 'enter');
  assert.equal(app.frame.animating, false);
  sees(/‹ Back/);
});

// Files

test('a long line of code goes on under its own indent, between words', () => {
  const theme = { text: {}, markdown: { code: { fg: 'cyan' } } };
  const lines = renderCode(theme, '    one two three four\n\nend', 16, false);
  assert.deepEqual(
    lines.map((spans) => spans.map((span) => span.text).join('')),
    ['    one two', '    three four', '', 'end'],
  );
});

test('a match that does not fit is cut before the word that matched', () => {
  const { app, press } = openBrowser({ columns: 80, rows: 24 });
  app.type('pdf');
  press('enter', 'escape');
  const line = app.screen().find((row) => row.includes('verification-ag'));
  assert.match(line, /…PDF/);
});

test('tables that do not fit become lists', () => {
  const table = '| Name | What it does |\n|---|---|\n| one | A long text that needs many columns |';
  assert.equal(stackTables(table, 80), table);
  assert.match(stackTables(table, 30), /\*\*Name:\*\* one/);
  assert.match(stackTables(table, 30), /\*\*What it does:\*\* A long text that needs many columns/);
  const code = `\`\`\`\n${table}\n\`\`\``;
  assert.equal(stackTables(code, 30), code);
  assert.equal(stackTables('| a | b |\n|---|---|\n| 1 | 2 |', 30), '| a | b |\n|---|---|\n| 1 | 2 |');
});

test('code is shown as it is, even with fences in it', () => {
  const { markdown, code } = prepareSkillFile('if a:\n\tprint("```")\n', 'run.py');
  assert.deepEqual([markdown, code], [undefined, 'if a:\n  print("```")']);
  assert.throws(() => prepareSkillFile('PNG\0', 'logo.png'), /not a text file/);
});

test('files are read from the folder of a skill, and never from outside it', async (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'reader-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  const skill = { name: 'demo', folder: path.join(folder, 'demo') };
  fs.mkdirSync(path.join(skill.folder, 'scripts'), { recursive: true });
  fs.mkdirSync(path.join(skill.folder, 'node_modules'));
  fs.writeFileSync(path.join(folder, 'secret.txt'), 'secret');
  fs.writeFileSync(path.join(skill.folder, 'SKILL.md'), '# Demo');
  fs.writeFileSync(path.join(skill.folder, '.skill-meta.json'), '{}');
  fs.writeFileSync(path.join(skill.folder, 'node_modules', 'x.js'), '');
  fs.writeFileSync(path.join(skill.folder, 'scripts', 'run.py'), 'print(1)');
  fs.symlinkSync(path.join(folder, 'secret.txt'), path.join(skill.folder, 'link.txt'));

  assert.deepEqual(await listSkillFiles(skill), ['SKILL.md', 'scripts/run.py']);
  assert.match((await loadSkillFile(skill, 'scripts/run.py')).code, /print\(1\)/);
  await assert.rejects(loadSkillFile(skill, 'link.txt'), /outside the skill/);
  await assert.rejects(loadSkillFile(skill, '../secret.txt'), /outside the skill/);
});

test('files on GitHub are listed with one request for each repository', async (t) => {
  const asked = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    asked.push(String(url));
    const blob = (name, mode = '100644') => ({ type: 'blob', mode, path: name });
    const tree = [
      blob('skills/one/SKILL.md'),
      blob('skills/one/a b.md'),
      blob('skills/one/link', '120000'),
      blob('skills/one/bad\u001b[2J.md'),
      blob('skills/two/SKILL.md'),
      blob('README.md'),
    ];
    return { ok: true, json: async () => ({ tree }) };
  });
  const from = (name) => ({ name, installSource: `reader-test/files/skills/${name}` });
  assert.deepEqual(await listSkillFiles(from('one')), ['SKILL.md', 'a b.md']);
  assert.deepEqual(await listSkillFiles(from('two')), ['SKILL.md']);
  assert.equal(asked.length, 1);
});
