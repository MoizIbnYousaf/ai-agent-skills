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

/** The first pill to show so that the active one fits in `columns`. */
function firstPill(widths, active, columns) {
  let first = active;
  let used = widths[active];
  while (first > 0 && used + widths[first - 1] + 1 <= columns) {
    first -= 1;
    used += widths[first] + 1;
  }
  return first;
}

/** One line of filters. When they do not all fit, it scrolls to keep the active one in view. */
export function drawPills(frame, rect, pills, { active, choose, activeStyle, theme, hits }) {
  const labels = pills.map(pillText);
  const widths = labels.map((label) => widthOf(label));
  const everything = widths.reduce((sum, width) => sum + width + 1, -1);
  const isCut = everything > rect.columns;
  const first = isCut ? firstPill(widths, active, rect.columns - 4) : 0;
  const end = rightOf(rect) - (isCut ? 2 : 0);

  let x = rect.x;
  if (first > 0) {
    text(frame, x, rect.y, '‹', theme.muted);
    hits.push({ x, y: rect.y, columns: 2, rows: 1, run: () => choose(first - 1) });
    x += 2;
  }

  for (let index = first; index < pills.length; index++) {
    if (x + widths[index] > end && index > first) {
      text(frame, end + 1, rect.y, '›', theme.muted);
      hits.push({ x: end, y: rect.y, columns: 2, rows: 1, run: () => choose(index) });
      return;
    }
    const label = truncate(labels[index], end - x);
    text(frame, x, rect.y, label, index === active ? activeStyle : theme.pill);
    hits.push({ x, y: rect.y, columns: widthOf(label), rows: 1, run: () => choose(index) });
    x += widths[index] + 1;
  }
}
