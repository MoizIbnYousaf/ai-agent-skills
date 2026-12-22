import {
  createMarkdown,
  inset,
  mergeStyles,
  paint,
  text,
  truncate,
  widthOf,
  wrap,
} from '../../../vendor/tui/index.js';
import { drawRight, drawScrollbar, drawSpans, rightOf } from './draw.js';

const FACT_COLUMNS = 14;
const COVER = { tall: 4, short: 2 };

const paragraph = (value, width, style, bar = []) =>
  wrap(value, width - (bar.length > 0 ? 2 : 0)).map((line) => [...bar, { text: line, style }]);

/** Buttons side by side, on as many lines as they need. */
function wrapButtons(buttons, width, space) {
  const lines = [[]];
  let used = 0;
  for (const button of buttons) {
    if (used > 0 && used + widthOf(button.text) > width) {
      lines.push([]);
      used = 0;
    }
    lines.at(-1).push(button, { text: ' ', style: space });
    used += widthOf(button.text) + 1;
  }
  return lines;
}

function buttonLines({ skill, theme, actions }, width) {
  const installed = Boolean(skill.installStateLabel);
  const main = installed
    ? { text: ' Update  u ', run: actions.update }
    : { text: ' Install  i ', run: actions.install };
  return wrapButtons(
    [
      { ...main, style: theme.buttonOn },
      installed && { text: ' Install elsewhere  i ', style: theme.button, run: actions.install },
      skill.sourceUrl && { text: ' Source  o ', style: theme.button, run: actions.openSource },
      { text: ' Copy command  y ', style: theme.button, run: actions.copyCommand },
    ].filter(Boolean),
    width,
    theme.text,
  );
}

/** A label at the left, and what it says in the column next to it. */
function factLines(facts, width, theme) {
  return facts
    .filter(({ value }) => value)
    .flatMap(({ label, value, style = theme.text }) =>
      wrap(value, width - FACT_COLUMNS).map((line, index) => [
        { text: (index === 0 ? label : '').padEnd(FACT_COLUMNS), style: theme.muted },
        { text: line, style },
      ]),
    );
}

function fileLines({ skill, file, frame, theme }, width) {
  const rule = [
    { text: 'SKILL.md ', style: theme.accent },
    { text: '─'.repeat(Math.max(0, width - 9)), style: theme.line },
  ];
  const note = (value, style = theme.muted) => paragraph(value, width, style);

  if (file?.state === 'ready') {
    // Its plain text has no background of its own, which would leave holes in the surface.
    const styles = {
      ...frame.styles,
      style: (input) => frame.styles.style(mergeStyles(theme.text, input)),
    };
    const markdown = createMarkdown(styles, theme.markdown).lines(file.markdown, width);
    const warning = file.suspicious
      ? [
          ...note(
            'Some lines in this file look like prompt injection. Read them before you install.',
            theme.warn,
          ),
          [],
        ]
      : [];
    return [[], rule, [], ...warning, ...markdown];
  }
  if (file?.state === 'failed') {
    const hint = skill.sourceUrl ? ' Press o to read it on the web.' : '';
    return [[], rule, [], ...note(`Could not load it. ${file.message}${hint}`)];
  }
  return [[], rule, [], ...note(file ? `Loading it from ${skill.source}…` : '')];
}

/** Everything the card says about a skill under its cover, one array of spans for each line. */
export function buildCardLines({ theme: { raised: theme }, ...options }, width) {
  const { skill, hueOf, similar } = options;
  const bar = [{ text: '▌ ', style: theme.hue(hueOf(skill.workArea)) }];
  const facts = [
    { label: 'Status', value: skill.installStateLabel, style: theme.ok },
    { label: 'Needs', value: skill.requiresTitles.join(', ') },
    { label: 'In sets', value: skill.collections.join(', ') },
    { label: 'Similar', value: similar.join(', ') },
    { label: 'License', value: skill.license },
  ];

  return [
    ...buttonLines({ ...options, theme }, width),
    [],
    ...paragraph(skill.description, width, theme.text),
    ...(skill.whyHere
      ? [
          [],
          [{ text: 'Why it is here', style: theme.accent }],
          ...paragraph(skill.whyHere, width, theme.text, bar),
        ]
      : []),
    [],
    ...factLines(facts, width, theme),
    ...fileLines({ ...options, theme }, width),
  ];
}

function positionLabel(offset, last) {
  if (last <= 0) return '';
  if (offset === 0) return '';
  return offset >= last ? 'End' : `${Math.round((offset / last) * 100)}%`;
}

/** The cover of the open book: a band in the color of its shelf. */
function drawCover(frame, rect, { skill, hue, position, isFocused, theme }) {
  const title = theme.cover(hue, isFocused);
  const note = theme.coverNote(hue, isFocused);
  paint(frame, rect, title);
  const area = inset(rect, [rect.rows === COVER.tall ? 1 : 0, 2]);
  text(frame, area.x, area.y, truncate(skill.name, area.columns - 5), title, area);
  drawRight(frame, area, area.y, position, note);
  const facts = `${skill.sourceTitle} · ${skill.workAreaTitle} / ${skill.branchTitle}`;
  text(frame, area.x, area.y + 1, truncate(facts, area.columns), note, area);
}

/** The open skill: its cover, and under it a page that scrolls. Returns how far it can scroll. */
export function drawSkillCard(frame, rect, options) {
  const { skill, lines, offset, hue, isFocused, theme, hits } = options;
  paint(frame, rect, theme.raised.surface);
  if (!skill) return 0;

  const coverRows = rect.rows >= 18 ? COVER.tall : COVER.short;
  const page = { ...rect, y: rect.y + coverRows, rows: rect.rows - coverRows };
  const area = inset(page, [rect.rows >= 14 ? 1 : 0, 2]);
  area.rows = page.y + page.rows - area.y;
  const last = Math.max(0, lines.length - area.rows);
  const top = Math.min(offset, last);

  drawCover(
    frame,
    { ...rect, rows: coverRows },
    { skill, hue, position: positionLabel(top, last), isFocused, theme },
  );
  lines.slice(top, top + area.rows).forEach((spans, index) => {
    // Indents and table cells come without a style, which would show the terminal through the page.
    const filled = spans.map((span) => ({ ...span, style: span.style || theme.raised.text }));
    drawSpans(frame, area, area.y + index, filled, hits);
  });
  const track = { ...page, x: rect.x, columns: rightOf(rect) - rect.x - 1 };
  drawScrollbar(frame, track, { offset: top, total: lines.length }, theme.raised.faint);
  return last;
}

/** The width of a line inside a card of this size. */
export const cardTextWidth = (rect) => rect.columns - 4;
