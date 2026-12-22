import { Input, drawBox, inset, paint, text, truncate, widthOf, wrap } from '../../../vendor/tui/index.js';
import { drawRight, drawScrollbar, drawSpans } from './draw.js';
import { scrollTo } from './skill-list.js';

const MAX_COLUMNS = 72;

/** A panel in the middle of the screen. Its title stands on a band of color, or in a border without colors. */
function openPanel(frame, { title, columns, rows }, theme, hits = []) {
  const rect = {
    x: Math.floor((frame.rect.columns - columns) / 2),
    y: Math.max(0, Math.floor((frame.rect.rows - rows) / 2)),
    columns,
    rows,
  };
  paint(frame, rect, theme.overlay.surface);
  // A click on the panel itself does nothing. Only one next to it closes it.
  hits.push({ ...rect, run: () => {} });
  if (theme.raisedEdge) {
    paint(frame, { ...rect, rows: 1 }, theme.buttonOn);
    text(frame, rect.x + 3, rect.y, truncate(title, columns - 6), theme.buttonOn);
  } else {
    drawBox(frame.cells, rect, {
      border: 'rounded',
      style: frame.styles.style(theme.accent),
      title: truncate(title, columns - 6),
      titleStyle: frame.styles.style(theme.accent),
    });
  }
  // Only one row stays free at the bottom.
  const area = inset(rect, [2, 3]);
  return { ...area, rows: area.rows + 1 };
}

function drawMenu(frame, area, { items, index }, { theme, choose, hits }) {
  const { overlay } = theme;
  const chosen = theme.row(0, true);
  const top = scrollTo(0, index, { rows: area.rows, total: items.length });
  const labelColumns = Math.min(
    Math.max(...items.map((item) => widthOf(item.label))),
    items.some((item) => item.note) ? Math.floor(area.columns / 2) : area.columns,
  );

  items.slice(top, top + area.rows).forEach((item, offset) => {
    const isSelected = top + offset === index;
    const row = { ...area, x: area.x - 1, columns: area.columns + 1, y: area.y + offset, rows: 1 };
    if (isSelected) paint(frame, row, chosen.surface);
    text(frame, row.x, row.y, isSelected ? '▌' : ' ', isSelected ? chosen.mark : overlay.text);
    const label = truncate(item.label, labelColumns);
    text(frame, area.x + 1, row.y, label, isSelected ? chosen.text : overlay.text);
    const noteAt = area.x + labelColumns + 3;
    const room = area.x + area.columns - noteAt - 1;
    if (item.note && room > 3) {
      const style = isSelected ? chosen.note : overlay.muted;
      text(frame, noteAt, row.y, truncate(item.note, room), style);
    }
    hits.push({ ...row, run: () => choose(top + offset) });
  });
  const inside = { ...area, columns: area.columns + 2 };
  drawScrollbar(frame, inside, { offset: top, total: items.length }, overlay.muted);
}

/** A question on top of everything else: a menu, one line of text, or a message. */
export function drawDialog(frame, dialog, options) {
  const { theme, setValue, submit } = options;
  const { overlay } = theme;
  const columns = Math.min(MAX_COLUMNS, frame.rect.columns - 2);
  const note = dialog.note ? wrap(dialog.note, columns - 6) : [];
  const isMenu = Boolean(dialog.items);
  const space = frame.rect.rows - note.length - 7;
  const bodyRows = isMenu ? Math.max(1, Math.min(dialog.items.length, space)) : 1;
  const noteRows = note.length > 0 ? note.length + 1 : 0;

  const area = openPanel(
    frame,
    { title: dialog.title, columns, rows: noteRows + bodyRows + 5 },
    theme,
    options.hits,
  );
  note.forEach((line, index) => text(frame, area.x, area.y + index, line, overlay.muted, area));

  const body = { ...area, y: area.y + noteRows, rows: bodyRows };
  if (isMenu) {
    drawMenu(frame, body, dialog, options);
  } else {
    text(frame, body.x, body.y, '›', overlay.accent);
    Input.Root(
      frame,
      {
        id: `dialog-${dialog.title}`,
        label: dialog.title,
        value: dialog.value,
        autoFocus: true,
        onValueChange: setValue,
        onSubmit: submit,
        theme: { surface: overlay.text, primary: overlay.text, muted: overlay.faint },
      },
      (root) => Input.Field(root, { ...body, x: body.x + 2, columns: body.columns - 2 }),
    );
  }

  const hints = [
    { text: '⏎', style: overlay.accent },
    { text: isMenu ? ' choose   ' : ' save   ', style: overlay.muted },
    { text: 'esc', style: overlay.accent },
    { text: dialog.back ? ' back' : ' cancel', style: overlay.muted },
  ];
  drawSpans(frame, area, body.y + bodyRows + 1, hints);
}

/** Every key that works here, in one or two columns. */
export function drawHelp(frame, rows, theme) {
  const keyColumns = Math.max(...rows.map((row) => widthOf(row.keys)));
  const cell = keyColumns + 2 + Math.max(...rows.map((row) => widthOf(row.help)));
  const space = Math.max(1, frame.rect.rows - 6);
  const across = rows.length > space && cell * 2 + 10 <= frame.rect.columns ? 2 : 1;
  const down = Math.min(space, Math.ceil(rows.length / across));
  const columns = Math.min(frame.rect.columns - 2, cell * across + (across - 1) * 4 + 6);

  const area = openPanel(frame, { title: 'Keys', columns, rows: down + 3 }, theme);
  const border = { ...area, y: area.y - 2, columns: area.columns + 1, rows: 1 };
  drawRight(frame, border, border.y, ' any key closes ', theme.raisedEdge ? theme.buttonOn : theme.muted);
  rows.slice(0, down * across).forEach((row, index) => {
    const x = area.x + Math.floor(index / down) * (cell + 4);
    const y = area.y + (index % down);
    text(frame, x, y, row.keys, theme.overlay.accent, area);
    text(frame, x + keyColumns + 2, y, row.help, theme.overlay.text, area);
  });
}
