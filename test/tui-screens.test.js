import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';

import { render } from 'ink';

import { createLibraryContext } from '../src/library/context.js';
import { App } from '../src/tui/app.js';
import { buildCatalog } from '../src/tui/catalog.js';
import { html } from '../src/tui/html.js';
import { ROOT } from './helpers.js';

const ENTER = '\r';
const ESCAPE = '\u001b';
const RIGHT = '\u001b[C';

/** Render the whole app against fake streams, so tests can press keys and read frames. */
function openApp(t, { columns = 110, rows = 34 } = {}) {
  const libraryContext = createLibraryContext(ROOT, 'bundled');
  const stdout = Object.assign(new EventEmitter(), {
    columns,
    rows,
    isTTY: true,
    frame: '',
    write(frame) {
      if (frame.trim()) this.frame = frame;
    },
  });
  const stdin = Object.assign(new EventEmitter(), {
    isTTY: true,
    queue: [],
    setEncoding() {},
    setRawMode() {},
    resume() {},
    pause() {},
    ref() {},
    unref() {},
    read() {
      return this.queue.shift() ?? null;
    },
  });

  const app = render(
    html`<${App}
      catalog=${buildCatalog(libraryContext)}
      scope="global"
      agent=${null}
      onExit=${() => {}}
      libraryContext=${libraryContext}
    />`,
    { stdout, stdin, stderr: stdout, debug: true, exitOnCtrlC: false, patchConsole: false },
  );
  t.after(() => app.unmount());

  /** Wait for a screen that matches, or fail and show what was on it. */
  async function see(pattern) {
    for (let attempt = 0; attempt < 100; attempt++) {
      if (pattern.test(stdout.frame)) return;
      await sleep(30);
    }
    assert.match(stdout.frame, pattern);
  }

  function press(key) {
    stdin.queue.push(key);
    stdin.emit('readable');
  }

  /** Type one key at a time, letting the app draw between keys. */
  async function type(text) {
    for (const key of text) {
      press(key);
      await sleep(20);
    }
  }

  return { see, press, type };
}

test('the home screen shows the shelves', async (t) => {
  const app = openApp(t, { rows: 60 });
  await app.see(/Start with a shelf\.[^]*Frontend[^]*Backend[^]*Mobile/);
  await app.see(/Workflow[^]*Agent Engineering[^]*Marketing/);
});

for (const [name, size] of [
  ['wide', { columns: 160, rows: 50 }],
  ['regular', { columns: 110, rows: 34 }],
  ['small', { columns: 80, rows: 24 }],
]) {
  test(`a shelf opens down to one skill in a ${name} terminal`, async (t) => {
    const app = openApp(t, size);
    await app.see(/Frontend/);
    app.press(RIGHT);
    app.press(ENTER);
    await app.see(/Backend[^]*Architecture/);
    app.press(ENTER);
    await app.see(/BRANCH|LANE|picks?|verified/);
    app.press(ENTER);
    await app.see(/i Install/);
    app.press('i');
    await app.see(/Install to|scope|Global|global/);
  });
}

test('the sources and installed views open from the home screen', async (t) => {
  const app = openApp(t);
  await app.see(/Frontend/);
  app.press('r');
  await app.see(/anthropics\/skills|MoizIbnYousaf|openai\/skills/);
  app.press('e');
  await app.see(/Standard scope installs only/);
});

test('search lists matching skills', async (t) => {
  const app = openApp(t);
  await app.see(/Frontend/);
  app.press('/');
  await app.see(/[Ss]earch/);
  app.press('swiftui');
  await app.see(/Swiftui Pro/);
});

test('help opens and closes', async (t) => {
  const app = openApp(t);
  await app.see(/Frontend/);
  app.press('?');
  await app.see(/quit[^]*/);
  app.press(ESCAPE);
  await app.see(/Start with a shelf/);
});

/** Open the first skill on the first shelf. */
async function openFirstSkill(app) {
  await app.see(/Frontend/);
  app.press(ENTER);
  await app.see(/lane|branch/i);
  app.press(ENTER);
  await app.see(/BRANCH/);
  app.press(ENTER);
  await app.see(/DETAIL/);
}

test('a text field accepts the letters that are shortcuts elsewhere', async (t) => {
  const app = openApp(t);
  await openFirstSkill(app);
  app.press('c');
  await app.see(/Curate this pick/);
  app.press(ENTER);
  await app.see(/Move shelf/);
  await app.type(' bqjk');
  await app.see(/ bqjk/);
});

test('the command palette can be filtered with any letter', async (t) => {
  const app = openApp(t);
  await app.see(/Frontend/);
  app.press(':');
  await app.see(/Command palette/);
  await app.type('house');
  await app.see(/Cycle house theme/);
  app.press(ENTER);
  await app.see(/Emerald Stack/);
});

test('the footer names the view that is open', async (t) => {
  const app = openApp(t);
  await app.see(/SHELVES/);
  app.press('r');
  await app.see(/SOURCES/);
  app.press('e');
  await app.see(/INSTALLED/);
});
