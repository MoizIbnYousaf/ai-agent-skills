import { inset, paint, text, truncate, widthOf, wrap } from '../../../vendor/tui/index.js';
import { matchedLetters } from '../search.js';
import { LOOKS, describeMarks, drawBookcase, rowsOf } from './bookcase.js';
import { drawPills, drawRight, drawSpans, rightOf } from './draw.js';
import { drawShelfOut } from './shelf-out.js';
import { scrollTo } from './skill-list.js';
import { WORDMARK_ROWS, drawLogo } from './wordmark.js';

const SMALLEST_LOOK = LOOKS.at(-1);
/** While a search is on, most books have sunk, and the rows they leave go to the results. */
const HIGHEST_IN_SEARCH = 3;

/**
 * Share the rows of the screen. Everything starts as small as it can be, and then grows in this order for as
 * long as there is room, so that a short terminal loses air before it loses books.
 */
export function planHome(rows, { lines, hasSets, hasWordmark, results = 0 }) {
  const books = Math.min(rowsOf(SMALLEST_LOOK, lines), Math.max(3, rows - 4));
  const plan = { top: 0, brand: 1, search: 1, books, sets: 0, preview: 2 };
  const gaps = { brand: 0, search: 0, books: 0, sets: 0, preview: 0 };
  let look = SMALLEST_LOOK;
  let left = rows - plan.brand - plan.search - plan.books - plan.preview;

  const grow = (part, key, size) => {
    const cost = size - part[key];
    if (cost > left) return false;
    part[key] = size;
    left -= cost;
    return true;
  };
  const improve = (height, boards) => {
    if (results > 0 && height > HIGHEST_IN_SEARCH) return;
    const next = LOOKS.find((candidate) => candidate.height === height && candidate.boards === boards);
    if (grow(plan, 'books', rowsOf(next, lines))) look = next;
  };

  grow(gaps, 'search', 1);
  grow(plan, 'preview', 3);
  improve(1, 'shelves');
  if (hasSets && grow(plan, 'sets', 2)) {
    // The second of these rows keeps the preview off the sets.
    plan.sets = 1;
    gaps.sets = 1;
  }
  grow(gaps, 'preview', 1);
  grow(gaps, 'brand', 1);
  improve(1, 'all');
  grow(gaps, 'books', 1);
  grow(plan, 'preview', 4);
  improve(2, 'all');
  if (hasWordmark) grow(plan, 'brand', WORDMARK_ROWS);
  grow(plan, 'top', 1);
  grow(plan, 'search', 3);
  improve(3, 'all');
  grow(plan, 'preview', 6);
  improve(4, 'all');
  improve(5, 'all');
  grow(plan, 'preview', 8);
  grow(gaps, 'books', 2);
  if (results > plan.preview - 2) grow(plan, 'preview', Math.min(plan.preview + left, results + 2));
  return { plan, gaps, look };
}

/** The counts at the right can be clicked: one opens the library in numbers, the other what is installed. */
function drawBrand(frame, rect, { title, wordmark, facts, shelves, theme, hover, hits }) {
  const count = { text: facts.count, run: facts.openNumbers, hover: 'numbers' };
  const installed = facts.installed && {
    text: facts.installed,
    style: theme.ok,
    run: facts.showInstalled,
    hover: 'installed',
  };
  if (rect.rows === WORDMARK_ROWS && wordmark) {
    wordmark.forEach((line, row) => text(frame, rect.x, rect.y + row, line, theme.strong, rect));
    [{ ...count, style: theme.text }, installed].forEach((span, row) => {
      if (!span) return;
      const columns = widthOf(span.text);
      const at = { ...rect, x: rightOf(rect) - columns, columns };
      drawSpans(frame, at, rect.y + row, [span], hits, hover);
    });
    return;
  }
  const end = drawLogo(frame, rect.x, rect.y, theme, Math.min(6, shelves.length));
  const spans = [
    { ...count, style: theme.muted },
    ...(installed && rect.columns >= 60 ? [{ text: ' · ', style: theme.muted }, installed] : []),
  ];
  const columns = spans.reduce((sum, span) => sum + widthOf(span.text), 0);
  const name = truncate(title, rightOf(rect) - end - columns - 3);
  text(frame, end + 1, rect.y, name, theme.strong);
  drawSpans(frame, { ...rect, x: rightOf(rect) - columns, columns }, rect.y, spans, hits, hover);
}

