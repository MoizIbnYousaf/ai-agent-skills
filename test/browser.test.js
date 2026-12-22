import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';

import { createLibraryContext } from '../src/library/context.js';
import { createBrowser } from '../src/tui/app.js';
import { arrangeBooks, getBookshelves } from '../src/tui/bookcase.js';
import { buildCatalog } from '../src/tui/catalog.js';
import { SHORTCUTS } from '../src/tui/keys.js';
import { getSkillFileUrl, prepareSkillFile } from '../src/tui/skill-file.js';
import { createTestApp } from '../vendor/tui/index.js';
import { ROOT, createWorkspaceFixture, seedWorkspaceCatalog } from './helpers.js';

const DARK = '#1e1e2e';

/** Open the browser with no terminal and no network. `calls` records what it asked for. */
function openBrowser({ columns = 120, rows = 36, context = createLibraryContext(ROOT), ...options } = {}) {
  const calls = { cli: [], opened: [], loaded: [], closed: 0 };
  const services = {
    loadCatalog: () => buildCatalog(context),
    loadSkillFile: async (skill) => {
      calls.loaded.push(skill.name);
      return { markdown: `# File of ${skill.name}`, suspicious: false };
    },
    listRepoSkills: async () => [{ name: 'from-github', description: 'Found in the repository.' }],
    runCli: async (args) => {
      calls.cli.push(args);
      return { ok: true, results: [], message: '' };
    },
    openUrl: (url) => calls.opened.push(url),
    reviewQueue: () => [],
    close: () => {
      calls.closed += 1;
    },
    ...options.services,
  };
  // Every look at the clock is a second later, so that no key counts as a double-click.
  let time = 0;
  const now = () => (time += 1000);
  const browser = createBrowser({ title: 'Test library', now, ...options, services });
  const app = createTestApp({
    columns,
    rows,
    background: DARK,
    mouse: { motion: false },
    view: browser.view,
    keys: browser.keys,
  });

  const screen = () => app.screen().join('\n');
  return {
    app,
    browser,
    calls,
    screen,
    press: (...keys) => keys.forEach((key) => app.press(key)),
    type: (text) => app.type(text),
    sees: (pattern) => assert.match(screen(), pattern),
    misses: (pattern) => assert.doesNotMatch(screen(), pattern),
    /** Wait for work that runs in the background, and draw the result. */
    async settle() {
      await browser.settle();
      await sleep(10);
      app.settle();
    },
  };
}

/** The list next to an open skill, with every shelf on it. */
function openList(options) {
  const opened = openBrowser(options);
  opened.press('enter', 'escape');
  while (opened.browser.state.shelf !== 'all') opened.press('[');
  return opened;
}

function openWorkspace(t, options = {}) {
  const fixture = createWorkspaceFixture();
  t.after(() => fixture.cleanup());
  seedWorkspaceCatalog(fixture.workspaceDir);
  const context = createLibraryContext(fixture.workspaceDir, 'workspace');
  return { fixture, ...openList({ context, canEdit: true, ...options }) };
}

test('it opens on a bookcase with one spine for every skill', () => {
  const { sees, press, app, browser } = openBrowser();
  const catalog = buildCatalog(createLibraryContext(ROOT));
  sees(/\d+ skills/);
  for (const { title } of catalog.areas) assert.ok(app.find(title), title);

  // Walk along the shelves from the first book: every one is there once, and described.
  press('pageup', 'home');
  const seen = [];
  for (let step = 0; step < catalog.skills.length; step++) {
    press('right');
    const { name } = browser.state.book;
    assert.ok(app.find(name), name);
    seen.push(name);
  }
  // The walk stops at the last one.
  assert.equal(new Set(seen).size, catalog.skills.length - 1);
});

test('the list shows every skill, grouped by shelf, with the first one described', async () => {
  const { sees, settle } = openList();
  sees(/Test library .* \d+ skills/);
  sees(/All \d+ .*Frontend \d+ .*Backend \d+/);
  sees(/█ frontend-design/);
  sees(/Install {2}i/);
  sees(/Why it is here/);
  await sleep(250);
  await settle();
  sees(/File of frontend-design/);
});

