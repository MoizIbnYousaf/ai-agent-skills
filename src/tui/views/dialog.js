import {
  CheckboxGroup,
  Dialog,
  Input,
  Listbox,
  definePrimitive,
  drawBox,
  drawMeter,
  inset,
  paint,
  text,
  truncate,
  widthOf,
  wrap,
} from '../../../vendor/tui/index.js';
import { drawPills, drawScrollbar, drawSpans } from './draw.js';
import { drawForm, planForm } from './form.js';
import { scrollTo } from './skill-list.js';

const MAX_COLUMNS = 72;
const FORM_COLUMNS = 84;
/** The most rows of a menu with tabs, which keeps its size. */
const TAB_ROWS = 12;
/** The title, the hints and the empty rows around what a panel holds. */
const MIN_NOTE_COLUMNS = 12;
const FRAME_ROWS = 5;

/** A place for the pointer. `mouse` sees what happens there, and returns true when that was all. */
const Pointer = definePrimitive({
  name: 'pointer',
  state: () => ({}),
  api: () => ({}),
  slots: (slot, Root) => ({
    Root,
    Area: slot('area', { mouse: (key, area) => area.props.mouse(key), draw: () => {} }),
  }),
});

const drawPointer = (frame, id, mouse) =>
  Pointer.Root(frame, { id, mouse, agent: 'hidden' }, (root) => Pointer.Area(root, frame.rect));

/** A panel in the middle of the screen. Its title stands on a band of color, or in a border without colors. */
function drawPanel(frame, rect, title, theme) {
  paint(frame, rect, theme.overlay.surface);
  if (theme.raisedEdge) {
    paint(frame, { ...rect, rows: 1 }, theme.buttonOn);
    text(frame, rect.x + 3, rect.y, truncate(title, rect.columns - 6), theme.buttonOn);
  } else {
    drawBox(frame.cells, rect, {
      border: 'rounded',
      style: frame.styles.style(theme.accent),
      title: truncate(title, rect.columns - 6),
      titleStyle: frame.styles.style(theme.accent),
    });
  }
  // Only one row stays free at the bottom.
  const area = inset(rect, [2, 3]);
  return { ...area, rows: area.rows + 1 };
}

/**
 * The native dialog of tui, with our own panel in it. While it is open nothing behind it gets a key or a click.
 * What its parts leave alone goes to `app.hits`: the hints in it, and the rest of the screen.
 */
function openModal(frame, { id, title, columns, rows, keys, close }, app, theme, drawBody) {
  const rect = {
    x: Math.floor((frame.rect.columns - columns) / 2),
    y: Math.max(0, Math.floor((frame.rect.rows - rows) / 2)),
    columns,
    rows,
  };
  const props = {
    id,
    label: title,
    title,
    open: true,
    keys,
    onOpenChange: close,
    glyphs: { border: 'none' },
  };
  Dialog.Root(frame, props, (root) =>
    Dialog.Content(root, rect, () => {
      drawPointer(frame, `${id}-behind`, (key) => app.handleMouse(key.mouse));
      drawBody(drawPanel(frame, rect, title, theme), rect);
      drawPointer(frame, `${id}-over`, app.watchMouse);
    }),
  );
}

/** One row of a menu: what it does, a note, how much it is, and the number that chooses it. */
function drawMenuRow(frame, row, { item, number, labelColumns, isSelected }, theme) {
  const { overlay } = theme;
  const chosen = theme.row(0, true);
  const noteStyle = isSelected ? chosen.note : overlay.muted;
  if (isSelected) paint(frame, row, chosen.surface);
  text(frame, row.x, row.y, isSelected ? '▌' : ' ', isSelected ? chosen.mark : overlay.text);
  text(frame, row.x + 2, row.y, truncate(item.label, labelColumns), isSelected ? chosen.text : overlay.text);
  const end = row.x + row.columns - 1;
  if (number <= 9) text(frame, end - 1, row.y, String(number), noteStyle);
  const noteAt = row.x + labelColumns + 4;
  const room = end - noteAt - 3;
  if (item.meter !== undefined && room > 8) {
    text(frame, noteAt, row.y, item.note.padStart(4), noteStyle);
    // Only as wide as the bar itself: next to each other, the rest of them would be noise.
    const cells = item.meter * (room - 6);
    const bar = { ...row, x: noteAt + 6, columns: Math.max(1, Math.ceil(cells)) };
    drawMeter(frame, bar, cells / bar.columns, { style: isSelected ? chosen.mark : overlay.accent });
  } else if (item.note && room >= Math.min(MIN_NOTE_COLUMNS, widthOf(item.note))) {
    text(frame, noteAt, row.y, truncate(item.note, room), noteStyle);
  }
}

