import { defaultTheme } from '../../vendor/tui/index.js';

/** Text and accents for a dark and a light terminal. `hues` are the cloth colors of the shelves, in order.
 * None is green: that is for what is installed. */
const DARK = {
  text: '#dfe3f0',
  accent: '#a9b8ff',
  paper: '#fff6dc',
  ok: '#9fe08f',
  warn: '#f5d98b',
  bad: '#ff8fa3',
  code: '#8fe0d0',
  hues: ['#7aa2ff', '#48c9b4', '#ff9f5f', '#f0c64e', '#b48cff', '#ff7fa8', '#d0a57c', '#69c3f0', '#f07178'],
};

const LIGHT = {
  text: '#33364a',
  accent: '#4a50d0',
  paper: '#1c1d28',
  ok: '#2c7a1e',
  warn: '#955700',
  bad: '#c40f35',
  code: '#0f6f75',
  hues: ['#2f62e0', '#0c8a80', '#cf5a10', '#a87900', '#7c40dd', '#cc3370', '#8a5a2b', '#0b78a8', '#c02a3c'],
};

/** How much of the background is in each shade of a shelf's color, so that books next to each other differ. */
const SHADES = [0, 0.22, 0.1, 0.36, 0.16];

const channels = (color) => [1, 3, 5].map((at) => Number.parseInt(color.slice(at, at + 2), 16));

/** `amount` of `over` on top of `under`, both `#rrggbb`. */
export function mix(under, over, amount) {
  const top = channels(over);
  return `#${channels(under)
    .map((value, index) => Math.round(value + (top[index] - value) * amount))
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')}`;
}

function isLight(background) {
  const [red, green, blue] = channels(background);
  return 0.299 * red + 0.587 * green + 0.114 * blue > 140;
}

/** The styles for text on one surface. A text style replaces what is under it, so each carries its `bg`. */
function rolesOn(surface, c, base, bg) {
  const tone = (amount) => mix(surface, c.text, amount);
  // Some parts merge a style over one of their own, which can be dim.
  const on = (style) => ({ dim: false, ...(bg ? { bg } : {}), ...style });
  return {
    text: on({ fg: c.text }),
    strong: on({ fg: c.text, bold: true }),
    muted: on({ fg: tone(0.68) }),
    faint: on({ fg: tone(0.48) }),
    line: on({ fg: tone(0.18) }),
    accent: on({ fg: c.accent, bold: true }),
    match: on({ fg: c.accent, bold: true, underline: true }),
    ok: on({ fg: c.ok }),
    warn: on({ fg: c.warn }),
    bad: on({ fg: c.bad }),
    pill: on({ fg: tone(0.68) }),
    pillOn: { bg: c.text, fg: base, bold: true },
    button: { bg: tone(0.14), fg: c.text },
    buttonOn: { bg: c.accent, fg: base, bold: true },
    hue: (index) => on({ fg: c.hues[index % c.hues.length] }),
    markdown: {
      ...defaultTheme,
      primary: { fg: c.accent },
      heading: { fg: c.accent, bold: true },
      muted: { fg: tone(0.68) },
      code: { fg: c.code },
      link: { fg: c.hues[0], underline: true },
      border: { fg: tone(0.3) },
    },
  };
}