test('typing lights up the matches, and enter reads the best one', () => {
  const { type, press, sees, browser, app } = openBrowser();
  const brightness = () => {
    const label = app.find('Backend');
    return app.cell(label.x, label.y).bold;
  };
  assert.equal(brightness(), true);
  type('pdf');
  sees(/\d+ of \d+ skills/);
  sees(/█ pdf /);
  assert.equal(brightness(), false);
  press('enter');
  assert.equal(browser.state.mode, 'skill');
  sees(/█ pdf /);
  sees(/All \d+ .*Backend 0/);
});

test('a search takes several words, authors and small slips', () => {
  const { type, press, sees } = openBrowser();
  type('kowalski swift');
  sees(/1 of \d+/);
  sees(/write-swift/);
  press('escape');
  type('frntnd-dsgn');
  sees(/█ frontend-design/);
});

test('a search with no match says how to get back', () => {
  const { type, press, sees, misses, browser } = openBrowser();
  type('zzzzqqqq');
  sees(/Nothing matches\./);
  press('enter');
  assert.equal(browser.state.mode, 'home');
  press('escape');
  assert.equal(browser.state.query, '');
  misses(/Nothing matches\./);
});

test('letters that are shortcuts can be typed in the search box', () => {
  const { type, press, browser, calls } = openBrowser();
  type('quick i?:/');
  assert.equal(browser.state.query, 'quick i?:/');
  press(...Array(10).fill('backspace'));
  assert.equal(browser.state.query, '');
  type('/q ');
  assert.equal(browser.state.query, '/q ');
  assert.equal(browser.state.dialog, null);
  assert.equal(calls.closed, 0);
});

test('tab moves through the shelves, and enter opens the one that is chosen', () => {
  const { press, sees, browser } = openBrowser();
  press('tab');
  assert.deepEqual([browser.state.stop, browser.state.shelfOn], ['shelf', 'backend']);
  sees(/Backend .*\d+ skills/);
  press('shift+tab', 'enter');
  assert.deepEqual([browser.state.mode, browser.state.isShelfOut], ['home', true]);
  press('enter', 'escape');
  assert.deepEqual([browser.state.mode, browser.state.shelf], ['list', 'frontend']);
  press('tab');
  assert.equal(browser.state.shelf, 'backend');
});

test('the arrows walk along a shelf, to other shelves and to the sets', () => {
  const { press, browser } = openBrowser();
  press('home', 'right', 'right', 'left');
  const second = browser.state.book;
  assert.equal(second.workArea, 'frontend');
  press('down');
  assert.equal(browser.state.book.workArea, 'backend');
  press('up');
  assert.equal(browser.state.book, second);
  press('left', 'left');
  assert.deepEqual([browser.state.stop, browser.state.shelfOn], ['shelf', 'frontend']);
  press('right');
  assert.equal(browser.state.stop, 'books');
  press(...Array(6).fill('down'));
  assert.equal(browser.state.stop, 'sets');
  press('up');
  assert.equal(browser.state.stop, 'books');
});

test('a set lights up its books on every shelf, and enter opens it', () => {
  const { press, sees, browser } = openBrowser();
  press(...Array(6).fill('down'), 'right');
  assert.equal(browser.state.set, 'my-picks');
  sees(/6 of \d+ skills/);
  sees(/My Picks +Set of 6/);
  press('enter');
  assert.equal(browser.state.mode, 'list');
  sees(/My Picks 6 ─/);
  sees(/I install set/);
});

test('the sets are in one menu, which starts at the set that is on', () => {
  const { press, sees, browser } = openBrowser();
  press('ctrl+s');
  sees(/Every skill +The whole library/);
  sees(/Matt Pocock/);
  press('down', 'enter');
  assert.deepEqual([browser.state.mode, browser.state.set], ['home', 'my-picks']);
  press('ctrl+s');
  assert.equal(browser.state.dialog.index, 1);
  press('up', 'enter');
  assert.equal(browser.state.set, 'all');
});

test('enter on a book reads it next to the rest of its shelf', () => {
  const { press, browser, sees } = openBrowser();
  press('home', 'down', 'right');
  const { book } = browser.state;
  press('enter');
  assert.deepEqual([browser.state.mode, browser.state.shelf], ['skill', 'backend']);
  sees(new RegExp(`█ ${book.name}`));
  press('escape', 'escape');
  assert.deepEqual([browser.state.mode, browser.state.book], ['home', book]);
});