/**
 * Labels go first: they get the columns that the notes do not need, and at least half of them. They get
 * all of them when the notes would be cut to a few letters.
 */
function getLabelColumns(items, columns) {
  const widest = (part) => Math.max(...items.map((item) => widthOf(item[part] || '')));
  const shared = Math.max(Math.floor(columns / 2), columns - widest('note') - 8);
  const isTight = columns - shared - 8 < Math.min(MIN_NOTE_COLUMNS, widest('note'));
  return Math.min(widest('label'), isTight ? columns - 3 : shared);
}

function drawMenu(frame, area, app, theme) {
  const { dialog } = app.state;
  const { items, index } = dialog;
  const values = items.map((item, position) => ({ value: `item-${position}`, label: item.label }));
  const top = scrollTo(0, index, { rows: area.rows, total: items.length });
  const labelColumns = getLabelColumns(items, area.columns);
  Listbox.Root(
    frame,
    {
      id: `menu-${dialog.id}`,
      label: dialog.title,
      items: values,
      value: '',
      highlighted: values[index].value,
      autoFocus: true,
      loop: false,
      wheelAsArrows: true,
      onHighlight: (value) => {
        dialog.index = values.findIndex((item) => item.value === value);
      },
      onValueChange: (value) => app.chooseFromDialog(values.findIndex((item) => item.value === value)),
    },
    (root) =>
      Listbox.Content(root, area, (content) => {
        items.slice(top, top + area.rows).forEach((item, offset) => {
          const at = top + offset;
          const row = { ...area, x: area.x - 1, columns: area.columns + 1, y: area.y + offset, rows: 1 };
          const options = { item, number: at + 1, labelColumns, isSelected: at === index };
          Listbox.Item(content, row, () => drawMenuRow(frame, row, options, theme), values[at]);
        });
      }),
  );
  drawScrollbar(
    frame,
    { ...area, columns: area.columns + 2 },
    { offset: top, total: items.length },
    theme.overlay.muted,
  );
}

function drawChecks(frame, area, app, theme) {
  const { dialog } = app.state;
  const { overlay } = theme;
  const chosen = theme.row(0, true);
  const { checks, value, index } = dialog;
  const top = scrollTo(0, index, { rows: area.rows, total: checks.length });
  const labelColumns = getLabelColumns(checks, area.columns);
  CheckboxGroup.Root(
    frame,
    {
      id: `checks-${dialog.id}`,
      label: dialog.title,
      items: checks,
      value,
      highlighted: checks[index].value,
      autoFocus: true,
      loop: false,
      onHighlight: (next) => {
        dialog.index = checks.findIndex((item) => item.value === next);
      },
      onValueChange: (next) => {
        dialog.value = next;
      },
      onSubmit: app.submitDialog,
    },
    (root) =>
      CheckboxGroup.Content(root, area, (content) => {
        checks.slice(top, top + area.rows).forEach((item, offset) => {
          const isSelected = top + offset === index;
          const row = { ...area, x: area.x - 1, columns: area.columns + 1, y: area.y + offset, rows: 1 };
          const isOn = value.includes(item.value);
          const draw = () => {
            if (isSelected) paint(frame, row, chosen.surface);
            text(frame, row.x, row.y, isSelected ? '▌' : ' ', isSelected ? chosen.mark : overlay.text);
            const mark = isOn ? '[✓] ' : '[ ] ';
            text(frame, row.x + 2, row.y, mark, isSelected ? chosen.text : isOn ? overlay.ok : overlay.muted);
            const label = truncate(item.label, labelColumns);
            text(frame, row.x + 6, row.y, label, isSelected ? chosen.text : overlay.text);
            const noteAt = row.x + labelColumns + 8;
            const note = truncate(item.note || '', row.x + row.columns - noteAt - 1);
            text(frame, noteAt, row.y, note, isSelected ? chosen.note : overlay.muted);
          };
          CheckboxGroup.Item(content, row, draw, item);
        });
      }),
  );
  drawScrollbar(
    frame,
    { ...area, columns: area.columns + 2 },
    { offset: top, total: checks.length },
    overlay.muted,
  );
}

