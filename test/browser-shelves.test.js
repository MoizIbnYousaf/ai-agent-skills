import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createLibraryContext } from '../src/library/context.js';
import { createBrowser } from '../src/tui/app.js';
import { arrangePages, getBookshelves } from '../src/tui/bookcase.js';
import { buildCatalog } from '../src/tui/catalog.js';
import { contrast, pickTheme } from '../src/tui/theme.js';
import { sharedWord } from '../src/tui/views/shelf-out.js';
import { createTestApp } from '../vendor/tui/index.js';
import { ROOT } from './helpers.js';

const DARK = '#16161e';
const makeCatalog = () => {
  const catalog = buildCatalog(createLibraryContext(ROOT));
  for (const skill of catalog.skills) skill.installStateLabel = null;
  return catalog;
};

/** Open the browser with no terminal and no network. `draws` counts its frames. */
function openBrowser({
  columns = 112,
  rows = 33,
  background = DARK,
  catalog = makeCatalog(),
  ...options
} = {}) {
  let time = 0;
  const count = { draws: 0, closed: 0 };
  const browser = createBrowser({
    title: 'AI Agent Skills',
    now: () => (time += 1000),
    ...options,
    services: {
      loadCatalog: () => catalog,
      loadSkillFile: async () => ({ markdown: '# File', suspicious: false }),
      runCli: async () => ({ ok: true, results: [], message: '' }),
      close: () => (count.closed += 1),
    },
  });
  const view = (frame) => {
    count.draws += 1;
    browser.view(frame);
  };
  const app = createTestApp({ columns, rows, background, view, keys: browser.keys });
  const { state } = browser;
  /** What a terminal sends when the pointer moves without a button. */
  const point = (x, y) => app.input(`\u001b[<35;${x + 1};${y + 1}M`);
  return {
    app,
    state,
    count,
    browser,
    catalog,
    point,
    press: (...keys) => keys.forEach((key) => app.press(key)),
    screen: () => app.screen().join('\n'),
    /** Let everything come to rest. */
    rest: () => Array.from({ length: 150 }, () => app.advance(16)),
  };
}

const skillOf = (catalog, name) => catalog.skills.find((skill) => skill.name === name);

/** The columns of the books of the first shelf, and the height of each in cells with ink. */
function heightsOf({ app }, title) {
  const label = app.find(title);
  const heights = new Map();
  for (let x = label.x + 22; x < 110; x++) {
    let height = 0;
    for (let y = label.y + 1; '▌▖█'.includes(app.cell(x, y).text || ' ') && y >= label.y; y--) {
      height += app.cell(x, y).text === '▖' ? 1 : 2;
    }
    if (height > 0) heights.set(x, height);
  }
  return [...heights.values()];
}

test('the height of a book is how far its skill was checked', () => {
  const catalog = makeCatalog();
  for (const skill of catalog.skills) skill.featured = false;
  const shelf = getBookshelves(catalog).find(({ id }) => id === 'mobile');
  const opened = openBrowser({ catalog });
  const expected = shelf.books.map(({ trust }) => ({ verified: 4, reviewed: 3, listed: 2 })[trust]);
  assert.deepEqual(heightsOf(opened, 'Mobile'), expected);
});

test('it starts on a featured skill, and writes its name above the spine', () => {
  const { state, app, screen } = openBrowser({ columns: 180, rows: 50 });
  assert.equal(state.book.featured, true);
  const chosen = app.find('frontend-design');
  assert.match(app.cell(chosen.x - 2, chosen.y).text, /[▄█]/);
  // Those that are worth a look are named where a shelf has room.
  assert.match(screen(), /▘playwright/);
  assert.match(screen(), /▇ verified +▅ reviewed +▃ listed +▘ featured/);
});

test('installed, changed and picked books differ by shape, also without colors', () => {
  const catalog = makeCatalog();
  const { books } = getBookshelves(catalog)[1];
  for (const book of books.slice(0, 2)) book.installStateLabel = 'Installed for every project';
  for (const background of [DARK, undefined]) {
    const { state, app, screen } = openBrowser({ catalog, background });
    state.updates.set(books[1].name, 'changed');
    state.picked.add(books[2].name);
    app.frame.redraw();
    const { x, y } = app.find('Backend');
    const [installed, changed, picked, plain] = [0, 1, 2, 3].map((index) => x + 22 + index);
    assert.equal(app.cell(installed, y + 2).text, '▘');
    assert.equal(app.cell(changed, y + 2).text, '↑');
    assert.equal(app.cell(picked, y + 1).text, '●');
    assert.deepEqual([app.cell(plain, y + 1).text, app.cell(plain, y + 2).text], ['▌', '▔']);
    assert.match(screen(), /▀ installed +↑ changed +● chosen/);
  }
});

