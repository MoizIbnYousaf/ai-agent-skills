import { inset, paint, text, truncate, widthOf, wrap } from '../../../vendor/tui/index.js';
import { MAIN_FILE } from '../skill-file.js';
import { drawRight, drawSpans, rightOf } from './draw.js';
import { renderCode, renderMarkdown } from './markdown.js';

const FACT_COLUMNS = 10;
const FOLDED_ROWS = 3;
/** Longer lines are hard to read. */
const MEASURE = 100;
const BACK = '‹ Back';
export const COVER = { tall: 4, short: 2 };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** `2026-03-13` as `13 Mar 2026`. Anything else stays as it is written in the catalog. */
function formatDay(value) {
  const [, year, month, day] = value?.match(/^(\d{4})-(\d\d)-(\d\d)/) || [];
  return MONTHS[month - 1] ? `${Number(day)} ${MONTHS[month - 1]} ${year}` : value || '';
}

const paragraph = (value, width, style, bar = []) =>
  wrap(value, width - (bar.length > 0 ? 2 : 0)).map((line) => [...bar, { text: line, style }]);

/** Pieces of text side by side, on as many lines as they need. */
function flow(pieces, width, gap) {
  const lines = [[]];
  let used = 0;
  for (const piece of pieces) {
    if (used > 0 && used + widthOf(piece.text) > width) {
      lines.push([]);
      used = 0;
    }
    lines.at(-1).push(piece, gap);
    used += widthOf(piece.text) + widthOf(gap.text);
  }
  return lines;
}

function buttonLines({ skill, isOwn, theme, actions }, width) {
  const installed = Boolean(skill.installStateLabel);
  const isNarrow = width < 60;
  const button = (label, action, style = theme.button) => ({
    text: ` ${label} `,
    style,
    run: () => actions[action](),
    hover: `button:${label}`,
  });
  const buttons = [
    // A copy that this tool did not install is never replaced, so nothing offers it.
    installed && isOwn && button('Update  u', 'update', theme.buttonOn),
    installed
      ? button(isNarrow ? 'Install  i' : 'Install elsewhere  i', 'installOne')
      : button('Install  i', 'installOne', theme.buttonOn),
    skill.sourceUrl && button('Source  o', 'openSource'),
    button(isNarrow ? 'Copy  y' : 'Copy command  y', 'copyCommand'),
  ];
  return flow(buttons.filter(Boolean), width, { text: ' ', style: theme.text });
}

// Evidence: what the catalog knows about where a skill comes from and who looked at it.

const ORIGINS = {
  live: (source) => `live from ${source}`,
  mirror: (source) => `mirrored from ${source}`,
  snapshot: (source) => `a snapshot of ${source}`,
  adapted: (source) => `adapted from ${source}`,
  authored: () => 'written for this library',
};

function describeTrust({ trust, lastVerified }) {
  const day = formatDay(lastVerified);
  if (trust === 'verified') return { mark: '✓', role: 'ok', value: `Verified ${day}`.trim() };
  if (trust === 'reviewed') {
    return {
      mark: '◦',
      role: 'accent',
      value: day ? `Reviewed, last checked ${day}` : 'Reviewed, not verified yet',
    };
  }
  return { mark: '·', role: 'muted', value: 'Listed, not checked yet' };
}

function describeLicense(license) {
  if (!license) return '';
  return license === 'Not stated' ? 'license not stated' : license;
}

function evidenceLines({ skill, theme }, width) {
  const { mark, role, value } = describeTrust(skill);
  const origin = skill.source ? ORIGINS[skill.syncMode]?.(skill.source) : '';
  const line = [value, origin, describeLicense(skill.license)].filter(Boolean).join(' · ');
  const bar = { text: `${mark} `, style: theme[role] };
  return wrap(line, width - 2).map((part, index) => [
    index === 0 ? bar : { text: '  ', style: theme.text },
    { text: part, style: index === 0 ? theme[role] : theme.muted },
  ]);
}

const STATUS_OF_UPDATE = { changed: ', differs from its source', current: ', the same as its source' };