function drawTextLine(frame, area, app, theme) {
  const { dialog } = app.state;
  const { overlay } = theme;
  text(frame, area.x, area.y, '›', overlay.accent);
  Input.Root(
    frame,
    {
      id: `text-${dialog.id}`,
      label: dialog.title,
      value: dialog.value,
      autoFocus: true,
      onValueChange: (value) => {
        dialog.value = value;
      },
      onSubmit: app.submitDialog,
      theme: { surface: overlay.text, primary: overlay.text, muted: overlay.faint },
    },
    (root) => Input.Field(root, { ...area, x: area.x + 2, columns: area.columns - 2 }),
  );
}

/** The keys of a dialog, which can all be clicked. */
function getDialogHints(dialog, app) {
  const back = ['esc', dialog.back ? 'back' : 'cancel', app.goBack];
  if (dialog.fields) {
    return [['tab', 'next', () => app.moveFocus(1)], ['ctrl+s', 'save', () => app.sendForm()], back];
  }
  if (dialog.checks) {
    const { value } = dialog.checks[dialog.index];
    const toggle = () => {
      const isOn = dialog.value.includes(value);
      dialog.value = isOn ? dialog.value.filter((other) => other !== value) : [...dialog.value, value];
    };
    return [['space', 'check', toggle], ['⏎', dialog.verb, app.submitDialog], back];
  }
  if (dialog.items) {
    const choose = ['⏎', 'choose', () => app.chooseFromDialog(dialog.index)];
    return dialog.tabs ? [choose, ['tab', 'next', () => app.turnTab(1)], back] : [choose, back];
  }
  return [['⏎', 'save', app.submitDialog], back];
}

function drawDialogHints(frame, area, y, hints, app, theme) {
  const { overlay } = theme;
  // The last one leads out, so it stays when there is no room for all of them.
  const widthFrom = (start) =>
    hints.slice(start).reduce((sum, [key, label]) => sum + widthOf(key) + widthOf(label) + 4, -3);
  const start = hints.findIndex((_, index) => widthFrom(index) <= area.columns);
  const spans = hints.slice(start).flatMap(([key, label, run]) => [
    { text: key, style: overlay.accent, run },
    { text: ` ${label}`, style: overlay.muted, run },
    { text: '   ', style: overlay.muted },
  ]);
  drawSpans(frame, area, y, spans, app.hits);
}