test('Enter pulls a shelf out, the arrows walk along it, and Esc puts it back', () => {
  const { state, press, app, screen, count } = openBrowser();
  press('tab', 'enter');
  assert.match(screen(), /Backend 12 .*esc put back/);
  assert.equal(state.book.workArea, 'backend');
  // The name is written down the spine.
  const { x, y } = app.find('Architecture');
  const down = Array.from({ length: 30 }, (_, row) => app.cell(x + 1, y + row).text).join('');
  assert.match(down, new RegExp(state.book.name.slice(0, 6)));

  press('end');
  const last = state.book;
  press('right');
  assert.equal(state.book, last);
  press('home', 'left', 'left');
  assert.deepEqual([state.stop, state.isShelfOut], ['books', true]);
  press('down');
  assert.match(screen(), /Mobile 25 .*esc put back/);
  press('tab');
  assert.match(screen(), /Workflow 41 .*esc put back/);
  const { book } = state;
  press('enter');
  assert.equal(state.mode, 'skill');
  press('escape', 'escape');
  assert.deepEqual([state.mode, state.isShelfOut, state.book], ['home', true, book]);
  press('escape');
  assert.deepEqual([state.isShelfOut, state.book, count.closed], [false, book, 0]);
  assert.doesNotMatch(screen(), /put back/);
});

test('a shelf that is out has pages, and every book is on one', () => {
  const { state, press, app, screen, catalog } = openBrowser();
  press(...Array(4).fill('tab'), 'enter');
  assert.match(screen(), /1 of 2/);
  press('pagedown');
  assert.match(screen(), /2 of 2/);
  press('pageup');
  const next = app.find('›');
  app.click(next.x, next.y);
  assert.match(screen(), /2 of 2/);
  assert.equal(state.book.workArea, 'agent-engineering');

  for (const shelf of getBookshelves(catalog)) {
    for (const columns of [36, 74, 176]) {
      const pages = arrangePages(shelf, columns);
      assert.equal(pages.flatMap(({ books }) => books).length, shelf.books.length);
      for (const { books } of pages) {
        books.forEach((book, index) => {
          assert.ok(book.x + 3 <= columns);
          assert.ok(index === 0 || book.x >= books[index - 1].x + 3);
        });
      }
    }
  }
});

test('the mouse pulls a shelf out, walks along it, opens a book and puts the shelf back', () => {
  const { state, app, screen, point } = openBrowser();
  const label = app.find('Marketing');
  app.click(label.x, label.y);
  assert.match(screen(), /Marketing 51 .*put back/);
  const { book } = state;
  const at = app.find('Foundation');
  app.wheel(at.x + 1, at.y + 8, 'down');
  const second = state.book;
  assert.notEqual(second, book);

  point(at.x + 10, at.y + 8);
  const over = state.hover;
  assert.ok(over.name && over !== second);
  assert.match(screen(), new RegExp(`▌ ${over.name} `));
  assert.equal(state.book, second);
  app.click(at.x + 10, at.y + 8);
  assert.equal(state.book, over);

  const back = app.find('put back');
  app.click(back.x, back.y);
  assert.equal(state.isShelfOut, false);
  const again = app.find('Marketing');
  app.click(again.x, again.y);
  app.click(at.x + 10, at.y + 8);
  assert.equal(state.mode, 'skill');
});

test('a search looks on every shelf, and the shelf that was out comes back after it', () => {
  const { app, press, screen, state } = openBrowser();
  press('tab', 'enter');
  app.type('pdf');
  assert.doesNotMatch(screen(), /put back/);
  assert.match(screen(), /█ pdf /);
  press('escape');
  assert.equal(state.query, '');
  assert.match(screen(), /put back/);
});

test('in a short window a shelf opens as a list', () => {
  const { press, state } = openBrowser({ columns: 80, rows: 22 });
  press('tab', 'enter');
  assert.deepEqual([state.mode, state.shelf, state.isShelfOut], ['list', 'backend', false]);
});

test('the pointer shows a book without losing the one the keys chose', () => {
  const { app, state, point, press, screen } = openBrowser();
  const { x, y } = app.find('Backend');
  point(x + 22, y);
  const { name } = state.hover;
  assert.match(screen(), new RegExp(`▌ ${name} `));
  assert.equal(app.find('frontend-design') !== null, true);
  point(0, 0);
  assert.equal(state.hover, null);
  assert.match(screen(), /▌ frontend-design /);
  // A key takes over from a pointer that rests on a book.
  point(x + 22, y);
  press('right');
  assert.equal(state.hover, null);
  assert.equal(state.book.workArea, 'frontend');
});

test('Home, End, PgUp and PgDn work on the bookcase', () => {
  const { press, state, catalog } = openBrowser();
  const shelves = getBookshelves(catalog);
  press('home');
  assert.equal(state.book, shelves[0].books[0]);
  press('end');
  assert.equal(state.book, shelves[0].books.at(-1));
  press('pagedown');
  assert.equal(state.book.workArea, shelves.at(-1).id);
  press('pageup');
  assert.equal(state.book.workArea, shelves[0].id);
});

