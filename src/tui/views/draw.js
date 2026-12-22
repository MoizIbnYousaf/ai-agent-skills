import { text, truncate, widthOf } from '../../../vendor/tui/index.js';

/** A rectangle's right-hand column, just past its last cell. */
export const rightOf = (rect) => rect.x + rect.columns;

/** Draw pieces of text next to each other on one line. A piece with `run` can be clicked. */
export function drawSpans(frame, rect, y, spans, hits) {
  let x = rect.x;
  for (const { text: value, style, run } of spans) {
    const end = text(frame, x, y, value, style, rect);
    if (run) hits?.push({ x, y, columns: end - x, rows: 1, run });
    x = end;
  }
}

export function drawRight(frame, rect, y, value, style) {
  text(frame, rightOf(rect) - widthOf(value), y, value, style, rect);
}

/** Thicken the border to the right of `area` to show which part is in view. Draws nothing when it all fits. */
export function drawScrollbar(frame, area, { offset, total }, style) {
  if (total <= area.rows) return;
  const size = Math.max(1, Math.round((area.rows * area.rows) / total));
  const start = Math.round((offset / (total - area.rows)) * (area.rows - size));
  for (let row = start; row < start + size; row++) {
    text(frame, rightOf(area), area.y + row, '┃', style);
  }
}

const pillText = ({ title, count }) => ` ${title}${count === undefined ? '' : ` ${count}`} `;

/** The pills to show in `columns` so that the active one is among them, from the first one where possible. */
function pickPills(widths, active, columns) {
  const total = (from, to) => widths.slice(from, to).reduce((sum, width) => sum + width, 0);
  let first = 0;
  while (first < active && total(first, active + 1) > columns) first += 1;
  let end = active + 1;
  while (end < widths.length && total(first, end + 1) <= columns) end += 1;
  return { first, end };
}

/**
 * One line of choices. When they do not all fit it says how many more there are, and `more` shows them all.
 * Without `more` a click there goes on to the next one.
 */
export function drawPills(frame, rect, pills, { active, choose, more, isFocused, theme, hits }) {
  const labels = pills.map(pillText);
  const cells = labels.reduce((sum, label) => sum + widthOf(label), 0);
  // Pills stand apart when there is room for that.
  const gap = cells + labels.length - 1 > rect.columns ? 0 : 1;
  const widths = labels.map((label) => widthOf(label) + gap);
  const isCut = cells + gap * (labels.length - 1) > rect.columns;
  const { first, end } = pickPills(widths, active, rect.columns - (isCut ? 10 : -gap));
  const push = (x, columns, run) => hits.push({ x, y: rect.y, columns, rows: 1, run });

  let { x } = rect;
  for (let index = first; index < end; index++) {
    const label = truncate(labels[index], rightOf(rect) - x);
    const on = isFocused ? theme.buttonOn : theme.pillOn;
    text(frame, x, rect.y, label, index === active ? on : theme.pill);
    push(x, widthOf(label), () => choose(index));
    x += widths[index];
  }
  const hidden = pills.length - (end - first);
  if (hidden > 0) {
    const label = `+${hidden} more`;
    text(frame, x + 1, rect.y, label, theme.accent, rect);
    push(x + 1, widthOf(label), more || (() => choose(end % pills.length)));
  }
}
