import { createScroll, mergeStyles, text, truncate, widthOf } from '../../../vendor/tui/index.js';

/** A rectangle's right-hand column, just past its last cell. */
export const rightOf = (rect) => rect.x + rect.columns;

/** How a button or a link looks under the pointer. */
export const underPointer = (style) => mergeStyles(style, { bold: true, underline: true });

/**
 * Draw pieces of text next to each other on one line. A piece with `run` can be clicked. One with `hover`, a name
 * that stays the same from frame to frame, is underlined while it is `hovered`.
 */
export function drawSpans(frame, rect, y, spans, hits, hovered = null) {
  let x = rect.x;
  for (const { text: value, style, run, hover } of spans) {
    const isHovered = hover && hover === hovered;
    const end = text(frame, x, y, value, isHovered ? underPointer(style) : style, rect);
    if (run) hits?.push({ x, y, columns: end - x, rows: 1, run, hover });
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

/**
 * A page that scrolls, with tui's own scrolling. `get` and `set` hold its first row, and `total` counts its rows.
 * `draw` draws its bar in the column to the right of `area`: a click there goes to that place, and it can be dragged.
 */
export function createPane({ total, get, set }) {
  const scroll = createScroll({
    total,
    offset: {
      get,
      set(offset) {
        set(offset);
        return true;
      },
    },
  });
  let grab = 0;

  function drag(area, mouse) {
    const { top, height } = scroll.thumb(area.rows);
    const row = mouse.y - area.y;
    if (mouse.action === 'press') {
      const isOnThumb = row >= top && row < top + height;
      grab = isOnThumb ? row - top : Math.floor(height / 2);
      if (isOnThumb) return;
    }
    const room = Math.max(1, area.rows - height);
    scroll.scrollTo(Math.round(((row - grab) / room) * (total() - area.rows)));
  }

  return {
    ...scroll,
    drawBar(frame, area, { track, thumb: style }, hits) {
      const thumb = scroll.thumb(area.rows);
      if (!thumb) return;
      const { top, height } = thumb;
      for (let row = 0; row < area.rows; row++) {
        const isThumb = row >= top && row < top + height;
        text(frame, rightOf(area), area.y + row, isThumb ? '┃' : '│', isThumb ? style : track);
      }
      hits.push({ ...area, x: rightOf(area), columns: 1, drag: (mouse) => drag(area, mouse) });
    },
  };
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
export function drawPills(
  frame,
  rect,
  pills,
  { active, choose, more, isFocused, theme, hovered = null, hits },
) {
  const labels = pills.map(pillText);
  const cells = labels.reduce((sum, label) => sum + widthOf(label), 0);
  // Pills stand apart when there is room for that.
  const gap = cells + labels.length - 1 > rect.columns ? 0 : 1;
  const widths = labels.map((label) => widthOf(label) + gap);
  const isCut = cells + gap * (labels.length - 1) > rect.columns;
  const { first, end } = pickPills(widths, active, rect.columns - (isCut ? 10 : -gap));
  const push = (x, columns, run, hover) => hits.push({ x, y: rect.y, columns, rows: 1, run, hover });

  let { x } = rect;
  for (let index = first; index < end; index++) {
    const label = truncate(labels[index], rightOf(rect) - x);
    const on = isFocused ? theme.buttonOn : theme.pillOn;
    const hover = `pill:${pills[index].id}`;
    const style = index === active ? on : theme.pill;
    text(frame, x, rect.y, label, hover === hovered ? underPointer(style) : style);
    push(x, widthOf(label), () => choose(index), hover);
    x += widths[index];
  }
  const hidden = pills.length - (end - first);
  if (hidden > 0) {
    const label = `+${hidden} more`;
    text(
      frame,
      x + 1,
      rect.y,
      label,
      hovered === 'pill:more' ? underPointer(theme.accent) : theme.accent,
      rect,
    );
    push(x + 1, widthOf(label), more || (() => choose(end % pills.length)), 'pill:more');
  }
}
