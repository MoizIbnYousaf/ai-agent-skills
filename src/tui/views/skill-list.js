import { drawMatches, findMatch, inset, paint, text, truncate, widthOf } from '../../../vendor/tui/index.js';
import { explainMatch, matchedLetters } from '../search.js';
import { drawSpans, rightOf } from './draw.js';

const CONTEXT_ROWS = 2;
const NAME_ROOM = 16;
const REASON_ROOM = 12;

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

/** At the right of a row: who made the skill or, in a search that its name does not answer, what does. */
function drawNote(frame, { x, y, columns }, note, style, match) {
  const at = { x, y, columns, rows: 1 };
  if (!note.word) {
    text(frame, x, y, truncate(note.text, columns), style, at);
    return;
  }
  // What stands before the word goes first when there is no room: the word itself is the reason.
  const start = Math.max(0, findMatch(note.text, note.word));
  const isCut = widthOf(note.text) > columns && widthOf(note.text.slice(0, start) + note.word) >= columns;
  const shown = isCut ? `…${note.text.slice(start)}` : note.text;
  drawMatches(frame, x, y, truncate(shown, columns), note.word, style, at, match);
}

/** The box of a row that can be chosen takes the place of its edge, so that no name moves. */
function edgeOf({ isSelected, isPicked, hasBox }) {
  if (hasBox) return isPicked ? '◼' : '◻';
  return isSelected ? '█' : '▌';
}

function drawSkill(frame, rect, y, skill, options) {
  const { theme, hueOf, query, isLoose, hasAuthors, isSelected, isFocused, isHovered } = options;
  const hue = hueOf(skill.workArea);
  const row = isSelected ? theme.row(hue, isFocused) : isHovered ? theme.row(hue, false) : null;
  if (row) paint(frame, { ...rect, y, rows: 1 }, row.surface);
  text(frame, rect.x, y, edgeOf(options), row ? row.mark : theme.hue(hue));

  const start = rect.x + 2;
  const mark = skill.installStateLabel ? ' ✓' : '';
  const room = rightOf(rect) - start - 1 - widthOf(mark);
  const reason = query.trim() && !isLoose ? explainMatch(skill, query) : null;
  const note = reason || (hasAuthors ? { text: skill.sourceTitle } : null);
  const nameWidth = widthOf(skill.name);
  // The reason for a match is worth a cut in a long name. An author is shown whole or not at all.
  const least = reason ? REASON_ROOM : 0;
  const noteRoom = note ? Math.min(widthOf(note.text), Math.max(least, room - nameWidth - 2)) : 0;
  const nameRoom = room - noteRoom - 2;
  const showsNote =
    note && nameRoom >= Math.min(NAME_ROOM, nameWidth) && (reason || noteRoom === widthOf(note.text));

  const letters = query.trim() ? matchedLetters(skill.name, query, isLoose) : new Set();
  const plain = row ? row.text : theme.text;
  let x = start;
  Array.from(truncate(skill.name, showsNote ? nameRoom : room)).forEach((letter, index) => {
    x = text(frame, x, y, letter, letters.has(index) ? (row || theme).match : plain);
  });
  text(frame, x, y, mark, (row || theme).ok);
  if (!showsNote) return;
  const at = { x: rightOf(rect) - 1 - noteRoom, y, columns: noteRoom };
  drawNote(frame, at, note, row ? row.note : theme.faint, (row || theme).match);
}

/** Draw lines of text that say why the list is empty. One with `run` can be clicked. */
function drawEmpty(frame, rect, { empty, theme, hits, hovered }) {
  const area = inset(rect, [1, 1]);
  empty.forEach(({ text: value, run, hover }, index) => {
    const style = run ? theme.accent : index === 0 ? theme.strong : theme.muted;
    drawSpans(
      frame,
      area,
      area.y + index,
      [{ text: truncate(value, area.columns), style, run, hover }],
      hits,
      hovered,
    );
  });
}

/** The list of skills, on the terminal's own background, from row `offset`. */
export function drawSkillList(frame, list, options) {
  const { rows, selectedSkill, offset, select, menu, pick, picked, hovered, hits } = options;
  if (rows.length === 0) return drawEmpty(frame, list, options);

  // The name of the only author on a list says nothing.
  const hasAuthors = new Set(rows.flatMap((row) => row.skill?.sourceTitle || [])).size > 1;
  rows.slice(offset, offset + list.rows).forEach((row, index) => {
    const y = list.y + index;
    if (row.heading) drawHeading(frame, list, y, row, options);
    const { skill } = row;
    if (!skill) return;
    const isHovered = hovered === skill;
    const hasBox = Boolean(pick) && (picked.size > 0 || isHovered);
    drawSkill(frame, list, y, skill, {
      ...options,
      hasAuthors,
      hasBox,
      isHovered,
      isPicked: picked.has(skill.name),
      isSelected: skill === selectedSkill,
    });
    const hit = { ...list, y, rows: 1, hover: skill, menu: () => menu(skill) };
    hits.push({ ...hit, run: () => select(skill) });
    if (hasBox) hits.push({ ...hit, columns: 2, run: () => pick(skill) });
  });
  return undefined;
}
