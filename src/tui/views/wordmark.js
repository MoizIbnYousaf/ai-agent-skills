import { text } from '../../../vendor/tui/index.js';

/** Letters two rows high. */
const LETTERS = {
  A: ['▄▀█', '█▀█'],
  B: ['█▄▄', '█▄█'],
  C: ['█▀▀', '█▄▄'],
  D: ['█▀▄', '█▄▀'],
  E: ['█▀▀', '██▄'],
  F: ['█▀▀', '█▀ '],
  G: ['█▀▀', '█▄█'],
  H: ['█ █', '█▀█'],
  I: ['█', '█'],
  J: ['  █', '█▄█'],
  K: ['█▄▀', '█ █'],
  L: ['█  ', '█▄▄'],
  M: ['█▀▄▀█', '█ ▀ █'],
  N: ['█▄ █', '█ ▀█'],
  O: ['█▀█', '█▄█'],
  P: ['█▀█', '█▀▀'],
  Q: ['█▀█', '▀▀█'],
  R: ['█▀█', '█▀▄'],
  S: ['█▀', '▄█'],
  T: ['▀█▀', ' █ '],
  U: ['█ █', '█▄█'],
  V: ['█ █', '▀▄▀'],
  W: ['█ █ █', '▀▄▀▄▀'],
  X: ['▀▄▀', '█ █'],
  Y: ['█▄█', ' █ '],
  Z: ['▀█', '█▄'],
  ' ': [' ', ' '],
};

export const WORDMARK_ROWS = 2;

/** The two rows of a title in large letters. Null when it has a character without one. */
export function toWordmark(title) {
  const letters = Array.from(title.toUpperCase(), (letter) => LETTERS[letter]);
  if (letters.length === 0 || letters.includes(undefined)) return null;
  return [0, 1].map((row) => letters.map((letter) => letter[row]).join(' '));
}

/** The logo: one book of each shelf. Returns the column after it. */
export function drawLogo(frame, x, y, theme, count) {
  let end = x;
  for (let hue = 0; hue < count; hue++) end = text(frame, end, y, '▌', theme.hue(hue));
  return end;
}