/** A label at the left, and what it says in the column next to it. */
function factLines({ label, value, links, style }, width, theme) {
  const room = width - FACT_COLUMNS;
  const rows = links
    ? flow(links, room, { text: '  ', style: theme.text })
    : wrap(value, room).map((line) => [{ text: line, style: style || theme.text }]);
  return rows.map((spans, index) => [
    { text: (index === 0 ? label : '').padEnd(FACT_COLUMNS), style: theme.muted },
    ...spans,
  ]);
}

function getFacts({ skill, update, similar, sets, theme, openSkill, openSet }) {
  const link = (kind, name, run) => ({
    text: name,
    style: { ...theme.hue(0), underline: true },
    run,
    link: true,
    hover: `${kind}:${name}`,
  });
  const facts = [
    skill.installStateLabel && {
      label: 'Status',
      value: `${update === 'changed' ? '!' : '✓'} ${skill.installStateLabel}${STATUS_OF_UPDATE[update] || ''}`,
      style: update === 'changed' ? theme.warn : theme.ok,
    },
    { label: 'Needs', value: skill.requiresTitles.join(', ') },
    { label: 'Similar', links: similar.map((other) => link('skill', other.name, () => openSkill(other))) },
    { label: 'In sets', links: sets.map((set) => link('set', set.title, () => openSet(set))) },
    { label: 'Tags', value: (skill.tags || []).join(', ') },
    { label: 'Notes', value: skill.notes },
    { label: 'Added', value: formatDay(skill.addedDate) },
  ];
  return facts.filter((fact) => fact && (fact.value || fact.links?.length > 0));
}

/** What the skill is and why it is here. Folded, its start and a link to the rest. */
function aboutLines(options, width) {
  const { skill, hueOf, theme, isFolded, canFold, actions } = options;
  const fold = (label) => ({
    text: label,
    style: { ...theme.hue(0), underline: true },
    run: actions.toggleAbout,
    link: true,
    hover: 'about',
  });
  const description = paragraph(skill.description, width, theme.text);
  if (isFolded) {
    const shown = description.slice(0, FOLDED_ROWS);
    if (description.length > FOLDED_ROWS) {
      const rest = description[FOLDED_ROWS].map((span) => span.text).join('');
      const [last] = shown.pop();
      shown.push([{ ...last, text: truncate(`${last.text} ${rest}`, width) }]);
    }
    return [...shown, [fold('More about it'), { text: '  m', style: theme.muted }]];
  }
  const bar = [{ text: '▌ ', style: theme.hue(hueOf(skill.workArea)) }];
  const why = skill.whyHere
    ? [
        [],
        [{ text: 'Why it is here', style: theme.accent }],
        ...paragraph(skill.whyHere, width, theme.text, bar),
      ]
    : [];
  const facts = getFacts(options).flatMap((fact) => factLines(fact, width, theme));
  const less = canFold ? [[], [fold('Less'), { text: '  m', style: theme.muted }]] : [];
  return [...description, ...why, ...(facts.length > 0 ? [[], ...facts] : []), ...less];
}

// The file under it

function headingOf({ file, path, fileCount, theme, actions }, width) {
  const more =
    fileCount > 1
      ? { text: ` ${fileCount} files  f `, style: theme.button, run: actions.files, hover: 'files' }
      : null;
  const room = width - (more ? widthOf(more.text) + 1 : 0);
  const name = truncate(path, room - 2);
  const note = file?.isInstalledCopy && room - widthOf(name) > 24 ? 'your copy ' : '';
  return [
    { text: `${name} `, style: theme.accent },
    { text: note, style: theme.muted },
    { text: '─'.repeat(Math.max(0, room - widthOf(name) - widthOf(note) - 1)), style: theme.line },
    ...(more ? [{ text: ' ', style: theme.text }, more] : []),
  ];
}

/** Files like LICENSE and notes.txt are for people to read, and are not code. */
const isPlainText = (path) => /(^|\/)[^./]+$|\.txt$/i.test(path);