/** A question on top of everything else: a menu, boxes to check, a form, or one line of text. */
export function drawDialog(frame, app, theme) {
  const { dialog } = app.state;
  const { overlay } = theme;
  const rows = frame.rect.rows - FRAME_ROWS;
  const columns = Math.min(dialog.fields ? FORM_COLUMNS : MAX_COLUMNS, frame.rect.columns - 2);
  const choices = dialog.items || dialog.checks;
  const wanted = dialog.fields ? planForm(dialog, columns - 6).rows + 3 : choices ? choices.length : 1;
  const tabRows = dialog.tabs ? 2 : 0;

  const lines = dialog.note ? wrap(dialog.note, columns - 6) : [];
  const noteSpace = Math.max(1, rows - tabRows - Math.min(wanted, 3) - 1);
  const note = lines.slice(0, noteSpace);
  if (lines.length > noteSpace) note[noteSpace - 1] = truncate(`${note.at(-1)} …`, columns - 6);
  const headRows = tabRows + (note.length > 0 ? note.length + 1 : 0);
  // A panel with tabs keeps its size, so that they stay where they are.
  const tallest = dialog.tabs
    ? Math.min(TAB_ROWS, Math.max(...dialog.tabs.map((tab) => tab.items.length)))
    : wanted;
  const bodyRows = Math.max(1, Math.min(tallest, rows - headRows));

  const options = {
    id: `dialog-${dialog.id}`,
    title: dialog.title,
    columns,
    rows: headRows + bodyRows + FRAME_ROWS,
    keys: app.handleDialogKey,
    close: app.goBack,
  };
  openModal(frame, options, app, theme, (area, panel) => {
    app.hits = [
      { ...frame.rect, run: app.clickOutside },
      { ...panel, run: () => {} },
    ];
    note.forEach((line, index) => text(frame, area.x, area.y + index, line, overlay.muted, area));
    if (dialog.tabs) {
      const row = { ...area, y: area.y + headRows - 2, rows: 1 };
      const style = { ...theme, pill: overlay.pill, pillOn: overlay.pillOn, accent: overlay.accent };
      const choose = (tab) => app.turnTab(tab - dialog.tab);
      drawPills(frame, row, dialog.tabs, { active: dialog.tab, choose, theme: style, hits: app.hits });
    }
    drawDialogHints(frame, area, area.y + headRows + bodyRows + 1, getDialogHints(dialog, app), app, theme);
    const body = { ...area, y: area.y + headRows, rows: bodyRows };
    if (dialog.fields) drawForm(frame, body, app, theme);
    else if (dialog.items) drawMenu(frame, body, app, theme);
    else if (dialog.checks) drawChecks(frame, body, app, theme);
    else drawTextLine(frame, body, app, theme);
  });
}

/** Every key that works here and what the mouse does, in one or two columns that scroll. */
export function drawHelp(frame, app, theme) {
  const { help } = app.state;
  const { overlay } = theme;
  const rows = [...help.rows, ...help.mouse];
  const keyColumns = Math.max(...rows.map((row) => widthOf(row.keys)));
  const cell = keyColumns + 2 + Math.max(...rows.map((row) => widthOf(row.help)));
  const space = Math.max(1, frame.rect.rows - FRAME_ROWS);
  const across = rows.length > space && cell * 2 + 10 <= frame.rect.columns ? 2 : 1;
  const total = Math.ceil(rows.length / across);
  const down = Math.min(space, total);
  const columns = Math.min(frame.rect.columns - 2, cell * across + (across - 1) * 4 + 6);
  help.page = down;
  help.last = total - down;
  help.offset = Math.max(0, Math.min(help.offset ?? 0, help.last));
  const { offset } = help;

  const close = () => {
    app.state.help = null;
  };
  const options = {
    id: 'help',
    title: 'Keys and mouse',
    columns,
    rows: down + FRAME_ROWS,
    keys: app.handleHelpKey,
    close,
  };
  openModal(frame, options, app, theme, (area) => {
    const scroll = (step) => {
      help.offset += step;
    };
    app.hits = [{ ...frame.rect, run: close, wheel: scroll }];
    rows.forEach((row, index) => {
      const line = (index % total) - offset;
      if (line < 0 || line >= down) return;
      const x = area.x + Math.floor(index / total) * (cell + 4);
      text(frame, x, area.y + line, row.keys, overlay.accent, area);
      text(frame, x + keyColumns + 2, area.y + line, row.help, overlay.text, area);
    });
    const hints = [['esc', 'close', close]];
    if (help.last > 0) hints.unshift(['↑', 'up', () => scroll(-1)], ['↓', 'down', () => scroll(1)]);
    drawDialogHints(frame, area, area.y + down + 1, hints, app, theme);
    const track = { ...area, rows: down, columns: area.columns + 2 };
    drawScrollbar(frame, track, { offset, total }, overlay.muted);
  });
}
