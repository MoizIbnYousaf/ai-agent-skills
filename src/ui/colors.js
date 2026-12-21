const CODES = { reset: 0, bold: 1, dim: 2, green: 32, yellow: 33, blue: 34, cyan: 36, red: 31, magenta: 35 };

const { NO_COLOR, FORCE_COLOR } = process.env;
const isColorful = FORCE_COLOR ? FORCE_COLOR !== '0' : !NO_COLOR && Boolean(process.stdout.isTTY);

/** Terminal color codes, or empty strings when the output goes to a file, a pipe or NO_COLOR. */
export const colors = Object.fromEntries(
  Object.entries(CODES).map(([name, code]) => [name, isColorful ? `\x1b[${code}m` : '']),
);
