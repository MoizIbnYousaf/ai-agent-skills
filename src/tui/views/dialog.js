import { Input, drawBox, inset, paint, text, truncate, widthOf, wrap } from '../../../vendor/tui/index.js';
import { drawRight, drawScrollbar, drawSpans } from './draw.js';
import { scrollTo } from './skill-list.js';

const MAX_COLUMNS = 72;

function openPanel(frame, { title, columns, rows }, theme) {
  const rect = {
    x: Math.floor((frame.rect.columns - columns) / 2),
    y: Math.max(0, Math.floor((frame.rect.rows - rows) / 2)),
    columns,
    rows,
  };
  paint(frame, rect, theme.panel);
  const inner = drawBox(frame.cells, rect, {
    border: 'rounded',
    style: frame.styles.style({ ...theme.panel, ...theme.borderOn }),
    title: truncate(title, columns - 6),
    titleStyle: frame.styles.style({ ...theme.panel, ...theme.accent }),
  });
  return inset(inner, [1, 2]);
}

function drawMenu(frame, area, { items, index }, { theme, choose, hits }) {
  const top = scrollTo(0, index, { rows: area.rows, total: items.length });
  const labelColumns = Math.min(
    Math.max(...items.map((item) => widthOf(item.label))),
    items.some((item) => item.note) ? Math.floor(area.columns / 2) : area.columns,
  );

  items.slice(top, top + area.rows).forEach((item, offset) => {
    const isSelected = top + offset === index;
    const row = { ...area, x: area.x - 1, columns: area.columns + 1, y: area.y + offset, rows: 1 };
    if (isSelected) paint(frame, row, theme.row);
    text(frame, row.x, row.y, isSelected ? '▎' : ' ', isSelected ? theme.rowBar : theme.panel);
    text(frame, area.x + 1, row.y, truncate(item.label, labelColumns), isSelected ? theme.row : theme.panel);
    const noteAt = area.x + labelColumns + 3;
    const room = area.x + area.columns - noteAt - 1;
    if (item.note && room > 3) {
      const style = isSelected ? theme.rowTag : { ...theme.panel, ...theme.muted };
      text(frame, noteAt, row.y, truncate(item.note, room), style);
    }
    hits.push({ ...row, run: () => choose(top + offset) });
  });
  const inside = { ...area, columns: area.columns + 2 };
  drawScrollbar(frame, inside, { offset: top, total: items.length }, { ...theme.panel, ...theme.borderOn });
}

/** A question on top of everything else: a menu, one line of text, or a message. */
export function drawDialog(frame, dialog, options) {
  const { theme, setValue, submit } = options;
  const columns = Math.min(MAX_COLUMNS, frame.rect.columns - 2);
  const note = dialog.note ? wrap(dialog.note, columns - 6) : [];
  const isMenu = Boolean(dialog.items);
  const space = frame.rect.rows - note.length - 8;
  const bodyRows = isMenu ? Math.max(1, Math.min(dialog.items.length, space)) : 1;
  const noteRows = note.length > 0 ? note.length + 1 : 0;

  const area = openPanel(frame, { title: dialog.title, columns, rows: noteRows + bodyRows + 6 }, theme);
  const muted = { ...theme.panel, ...theme.muted };
  note.forEach((line, index) => text(frame, area.x, area.y + index, line, muted, area));

  const body = { ...area, y: area.y + noteRows, rows: bodyRows };
  if (isMenu) {
    drawMenu(frame, body, dialog, options);
  } else {
    text(frame, body.x, body.y, '›', { ...theme.panel, ...theme.accent });
    Input.Root(
      frame,
      {
        id: `dialog-${dialog.title}`,
        label: dialog.title,
        value: dialog.value,
        autoFocus: true,
        onValueChange: setValue,
        onSubmit: submit,
        theme: { surface: theme.panel, primary: theme.panel, muted },
      },
      (root) => Input.Field(root, { ...body, x: body.x + 2, columns: body.columns - 2 }),
    );
  }

  const hints = [
    { text: '⏎', style: { ...theme.panel, ...theme.accent } },
    { text: isMenu ? ' choose   ' : ' save   ', style: muted },
    { text: 'esc', style: { ...theme.panel, ...theme.accent } },
    { text: ' cancel', style: muted },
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

  const area = openPanel(frame, { title: 'Keys', columns, rows: down + 4 }, theme);
  const border = { ...area, y: area.y - 2, columns: area.columns + 1, rows: 1 };
  drawRight(frame, border, border.y, ' any key closes ', {
    ...theme.panel,
    ...theme.muted,
  });
  rows.slice(0, down * across).forEach((row, index) => {
    const x = area.x + Math.floor(index / down) * (cell + 4);
    const y = area.y + (index % down);
    text(frame, x, y, row.keys, { ...theme.panel, ...theme.accent }, area);
    text(frame, x + keyColumns + 2, y, row.help, theme.panel, area);
  });
}
