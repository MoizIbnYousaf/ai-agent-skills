import { createTransition, paint } from '../../../vendor/tui/index.js';
import { coverRowsOf, drawCover } from '../views/skill-card.js';

const OPENING_MS = 180;

const RECT = ['x', 'y', 'columns', 'rows'];

/** Between two rectangles: `from` at 0, `to` at 1. */
const between = (from, to, amount) =>
  Object.fromEntries(RECT.map((side) => [side, Math.round(from[side] + (to[side] - from[side]) * amount)]));

/**
 * A book that is opened grows out of its row or its spine, and goes back into it. The mode decides: opening another
 * way needs nothing here. A key in the middle turns it around, or lets it go on; nothing waits for it.
 */
export function createOpening(app) {
  const { state } = app;
  const grown = createTransition(0, { duration: OPENING_MS });
  let from = null;
  let skill = null;
  let amount = null;
  let isFromHome = false;
  let drawnMode = null;

  const placeOf = (hits, wanted) => hits.findLast((hit) => hit.hover === wanted);

  /** Call this before a frame is drawn, while `app.hits` still has the places of the last one. */
  function noteMode() {
    const before = drawnMode;
    drawnMode = state.mode;
    if (!app.motion || before === state.mode) return;
    const isOpen = state.mode === 'skill';
    if (!isOpen && before !== 'skill') return;
    const book = app.currentSkill();
    // Esc leads to the list, so that is where the book goes, wherever it came from.
    const place = placeOf(app.hits, book) || (isOpen ? null : from);
    if (!book || !place || state.mode === 'home') {
      grown.set(isOpen ? 1 : 0);
      return;
    }
    from = place;
    skill = book;
    isFromHome = isOpen && before === 'home';
    if (!grown.moving) grown.set(isOpen ? 0 : 1);
    grown.to(isOpen ? 1 : 0);
  }

  /** Move the book to the time of this frame. */
  function advance(frame) {
    const at = grown.moving ? grown.update(frame) : null;
    amount = grown.moving ? at : null;
  }

  /** Whether a book from the bookcase is still on its way, so that the bookcase stays behind it. */
  const isOverHome = () => amount !== null && isFromHome && state.mode === 'skill';

  /** The book on its way between its place and `card`. */
  function drawOpening(frame, card, theme) {
    if (amount === null) return;
    const rect = between(from, card, amount);
    const cover = { ...rect, rows: Math.min(rect.rows, coverRowsOf(card)) };
    paint(frame, rect, theme.raised.surface);
    if (rect.columns < 8) paint(frame, cover, theme.cover(app.hueOf(skill.workArea), true));
    else drawCover(frame, cover, { skill, hue: app.hueOf(skill.workArea), isFocused: true, theme });
  }

  return { noteMode, advance, isOverHome, drawOpening };
}