/** One line for each of the best matches. */
function drawResults(frame, area, { skills, selected, query, theme, hueOf, chooseBook, menuOf, hits }) {
  const index = skills.indexOf(selected);
  const top = scrollTo(0, index, { rows: area.rows, total: skills.length });
  const names = Math.min(30, Math.max(...skills.map((skill) => widthOf(skill.name))));

  skills.slice(top, top + area.rows).forEach((skill, row) => {
    const line = { ...area, y: area.y + row, rows: 1 };
    const hue = hueOf(skill.workArea);
    const isOn = skill === selected;
    const styles = isOn ? theme.row(hue, true) : null;
    if (isOn) paint(frame, line, styles.surface);
    text(frame, line.x, line.y, isOn ? '█' : '▌', isOn ? styles.mark : theme.raised.hue(hue));

    const letters = matchedLetters(skill.name, query);
    let x = line.x + 2;
    Array.from(truncate(skill.name, names)).forEach((letter, at) => {
      const plain = isOn ? styles.text : theme.raised.text;
      const match = isOn ? styles.match : theme.raised.match;
      x = text(frame, x, line.y, letter, letters.has(at) ? match : plain, line);
    });
    const noteAt = line.x + names + 4;
    const room = rightOf(line) - noteAt - 1;
    const note = skill.description;
    if (room > 12) {
      text(frame, noteAt, line.y, truncate(note, room), isOn ? styles.note : theme.raised.muted);
    }
    hits.push({ ...line, hover: skill, run: () => chooseBook(skill), menu: menuOf(skill) });
  });
}

/** A name, a line of facts at the right, a description, and a last line when there is room. */
function drawCaption(frame, area, { name, hue, fact, body, last }, theme) {
  const { raised } = theme;
  for (let row = 0; row < area.rows; row++) text(frame, area.x, area.y + row, '▌', raised.hue(hue));
  const inner = { ...area, x: area.x + 2, columns: area.columns - 3 };
  const showsFact = inner.columns - widthOf(name) - widthOf(fact) > 3;
  text(frame, inner.x, inner.y, truncate(name, inner.columns), raised.strong, inner);
  if (showsFact) drawRight(frame, inner, inner.y, fact, raised.muted);

  const hasLast = last.length > 0 && inner.rows >= 4;
  const room = inner.rows - 1 - (hasLast ? 1 : 0);
  const lines = wrap(body, inner.columns);
  lines.slice(0, room).forEach((line, row) => {
    const isCut = row === room - 1 && lines.length > room;
    const shown = isCut ? truncate(`${line} ${lines[row + 1]}`, inner.columns) : line;
    text(frame, inner.x, inner.y + 1 + row, shown, raised.text, inner);
  });
  if (hasLast) {
    const spans = last.map((span) => ({ ...span, text: truncate(span.text, inner.columns) }));
    drawSpans(frame, inner, inner.y + inner.rows - 1, spans);
  }
}

function describe({ stop, shelf, set, selected, theme, hueOf, updates }) {
  const { raised } = theme;
  if (stop === 'sets') {
    if (!set) {
      return {
        name: 'Sets',
        hue: 4,
        fact: '',
        body: 'Skills that go together. Move left and right to light up a set on the shelves.',
        last: [],
      };
    }
    return {
      name: set.title,
      hue: hueOf(set.skills[0].workArea),
      fact: `Set of ${set.skills.length}`,
      body: set.description,
      last: [{ text: 'Press enter to see its skills and to install them together.', style: raised.muted }],
    };
  }
  if (stop === 'shelf' && shelf) {
    return {
      name: shelf.title,
      hue: shelf.hue,
      fact: `${shelf.books.length} skills`,
      body: shelf.description || '',
      last: [
        {
          text: shelf.branches.map((branch) => `${branch.title} ${branch.skillCount}`).join(' · '),
          style: raised.muted,
        },
      ],
    };
  }
  return {
    name: selected.name,
    hue: hueOf(selected.workArea),
    fact: selected.sourceTitle,
    body: selected.description,
    last: [
      ...(updates?.get(selected.name) === 'changed'
        ? [{ text: '↑ Changed since it was installed   ', style: raised.warn }]
        : []),
      ...(selected.installStateLabel
        ? [{ text: `✓ ${selected.installStateLabel}   `, style: raised.ok }]
        : []),
      {
        text: [
          `${selected.workAreaTitle} / ${selected.branchTitle}`,
          selected.trust,
          selected.featured && 'featured',
        ]
          .filter(Boolean)
          .join(' · '),
        style: raised.muted,
      },
    ],
  };
}

