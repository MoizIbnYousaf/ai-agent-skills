import { drawBox, inset, paint, text, truncate, widthOf } from '../../../vendor/tui/index.js';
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
  const label = truncate(heading, rect.columns - 6);
  const end = text(frame, rect.x + 1, y, label, { ...hueOf(workArea), bold: true });
  text(frame, end + 1, y, String(count), theme.faint, rect);
}

function drawSkill(frame, rect, y, skill, { theme, hueOf, query, hasAuthors, isSelected, isFocused }) {
  const lit = isSelected && isFocused;
  const pick = (selected, normal) => (lit ? selected : normal);
  if (lit) paint(frame, { ...rect, y, rows: 1 }, theme.row);
  if (isSelected) text(frame, rect.x, y, '▎', pick(theme.rowBar, theme.accent));

  const mark = skill.installStateLabel ? '✓' : '•';
  const markStyle = skill.installStateLabel ? theme.ok : hueOf(skill.workArea);
  text(frame, rect.x + 2, y, mark, lit ? { ...markStyle, ...theme.rowMark } : markStyle);

  const start = rect.x + 4;
  const room = rightOf(rect) - start - 1;
  const author = skill.sourceTitle;
  const showsAuthor = hasAuthors && room - widthOf(author) - 2 >= Math.min(NAME_ROOM, widthOf(skill.name));
  const nameRoom = showsAuthor ? room - widthOf(author) - 2 : room;

  const name = truncate(skill.name, nameRoom);
  const letters = query.trim() ? matchedLetters(skill.name, query) : new Set();
  const nameStyle = pick(theme.row, isSelected ? theme.strong : theme.text);
  let x = start;
  Array.from(name).forEach((letter, index) => {
    x = text(frame, x, y, letter, letters.has(index) ? pick(theme.rowMatch, theme.match) : nameStyle);
  });
  if (showsAuthor) {
    text(frame, rightOf(rect) - 1 - widthOf(author), y, author, pick(theme.rowTag, theme.faint));
  }
}

/** The list of skills in its card. Returns the scroll position it used. */
export function drawSkillList(frame, rect, options) {
  const { rows, selectedSkill, offset, title, isFocused, theme, select, hits, empty } = options;
  const card = drawBox(frame.cells, rect, {
    border: 'rounded',
    style: frame.styles.style(isFocused ? theme.borderOn : theme.border),
    title: truncate(title, rect.columns - 6),
    titleStyle: frame.styles.style(isFocused ? theme.accent : theme.muted),
  });

  if (rows.length === 0) {
    const area = inset(card, [1, 2]);
    empty.forEach((line, index) => {
      text(frame, area.x, area.y + index, line, index === 0 ? theme.strong : theme.muted, area);
    });
    return 0;
  }

  const line = rows.findIndex((row) => row.skill && row.skill === selectedSkill);
  const top = scrollTo(offset, line, { rows: card.rows, total: rows.length });
  // The name of the only author on a list says nothing.
  const hasAuthors = new Set(rows.flatMap((row) => row.skill?.sourceTitle || [])).size > 1;

  rows.slice(top, top + card.rows).forEach((row, index) => {
    const y = card.y + index;
    if (row.heading) drawHeading(frame, card, y, row, options);
    if (!row.skill) return;
    drawSkill(frame, card, y, row.skill, { ...options, hasAuthors, isSelected: row.skill === selectedSkill });
    hits.push({ ...card, y, rows: 1, run: () => select(row.skill) });
  });
  drawScrollbar(frame, card, { offset: top, total: rows.length }, isFocused ? theme.borderOn : theme.muted);
  return top;
}