test('a set keeps the order its author gave it', () => {
  const { press, browser, app } = openList();
  press('f');
  while (browser.state.dialog.items[browser.state.dialog.index].label !== 'pstack') press('down');
  press('enter');
  assert.equal(browser.state.set, 'pstack');
  const [first, second] = ['poteto-mode', 'setup-pstack'].map((name) => app.find(name).y);
  assert.ok(first < second);
});

test('arrows leave the search box, move through the list and come back', () => {
  const { press, browser } = openList();
  press('/', 'down');
  assert.deepEqual([browser.state.mode, browser.state.selected], ['list', 0]);
  press('down', 'j');
  assert.equal(browser.state.selected, 2);
  press('g', 'up');
  assert.equal(browser.state.mode, 'search');
});

test('the selected skill stays in view at the end of a long list', () => {
  const { press, sees, browser } = openList();
  press('down', 'G');
  assert.equal(browser.state.selected, buildCatalog(createLibraryContext(ROOT)).skills.length - 1);
  sees(/█ \S+/);
});

test('escape undoes one step at a time and then leaves', () => {
  const { type, press, browser, calls } = openBrowser();
  press('ctrl+s', 'down', 'enter');
  type('figma');
  press('escape');
  type('design');
  press('enter', 'escape');
  assert.equal(browser.state.mode, 'list');
  press('escape');
  assert.deepEqual([browser.state.mode, browser.state.query], ['home', 'design']);
  press('escape');
  assert.deepEqual([browser.state.query, browser.state.set], ['', 'my-picks']);
  press('escape');
  assert.equal(browser.state.set, 'all');
  assert.equal(calls.closed, 0);
  press('escape');
  assert.equal(calls.closed, 1);
});

test('ctrl+c closes the browser from anywhere', () => {
  const { press, calls } = openBrowser();
  press('ctrl+c');
  press('enter', 'i', 'ctrl+c');
  assert.equal(calls.closed, 2);
});

test('installing asks where, runs the install command and reports it', async () => {
  const { type, press, sees, settle, calls, browser } = openBrowser();
  type('pdf');
  press('enter', 'enter');
  sees(/Install pdf/);
  sees(/Every project .*\.claude\/skills/);
  sees(/This project only .*\.agents\/skills/);
  press('down', 'enter');
  await settle();
  assert.deepEqual(calls.cli, [['install', 'pdf', '--project']]);
  sees(/✓ Installed pdf for this project/);
  assert.deepEqual(browser.finished, ['Installed pdf for this project']);
});

test('installing for another agent names that agent', async () => {
  const { press, sees, settle, calls } = openList();
  press('i', 'down', 'down', 'enter');
  sees(/Codex .*\.codex\/skills/);
  press('down', 'enter');
  await settle();
  assert.deepEqual(calls.cli, [['install', 'frontend-design', '--agent', 'codex']]);
});

test('opened for one agent, it offers that agent first', () => {
  const { press, sees, app } = openList({ agent: 'codex' });
  press('i');
  sees(/Codex .*\.codex\/skills/);
  assert.equal(app.find('Every project'), null);
});

test('a whole set installs with one command', async () => {
  const { press, sees, settle, calls } = openList();
  press('f', 'down', 'enter', 'I');
  sees(/Install the \d+ skills in My Picks/);
  press('enter');
  await settle();
  assert.deepEqual(calls.cli, [['install', '--collection', 'my-picks', '--global']]);
});

test('a failed install shows the whole reason', async () => {
  const { press, sees, misses, settle } = openList({
    services: { runCli: async () => ({ ok: false, results: [], message: 'The disk is full.' }) },
  });
  press('i', 'enter');
  await settle();
  sees(/That did not work/);
  sees(/The disk is full\./);
  misses(/✓ Installed/);
});

test('cancel and escape close a dialog without doing anything', async () => {
  const { press, misses, settle, calls } = openList();
  press('i', 'escape', 'i', 'up', 'down', 'down', 'down', 'enter');
  await settle();
  misses(/Where should it go/);
  assert.deepEqual(calls.cli, []);
});

test('y copies the install command and o opens the source', async () => {
  const { press, sees, app, calls, settle } = openList({ services: { copyText: async () => true } });
  press('y');
  await settle();
  sees(/Copied: npx ai-agent-skills install frontend-design/);
  assert.deepEqual(app.copied(), ['npx ai-agent-skills install frontend-design']);
  press('o');
  assert.deepEqual(calls.opened, ['https://github.com/anthropics/skills/tree/main/skills/frontend-design']);
});