/** The button that adds the skill to those that are installed together, at the end of the last line. */
function drawPick(frame, area, skill, { picked, pick, theme, hits }) {
  if (!pick) return;
  const label = picked.has(skill.name) ? ' ● chosen ' : ' ○ choose ';
  const at = { x: rightOf(area) - widthOf(label) - 1, y: area.y + area.rows - 1 };
  text(frame, at.x, at.y, label, theme.raised.button);
  hits.push({ ...at, columns: widthOf(label), rows: 1, run: () => pick(skill) });
}

function drawPreview(frame, rect, options) {
  const { theme, query, skills, selected, stop, hits, open } = options;
  paint(frame, rect, theme.raised.surface);
  const area = rect.rows >= 6 ? inset(rect, [1, 1]) : inset(rect, [0, 1]);
  if (query.trim()) {
    if (skills.length > 0) return drawResults(frame, area, options);
    text(frame, area.x, area.y, 'Nothing matches.', theme.raised.strong, area);
    text(frame, area.x, area.y + 1, 'Press esc to clear the search.', theme.raised.muted, area);
    return undefined;
  }
  const shown = options.hovered || selected;
  hits.push({ ...rect, run: open, menu: shown ? options.menuOf(shown) : undefined });
  const about = options.hovered ? { ...options, selected: shown, stop: 'books' } : options;
  if (shown || stop !== 'books') drawCaption(frame, area, describe(about), theme);
  if (shown && about.stop === 'books' && area.rows >= 4) drawPick(frame, area, shown, options);
  return undefined;
}

/** What the marks on the books mean, as much of it as fits on one line. */
function drawLegend(frame, rect, spans, theme) {
  let { x } = rect;
  for (const { glyph, name, style } of spans) {
    if (x + widthOf(name) + 2 > rightOf(rect)) return;
    x = text(frame, x, rect.y, `${glyph} `, style);
    x = text(frame, x, rect.y, name, theme.faint) + 3;
  }
}

/**
 * The first screen: the title, the search box, the bookcase, the sets, and what is chosen. A shelf that is
 * out lies over the bookcase and the sets. Returns what the bookcase drew where.
 */
export function drawHome(frame, rect, options) {
  const { sets, activeSet, chooseSet, pickSet, drawSearch, stop, theme, hits, home, out } = options;
  const { plan, gaps, look } = home;
  let { y } = rect;
  const next = (rows, gap) => {
    const part = { ...rect, y, rows };
    y += rows + gap;
    return part;
  };

  next(plan.top, 0);
  drawBrand(frame, next(plan.brand, gaps.brand), options);
  drawSearch(next(plan.search, gaps.search));
  const top = y;
  let drawn = null;
  const books = next(plan.books, gaps.books);
  const pills = next(plan.sets, 0);
  if (out?.amount !== 1) {
    drawn = drawBookcase(frame, books, { ...options, look, hasRoomAbove: gaps.search > 0 });
    if (gaps.books > 0) {
      drawLegend(
        frame,
        { ...rect, y: books.y + books.rows, rows: 1 },
        describeMarks({ ...options, look }),
        theme,
      );
    }
    if (plan.sets > 0) {
      drawPills(frame, pills, sets, {
        active: sets.findIndex(({ id }) => id === activeSet),
        isFocused: stop === 'sets',
        choose: (index) => chooseSet(sets[index].id),
        more: pickSet,
        theme,
        hits,
      });
    }
  }
  if (out) drawShelfOut(frame, { ...rect, y: top, rows: y - top }, { ...options, ...out, from: drawn });
  next(0, gaps.sets);
  drawPreview(frame, next(plan.preview, gaps.preview), options);
  return drawn;
}