/** Every style, mixed from the background the terminal reported, so that surfaces suit any color scheme. */
function fromBackground(base) {
  const light = isLight(base);
  const c = light ? LIGHT : DARK;
  const raised = mix(base, c.text, light ? 0.07 : 0.06);
  const overlay = mix(base, c.text, light ? 0.12 : 0.11);
  const hue = (index) => c.hues[index % c.hues.length];
  return {
    ...rolesOn(base, c, base),
    raised: { surface: { bg: raised }, ...rolesOn(raised, c, base, raised) },
    overlay: { surface: { bg: overlay }, ...rolesOn(overlay, c, base, overlay) },
    /** Drawn with half blocks, the edge of a raised surface: its color on the terminal's own. */
    raisedEdge: { fg: raised },
    case: { bg: mix(base, light ? '#000000' : '#ffffff', light ? 0.035 : 0.022) },
    board: {
      bg: mix(base, light ? '#000000' : '#ffffff', light ? 0.035 : 0.022),
      fg: mix(base, c.text, 0.26),
    },
    /** The spine of a book. `shade` picks one of its shelf's shades. */
    spine: (index, shade) => ({ fg: mix(hue(index), base, SHADES[shade % SHADES.length]) }),
    spineOff: (index) => ({ fg: mix(base, hue(index), 0.2) }),
    spineOn: { fg: c.paper },
    installed: { fg: c.ok },
    cover: (index, isLit) =>
      isLit
        ? { bg: hue(index), fg: light ? '#ffffff' : mix(base, '#000000', 0.3), bold: true }
        : { bg: mix(raised, hue(index), 0.3), fg: c.text, bold: true },
    coverNote: (index, isLit) =>
      isLit
        ? { bg: hue(index), fg: mix(hue(index), light ? '#ffffff' : '#000000', light ? 0.86 : 0.68) }
        : { bg: mix(raised, hue(index), 0.3), fg: mix(raised, c.text, 0.75) },
    row(index, isLit) {
      const bg = mix(base, hue(index), isLit ? 0.26 : 0.1);
      return {
        surface: { bg },
        text: { bg, fg: c.text, bold: true },
        note: { bg, fg: mix(bg, c.text, 0.7) },
        mark: { bg, fg: hue(index) },
        ok: { bg, fg: c.ok },
        match: { bg, fg: mix(hue(index), c.text, 0.35), bold: true, underline: true },
      };
    },
  };
}

/** For a terminal that does not say what its background is: its own 16 colors, which suit any theme. */
function fromTerminal() {
  const hue = (index) => ({ fg: [4, 6, 3, 11, 5, 1, 14, 12, 9][index % 9] });
  const roles = {
    text: {},
    strong: { bold: true },
    muted: { dim: true },
    faint: { dim: true },
    line: { dim: true },
    accent: { fg: 6, bold: true },
    match: { fg: 6, bold: true, underline: true },
    ok: { fg: 2 },
    warn: { fg: 3 },
    bad: { fg: 1 },
    pill: { dim: true },
    pillOn: { inverse: true, bold: true },
    button: { fg: 6 },
    buttonOn: { inverse: true, bold: true },
    hue,
    markdown: defaultTheme,
  };
  const inverse = { inverse: true };
  return {
    ...roles,
    raised: { surface: {}, ...roles },
    overlay: { surface: {}, ...roles },
    raisedEdge: null,
    case: {},
    board: { dim: true },
    spine: hue,
    spineOff: () => ({ dim: true }),
    spineOn: { bold: true, dim: false },
    installed: { fg: 2, bold: true, dim: false },
    cover: (index, isLit) =>
      isLit ? { ...hue(index), inverse: true, bold: true } : { ...hue(index), bold: true },
    coverNote: (index, isLit) => (isLit ? { ...hue(index), inverse: true } : { dim: true }),
    row: (index, isLit) =>
      isLit
        ? {
            surface: inverse,
            text: { ...inverse, bold: true },
            note: inverse,
            mark: inverse,
            ok: inverse,
            match: { ...inverse, bold: true, underline: true },
          }
        : {
            surface: {},
            text: { bold: true },
            note: { dim: true },
            mark: hue(index),
            ok: { fg: 2 },
            match: roles.match,
          },
  };
}

const themes = new Map();

/** The look that suits the terminal's background, `#rrggbb` or null when it is not known. */
export function pickTheme(background) {
  const key = background || null;
  if (!themes.has(key)) themes.set(key, key ? fromBackground(key) : fromTerminal());
  return themes.get(key);
}
