import { createMarkdown, drawBox, inset, truncate, widthOf, wrap } from '../../../vendor/tui/index.js';
import { drawRight, drawScrollbar, drawSpans } from './draw.js';

const SPACE = { text: ' ', style: {} };

const paragraph = (value, width, style, bar = []) =>
  wrap(value, width - (bar.length > 0 ? 2 : 0)).map((line) => [...bar, { text: line, style }]);

/** Buttons side by side, on as many lines as they need. */
function wrapButtons(buttons, width) {
  const lines = [[]];
  let used = 0;
  for (const button of buttons) {
    if (used > 0 && used + widthOf(button.text) > width) {
      lines.push([]);
      used = 0;
    }
    lines.at(-1).push(button, SPACE);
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
      { ...main, style: theme.pillOn },
      installed && { text: ' Install elsewhere  i ', style: theme.button, run: actions.install },
      skill.sourceUrl && { text: ' Source  o ', style: theme.button, run: actions.openSource },
      { text: ' Copy command  y ', style: theme.button, run: actions.copyCommand },
    ].filter(Boolean),
    width,
  );
}

function section(title, lines, theme) {
  return lines.length > 0 ? [[], [{ text: title, style: theme.accent }], ...lines] : [];
}

function fileLines({ skill, file, frame, theme }, width) {
  const rule = [
    { text: '── ', style: theme.border },
    { text: 'SKILL.md ', style: theme.accent },
    { text: '─'.repeat(Math.max(0, width - 12)), style: theme.border },
  ];
  const note = (value, style = theme.muted) => paragraph(value, width, style);

  if (file?.state === 'ready') {
    const markdown = createMarkdown(frame.styles, theme.markdown).lines(file.markdown, width);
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

/** Everything the card says about a skill, one array of spans for each line. */
export function buildCardLines(options, width) {
  const { skill, theme, hueOf, similar } = options;
  const facts = [skill.sourceTitle, skill.license, `${skill.workAreaTitle} / ${skill.branchTitle}`];
  const names = (values) => paragraph(values.join(', '), width, theme.text);

  return [
    ...paragraph(facts.filter(Boolean).join(' · '), width, theme.muted),
    ...(skill.installStateLabel ? [[{ text: `✓ ${skill.installStateLabel}`, style: theme.ok }]] : []),
    [],
    ...buttonLines(options, width),
    [],
    ...paragraph(skill.description, width, theme.text),
    ...section(
      'Why it is here',
      skill.whyHere
        ? paragraph(skill.whyHere, width, theme.text, [{ text: '▎ ', style: hueOf(skill.workArea) }])
        : [],
      theme,
    ),
    ...section('Installs with it', skill.requiresTitles.length > 0 ? names(skill.requiresTitles) : [], theme),
    ...section('In these sets', skill.collections.length > 0 ? names(skill.collections) : [], theme),
    ...section('Similar', similar.length > 0 ? names(similar) : [], theme),
    ...fileLines(options, width),
  ];
}

function positionLabel(offset, last) {
  if (last <= 0) return '';
  if (offset === 0) return ' Top ';
  return offset >= last ? ' End ' : ` ${Math.round((offset / last) * 100)}% `;
}

/** The open skill in its card. Returns how far it can scroll. */
export function drawSkillCard(frame, rect, options) {
  const { skill, lines, offset, isFocused, theme, hits } = options;
  const card = drawBox(frame.cells, rect, {
    border: 'rounded',
    style: frame.styles.style(isFocused ? theme.borderOn : theme.border),
    title: skill ? truncate(skill.name, rect.columns - 14) : '',
    titleStyle: frame.styles.style(isFocused ? theme.accent : theme.muted),
  });
  if (!skill) return 0;

  const area = inset(card, [0, 1]);
  const last = Math.max(0, lines.length - area.rows);
  const top = Math.min(offset, last);
  lines.slice(top, top + area.rows).forEach((spans, index) => {
    drawSpans(frame, area, area.y + index, spans, hits);
  });

  drawRight(frame, { ...rect, columns: rect.columns - 2 }, rect.y, positionLabel(top, last), theme.faint);
  drawScrollbar(frame, card, { offset: top, total: lines.length }, isFocused ? theme.borderOn : theme.muted);
  return last;
}

/** The width of a line inside a card of this size. */
export const cardTextWidth = (rect) => rect.columns - 4;
