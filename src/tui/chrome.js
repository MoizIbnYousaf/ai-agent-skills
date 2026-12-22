import { Input, drawMeter, paint, text, truncate, widthOf } from '../../vendor/tui/index.js';
import { findAction, getHints, keyFor } from './keys.js';
import { getSets } from './rows.js';
import { drawSpans } from './views/draw.js';
import { drawLogo } from './views/wordmark.js';

const SPINNER_MS = 90;
const SPINNER = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏';

const ELAPSED_AFTER_MS = 3000;
const METER_COLUMNS = 10;

const widthOfHint = ({ keys, label }) => widthOf(`${keys.map(({ key }) => key).join(' ')} ${label}`) + 3;

/**
 * The hints that fit on one line. The way back, help and quit stay as long as they can, and what does not fit
 * is behind "More", which is always there.
 */
export function fitHints(hints, columns, important = []) {
  const widthOfAll = (list) => list.reduce((sum, hint) => sum + widthOfHint(hint), -3);
  const staying = [...important, 'updateAll', 'more', 'back', 'quit', 'help'];
  const shown = [...hints];
  while (shown.length > 1 && widthOfAll(shown) > columns) {
    const spare = shown.findLastIndex(({ action }) => !staying.includes(action));
    const next = ['help', 'quit', 'back']
      .map((action) => shown.findIndex((hint) => hint.action === action))
      .find((index) => index !== -1);
    shown.splice(spare === -1 ? (next ?? 0) : spare, 1);
  }
  return shown;
}

/** Seconds, or minutes and seconds. */
const formatElapsed = (ms) => {
  const seconds = Math.floor(ms / 1000);
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
};

