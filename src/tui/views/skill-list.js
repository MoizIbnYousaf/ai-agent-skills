import { inset, paint, text, truncate, widthOf } from '../../../vendor/tui/index.js';
import { matchedLetters } from '../search.js';
import { drawScrollbar, rightOf } from './draw.js';

const CONTEXT_ROWS = 2;
const NAME_ROOM = 18;

/** Scroll just enough to show the selected row with some rows around it. */
export function scrollTo(offset, line, { rows, total }) {
  const context = Math.min(CONTEXT_ROWS, Math.floor((rows - 1) / 2));
  const lowest = line - rows + 1 + context;
  const highest = line - context;
  return Math.max(0, Math.min(Math.max(lowest, Math.min(offset, highest)), total - rows));
}

function drawHeading(frame, rect, y, { heading, count, workArea }, { theme, hueOf }) {
  const style = workArea ? { ...theme.hue(hueOf(workArea)), bold: true } : theme.accent;
  const end = text(frame, rect.x, y, truncate(heading, rect.columns - 6), style);
  const next = text(frame, end + 1, y, String(count), theme.faint, rect);
  text(frame, next + 1, y, '─'.repeat(Math.max(0, rightOf(rect) - next - 1)), theme.line, rect);
}

function drawSkill(frame, rect, y, skill, { theme, hueOf, query, hasAuthors, isSelected, isFocused }) {
  const hue = hueOf(skill.workArea);
  const row = isSelected ? theme.row(hue, isFocused) : null;
  if (row) paint(frame, { ...rect, y, rows: 1 }, row.surface);
  text(frame, rect.x, y, isSelected ? '█' : '▌', row ? row.mark : theme.hue(hue));

  const start = rect.x + 2;
  const mark = skill.installStateLabel ? ' ✓' : '';
  const room = rightOf(rect) - start - 1 - widthOf(mark);
  const author = skill.sourceTitle;
  const showsAuthor = hasAuthors && room - widthOf(author) - 2 >= Math.min(NAME_ROOM, widthOf(skill.name));
  const nameRoom = showsAuthor ? room - widthOf(author) - 2 : room;

  const letters = query.trim() ? matchedLetters(skill.name, query) : new Set();
  let x = start;
  Array.from(truncate(skill.name, nameRoom)).forEach((letter, index) => {
    const plain = row ? row.text : theme.text;
    x = text(frame, x, y, letter, letters.has(index) ? (row || theme).match : plain);
  });
  text(frame, x, y, mark, (row || theme).ok);
  if (showsAuthor) {
    text(frame, rightOf(rect) - 1 - widthOf(author), y, author, row ? row.note : theme.faint);
  }
}

/** The list of skills, on the terminal's own background. Returns the scroll position it used. */
export function drawSkillList(frame, rect, options) {
  const { rows, selectedSkill, offset, isFocused, theme, select, hits, empty } = options;
  if (rows.length === 0) {
    const area = inset(rect, [1, 1]);
    empty.forEach((line, index) => {
      text(frame, area.x, area.y + index, line, index === 0 ? theme.strong : theme.muted, area);
    });
    return 0;
  }

  const list = { ...rect, columns: rect.columns - 1 };
  const line = rows.findIndex((row) => row.skill && row.skill === selectedSkill);
  const top = scrollTo(offset, line, { rows: list.rows, total: rows.length });
  // The name of the only author on a list says nothing.
  const hasAuthors = new Set(rows.flatMap((row) => row.skill?.sourceTitle || [])).size > 1;

  rows.slice(top, top + list.rows).forEach((row, index) => {
    const y = list.y + index;
    if (row.heading) drawHeading(frame, list, y, row, options);
    if (!row.skill) return;
    drawSkill(frame, list, y, row.skill, { ...options, hasAuthors, isSelected: row.skill === selectedSkill });
    hits.push({ ...list, y, rows: 1, run: () => select(row.skill) });
  });
  drawScrollbar(frame, list, { offset: top, total: rows.length }, isFocused ? theme.muted : theme.line);
  return top;
}