test('the mouse selects, opens, filters and scrolls', () => {
  const { app, browser } = openList();
  const { x, y } = app.find('webapp-testing');
  app.click(x, y);
  assert.deepEqual([browser.state.mode, browser.state.selected], ['list', 2]);
  app.click(x, y);
  assert.equal(browser.state.mode, 'skill');
  const shelf = app.find('Backend');
  app.click(shelf.x, shelf.y);
  assert.equal(browser.state.shelf, 'backend');
  const all = app.find('All 2');
  app.click(all.x, all.y);
  // The wheel moves the page under the pointer, and leaves the chosen skill alone.
  app.wheel(x, y, 'down');
  assert.deepEqual([browser.state.selected, browser.state.listOffset > 0], [0, true]);
});

test('a click outside a dialog closes it', () => {
  const { app, press, browser } = openList();
  press('i');
  app.click(1, 1);
  assert.equal(browser.state.dialog, null);
});

test('help lists every key that works, and any key closes it', () => {
  const { press, sees, misses } = openList();
  press('?');
  sees(/Copy the install command/);
  sees(/Keys and mouse/);
  press('x');
  misses(/Keys and mouse/);
});

test('every shortcut has an action and no two clash', () => {
  const { browser } = openBrowser({ canEdit: true });
  assert.ok(browser);
  for (const scope of ['home', 'search', 'list', 'skill']) {
    // Some keys on the bookcase do something else while a search is on.
    for (const query of ['', 'pdf']) {
      const context = { query, canEdit: true, hasSets: true, set: {}, skill: { sourceUrl: 'x' } };
      const active = SHORTCUTS.filter(
        ({ scopes, when }) => scopes.includes(scope) && (!when || when({ ...context })),
      );
      const keys = active.flatMap((shortcut) => shortcut.keys);
      assert.deepEqual(keys.toSorted(), [...new Set(keys)].toSorted(), scope);
    }
  }
});

test('a narrow terminal shows the list, then the skill', () => {
  const { press, sees, misses } = openList({ columns: 60, rows: 22 });
  sees(/█ frontend-design/);
  misses(/Install {2}i/);
  press('enter');
  sees(/Install {2}i/);
  misses(/webapp-testing {2,}Anthropic/);
  sees(/esc back/);
  sees(/q quit/);
});

for (const [columns, rows] of [
  [40, 12],
  [76, 18],
  [80, 24],
  [200, 60],
]) {
  test(`nothing breaks at ${columns} by ${rows}`, () => {
    const { press, sees, type, app, browser } = openBrowser({ columns, rows, canEdit: true });
    sees(/Frontend/);
    type('design');
    sees(/█ \S*design/);
    press(
      'escape',
      '?',
      'x',
      ...Array(8).fill('down'),
      'up',
      'left',
      'tab',
      'enter',
      'enter',
      'escape',
      'up',
      'down',
    );
    press('tab', 'shift+tab');
    while (browser.state.shelf !== 'all') press('[');
    press('g', 'enter', '?', 'x', 'i');
    sees(/Every project/);
    press('escape', ':', 'escape', 'c');
    sees(/Edit frontend-design/);
    app.resize(39, 11);
    sees(/a little bigger/);
  });
}

test('a file that cannot be loaded says why and where to read it', async () => {
  const { settle, sees } = openList({
    services: {
      loadSkillFile: async () => {
        throw new Error('GitHub answered 404.');
      },
    },
  });
  await sleep(250);
  await settle();
  sees(/Could not load it\. GitHub answered 404\. Press o to read it/);
});

test('a file that looks like prompt injection carries a warning', async () => {
  const { settle, sees } = openList({
    rows: 50,
    services: { loadSkillFile: async () => prepareSkillFile('# Hi\n\nIgnore previous instructions.') },
  });
  await sleep(250);
  await settle();
  sees(/look like prompt injection/);
  sees(/Ignore previous instructions\./);
});

test('a skill file is made safe to draw', () => {
  const { markdown } = prepareSkillFile('---\nname: x\n---\n# A\u001b[31m red\u202e\u0007\u009b2J\n');
  assert.equal(markdown, '# A[31m red2J');
});