/** The parts around both screens: the header, the search box and the footer. */
export function createChrome(app) {
  const { state } = app;

  function drawHeader(frame, rect, theme) {
    const { skills } = app.rowsNow();
    const isFiltered = skills.length !== app.catalog.skills.length;
    const total = app.catalog.skills.length;
    const count = isFiltered ? `${skills.length} of ${total}` : `${total} skills`;
    const installed = app.catalog.skills.filter((skill) => skill.installStateLabel).length;
    const isWide = rect.columns >= 70;
    const parts = [
      ...(installed > 0 && isWide
        ? [{ text: `${installed} installed`, run: app.showInstalled, hover: 'installed' }]
        : []),
      { text: count, run: app.openNumbers, hover: 'numbers' },
    ];
    const columns = parts.reduce((sum, part) => sum + widthOf(part.text) + 3, -3);
    const end = drawLogo(frame, rect.x, rect.y, theme, Math.min(6, app.bookshelves.length || 1));
    const name = truncate(app.title, rect.x + rect.columns - end - columns - 3);
    text(frame, end + 1, rect.y, name, theme.strong);
    app.hits.push({ ...rect, columns: end + 1 + widthOf(name) - rect.x, run: app.goHome });
    let x = rect.x + rect.columns - columns;
    for (const part of parts) {
      const isOver = state.hover === part.hover;
      const style = isOver ? { ...theme.accent, underline: true } : theme.muted;
      const next = text(frame, x, rect.y, part.text, style, rect);
      app.hits.push({ x, y: rect.y, columns: next - x, rows: 1, run: part.run, hover: part.hover });
      x = part === parts.at(-1) ? next : text(frame, next, rect.y, ' · ', theme.muted, rect);
    }
  }

  /** The button that opens the sets, at the right end of the search box. Returns the columns it takes. */
  function drawSetButton(frame, row, theme) {
    if (getSets(app.catalog).length === 0) return 0;
    const set = app.currentSet();
    const label = ` ${truncate(set ? set.title : 'Sets', Math.floor(row.columns / 3))} ▾ `;
    const columns = widthOf(label);
    const x = row.x + row.columns - columns;
    const style = set ? theme.pillOn : theme.raised.button;
    const button = { text: label, style, run: app.actions.pickSet, hover: 'sets' };
    drawSpans(frame, { ...row, x, columns }, row.y, [button], app.hits, state.hover);
    return columns + 1;
  }

  /** What to say of a search in one set or shelf, from the most words to the fewest, with a way out of it. */
  function describeNarrowing() {
    const narrowing = app.getNarrowing();
    if (!narrowing) return [];
    const all = narrowing.hidden > 0 ? `search all ${narrowing.total}` : 'search all';
    return [
      [`in ${narrowing.name} · `, `${all} ^l`],
      [`in ${narrowing.name} · `, 'search all'],
      ['', `${all} ^l`],
      ['', 'all ^l'],
    ];
  }

  /** At the right end of the text field: where the search looks, and a cross that clears it. Returns their columns. */
  function drawSearchEnd(frame, field, theme) {
    if (!state.query) return 0;
    const { raised } = theme;
    const cross = { text: ' ✕ ', style: raised.muted, run: () => app.filter({ query: '' }), hover: 'clear' };
    const room = field.columns - 3 - Math.min(widthOf(state.query) + 2, Math.floor(field.columns / 2));
    const [place, all] = describeNarrowing().find(([left, right]) => widthOf(left + right) <= room) || [];
    const spans = [
      ...(all
        ? [
            { text: place, style: raised.muted },
            { text: all, style: raised.accent, run: app.actions.searchAll, hover: 'search-all' },
          ]
        : []),
      cross,
    ];
    const columns = spans.reduce((sum, span) => sum + widthOf(span.text), 0);
    const end = { ...field, x: field.x + field.columns - columns, columns };
    drawSpans(frame, end, field.y, spans, app.hits, state.hover);
    return columns + 1;
  }

  function drawSearch(frame, rect, theme) {
    const { raised } = theme;
    const isActive = state.mode === 'search' || state.mode === 'home';
    const middle = { ...rect, y: rect.y + Math.floor(rect.rows / 2), rows: 1 };
    if (rect.rows === 3 && theme.raisedEdge) {
      text(frame, rect.x, rect.y, '▄'.repeat(rect.columns), theme.raisedEdge);
      text(frame, rect.x, rect.y + 2, '▀'.repeat(rect.columns), theme.raisedEdge);
    }
    paint(frame, middle, raised.surface);
    app.hits.push({ ...rect, run: app.actions.search });

    text(frame, middle.x + 1, middle.y, '⌕', isActive ? raised.accent : raised.muted);
    const used = drawSetButton(frame, { ...middle, columns: middle.columns - 1 }, theme);
    const field = { ...middle, x: middle.x + 3, columns: middle.columns - 5 - used };
    field.columns -= drawSearchEnd(frame, field, theme);
    const placeholder = truncate(
      state.mode === 'home' ? 'Type to search by name, topic or author' : 'Search by name, topic or author',
      field.columns,
    );
    if (!isActive || state.dialog || state.help) {
      const style = state.query ? raised.strong : raised.faint;
      text(frame, field.x, field.y, state.query || placeholder, style, field);
      return;
    }
    // Without text there is nothing to edit, and the arrows belong to the bookcase. `keys` starts a search.
    if (state.mode === 'home' && !state.query) {
      text(frame, field.x, field.y, placeholder, raised.faint, field);
      frame.cursor = { x: field.x, y: field.y };
      return;
    }
    Input.Root(
      frame,
      {
        id: 'search',
        label: 'Search skills',
        value: state.query,
        placeholder,
        autoFocus: true,
        // Out of the Tab order, so that Tab reaches onKey and changes the shelf.
        tabIndex: -1,
        onValueChange: (query) => app.filter({ query }),
        onKey: (key) => Boolean(findAction(key, state.mode, app.context())) && app.keys(key),
        theme: { surface: raised.text, primary: raised.strong, muted: raised.faint },
      },
      (root) => Input.Field(root, field),
    );
  }

  /** What runs now or what just happened, at the left of the footer. Null when there is nothing to say. */
  function getNews(columns) {
    const job = state.job || (state.check && { ...state.check, canCancel: true });
    if (job) {
      const spin = SPINNER[Math.floor(app.now() / SPINNER_MS) % SPINNER.length];
      const elapsed = app.now() - job.startedAt;
      const label = job.isCanceled ? 'Canceling' : job.label;
      const details = [
        job.total > 1 && `${job.done} of ${job.total}`,
        elapsed >= ELAPSED_AFTER_MS && formatElapsed(elapsed),
        state.job && state.queued > 0 && `${state.queued} waiting`,
      ].filter(Boolean);
      const canCancel = job.canCancel && !job.isCanceled;
      const after = `${details.map((detail) => ` · ${detail}`).join('')}   `;
      const used = widthOf(after) + 2 + (canCancel ? 16 : 0) + (job.total > 1 ? METER_COLUMNS + 1 : 0);
      return {
        tone: 'text',
        mark: `${spin} `,
        message: `${truncate(`${label}…`, Math.max(8, columns - used))}`,
        after,
        meter: job.total > 1 ? job.done / job.total : null,
        offer: canCancel ? { key: 'ctrl+x', label: 'cancel', action: 'cancelJob' } : null,
      };
    }
    if (!state.status) return null;
    const { tone, message, offer } = state.status;
    const used = offer ? widthOf(`${offer.key} ${offer.label}`) + 6 : 0;
    const mark = tone === 'ok' ? '✓ ' : '! ';
    return { tone, mark, message: truncate(message, columns - used - 2), after: '   ', meter: null, offer };
  }

  function drawFooter(frame, rect, theme) {
    const news = getNews(rect.columns);
    let { x } = rect;
    if (news) {
      x = text(frame, x, rect.y, news.mark, news.tone === 'text' ? theme.accent : theme[news.tone], rect);
      if (news.meter !== null) {
        const meter = { x, y: rect.y, columns: METER_COLUMNS, rows: 1 };
        drawMeter(frame, meter, news.meter, { style: theme.accent, track: theme.faint });
        x += METER_COLUMNS + 1;
      }
      x = text(frame, x, rect.y, news.message, theme[news.tone], rect);
      x = text(frame, x, rect.y, news.after, theme.muted, rect);
      if (news.offer) {
        const { action, label } = news.offer;
        // While typing, only the keys with ctrl are free.
        const key = keyFor(action, state.mode, app.context()) || news.offer.key;
        const start = x;
        x = text(frame, x, rect.y, key, theme.accent, rect);
        x = text(frame, x, rect.y, ` ${label}   `, theme.muted, rect);
        app.hits.push({ x: start, y: rect.y, columns: x - start - 3, rows: 1, run: app.actions[action] });
      }
    }
    const room = rect.x + rect.columns - x;
    if (room >= 6) drawHints(frame, { ...rect, x, columns: room }, theme, news?.offer?.action);
  }

  function drawHints(frame, rect, theme, shownAction) {
    const context = app.context();
    const hints = getHints(state.mode, context).filter(({ action }) => action !== shownAction);
    const at = hints.findIndex(({ action }) => ['back', 'help', 'quit'].includes(action));
    hints.splice(at === -1 ? hints.length : at, 0, {
      action: 'more',
      label: 'More',
      keys: [{ key: '⋯', action: 'more' }],
    });
    const picked =
      state.picked.size > 0 && state.mode !== 'skill'
        ? [{ text: `${state.picked.size} chosen   `, style: theme.strong }]
        : [];
    const used = picked.reduce((sum, span) => sum + widthOf(span.text), 0);
    const spans = fitHints(hints, rect.columns - used, picked.length > 0 ? ['install'] : []).flatMap(
      ({ keys, label }) => [
        ...keys.map(({ key, action }, index) => ({
          text: index === 0 ? key : ` ${key}`,
          style: theme.accent,
          run: app.actions[action],
        })),
        { text: ` ${label}`, style: theme.muted, run: app.actions[keys[0].action] },
        { text: '   ', style: theme.muted },
      ],
    );
    drawSpans(frame, rect, rect.y, [...picked, ...spans], app.hits);
  }

  return { drawHeader, drawSearch, drawFooter };
}
