import { defaultTheme } from '../../vendor/tui/index.js';

/** Catppuccin's Mocha and Latte colors, the same ones the README badges use. */
const DARK = {
  text: '#cdd6f4',
  soft: '#a6adc8',
  faint: '#6c7086',
  line: '#45475a',
  panel: '#1e1e2e',
  raised: '#313244',
  accent: '#b4befe',
  onAccent: '#1e1e2e',
  ok: '#a6e3a1',
  warn: '#f9e2af',
  bad: '#f38ba8',
  code: '#94e2d5',
  hues: ['#89b4fa', '#a6e3a1', '#fab387', '#f9e2af', '#cba6f7', '#f5c2e7', '#94e2d5', '#89dceb', '#f38ba8'],
};

const LIGHT = {
  text: '#4c4f69',
  soft: '#5c5f77',
  faint: '#8c8fa1',
  line: '#bcc0cc',
  panel: '#eff1f5',
  raised: '#dce0e8',
  accent: '#5b5fd6',
  onAccent: '#eff1f5',
  ok: '#2f7d1f',
  warn: '#a35f00',
  bad: '#d20f39',
  code: '#137a80',
  hues: ['#1e66f5', '#2f7d1f', '#c44a00', '#a35f00', '#8839ef', '#c2409c', '#137a80', '#0379ad', '#d20f39'],
};

function fromColors(c) {
  const row = { bg: c.raised, fg: c.text };
  return {
    text: {},
    strong: { bold: true },
    muted: { fg: c.soft },
    faint: { fg: c.faint },
    accent: { fg: c.accent, bold: true },
    match: { fg: c.accent, bold: true, underline: true },
    ok: { fg: c.ok },
    warn: { fg: c.warn },
    bad: { fg: c.bad },
    border: { fg: c.line },
    borderOn: { fg: c.accent },
    row: { ...row, bold: true },
    rowTag: { bg: c.raised, fg: c.soft },
    rowBar: { bg: c.raised, fg: c.accent, bold: true },
    rowMark: { bg: c.raised },
    rowMatch: { bg: c.raised, fg: c.accent, bold: true, underline: true },
    pill: { fg: c.soft },
    pillOn: { bg: c.accent, fg: c.onAccent, bold: true },
    button: { bg: c.raised, fg: c.text },
    buttonOn: { bg: c.raised, fg: c.accent, bold: true },
    panel: { bg: c.panel, fg: c.text },
    hue: (index) => ({ fg: c.hues[index % c.hues.length] }),
    markdown: {
      ...defaultTheme,
      primary: { fg: c.accent },
      heading: { fg: c.accent, bold: true },
      muted: { fg: c.soft },
      code: { fg: c.code },
      link: { fg: c.hues[0], underline: true },
      border: { fg: c.line },
    },
  };
}

/** For a terminal that does not say what its background is: its own 16 colors, which suit any theme. */
const TERMINAL_COLORS = {
  text: {},
  strong: { bold: true },
  muted: { dim: true },
  faint: { dim: true },
  accent: { fg: 6, bold: true },
  match: { fg: 6, bold: true, underline: true },
  ok: { fg: 2 },
  warn: { fg: 3 },
  bad: { fg: 1 },
  border: { dim: true },
  borderOn: { fg: 6 },
  row: { inverse: true, bold: true },
  rowTag: { inverse: true },
  rowBar: { inverse: true, bold: true },
  rowMark: { fg: 'default', inverse: true },
  rowMatch: { inverse: true, bold: true, underline: true },
  pill: { dim: true },
  pillOn: { inverse: true, bold: true },
  button: { fg: 6 },
  buttonOn: { fg: 6, bold: true, underline: true },
  panel: {},
  hue: (index) => ({ fg: [4, 2, 3, 5, 6, 1][index % 6] }),
  markdown: defaultTheme,
};

const themes = { dark: fromColors(DARK), light: fromColors(LIGHT), terminal: TERMINAL_COLORS };

function isLight(background) {
  const [red, green, blue] = [1, 3, 5].map((at) => Number.parseInt(background.slice(at, at + 2), 16));
  return 0.299 * red + 0.587 * green + 0.114 * blue > 140;
}

/** The look that suits the terminal's background, `#rrggbb` or null when it is not known. */
export function pickTheme(background) {
  if (!background) return themes.terminal;
  return isLight(background) ? themes.light : themes.dark;
}