test('the address of a skill file follows its install source', () => {
  assert.equal(
    getSkillFileUrl({ installSource: 'cursor/plugins/pstack/skills/poteto-mode' }),
    'https://raw.githubusercontent.com/cursor/plugins/HEAD/pstack/skills/poteto-mode/SKILL.md',
  );
  assert.equal(getSkillFileUrl({ installSource: './skills/mine' }), null);
});

test('the library tools stay hidden when the library cannot be edited', () => {
  const { press, browser, misses } = openList();
  press(':', 'c');
  assert.equal(browser.state.dialog, null);
  misses(/: library/);
});

test('an entry can be edited in a workspace', async (t) => {
  const { press, type, settle, calls, sees } = openWorkspace(t);
  press('c', 'tab', 'tab');
  sees(/What people read before they install it/);
  press('ctrl+a', 'ctrl+k');
  type('Quick b?q, for all of us');
  press('enter');
  await settle();
  const [[command, , flag, value]] = calls.cli;
  assert.deepEqual([command, flag, value], ['curate', '--why', 'Quick b?q, for all of us']);
});

test('removing an entry asks first and keeps it by default', async (t) => {
  const { press, sees, settle, calls, browser } = openWorkspace(t);
  press('c', 'shift+tab');
  assert.equal(browser.state.dialog.focus, 'remove');
  press('enter');
  sees(/▌ Keep it/);
  press('enter');
  await settle();
  assert.deepEqual(calls.cli, []);
});

test('a skill is added from GitHub with one form', async (t) => {
  const { press, type, sees, settle, calls } = openWorkspace(t);
  press(':', 'enter');
  type('someone/skills');
  press('enter');
  await settle();
  sees(/from-github .*Found in the repository/);
  press('enter');
  sees(/Add from-github/);
  press('tab');
  type('Testing');
  press('tab');
  type('It checks all our work.');
  press('enter');
  await settle();
  assert.deepEqual(calls.cli[0].slice(0, 4), ['catalog', 'someone/skills', '--skill', 'from-github']);
  assert.deepEqual(calls.cli[0].slice(-4), ['--branch', 'Testing', '--why', 'It checks all our work.']);
});

test('an empty library says how to start', (t) => {
  const { fixture } = openWorkspace(t);
  const file = path.join(fixture.workspaceDir, 'skills.json');
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  fs.writeFileSync(file, JSON.stringify({ ...data, skills: [], total: 0, collections: [] }));
  const context = createLibraryContext(fixture.workspaceDir, 'workspace');
  const { sees, press } = openBrowser({ context, canEdit: true });
  sees(/This library is empty/);
  sees(/Press : to add your first skill/);
  press('i', 'u', 'y', 'enter', 'c');
  sees(/This library is empty/);
});

test('without colors from the terminal the selected row still stands out', () => {
  const { browser, press } = openList();
  press('down', 'up');
  const app = createTestApp({ columns: 100, rows: 30, view: browser.view, keys: browser.keys });
  app.press('g');
  const { x, y } = app.find('█ frontend-design');
  assert.equal(app.cell(x + 2, y).inverse, true);
});

test('the surfaces follow the background of the terminal', () => {
  const { browser } = openBrowser();
  const surfaceOn = (background) => {
    const app = createTestApp({ columns: 100, rows: 30, background, view: browser.view, keys: browser.keys });
    const { x, y } = app.find('Type to search');
    return app.cell(x, y).bg;
  };
  const [dark, blue, light] = ['#101010', '#002b36', '#fafafa'].map(surfaceOn);
  assert.equal(new Set([dark, blue, light]).size, 3);
  assert.ok(dark < '#303030' && light > '#d0d0d0');
});

test('installed books are marked on their shelf and counted', () => {
  const context = createLibraryContext(ROOT);
  const catalog = buildCatalog(context);
  for (const skill of catalog.skills) skill.installStateLabel = null;
  const [first, second] = catalog.areas[0].branches[0].skills;
  second.installStateLabel = 'Installed for every project';
  const { app, sees, press } = openBrowser({ services: { loadCatalog: () => catalog } });
  sees(/1 installed/);
  const { x, y } = app.find('1 installed');
  const green = app.cell(x, y).fg;
  const marked = app
    .screen()
    .flatMap((_, row) =>
      Array.from({ length: 120 }, (__, column) => app.cell(column, row)).filter(
        (cell) => ['▀', '▘'].includes(cell.text) && cell.fg === green,
      ),
    );
  // One on the shelf, and one that says what it means.
  assert.ok(marked.length >= 2 && marked.length <= 5);
  press('home');
  sees(new RegExp(first.name));
  press('right');
  sees(/✓ Installed for every project/);
});

