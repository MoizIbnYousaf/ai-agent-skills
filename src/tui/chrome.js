import { Input, paint, text, truncate, widthOf } from '../../vendor/tui/index.js';
import { findAction, getHints } from './keys.js';
import { getSets } from './rows.js';
import { drawRight, drawSpans } from './views/draw.js';
import { drawLogo } from './views/wordmark.js';

const SPINNER_MS = 90;
const SPINNER = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏';

/** The hints that fit on one line. The last ones, help and quit, always stay. */
function fitHints(hints, columns) {
  const widthOfAll = (list) => list.reduce((sum, { key, label }) => sum + widthOf(`${key} ${label}`) + 3, -3);
  const shown = [...hints];
  while (shown.length > 2 && widthOfAll(shown) > columns) shown.splice(-3, 1);
  return shown;
}

/** The parts around both screens: the header, the search box and the footer. */
export function createChrome(app) {
  const { state } = app;

  function drawHeader(frame, rect, theme) {
    const { skills } = app.rowsNow();
    const isFiltered = skills.length !== app.catalog.skills.length;
    const count = isFiltered ? `${skills.length} of ${app.catalog.skills.length}` : `${skills.length} skills`;
    const end = drawLogo(frame, rect.x, rect.y, theme, Math.min(6, app.bookshelves.length || 1));
    const name = truncate(app.title, rect.x + rect.columns - end - widthOf(count) - 3);
    text(frame, end + 1, rect.y, name, theme.strong);
    app.hits.push({ ...rect, columns: end + 1 + widthOf(name) - rect.x, run: app.goHome });
    drawRight(frame, rect, rect.y, count, theme.muted);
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

  function drawFooter(frame, rect, theme) {
    if (state.busy) {
      const spin = SPINNER[Math.floor(Date.now() / SPINNER_MS) % SPINNER.length];
      drawSpans(frame, rect, rect.y, [
        { text: `${spin} `, style: theme.accent },
        { text: truncate(`${state.busy}…`, rect.columns - 2), style: theme.text },
      ]);
      return;
    }
    if (state.status) {
      const { tone, message } = state.status;
      const mark = tone === 'ok' ? '✓ ' : '! ';
      drawSpans(frame, rect, rect.y, [{ text: truncate(mark + message, rect.columns), style: theme[tone] }]);
      return;
    }
    const spans = fitHints(getHints(state.mode, app.context()), rect.columns).flatMap(
      ({ key, label, action }) => [
        { text: key, style: theme.accent, run: app.actions[action] },
        { text: ` ${label}   `, style: theme.muted },
      ],
    );
    drawSpans(frame, rect, rect.y, spans, app.hits);
  }

  return { drawHeader, drawSearch, drawFooter };
}