test('things move only for a moment, and then no frame is drawn', () => {
  const { app, press, count, rest, screen, point } = openBrowser({ motion: true });
  rest();
  const still = () => {
    const before = count.draws;
    rest();
    return count.draws === before;
  };
  assert.ok(still(), 'after it opened');
  const steps = [
    () => press('right'),
    () => app.type('design'),
    () => press('escape'),
    () => press('tab', 'enter'),
    () => press('escape'),
    () => point(24, app.find('Mobile').y),
  ];
  for (const [index, step] of steps.entries()) {
    const before = screen();
    step();
    const first = screen();
    rest();
    assert.notEqual(screen(), before, `step ${index}`);
    assert.notEqual(first, screen(), `step ${index} moves`);
    assert.ok(still(), `step ${index} comes to rest`);
  }
});

test('without motion everything is in place at once', () => {
  const { app, press, count } = openBrowser();
  for (const act of [() => press('right'), () => app.type('design'), () => press('escape', 'tab', 'enter')]) {
    act();
    const { draws } = count;
    const now = app.screen().join('\n');
    for (let frame = 0; frame < 30; frame++) app.advance(16);
    assert.equal(app.screen().join('\n'), now);
    assert.equal(count.draws, draws);
  }
});

test('a book that is being installed goes up and down, and then drops into place', () => {
  const { app, state, rest, catalog, count } = openBrowser({ motion: true });
  rest();
  const { name } = getBookshelves(catalog)[1].books[0];
  const { x, y } = app.find('Backend');
  const column = () => [-1, 0, 1].map((row) => app.cell(x + 22, y + row).text).join('');
  state.job = { names: [name] };
  const seen = new Set();
  // The spinner of the footer asks for these frames.
  for (let frame = 0; frame < 12; frame++) {
    app.advance(90);
    app.frame.redraw();
    seen.add(column());
  }
  assert.ok(seen.size > 3, [...seen].join(' '));
  assert.match(app.cell(x + 22, y + 2).text, /[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]/);

  state.job = null;
  skillOf(catalog, name).installStateLabel = 'Installed for every project';
  app.frame.redraw();
  rest();
  assert.equal(app.cell(x + 22, y + 2).text, '▘');
  const { draws } = count;
  rest();
  assert.equal(count.draws, draws);
});

test('at 80 by 24 every count is there, and the preview stands free', () => {
  const { app, catalog } = openBrowser({ columns: 80, rows: 24 });
  const lines = app.screen();
  for (const { title, skillCount } of catalog.areas) {
    assert.ok(
      lines.some((line) => new RegExp(`${title} +${skillCount} `).test(line)),
      title,
    );
  }
  const pills = lines.findIndex((line) => line.includes('Every skill'));
  const preview = lines.findIndex((line) => line.includes('▌ frontend-design'));
  assert.equal(lines[pills + 1].trim(), '');
  assert.equal(preview, pills + 2);
  assert.equal(lines[22].trim(), '');
});

test('text can be read, and green is only for what is installed', () => {
  for (const background of ['#16161e', '#1e1e2e', '#002b36', '#000000', '#fafafa', '#fdf6e3']) {
    const theme = pickTheme(background);
    const surfaces = [
      [background, theme],
      [theme.raised.surface.bg, theme.raised],
      [theme.overlay.surface.bg, theme.overlay],
      [theme.case.bg, theme.inCase],
    ];
    for (const [surface, roles] of surfaces) {
      const styles = [roles.text, roles.muted, roles.faint, roles.pill, ...[0, 1, 2, 3, 4, 5].map(roles.hue)];
      for (const { fg } of styles) assert.ok(contrast(fg, surface) >= 4.5, `${fg} on ${surface}`);
    }
    for (let hue = 0; hue < 6; hue++) {
      for (const shade of [0, 1]) {
        const { fg } = theme.spine(hue, shade);
        assert.ok(contrast(fg, theme.case.bg) >= 3, `${fg} on ${background}`);
        assert.notEqual(fg, theme.installed.fg);
        const title = theme.title(hue, shade, { isLit: true });
        assert.ok(contrast(title.fg, title.bg) >= 4.5, `${title.fg} on ${title.bg}`);
      }
    }
  }
});

test('a word that all names of a branch start with moves to its sign', () => {
  assert.equal(sharedWord(['principle-a', 'principle-b', 'principle-c']), 'principle-');
  assert.equal(sharedWord(['principle-a', 'principled']), '');
  assert.equal(sharedWord(['pdf', 'docx', 'pptx']), '');
});

test('a right click asks for the menu of a book', () => {
  const { app, browser } = openBrowser();
  const { x, y } = app.find('Backend');
  assert.doesNotThrow(() => app.input(`\u001b[<2;${x + 23};${y + 1}M`));
  assert.equal(browser.state.mode, 'home');
});

test('a window of any size shows the bookcase and a shelf that is out', () => {
  for (const [columns, rows] of [
    [40, 12],
    [40, 24],
    [60, 24],
    [80, 23],
    [112, 33],
    [180, 50],
    [240, 70],
  ]) {
    const { press, app, state, screen } = openBrowser({ columns, rows, motion: true });
    press('tab', 'enter');
    for (let frame = 0; frame < 30; frame++) app.advance(16);
    press('end', 'pagedown', 'up', 'down', 'escape');
    app.type('design');
    app.advance(50);
    press('down', 'pagedown');
    assert.ok(state.mode, `${columns} by ${rows}`);
    assert.match(screen(), /design/);
  }
});