function bodyLines({ skill, file, path, frame, theme, actions }, width) {
  const note = (value, style = theme.muted) => paragraph(value, width, style);
  if (file?.state === 'ready') {
    return [
      ...(file.suspicious
        ? [
            ...note(
              'Some lines in this file look like prompt injection. Read them before you install.',
              theme.warn,
            ),
            [],
          ]
        : []),
      ...(file.code === undefined
        ? renderMarkdown(frame, theme, file.markdown, width)
        : renderCode(theme, file.code, width, isPlainText(path))),
      ...(file.isCut ? [[], ...note('It goes on, but only its start is shown here.')] : []),
    ];
  }
  if (file?.state === 'failed') {
    const hint = skill.sourceUrl ? ' Press o to read it on the web.' : '';
    const again = { text: ' Try again  r ', style: theme.button, run: actions.reload, hover: 'reload' };
    return [...note(`Could not load it. ${file.message}${hint}`), [], [again]];
  }
  const from = skill.folder ? 'this computer' : skill.source;
  return note(file ? `Loading it from ${from}…` : '');
}

/**
 * Everything the page says under its cover, one array of spans for each line. A file other than SKILL.md has the
 * page to itself. The links on it are numbered, so that Tab can go through them.
 */
export function buildCardLines({ theme: { raised: theme }, ...rest }, width) {
  const options = { ...rest, theme };
  const about =
    options.path === MAIN_FILE
      ? [
          ...evidenceLines(options, width),
          ...(options.canFold ? [] : [[]]),
          ...buttonLines(options, width),
          [],
          ...aboutLines(options, width),
          [],
        ]
      : [];
  const lines = [...about, headingOf(options, width), [], ...bodyLines(options, width)];
  let count = 0;
  return lines.map((spans) =>
    spans.map((span) => {
      // Indents and table cells come without a style, which would show the terminal through the page.
      const filled = { ...span, style: span.style || theme.text };
      return span.link ? { ...filled, link: count++ } : filled;
    }),
  );
}

function positionLabel(offset, last) {
  if (last <= 0 || offset === 0) return '';
  return offset >= last ? 'End' : `${Math.round((offset / last) * 100)}%`;
}

export const coverRowsOf = (rect) => (rect.rows >= 18 ? COVER.tall : COVER.short);

/** The cover of the open book: a band in the color of its shelf. */
export function drawCover(frame, rect, { skill, hue, position = '', isFocused, theme, back, hovered, hits }) {
  const title = theme.cover(hue, isFocused);
  const note = theme.coverNote(hue, isFocused);
  paint(frame, rect, title);
  const area = inset(rect, [rect.rows === COVER.tall ? 1 : 0, 2]);
  const room = area.columns - (back ? widthOf(BACK) + 2 : 0);
  text(frame, area.x, area.y, truncate(skill.name, room), title, area);
  if (back) {
    const button = { ...area, x: rightOf(area) - widthOf(BACK), columns: widthOf(BACK) };
    drawSpans(frame, button, area.y, [{ text: BACK, style: title, run: back, hover: 'back' }], hits, hovered);
  }
  if (area.rows < 2) return;
  const facts = `${skill.sourceTitle} · ${skill.workAreaTitle} / ${skill.branchTitle}`;
  text(frame, area.x, area.y + 1, truncate(facts, area.columns - widthOf(position) - 1), note, area);
  drawRight(frame, area, area.y + 1, position, note);
}

/** Where the page of a card of this size is, under its cover: all of it, and the part with text. */
export function measureCard(rect) {
  const coverRows = coverRowsOf(rect);
  const page = { ...rect, y: rect.y + coverRows, rows: rect.rows - coverRows };
  const area = inset(page, [rect.rows >= 20 ? 1 : 0, 2]);
  area.rows = page.y + page.rows - area.y;
  return {
    cover: { ...rect, rows: coverRows },
    page,
    area: { ...area, columns: Math.min(MEASURE, area.columns) },
  };
}

/** The lines of the page that are in view. `link` is the number of the one that Enter opens. */
export function drawPage(frame, area, { lines, offset, link, theme, hovered, hits }) {
  lines.slice(offset, offset + area.rows).forEach((spans, index) => {
    const shown = spans.map((span) => (span.link === link ? { ...span, style: theme.raised.pillOn } : span));
    drawSpans(frame, area, area.y + index, shown, hits, hovered);
  });
}

export { positionLabel };