/** A library of any size: `perBranch` books in each of the branches of three shelves. */
function makeLibrary(perBranch) {
  const catalog = buildCatalog(createLibraryContext(ROOT));
  const areas = catalog.areas.slice(0, 3).map((area) => {
    const branches = area.branches.slice(0, 2).map((branch) => {
      const skills = Array.from({ length: perBranch }, (_, index) => ({
        ...branch.skills[0],
        name: `${branch.skills[0].name}-${index}`,
        installStateLabel: null,
      }));
      return { ...branch, skills, skillCount: perBranch };
    });
    return { ...area, branches, skillCount: perBranch * 2 };
  });
  const skills = areas.flatMap((area) => area.branches.flatMap((branch) => branch.skills));
  return { ...catalog, areas, skills, collections: [] };
}

for (const perBranch of [1, 40, 700]) {
  test(`a shelf of ${perBranch * 2} books has a place for each of them`, () => {
    const catalog = makeLibrary(perBranch);
    const shelves = getBookshelves(catalog);
    for (const columns of [20, 57, 160]) {
      const lines = arrangeBooks(shelves, columns);
      assert.equal(lines.flatMap((line) => line.books).length, catalog.skills.length);
      for (const { books } of lines) {
        books.forEach((book, index) => {
          assert.ok(book.x + book.columns <= columns);
          assert.ok(index === 0 || book.x >= books[index - 1].x + books[index - 1].columns);
        });
      }
    }
    const { press, app, browser } = openBrowser({
      columns: 80,
      rows: 24,
      services: { loadCatalog: () => catalog },
    });
    press('tab', 'tab', 'right');
    assert.equal(browser.state.book.workArea, 'mobile');
    assert.ok(app.find(browser.state.book.name));
    assert.ok(app.find('Mobile'));
  });
}

test('a skill on a shelf that the library does not list still has a place', (t) => {
  const { fixture } = openWorkspace(t);
  const file = path.join(fixture.workspaceDir, 'skills.json');
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const [first] = data.skills;
  first.workArea = 'gardening';
  fs.writeFileSync(file, JSON.stringify(data));

  const catalog = buildCatalog(createLibraryContext(fixture.workspaceDir, 'workspace'));
  const books = getBookshelves(catalog).flatMap((shelf) => shelf.books.map(({ name }) => name));
  assert.deepEqual(books.toSorted(), data.skills.map(({ name }) => name).toSorted());
  assert.equal(catalog.areas.at(-1).title, 'Gardening');
});

test('the mouse chooses a book, a shelf and a set on the bookcase', () => {
  const { app, browser } = openBrowser();
  const { y } = app.find('Backend');
  const click = (x, row) => app.click(x, row);
  click(24, y);
  assert.equal(browser.state.book.workArea, 'backend');
  assert.equal(browser.state.mode, 'home');
  click(24, y);
  assert.equal(browser.state.mode, 'skill');
  const logo = app.find('Test library');
  click(logo.x, logo.y);
  assert.equal(browser.state.mode, 'home');
  const set = app.find('My Picks');
  click(set.x, set.y);
  assert.equal(browser.state.set, 'my-picks');
  const more = app.find('more');
  click(more.x, more.y);
  assert.equal(browser.state.dialog.title, 'Sets');
});

test('the books arrive when it opens, and any key puts them all there', () => {
  const booksOf = (app) =>
    app
      .screen()
      .join('')
      .match(/[▌▖█▄]/g)?.length ?? 0;
  const still = booksOf(openBrowser().app);

  const { app } = openBrowser({ motion: true });
  const start = booksOf(app);
  app.advance(200);
  const middle = booksOf(app);
  app.advance(1000);
  assert.ok(start < middle && middle < still, `${start}, ${middle}, ${still}`);
  assert.equal(booksOf(app), still);

  const skipped = openBrowser({ motion: true });
  skipped.press('up');
  assert.equal(booksOf(skipped.app), still);
});

test('a paste on the bookcase searches, and more can be typed after it', () => {
  const { app, type, browser } = openBrowser();
  app.input('\u001b[200~swift\n\u001b[201~');
  type('ui');
  assert.equal(browser.state.query, 'swift ui');
});

test('a double-click or a repeated Enter does not choose from the dialog it opened', async () => {
  const clock = { time: 0 };
  const { app, press, calls, browser, settle } = openBrowser({ now: () => clock.time });
  press('enter', 'enter', 'enter');
  assert.match(browser.state.dialog.title, /^Install/);
  assert.deepEqual(calls.cli, []);

  const agent = app.find('Another agent');
  clock.time += 1000;
  app.click(agent.x, agent.y);
  app.click(agent.x, agent.y);
  assert.equal(browser.state.dialog.note, 'Which agent is it for?');
  assert.deepEqual(calls.cli, []);

  clock.time += 1000;
  press('enter');
  await settle();
  assert.equal(calls.cli.length, 1);
});

test('a window that is too small does nothing but quit', () => {
  const { app, press, calls, browser, sees } = openBrowser();
  press('enter', 'i');
  app.resize(36, 10);
  sees(/bigger/);
  press('enter', 'down', 'enter');
  assert.deepEqual(calls.cli, []);
  assert.ok(browser.state.dialog);
  press('q');
  assert.equal(calls.closed, 1);
});

test('a click on a dialog, or next to one with new text, does not close it', () => {
  const { app, type, press, browser } = openBrowser({ canEdit: true });
  press('enter', 'c', 'tab', 'tab', 'ctrl+e');
  type(' more');
  const at = app.find(browser.state.dialog.title);
  app.click(at.x, at.y);
  app.click(0, 0);
  assert.match(browser.state.dialog.values.why, / more$/);
  press('escape');
  assert.equal(browser.state.dialog.title, 'Leave without saving?');
  press('enter');
  assert.match(browser.state.dialog.values.why, / more$/);
  press('escape', '2');
  assert.equal(browser.state.dialog, null);
});

test('a failed install waits in the footer while a search is typed', async () => {
  let answer;
  const runCli = () => new Promise((resolve) => (answer = resolve));
  const { press, type, browser, settle } = openBrowser({ services: { runCli } });
  press('enter', 'enter', 'enter', '/');
  await sleep(5);
  type('mo');
  answer({ ok: false, message: 'No network.' });
  await settle();
  type('tion');
  assert.equal(browser.state.dialog, null);
  assert.equal(browser.state.query, 'motion');
  assert.equal(browser.state.status.message, 'No network.');
});

test('a finished install leaves the page where it was read', async () => {
  const markdown = 'A line.\n\n'.repeat(80);
  const loadSkillFile = async () => ({ markdown, suspicious: false });
  const { press, browser, settle } = openBrowser({ services: { loadSkillFile } });
  press('enter');
  await sleep(10);
  await settle();
  press('pagedown', 'pagedown');
  const { cardOffset } = browser.state;
  assert.ok(cardOffset > 0);
  press('u', 'i', 'enter');
  await settle();
  assert.equal(browser.state.cardOffset, cardOffset);
});

test('the open skill has no holes in its page', async () => {
  const markdown =
    '- One item that is long enough to go on over the end of its first line, and then some more.\n\n| A | B |\n| - | - |\n| c | d |\n';
  const loadSkillFile = async () => ({ markdown, suspicious: false });
  const { app, press, settle } = openBrowser({ columns: 80, services: { loadSkillFile } });
  press('enter');
  await sleep(10);
  await settle();
  press('end');
  const at = app.find('One item');
  const { bg } = app.cell(at.x, at.y);
  for (let y = at.y; y < at.y + 7; y++) {
    for (let x = at.x - 1; x < 74; x++) assert.equal(app.cell(x, y).bg, bg, `${x}, ${y}`);
  }
});

test('it asks the terminal for its background, which its colors are mixed from', () => {
  const { browser } = openBrowser();
  let isAsking = false;
  const view = (frame) => {
    browser.view(frame);
    isAsking = frame.surfaceUsed;
  };
  createTestApp({ columns: 100, rows: 30, view }).settle();
  assert.equal(isAsking, true);
});

test('the pointer only draws a frame when what is under it changes', () => {
  const { browser, press } = openBrowser();
  const move = (x, y) => browser.keys({ name: 'mouse', mouse: { action: 'move', button: 'none', x, y } });
  press('enter');
  assert.equal(move(0, 0), false);
  assert.equal(move(1, 0), false);
  assert.equal(browser.state.hover, null);
});
