// tui 0.5.3, Copyright Vercel, Inc. Apache-2.0: see LICENSE in this folder. Built by scripts/vendor-tui.js; do not edit.
import {
  CheckboxGroup,
  Input,
  Listbox,
  anchoredOffset,
  bindTerminal,
  colorDepthOf,
  createKeyReader,
  createListNavigation,
  createMultilineEditing,
  createNavigationState,
  createRenderer,
  createScroll,
  createSelection,
  createSelectionState,
  createStyles,
  createTestApp,
  createTextEditing,
  createTypeahead,
  createTypeaheadState,
  hintedIndex,
  matchesShortcut,
  navigationMove,
  navigationMoveIndex,
  runApp,
  scrollByKey,
  scrollIntoView,
  selectionExtendTo,
  selectionPick,
  selectionSelectOnly,
  selectionToggle,
  textIndexAt,
  textRowOf,
  typeaheadFind,
  typeaheadFindIndex,
  wheelKey,
  wheelOffset,
  wheelSteps,
  wrapTextRows
} from "./shared-24KQVNZ7.js";
import {
  REDACTED,
  align,
  asciiGlyphs,
  breaksBetween,
  center,
  classicGlyphs,
  classicTheme,
  clear,
  clusterAt,
  clusterBoundary,
  clusterEnd,
  clusterWidth,
  codePointWidth,
  controllable,
  createCells,
  defaultGlyphs,
  defaultSpacing,
  defaultTheme,
  definePrimitive,
  fill,
  focusStyle,
  insertPrefixEnd,
  inset,
  instanceStyle,
  isBreakingSpace,
  isPictographic,
  mergeGlyphs,
  mergeSpacing,
  mergeStyles,
  mergeThemes,
  paint,
  prefixEnd,
  resting,
  rowText,
  scan,
  setCell,
  setCluster,
  split,
  surfaceFor,
  surfaceOf,
  text,
  truncate,
  unicodeVersion,
  wholeLimit,
  widthOf,
  wrap,
  write
} from "./shared-A2ZG3HG5.js";

// package/dist/draw/box.js
var borders = {
  rounded: ["\u256D", "\u256E", "\u2570", "\u256F", "\u2500", "\u2502"],
  single: ["\u250C", "\u2510", "\u2514", "\u2518", "\u2500", "\u2502"],
  double: ["\u2554", "\u2557", "\u255A", "\u255D", "\u2550", "\u2551"],
  heavy: ["\u250F", "\u2513", "\u2517", "\u251B", "\u2501", "\u2503"],
  ascii: ["+", "+", "+", "+", "-", "|"]
};
function drawBox(cells, rect, options = {}) {
  const [topLeft, topRight, bottomLeft, bottomRight, across, down] = borders[options.border ?? "rounded"];
  const style = options.style ?? 0;
  const right = rect.x + rect.columns;
  const bottom = rect.y + rect.rows - 1;
  if (rect.columns < 2 || rect.rows < 2) {
    return { x: rect.x, y: rect.y, columns: 0, rows: 0 };
  }
  const line = across.repeat(rect.columns - 2);
  write(cells, rect.x, rect.y, topLeft + line + topRight, style, right, 0);
  write(cells, rect.x, bottom, bottomLeft + line + bottomRight, style, right, 0);
  for (let row = rect.y + 1; row < bottom; row++) {
    write(cells, rect.x, row, down, style, right, 0);
    write(cells, right - 1, row, down, style, right, 0);
  }
  if (options.title && rect.columns > 4) {
    const title = ` ${truncate(options.title, rect.columns - 4)} `;
    write(cells, rect.x + 1, rect.y, title, options.titleStyle ?? style, right - 1, 0);
  }
  return { x: rect.x + 1, y: rect.y + 1, columns: rect.columns - 2, rows: rect.rows - 2 };
}

// package/dist/draw/canvas.js
var EMPTY = -1;
var UPPER = 9600;
var LOWER = 9604;
var FULL = 9608;
var BRAILLE = 10240;
var DOTS = [1, 8, 2, 16, 4, 32, 64, 128];
var scratch = null;
function cut(direction, distance, into) {
  if (direction === 0) {
    return distance >= 0;
  }
  const at = distance / direction;
  if (direction < 0) {
    if (at > (into[1] ?? 1)) {
      return false;
    }
    into[0] = Math.max(into[0] ?? 0, at);
  } else {
    if (at < (into[0] ?? 0)) {
      return false;
    }
    into[1] = Math.min(into[1] ?? 1, at);
  }
  return true;
}
function createCanvas(mode = "blocks") {
  const across = mode === "blocks" ? 1 : 2;
  const down = mode === "blocks" ? 2 : 4;
  let pixels = new Int32Array(0);
  const canvas = {
    mode,
    /** Pixels across. */
    width: 0,
    /** Pixels down. */
    height: 0,
    /** Sizes the canvas to `columns` by `rows` cells, and empties it. */
    resize(columns, rows) {
      const width = Math.max(0, columns | 0) * across;
      const height = Math.max(0, rows | 0) * down;
      if (width * height !== pixels.length) {
        pixels = new Int32Array(width * height);
      }
      canvas.width = width;
      canvas.height = height;
      pixels.fill(EMPTY);
    },
    /** Sets every pixel to `color`, or empties them all. */
    clear(color = EMPTY) {
      pixels.fill(color < 0 ? EMPTY : color & 16777215);
    },
    /** A pixel's color, or -1 when it's empty or outside. */
    get(x, y) {
      const column = Math.floor(x);
      const row = Math.floor(y);
      if (column < 0 || row < 0 || column >= canvas.width || row >= canvas.height) {
        return EMPTY;
      }
      return pixels[row * canvas.width + column] ?? EMPTY;
    },
    /** Sets a pixel to `color`, or empties it with -1. */
    set(x, y, color) {
      const column = Math.floor(x);
      const row = Math.floor(y);
      if (column < 0 || row < 0 || column >= canvas.width || row >= canvas.height) {
        return;
      }
      pixels[row * canvas.width + column] = color < 0 ? EMPTY : color & 16777215;
    },
    /**
     * A line from one pixel to another, both ends included. It's cut to the canvas first, so
     * one reaching far outside costs only what it shows.
     */
    line(x0, y0, x1, y1, color) {
      const spanX = x1 - x0;
      const spanY = y1 - y0;
      if (!Number.isFinite(spanX) || !Number.isFinite(spanY)) {
        return;
      }
      const range = scratch ??= new Float64Array(2);
      range[0] = 0;
      range[1] = 1;
      if (!cut(-spanX, x0, range) || !cut(spanX, canvas.width - 0.5 - x0, range) || !cut(-spanY, y0, range) || !cut(spanY, canvas.height - 0.5 - y0, range)) {
        return;
      }
      const from = range[0] ?? 0;
      const to = range[1] ?? 1;
      let x = Math.floor(x0 + spanX * from);
      let y = Math.floor(y0 + spanY * from);
      const endX = Math.floor(x0 + spanX * to);
      const endY = Math.floor(y0 + spanY * to);
      const dx = Math.abs(endX - x);
      const dy = -Math.abs(endY - y);
      const stepX = x < endX ? 1 : -1;
      const stepY = y < endY ? 1 : -1;
      let error = dx + dy;
      let left = dx - dy + 1;
      while (left-- > 0) {
        canvas.set(x, y, color);
        if (x === endX && y === endY) {
          return;
        }
        const twice = error * 2;
        if (twice >= dy) {
          error += dy;
          x += stepX;
        }
        if (twice <= dx) {
          error += dx;
          y += stepY;
        }
      }
    },
    /** A filled rectangle of `width` by `height` pixels. */
    rect(x, y, width, height, color) {
      const left = Math.max(0, Math.floor(x));
      const top = Math.max(0, Math.floor(y));
      const right = Math.min(canvas.width, Math.floor(x + width));
      const bottom = Math.min(canvas.height, Math.floor(y + height));
      const value = color < 0 ? EMPTY : color & 16777215;
      for (let row = top; row < bottom; row++) {
        pixels.fill(value, row * canvas.width + left, row * canvas.width + Math.max(left, right));
      }
    },
    /** A filled circle around a point. */
    circle(x, y, radius, color) {
      const reach = Math.max(0, radius);
      const top = Math.max(0, Math.floor(y - reach));
      const bottom = Math.min(canvas.height - 1, Math.floor(y + reach));
      for (let row = top; row <= bottom; row++) {
        const offset = row + 0.5 - y;
        const half = Math.sqrt(Math.max(0, reach * reach - offset * offset));
        canvas.rect(x - half + 0.5, row, half * 2, 1, color);
      }
    },
    /** @internal */
    pixels: () => pixels
  };
  return canvas;
}
function drawCanvas(frame, rect, canvas) {
  const pixels = canvas.pixels();
  const width = canvas.width;
  const blocks = canvas.mode === "blocks";
  const columns = Math.min(rect.columns, blocks ? width : width >> 1);
  const rows = Math.min(rect.rows, blocks ? canvas.height >> 1 : canvas.height >> 2);
  const styles = frame.styles;
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const x = rect.x + column;
      const y = rect.y + row;
      if (blocks) {
        const at = row * 2 * width + column;
        const top = pixels[at] ?? EMPTY;
        const bottom = pixels[at + width] ?? EMPTY;
        if (top === EMPTY && bottom === EMPTY) {
          continue;
        }
        if (top === bottom) {
          setCell(frame.cells, x, y, FULL, styles.colors(top, top));
        } else if (bottom === EMPTY) {
          setCell(frame.cells, x, y, UPPER, styles.colors(top, EMPTY));
        } else if (top === EMPTY) {
          setCell(frame.cells, x, y, LOWER, styles.colors(bottom, EMPTY));
        } else {
          setCell(frame.cells, x, y, UPPER, styles.colors(top, bottom));
        }
        continue;
      }
      let dots = 0;
      let color = EMPTY;
      for (let dot = 0; dot < 8; dot++) {
        const value = pixels[(row * 4 + (dot >> 1)) * width + column * 2 + (dot & 1)] ?? EMPTY;
        if (value !== EMPTY) {
          dots |= DOTS[dot] ?? 0;
          if (color === EMPTY) {
            color = value;
          }
        }
      }
      if (dots) {
        setCell(frame.cells, x, y, BRAILLE + dots, styles.colors(color, EMPTY));
      }
    }
  }
}

// package/dist/draw/chart.js
var BRAILLE2 = 10240;
var DOTS2 = [1, 8, 2, 16, 4, 32, 64, 128];
var AXIS = 9474;
var TICK = 9508;
function formatValue(value) {
  return String(Math.round(value * 100) / 100);
}
function createChart() {
  const canvas = createCanvas("braille");
  const styles = [];
  function draw(frame, rect, options) {
    const series = options.series;
    let min = options.min ?? Number.POSITIVE_INFINITY;
    let max = options.max ?? Number.NEGATIVE_INFINITY;
    for (const line of series) {
      for (const value of line.values) {
        if (Number.isFinite(value)) {
          if (options.min === void 0 && value < min) {
            min = value;
          }
          if (options.max === void 0 && value > max) {
            max = value;
          }
        }
      }
    }
    if (!Number.isFinite(min) || !Number.isFinite(max)) {
      min = 0;
      max = 1;
    }
    if (max <= min) {
      max = min + 1;
    }
    const format = options.format ?? formatValue;
    const top = format(max);
    const bottom = format(min);
    const gutter = Math.max(top.length, bottom.length);
    const labeled = rect.columns > gutter + 2 && rect.rows > 1;
    const left = labeled ? gutter + 1 : 0;
    const area = { x: rect.x + left, y: rect.y, columns: rect.columns - left, rows: rect.rows };
    if (labeled) {
      const muted = frame.styles.style(frame.theme.muted);
      text(frame, rect.x + gutter - top.length, rect.y, top, muted, rect);
      text(frame, rect.x + gutter - bottom.length, rect.y + rect.rows - 1, bottom, muted, rect);
      for (let row = 0; row < rect.rows; row++) {
        const tick = row === 0 || row === rect.rows - 1;
        setCell(frame.cells, rect.x + gutter, rect.y + row, tick ? TICK : AXIS, muted);
      }
    }
    canvas.resize(area.columns, area.rows);
    const width = canvas.width;
    const height = canvas.height;
    styles.length = 0;
    for (let index = 0; index < series.length; index++) {
      const line = series[index];
      if (!line) {
        continue;
      }
      const given = line.style ?? frame.theme.primary;
      styles.push(typeof given === "number" ? given : frame.styles.style(given));
      const values = line.values;
      const last = values.length - 1;
      let lastX = Number.NaN;
      let lastY = Number.NaN;
      for (let at = 0; at <= last; at++) {
        const value = values[at] ?? Number.NaN;
        if (!Number.isFinite(value)) {
          lastX = Number.NaN;
          continue;
        }
        const x = last > 0 ? at * (width - 1) / last : 0;
        const share = (Math.max(min, Math.min(max, value)) - min) / (max - min);
        const y = (height - 1) * (1 - share);
        if (Number.isNaN(lastX)) {
          canvas.set(x, y, index + 1);
        } else {
          canvas.line(lastX, lastY, x, y, index + 1);
        }
        lastX = x;
        lastY = y;
      }
    }
    const pixels = canvas.pixels();
    for (let row = 0; row < area.rows; row++) {
      for (let column = 0; column < area.columns; column++) {
        let dots = 0;
        let owner = -1;
        for (let dot = 0; dot < 8; dot++) {
          const value = pixels[(row * 4 + (dot >> 1)) * width + column * 2 + (dot & 1)] ?? -1;
          if (value > 0) {
            dots |= DOTS2[dot] ?? 0;
            if (owner < 0) {
              owner = value - 1;
            }
          }
        }
        if (dots) {
          setCell(frame.cells, area.x + column, area.y + row, BRAILLE2 + dots, styles[owner] ?? 0);
        }
      }
    }
  }
  return { draw };
}

// package/dist/draw/image.js
var PLACEHOLDER = "\u{10EEEE}";
var DIACRITICS = [
  773,
  781,
  782,
  784,
  786,
  829,
  830,
  831,
  838,
  842,
  843,
  844,
  848,
  849,
  850,
  855,
  859,
  867,
  868,
  869,
  870,
  871,
  872,
  873,
  874,
  875,
  876,
  877,
  878,
  879,
  1155,
  1156,
  1157,
  1158,
  1159,
  1426,
  1427,
  1428,
  1429,
  1431,
  1432,
  1433,
  1436,
  1437,
  1438,
  1439,
  1440,
  1441,
  1448,
  1449,
  1451,
  1452,
  1455,
  1476,
  1552,
  1553,
  1554,
  1555,
  1556,
  1557,
  1558,
  1559,
  1623,
  1624,
  1625,
  1626,
  1627,
  1629,
  1630,
  1750,
  1751,
  1752,
  1753,
  1754,
  1755,
  1756,
  1759,
  1760,
  1761,
  1762,
  1764,
  1767,
  1768,
  1771,
  1772,
  1840,
  1842,
  1843,
  1845,
  1846,
  1850,
  1853,
  1855,
  1856,
  1857,
  1859,
  1861,
  1863,
  1865,
  1866,
  2027,
  2028,
  2029,
  2030,
  2031,
  2032,
  2033,
  2035,
  2070,
  2071,
  2072,
  2073,
  2075,
  2076,
  2077,
  2078,
  2079,
  2080,
  2081,
  2082,
  2083,
  2085,
  2086,
  2087,
  2089,
  2090,
  2091,
  2092,
  2093,
  2385,
  2387,
  2388,
  3970,
  3971,
  3974,
  3975,
  4957,
  4958,
  4959,
  6109,
  6458,
  6679,
  6773,
  6774,
  6775,
  6776,
  6777,
  6778,
  6779,
  6780,
  7019,
  7021,
  7022,
  7023,
  7024,
  7025,
  7026,
  7027,
  7376,
  7377,
  7378,
  7386,
  7387,
  7392,
  7616,
  7617,
  7619,
  7620,
  7621,
  7622,
  7623,
  7624,
  7625,
  7627,
  7628,
  7633,
  7634,
  7635,
  7636,
  7637,
  7638,
  7639,
  7640,
  7641,
  7642,
  7643,
  7644,
  7645,
  7646,
  7647,
  7648,
  7649,
  7650,
  7651,
  7652,
  7653,
  7654,
  7678,
  8400,
  8401,
  8404,
  8405,
  8406,
  8407,
  8411,
  8412,
  8417,
  8423,
  8425,
  8432,
  11503,
  11504,
  11505,
  11744,
  11745,
  11746,
  11747,
  11748,
  11749,
  11750,
  11751,
  11752,
  11753,
  11754,
  11755,
  11756,
  11757,
  11758,
  11759,
  11760,
  11761,
  11762,
  11763,
  11764,
  11765,
  11766,
  11767,
  11768,
  11769,
  11770,
  11771,
  11772,
  11773,
  11774,
  11775,
  42607,
  42620,
  42621,
  42736,
  42737,
  43232,
  43233,
  43234,
  43235,
  43236,
  43237,
  43238,
  43239,
  43240,
  43241,
  43242,
  43243,
  43244,
  43245,
  43246,
  43247,
  43248,
  43249,
  43696,
  43698,
  43699,
  43703,
  43704,
  43710,
  43711,
  43713,
  65056,
  65057,
  65058,
  65059,
  65060,
  65061,
  65062,
  68111,
  68152,
  119173,
  119174,
  119175,
  119176,
  119177,
  119210,
  119211,
  119212,
  119213,
  119362,
  119363,
  119364
];
var MOST = DIACRITICS.length;
var CHUNK = 4096;
var nextId = 0;
function nextImageId() {
  if (nextId === 0) {
    nextId = 1 + Math.floor(Math.random() * 16777200);
  }
  return nextId++;
}
var placeholders = [];
function placeholderOf(row, column) {
  const at = row * MOST + column;
  let known = placeholders[at];
  if (known === void 0) {
    known = PLACEHOLDER + String.fromCodePoint(DIACRITICS[row] ?? 773) + String.fromCodePoint(DIACRITICS[column] ?? 773);
    placeholders[at] = known;
  }
  return known;
}
function createImage(pixels, width, height) {
  return {
    width: Math.max(0, width | 0),
    height: Math.max(0, height | 0),
    pixels,
    /** @internal Its id for the terminal. */
    id: nextImageId() & 16777215,
    /** @internal Whether the terminal has these pixels. */
    sent: false,
    /** @internal Whether the terminal holds a picture under its id, these pixels or older ones. */
    held: false,
    /** @internal The size of its placement in the terminal, in cells. */
    columns: 0,
    rows: 0,
    /** @internal What it's drawn with in half blocks, and the size it was fitted to. */
    canvas: createCanvas(),
    fitted: ""
  };
}
var ALPHABET = null;
var PAD = 61;
var PIECE = CHUNK / 4 * 3;
function ascii(text2) {
  const bytes = new Uint8Array(text2.length);
  for (let index = 0; index < text2.length; index++) {
    bytes[index] = text2.charCodeAt(index);
  }
  return bytes;
}
function encode(image) {
  const alphabet = ALPHABET ??= ascii("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/");
  const pixels = image.pixels;
  const length = Math.min(pixels.length, image.width * image.height * 4);
  const pieces = Math.max(1, Math.ceil(length / PIECE));
  const first = ascii(`\x1B_Ga=t,f=32,s=${image.width},v=${image.height},i=${image.id},q=2,m=`);
  const out = new Uint8Array(first.length + (pieces - 1) * 5 + pieces * 4 + Math.ceil(length / 3) * 4);
  let to = 0;
  for (let piece = 0; piece < pieces; piece++) {
    if (piece === 0) {
      out.set(first, 0);
      to = first.length;
    } else {
      out[to] = 27;
      out[to + 1] = 95;
      out[to + 2] = 71;
      out[to + 3] = 109;
      out[to + 4] = 61;
      to += 5;
    }
    out[to] = piece < pieces - 1 ? 49 : 48;
    out[to + 1] = 59;
    to += 2;
    const end = Math.min(length, (piece + 1) * PIECE);
    let at = piece * PIECE;
    for (; at + 2 < end; at += 3) {
      const group = (pixels[at] ?? 0) << 16 | (pixels[at + 1] ?? 0) << 8 | (pixels[at + 2] ?? 0);
      out[to] = alphabet[group >> 18] ?? 0;
      out[to + 1] = alphabet[group >> 12 & 63] ?? 0;
      out[to + 2] = alphabet[group >> 6 & 63] ?? 0;
      out[to + 3] = alphabet[group & 63] ?? 0;
      to += 4;
    }
    if (at < end) {
      const group = (pixels[at] ?? 0) << 16 | (at + 1 < end ? pixels[at + 1] ?? 0 : 0) << 8;
      out[to] = alphabet[group >> 18] ?? 0;
      out[to + 1] = alphabet[group >> 12 & 63] ?? 0;
      out[to + 2] = at + 1 < end ? alphabet[group >> 6 & 63] ?? 0 : PAD;
      out[to + 3] = PAD;
      to += 4;
    }
    out[to] = 27;
    out[to + 1] = 92;
    to += 2;
  }
  return out;
}
function transmit(frame, image, columns, rows) {
  if (!image.sent) {
    frame.graphicsOut.push(encode(image));
    image.sent = true;
    image.held = true;
  }
  frame.graphicsOut.push(ascii(`\x1B_Ga=p,U=1,i=${image.id},p=1,c=${columns},r=${rows},q=2\x1B\\`));
  image.columns = columns;
  image.rows = rows;
}
function fit(image, columns, rows) {
  const canvas = image.canvas;
  canvas.resize(columns, rows);
  if (!image.width || !image.height) {
    return;
  }
  const scale = Math.min(canvas.width / image.width, canvas.height / image.height);
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const left = Math.floor((canvas.width - width) / 2);
  const top = Math.floor((canvas.height - height) / 2);
  const pixels = image.pixels;
  for (let y = 0; y < height; y++) {
    const fromY = Math.floor(y * image.height / height);
    const toY = Math.max(fromY + 1, Math.floor((y + 1) * image.height / height));
    for (let x = 0; x < width; x++) {
      const fromX = Math.floor(x * image.width / width);
      const toX = Math.max(fromX + 1, Math.floor((x + 1) * image.width / width));
      let red = 0;
      let green = 0;
      let blue = 0;
      let alpha = 0;
      let count = 0;
      for (let sourceY = fromY; sourceY < toY; sourceY++) {
        for (let sourceX = fromX; sourceX < toX; sourceX++) {
          const at = (sourceY * image.width + sourceX) * 4;
          red += pixels[at] ?? 0;
          green += pixels[at + 1] ?? 0;
          blue += pixels[at + 2] ?? 0;
          alpha += pixels[at + 3] ?? 0;
          count++;
        }
      }
      if (alpha / count >= 128) {
        const color = Math.round(red / count) << 16 | Math.round(green / count) << 8 | Math.round(blue / count);
        canvas.set(left + x, top + y, color);
      }
    }
  }
}
function drawImage(frame, rect, image) {
  const columns = Math.max(0, Math.min(rect.columns, MOST));
  const rows = Math.max(0, Math.min(rect.rows, MOST));
  if (!columns || !rows || !image.width || !image.height) {
    return;
  }
  if (frame.graphics) {
    if (!image.sent || image.columns !== columns || image.rows !== rows) {
      transmit(frame, image, columns, rows);
    }
    const style = frame.styles.colors(image.id, -1);
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        setCluster(frame.cells, rect.x + column, rect.y + row, placeholderOf(row, column), style);
      }
    }
    return;
  }
  const size = `${columns}x${rows}`;
  if (image.fitted !== size) {
    fit(image, columns, rows);
    image.fitted = size;
  }
  drawCanvas(frame, { x: rect.x, y: rect.y, columns, rows }, image.canvas);
}
function updateImage(image, pixels = image.pixels, width = image.width, height = image.height) {
  image.pixels = pixels;
  image.width = Math.max(0, width | 0);
  image.height = Math.max(0, height | 0);
  image.sent = false;
  image.fitted = "";
}
function freeImage(frame, image) {
  if (image.held && frame.graphics) {
    frame.graphicsOut.push(ascii(`\x1B_Ga=d,d=I,i=${image.id},q=2\x1B\\`));
  }
  image.sent = false;
  image.held = false;
  image.columns = 0;
  image.rows = 0;
}

// package/dist/draw/shader.js
var UPPER2 = 9600;
var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
var THRESHOLDS = BAYER.map((value) => (value + 0.5) / 16);
function rgb(red, green, blue) {
  const r = Math.round(Math.max(0, Math.min(1, red)) * 255);
  const g = Math.round(Math.max(0, Math.min(1, green)) * 255);
  const b = Math.round(Math.max(0, Math.min(1, blue)) * 255);
  return r << 16 | g << 8 | b;
}
function drawShader(frame, rect, shade) {
  const cells = frame.cells;
  const styles = frame.styles;
  const left = Math.max(0, rect.x | 0);
  const top = Math.max(0, rect.y | 0);
  const right = Math.min(cells.columns, rect.x + rect.columns | 0);
  const bottom = Math.min(cells.rows, rect.y + rect.rows | 0);
  const time = frame.time / 1e3;
  for (let row = top; row < bottom; row++) {
    const y = (row - rect.y) * 2;
    for (let column = left; column < right; column++) {
      const x = column - rect.x;
      const upper = shade(x, y, time);
      const lower = shade(x, y + 1, time);
      const at = (y & 3) << 2 | x & 3;
      const style = styles.rgb(upper, lower, THRESHOLDS[at] ?? 0.5, THRESHOLDS[at + 4 & 15] ?? 0.5);
      setCell(cells, column, row, UPPER2, style);
    }
  }
}

// package/dist/search/filter.js
var BATCH = 1024;
var RESUME = 24;
function hasCapital(query) {
  for (let index = 0; index < query.length; index++) {
    const code = query.charCodeAt(index);
    if (code >= 65 && code <= 90) {
      return true;
    }
  }
  return false;
}
function twoWay(value, query, from) {
  const length = query.length;
  let split2 = -1;
  let right = 0;
  let offset = 1;
  let period = 1;
  while (right + offset < length) {
    if (query.charCodeAt(split2 + offset) === query.charCodeAt(right + offset)) {
      if (offset === period) {
        right += period;
        offset = 1;
      } else {
        offset++;
      }
    } else if (query.charCodeAt(split2 + offset) > query.charCodeAt(right + offset)) {
      right += offset;
      offset = 1;
      period = right - split2;
    } else {
      split2 = right++;
      offset = 1;
      period = 1;
    }
  }
  const upper = period;
  const upperSplit = split2;
  split2 = -1;
  right = 0;
  offset = 1;
  period = 1;
  while (right + offset < length) {
    if (query.charCodeAt(split2 + offset) === query.charCodeAt(right + offset)) {
      if (offset === period) {
        right += period;
        offset = 1;
      } else {
        offset++;
      }
    } else if (query.charCodeAt(split2 + offset) < query.charCodeAt(right + offset)) {
      right += offset;
      offset = 1;
      period = right - split2;
    } else {
      split2 = right++;
      offset = 1;
      period = 1;
    }
  }
  if (split2 <= upperSplit) {
    split2 = upperSplit;
    period = upper;
  }
  let periodic = true;
  for (let at2 = 0; at2 <= split2; at2++) {
    if (query.charCodeAt(at2) !== query.charCodeAt(at2 + period)) {
      periodic = false;
      break;
    }
  }
  let resting2 = periodic ? length - period : 0;
  if (!periodic) {
    period = Math.max(split2 + 1, length - split2 - 1);
  }
  let memory = 0;
  let at = from;
  while (at < value.length) {
    let index = Math.max(split2 + 1, memory);
    while (index < length) {
      let code = value.charCodeAt(at + index);
      if (code >= 65 && code <= 90) {
        code += 32;
      }
      if (code !== query.charCodeAt(index)) {
        break;
      }
      index++;
    }
    if (index < length) {
      at += index - split2;
      memory = 0;
      continue;
    }
    index = split2;
    while (index >= memory) {
      let code = value.charCodeAt(at + index);
      if (code >= 65 && code <= 90) {
        code += 32;
      }
      if (code !== query.charCodeAt(index)) {
        break;
      }
      index--;
    }
    if (index < memory) {
      return at;
    }
    at += period;
    memory = resting2;
  }
  return -1;
}
function search(value, query, from, match) {
  const length = query.length;
  if (length === 0) {
    return -1;
  }
  if (match !== void 0 && match.exact) {
    return value.indexOf(query, from);
  }
  const first = query.charCodeAt(0);
  const letter = first >= 97 && first <= 122;
  const capital = letter ? first - 32 : -1;
  const head = letter ? "" : match === void 0 ? first < 128 ? query.charAt(0) : "" : match.head;
  const last = value.length - length;
  let at = Math.max(0, from);
  while (at <= last) {
    if (head !== "" && Number.isInteger(at)) {
      at = value.indexOf(head, at);
      if (at < 0 || at > last) {
        return -1;
      }
    } else {
      while (at <= last) {
        const code = value.charCodeAt(at);
        if (code === first || code === capital) {
          break;
        }
        at++;
      }
      if (at > last) {
        return -1;
      }
    }
    let index = 1;
    while (index < length) {
      let code = value.charCodeAt(at + index);
      if (code >= 65 && code <= 90) {
        code += 32;
      }
      if (code !== query.charCodeAt(index)) {
        break;
      }
      index++;
    }
    if (index === length) {
      return at;
    }
    if (index >= RESUME) {
      return twoWay(value, query, at);
    }
    at++;
  }
  return -1;
}
function findMatch(value, query, from = 0) {
  const length = query.length;
  if (length === 0 || value.length < length) {
    return -1;
  }
  const first = query.charCodeAt(0);
  if (length === 1 && first >= 97 && first <= 122) {
    const last = value.length - 1;
    const capital = first - 32;
    for (let at = Math.max(0, from); at <= last; at++) {
      const code = value.charCodeAt(at);
      if (code === first || code === capital) {
        return at;
      }
    }
    return -1;
  }
  if (hasCapital(query)) {
    return value.indexOf(query, from);
  }
  return search(value, query, from, void 0);
}
function createFilter() {
  let found = new Int32Array(1024);
  let candidates = new Int32Array(1024);
  let candidateCount = 0;
  let candidateAt = 0;
  let query = "";
  let match = { exact: false, head: "" };
  let all = true;
  const filter = {
    /** How many lines match, so far. */
    count: 0,
    /** How many of the list's lines have been tested. */
    scanned: 0,
    /** Whether every line has been tested. */
    done: true,
    /** The index in the list of the `index`th match. */
    at(index) {
      return all ? index : found[index] ?? -1;
    },
    /**
     * Tests lines for up to `budget` milliseconds, `query` against `lines`. Returns whether the
     * matches changed.
     */
    update(lines, next, budget = 4) {
      const before = filter.count;
      const retargeted = next !== query;
      if (retargeted) {
        retarget(next);
      }
      if (lines.length < filter.scanned) {
        restart();
      }
      if (all) {
        const changed = retargeted || filter.count !== lines.length;
        filter.count = lines.length;
        filter.scanned = lines.length;
        filter.done = true;
        return changed;
      }
      const deadline = performance.now() + budget;
      let work = 0;
      while (candidateAt < candidateCount) {
        const index = candidates[candidateAt++] ?? 0;
        if (search(lines[index] ?? "", query, 0, match) >= 0) {
          push(index);
        }
        if (++work % BATCH === 0 && performance.now() > deadline) {
          filter.done = false;
          return true;
        }
      }
      while (filter.scanned < lines.length) {
        const index = filter.scanned++;
        if (search(lines[index] ?? "", query, 0, match) >= 0) {
          push(index);
        }
        if (++work % BATCH === 0 && performance.now() > deadline) {
          filter.done = false;
          return true;
        }
      }
      filter.done = true;
      return retargeted || filter.count !== before;
    }
  };
  function push(index) {
    if (filter.count === found.length) {
      const grown = new Int32Array(found.length * 2);
      grown.set(found);
      found = grown;
    }
    found[filter.count++] = index;
  }
  function restart() {
    filter.count = 0;
    filter.scanned = 0;
    candidateCount = 0;
    candidateAt = 0;
  }
  function retarget(next) {
    const exact = hasCapital(next);
    const narrows = !all && query !== "" && next.includes(query) && exact === match.exact;
    query = next;
    match = { exact, head: next.charAt(0) };
    all = next === "";
    if (!narrows) {
      restart();
      return;
    }
    const left = candidateCount - candidateAt;
    const size = filter.count + left;
    if (candidates.length < size) {
      const room = new Int32Array(Math.max(1024, size * 2));
      room.set(found.subarray(0, filter.count));
      room.set(candidates.subarray(candidateAt, candidateCount), filter.count);
      candidates = room;
    } else {
      candidates.copyWithin(filter.count, candidateAt, candidateCount);
      candidates.set(found.subarray(0, filter.count));
    }
    candidateCount = size;
    candidateAt = 0;
    filter.count = 0;
  }
  return filter;
}
function drawMatches(frame, x, y, value, query, style = 0, clip = frame.rect, match = frame.theme.match) {
  if (y < clip.y || y >= clip.y + clip.rows) {
    return x;
  }
  const cells = frame.cells;
  const base = typeof style === "number" ? style : frame.styles.style(style);
  const end = Math.min(cells.columns, clip.x + clip.columns);
  const left = Math.max(x, clip.x);
  const after = write(cells, x, y, value, base, end, clip.x);
  let start = findMatch(value, query);
  if (start < 0 || y < 0 || y >= cells.rows) {
    return after;
  }
  const id = typeof match === "number" ? match : frame.styles.style(match);
  const rowStart = y * cells.columns;
  const origin = Math.max(left, 0);
  let column = x;
  let index = 0;
  while (index < value.length && column < end && start >= 0) {
    const unit = value.charCodeAt(index);
    let next = index + 1;
    let width = 1;
    if (unit < 32 || unit >= 127 || next < value.length && value.charCodeAt(next) >= 128) {
      const packed = scan(value, index, cells.ambiguousWidth);
      next = clusterEnd(packed);
      width = clusterWidth(packed);
    }
    if (index >= start && column >= origin) {
      for (let cell = column; cell < column + width && cell < end; cell++) {
        cells.styles[rowStart + cell] = id;
      }
    }
    column += width;
    index = next;
    if (index >= start + query.length) {
      start = findMatch(value, query, index);
    }
  }
  return after;
}

// package/dist/motion/motion.js
var STEP = 4;
var MOST2 = 64;
function linear(progress) {
  return progress;
}
function easeIn(progress) {
  return progress * progress * progress;
}
function easeOut(progress) {
  const left = 1 - progress;
  return 1 - left * left * left;
}
function easeInOut(progress) {
  if (progress < 0.5) {
    return 4 * progress * progress * progress;
  }
  const left = -2 * progress + 2;
  return 1 - left * left * left / 2;
}
function createSpring(value = 0, options = {}) {
  const stiffness = options.stiffness ?? 170;
  const damping = options.damping ?? 26;
  const mass = Math.max(1e-4, options.mass ?? 1);
  const precision = options.precision ?? 0.01;
  let last = -1;
  const spring = {
    /** Where it is, as of the last `update`. */
    value,
    /** Where it's going. */
    target: value,
    /** How fast it moves, in units a second. */
    velocity: 0,
    /** Whether it's on its way, rather than at rest at its target. */
    moving: false,
    /** Sends it toward `target`, from where it is, at the speed it has. */
    to(target) {
      if (target === spring.target) {
        return;
      }
      spring.target = target;
      if (!spring.moving) {
        spring.moving = true;
        last = -1;
      }
    },
    /** Puts it at `value` at once, at rest. */
    set(next) {
      spring.value = next;
      spring.target = next;
      spring.velocity = 0;
      spring.moving = false;
    },
    /** Moves it to `frame`'s time, and returns where it is. */
    update(frame) {
      if (!spring.moving) {
        return spring.value;
      }
      let left = last < 0 ? 0 : Math.min(MOST2, Math.max(0, frame.time - last));
      last = frame.time;
      while (left > 0) {
        const step = Math.min(STEP, left) / 1e3;
        const force = -stiffness * (spring.value - spring.target) - damping * spring.velocity;
        spring.velocity += force / mass * step;
        spring.value += spring.velocity * step;
        left -= STEP;
      }
      if (Math.abs(spring.velocity) < precision && Math.abs(spring.value - spring.target) < precision) {
        spring.value = spring.target;
        spring.velocity = 0;
        spring.moving = false;
        return spring.value;
      }
      frame.animate();
      return spring.value;
    }
  };
  return spring;
}
function createTransition(value = 0, options = {}) {
  const duration = Math.max(0, options.duration ?? 250);
  const easing = options.easing ?? easeOut;
  let from = value;
  let started = -1;
  const transition = {
    /** Where it is, as of the last `update`. */
    value,
    /** Where it's going. */
    target: value,
    /** Whether it's on its way. */
    moving: false,
    /** Sends it toward `target`, from where it is now. */
    to(target) {
      if (target === transition.target) {
        return;
      }
      from = transition.value;
      transition.target = target;
      transition.moving = true;
      started = -1;
    },
    /** Puts it at `value` at once. */
    set(next) {
      transition.value = next;
      transition.target = next;
      transition.moving = false;
    },
    /** Moves it to `frame`'s time, and returns where it is. */
    update(frame) {
      if (!transition.moving) {
        return transition.value;
      }
      if (started < 0) {
        started = frame.time;
      }
      const progress = duration > 0 ? Math.min(1, (frame.time - started) / duration) : 1;
      if (progress >= 1) {
        transition.value = transition.target;
        transition.moving = false;
        return transition.value;
      }
      transition.value = from + (transition.target - from) * easing(Math.max(0, progress));
      frame.animate();
      return transition.value;
    }
  };
  return transition;
}

// package/dist/game/game.js
var EDGE = 1e-6;
var REACH = 0.5;
var MAX_TICKS = 1e3;
function drawnOf(key, paint2) {
  const drawn = paint2?.char ?? key;
  const codePoint = drawn.codePointAt(0) ?? 0;
  return codePointWidth(codePoint) === 1 ? codePoint : 0;
}
function createPalette(paints) {
  const ids = paints.map(() => 0);
  let resolved = null;
  let resolvedGeneration = -1;
  return function idsFor(styles) {
    const generation = styles.generation();
    if (resolved !== styles || resolvedGeneration !== generation) {
      resolved = styles;
      resolvedGeneration = generation;
      paints.forEach((paint2, index) => {
        ids[index] = paint2 ? styles.style(paint2) : 0;
      });
    }
    return ids;
  };
}
function createSprite(art, palette = {}) {
  let columns = 0;
  for (const line of art) {
    columns = Math.max(columns, Array.from(line).length);
  }
  const rows = art.length;
  const chars = new Int32Array(columns * rows);
  const paints = new Uint16Array(columns * rows);
  const keys = [];
  const used = [];
  art.forEach((line, row) => {
    let column = 0;
    for (const key of line) {
      if (key !== " ") {
        let index = keys.indexOf(key);
        if (index < 0) {
          index = keys.length;
          keys.push(key);
          used.push(palette[key]);
        }
        chars[row * columns + column] = drawnOf(key, palette[key]);
        paints[row * columns + column] = index;
      }
      column++;
    }
  });
  return { columns, rows, chars, paints, idsFor: createPalette(used) };
}
function drawSprite(frame, sprite, x, y, clip = frame.rect) {
  const ids = sprite.idsFor(frame.styles);
  const left = Math.round(x);
  const top = Math.round(y);
  const right = clip.x + clip.columns;
  const bottom = clip.y + clip.rows;
  for (let row = 0; row < sprite.rows; row++) {
    const screenY = top + row;
    if (screenY < clip.y || screenY >= bottom) {
      continue;
    }
    for (let column = 0; column < sprite.columns; column++) {
      const screenX = left + column;
      const at = row * sprite.columns + column;
      const codePoint = sprite.chars[at] ?? 0;
      if (codePoint && screenX >= clip.x && screenX < right) {
        setCell(frame.cells, screenX, screenY, codePoint, ids[sprite.paints[at] ?? 0] ?? 0);
      }
    }
  }
}
function createTilemap(rows, tiles) {
  let columns = 0;
  for (const line of rows) {
    columns = Math.max(columns, Array.from(line).length);
  }
  const keys = [" "];
  const kinds = [tiles[" "]];
  const drawn = [drawnOf(" ", tiles[" "])];
  const solids = [tiles[" "]?.solid ? 1 : 0];
  const indexOf2 = (key) => {
    let index = keys.indexOf(key);
    if (index < 0) {
      index = keys.length;
      keys.push(key);
      kinds.push(tiles[key]);
      drawn.push(drawnOf(key, tiles[key]));
      solids.push(tiles[key]?.solid ? 1 : 0);
    }
    return index;
  };
  for (const key of Object.keys(tiles)) {
    indexOf2(key);
  }
  const cells = new Uint16Array(columns * rows.length);
  rows.forEach((line, row) => {
    let column = 0;
    for (const key of line) {
      cells[row * columns + column] = indexOf2(key);
      column++;
    }
  });
  const map = {
    columns,
    rows: rows.length,
    /** @internal Each cell's tile, by its index in `keys`. */
    cells,
    /** @internal */
    keys,
    /** @internal */
    drawn,
    /** @internal */
    solids,
    /** @internal */
    idsFor: createPalette(kinds),
    /** The tile's character at a cell, or "" outside the map. */
    get(x, y) {
      const column = Math.floor(x);
      const row = Math.floor(y);
      if (!(column >= 0 && row >= 0 && column < columns && row < map.rows)) {
        return "";
      }
      return keys[cells[row * columns + column] ?? 0] ?? " ";
    },
    /** Puts a tile at a cell: a gem picked up becomes floor. Outside the map it does nothing. */
    set(x, y, key) {
      const column = Math.floor(x);
      const row = Math.floor(y);
      if (column >= 0 && row >= 0 && column < columns && row < map.rows) {
        cells[row * columns + column] = indexOf2(key);
      }
    },
    /** Whether the cell is a solid tile, or outside the map. */
    solid(x, y) {
      const column = Math.floor(x);
      const row = Math.floor(y);
      if (!(column >= 0 && row >= 0 && column < columns && row < map.rows)) {
        return true;
      }
      return solids[cells[row * columns + column] ?? 0] === 1;
    },
    /** Where each tile of a character is, top to bottom: where the player and gems start. */
    find(key) {
      const index = keys.indexOf(key);
      const out = [];
      if (index < 0) {
        return out;
      }
      for (let at = 0; at < cells.length; at++) {
        if (cells[at] === index) {
          out.push({ x: at % columns, y: Math.floor(at / columns) });
        }
      }
      return out;
    }
  };
  return map;
}
function createCamera() {
  const camera = {
    x: 0,
    y: 0,
    /** Centers `x`, `y` in a view of `columns` by `rows`, kept inside `map` when it's bigger. */
    follow(x, y, columns, rows, map) {
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(columns) || !Number.isFinite(rows)) {
        return;
      }
      camera.x = Math.round(clamp(x - columns / 2, 0, map.columns - columns));
      camera.y = Math.round(clamp(y - rows / 2, 0, map.rows - rows));
    }
  };
  return camera;
}
function clamp(value, low, high) {
  return high < low ? 0 : Math.max(low, Math.min(high, value));
}
function drawTilemap(frame, map, rect, camera) {
  if (!Number.isFinite(rect.x) || !Number.isFinite(rect.y) || !Number.isFinite(rect.columns) || !Number.isFinite(rect.rows)) {
    return;
  }
  const ids = map.idsFor(frame.styles);
  const left = Math.max(0, Math.floor(-rect.x), Math.ceil(-camera.x));
  const top = Math.max(0, Math.floor(-rect.y), Math.ceil(-camera.y));
  const mapLeft = left + camera.x;
  const mapTop = top + camera.y;
  const screenLeft = rect.x + left;
  const screenTop = rect.y + top;
  const width = Math.min(rect.columns - left, Math.ceil(frame.cells.columns - screenLeft), Math.ceil(map.columns - mapLeft));
  const height = Math.min(rect.rows - top, Math.ceil(frame.cells.rows - screenTop), Math.ceil(map.rows - mapTop));
  for (let y = 0; y < height; y++) {
    const mapY = mapTop + y;
    for (let x = 0; x < width; x++) {
      const index = map.cells[mapY * map.columns + mapLeft + x] ?? 0;
      const codePoint = map.drawn[index] ?? 0;
      if (codePoint) {
        setCell(frame.cells, screenLeft + x, screenTop + y, codePoint, ids[index] ?? 0);
      }
    }
  }
}
function overlaps(a, b) {
  return a.x < b.x + b.columns && b.x < a.x + a.columns && a.y < b.y + b.rows && b.y < a.y + a.rows;
}
function blocked(map, box) {
  const left = Math.floor(box.x + EDGE);
  const right = Math.floor(box.x + box.columns - EDGE);
  const top = Math.floor(box.y + EDGE);
  const bottom = Math.floor(box.y + box.rows - EDGE);
  if (left > right || top > bottom) {
    return false;
  }
  if (!(left >= 0 && top >= 0 && right < map.columns && bottom < map.rows)) {
    return true;
  }
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      if (map.solid(x, y)) {
        return true;
      }
    }
  }
  return false;
}
var Hit = { left: 1, right: 2, top: 4, bottom: 8 };
function moveBody(map, body, dx, dy) {
  if (!Number.isFinite(body.x) || !Number.isFinite(body.y) || !Number.isFinite(body.columns) || !Number.isFinite(body.rows)) {
    return 0;
  }
  let hit = 0;
  for (let axis = 0; axis < 2; axis++) {
    const across = axis === 0;
    let left = across ? dx : dy;
    if (!Number.isFinite(left)) {
      continue;
    }
    let strides = 2 * (across ? map.columns : map.rows) + 4;
    while (left !== 0) {
      const step = strides-- > 0 ? Math.max(-REACH, Math.min(REACH, left)) : left;
      left -= step;
      if (across) {
        body.x += step;
      } else {
        body.y += step;
      }
      if (!blocked(map, body)) {
        continue;
      }
      if (across) {
        body.x = step > 0 ? Math.floor(body.x + body.columns - EDGE) - body.columns : Math.floor(body.x + EDGE) + 1;
        hit |= step > 0 ? Hit.right : Hit.left;
      } else {
        body.y = step > 0 ? Math.floor(body.y + body.rows - EDGE) - body.rows : Math.floor(body.y + EDGE) + 1;
        hit |= step > 0 ? Hit.bottom : Hit.top;
      }
      left = 0;
    }
  }
  return hit;
}
function touches(map, box, key) {
  const left = Math.floor(box.x + EDGE);
  const right = Math.floor(box.x + box.columns - EDGE);
  const top = Math.floor(box.y + EDGE);
  const bottom = Math.floor(box.y + box.rows - EDGE);
  if (!(left <= right && top <= bottom)) {
    return false;
  }
  if (key === "" && (left < 0 || top < 0 || right >= map.columns || bottom >= map.rows)) {
    return true;
  }
  const fromX = Math.max(0, left);
  const toX = Math.min(map.columns - 1, right);
  const fromY = Math.max(0, top);
  const toY = Math.min(map.rows - 1, bottom);
  for (let y = fromY; y <= toY; y++) {
    for (let x = fromX; x <= toX; x++) {
      if (map.get(x, y) === key) {
        return true;
      }
    }
  }
  return false;
}
function createFixedStep(tick, options = {}) {
  const rate = options.rate ?? 60;
  const catchUp = options.most ?? 250;
  const perSecond = Number.isFinite(rate) && rate > 0 ? Math.min(rate, 1e3) : 60;
  const step = 1e3 / Math.max(1, perSecond);
  const wanted = Number.isFinite(catchUp) && catchUp >= 0 ? catchUp : 250;
  const most = Math.max(step, Math.min(wanted, step * MAX_TICKS));
  let last = -1;
  let owed = 0;
  const fixed = {
    /** How far it is between the last tick and the next, as of the last `update`. */
    alpha: 0,
    /** The ticks it has run. */
    ticks: 0,
    /** Runs the ticks this frame owes, and returns `alpha`. */
    update(frame) {
      frame.animate();
      if (Number.isFinite(frame.time)) {
        owed += last < 0 ? 0 : Math.min(most, Math.max(0, frame.time - last));
        last = frame.time;
      }
      let ran = 0;
      while (owed >= step && ran < MAX_TICKS) {
        owed -= step;
        ran++;
        fixed.ticks++;
        tick(step / 1e3);
      }
      if (owed >= step) {
        owed = 0;
      }
      fixed.alpha = owed / step;
      return fixed.alpha;
    },
    /** Starts again from the next frame, after a pause: the time paused isn't caught up. */
    reset() {
      last = -1;
      owed = 0;
      fixed.alpha = 0;
    }
  };
  return fixed;
}
function lerp(from, to, amount) {
  return from + (to - from) * amount;
}

// package/dist/draw/meter.js
var EIGHTHS = [9615, 9614, 9613, 9612, 9611, 9610, 9609];
var FULL2 = 9608;
var TRACK = 9617;
function drawMeter(frame, rect, value, options = {}) {
  const fill2 = options.style ?? frame.theme.primary;
  const rest = options.track ?? frame.theme.muted;
  const style = typeof fill2 === "number" ? fill2 : frame.styles.style(fill2);
  const track = typeof rest === "number" ? rest : frame.styles.style(rest);
  const share = Number.isNaN(value) ? 0 : Math.max(0, Math.min(1, value));
  const eighths = Math.round(share * rect.columns * 8);
  const full = eighths >> 3;
  const part = eighths & 7;
  for (let row = 0; row < rect.rows; row++) {
    const y = rect.y + row;
    for (let column = 0; column < rect.columns; column++) {
      const x = rect.x + column;
      if (column < full) {
        setCell(frame.cells, x, y, FULL2, style);
      } else if (column === full && part) {
        setCell(frame.cells, x, y, EIGHTHS[part - 1] ?? FULL2, style);
      } else {
        setCell(frame.cells, x, y, TRACK, track);
      }
    }
  }
}

// package/dist/draw/sparkline.js
var BARS = [9601, 9602, 9603, 9604, 9605, 9606, 9607, 9608];
function drawSparkline(frame, rect, values, options = {}) {
  const given = options.style ?? frame.theme.primary;
  const style = typeof given === "number" ? given : frame.styles.style(given);
  const shown = Math.min(values.length, Math.max(0, rect.columns));
  const first = values.length - shown;
  const min = options.min ?? 0;
  let max = options.max ?? Number.NEGATIVE_INFINITY;
  if (options.max === void 0) {
    for (let index = first; index < values.length; index++) {
      const value = values[index] ?? Number.NaN;
      if (value > max) {
        max = value;
      }
    }
  }
  const range = max - min;
  const height = rect.rows * 8;
  const x = rect.x + rect.columns - shown;
  for (let column = 0; column < shown; column++) {
    const value = values[first + column] ?? Number.NaN;
    if (!(range > 0) || Number.isNaN(value)) {
      continue;
    }
    let eighths = Math.round((Math.min(max, value) - min) / range * height);
    for (let row = rect.rows - 1; row >= 0 && eighths > 0; row--) {
      setCell(frame.cells, x + column, rect.y + row, BARS[Math.min(8, eighths) - 1] ?? 9608, style);
      eighths -= 8;
    }
  }
}

// package/dist/keymap/keymap.js
function scopesOf(scope) {
  if (scope === void 0) {
    return [];
  }
  return typeof scope === "string" ? [scope] : scope;
}
function keysOf(binding) {
  return typeof binding.keys === "string" ? [binding.keys] : binding.keys;
}
function compileShortcut(shortcut) {
  const parts = shortcut.toLowerCase().split("+");
  let bits = 0;
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    bits |= part === "ctrl" ? 1 : part === "alt" ? 2 : part === "shift" ? 4 : 0;
  }
  return { bits, target: parts[parts.length - 1] };
}
function compileSlot(binding) {
  const keys = binding.keys;
  return {
    binding,
    keys,
    snapshot: typeof keys === "string" ? [] : [...keys],
    shortcuts: keysOf(binding).map(compileShortcut)
  };
}
function matchesText(typed, target) {
  if (typed.length === 1) {
    const code = typed.charCodeAt(0);
    if (code === 32) {
      return target === "space";
    }
    if (code < 128) {
      return target.length === 1 && (code >= 65 && code <= 90 ? code + 32 : code) === target.charCodeAt(0);
    }
  }
  return typed.toLowerCase() === target;
}
function matchesBinding(shortcuts, key) {
  const bits = (key.ctrl ? 1 : 0) | (key.alt ? 2 : 0) | (key.shift ? 4 : 0);
  for (let i = 0; i < shortcuts.length; i++) {
    const shortcut = shortcuts[i];
    if (shortcut.bits !== bits) {
      continue;
    }
    if (key.name === "char" ? matchesText(key.text, shortcut.target) : key.name === shortcut.target) {
      return true;
    }
  }
  return false;
}
function createKeymap(input) {
  const options = Array.isArray(input) ? { bindings: input } : input;
  const bindings = options.bindings;
  const disabled = [...options.disabledScopes ?? []];
  const slots = bindings.map(compileSlot);
  function isScopeEnabled(scope) {
    return disabled.indexOf(scope) < 0;
  }
  function applies(binding, active) {
    if (binding.scope !== void 0) {
      if (active.indexOf(binding.scope) < 0 || !isScopeEnabled(binding.scope)) {
        return false;
      }
    }
    return binding.when ? binding.when() : true;
  }
  function shortcutsAt(at, binding) {
    const keys = binding.keys;
    const slot = slots[at];
    if (slot !== void 0 && slot.binding === binding && slot.keys === keys) {
      if (typeof keys === "string") {
        return slot.shortcuts;
      }
      let same3 = slot.snapshot.length === keys.length;
      for (let i = 0; same3 && i < keys.length; i++) {
        same3 = slot.snapshot[i] === keys[i];
      }
      if (same3) {
        return slot.shortcuts;
      }
    }
    const next = compileSlot(binding);
    slots[at] = next;
    return next.shortcuts;
  }
  function scan2(key, name, scope) {
    for (let i = 0; i < bindings.length; i++) {
      const binding = bindings[i];
      if (binding.scope !== name) {
        continue;
      }
      if (!matchesBinding(shortcutsAt(i, binding), key)) {
        continue;
      }
      if (binding.when && !binding.when()) {
        if (name !== void 0 && (!isScopeEnabled(name) || Array.isArray(scope) && scope.indexOf(name) < 0)) {
          return null;
        }
        continue;
      }
      return binding.action;
    }
    return null;
  }
  function handle(key, scope) {
    if (slots.length > bindings.length) {
      slots.length = bindings.length;
    }
    if (scope !== void 0) {
      for (let i = 0; i < (typeof scope === "string" ? 1 : scope.length); i++) {
        const name = typeof scope === "string" ? scope : scope[i];
        const action = isScopeEnabled(name) ? scan2(key, name, scope) : null;
        if (action !== null) {
          return action;
        }
      }
    }
    return scan2(key, void 0);
  }
  function help(scope) {
    const active = scopesOf(scope);
    const entries = [];
    for (const binding of bindings) {
      if (!binding.description) {
        continue;
      }
      if (!applies(binding, active)) {
        continue;
      }
      const entry = {
        action: binding.action,
        keys: [...keysOf(binding)],
        description: binding.description
      };
      if (binding.scope !== void 0) {
        entry.scope = binding.scope;
      }
      entries.push(entry);
    }
    return entries;
  }
  function setScopeEnabled(scope, enabled) {
    const at = disabled.indexOf(scope);
    if (!enabled && at < 0) {
      disabled.push(scope);
    } else if (enabled && at >= 0) {
      disabled.splice(at, 1);
    }
  }
  return { handle, help, setScopeEnabled, isScopeEnabled };
}
function drawHelp(frame, rect, entries, options = {}) {
  if (rect.columns <= 0 || rect.rows <= 0) {
    return rect.x;
  }
  let value = options.empty ?? "";
  if (entries.length > 0) {
    const separator = options.separator ?? " \xB7 ";
    const hints = [];
    for (const entry of entries) {
      hints.push(`${entry.keys.join(" / ")} ${entry.description}`);
    }
    value = hints.join(separator);
  }
  if (value === "") {
    return rect.x;
  }
  return text(frame, rect.x, rect.y, truncate(value, rect.columns), options.style ?? frame.theme.muted, rect);
}

// package/dist/app/classic.js
var classic = { theme: classicTheme, glyphs: classicGlyphs, spacing: defaultSpacing };

// package/dist/behaviors/capture.js
function startCapture(frame, handler, options) {
  const attempt = (frame.captureId ?? 0) + 1;
  frame.captureId = attempt;
  const previous = frame.captureEnd;
  if (previous) {
    previous(true);
    if (frame.captureId !== attempt || frame.captureEnd) {
      return;
    }
  }
  const root = frame.pointerRoot;
  const onCancel = options?.onCancel;
  const cancelOnEscape = options?.cancelOnEscape === true;
  const button = options?.button;
  let active = true;
  const allowed = () => {
    const check2 = frame.keysFirstAllowed;
    return !check2 || root !== "" && check2(root);
  };
  const end = (cancel) => {
    if (!active) {
      return;
    }
    active = false;
    frame.captureEnd = null;
    frame.captureKey = null;
    if (cancel) {
      onCancel?.();
    }
  };
  frame.captureKey = (key) => {
    if (!active) {
      return 0;
    }
    const mouse = key.mouse;
    if (mouse) {
      const action = mouse.action;
      if (action === "drag" || action === "move" || action === "release") {
        frame.pointer.x = mouse.x;
        frame.pointer.y = mouse.y;
        const handled = handler(key);
        if (action === "release" && (button === void 0 || mouse.button === button)) {
          end(false);
        }
        return handled ? 1 : 3;
      }
      return 0;
    }
    if (key.name === "blur" && allowed()) {
      end(true);
    } else if (key.name === "escape" && cancelOnEscape && allowed()) {
      end(true);
      return 2;
    }
    return 0;
  };
  frame.captureEnd = end;
}
function capturePointer(frame, handler, options) {
  installPointerCapture(frame);
  startCapture(frame, handler, options);
}
function installPointerCapture(frame) {
  if (frame.capturePointer) {
    return;
  }
  frame.capturePointer = (handler, options) => startCapture(frame, handler, options);
  frame.releasePointer = () => {
    releasePointer(frame);
  };
}
function releasePointer(frame) {
  if (frame.captureEnd) {
    frame.captureEnd(false);
    return;
  }
  frame.captureKey = null;
}

// package/dist/behaviors/collection.js
var PLAIN_MIN = 8;
function samePlainEntries(rows, state, entries) {
  if (entries.length !== state.count || !state.rowsReady) {
    return false;
  }
  for (let index = 0; index < entries.length; index++) {
    const row = rows[index];
    const item = entries[index];
    if (row === void 0 || row.kind !== "item" || row.value !== item.value || row.label !== (item.label || item.value) || row.disabled !== (item.disabled === true) || row.item !== item) {
      return false;
    }
  }
  return true;
}
function ensurePlainFirstEnabled(state) {
  if (state.firstReady) {
    return;
  }
  state.firstReady = true;
  state.firstEnabled = "";
  const entries = state.entries;
  for (let at = 0; at < state.count; at++) {
    const item = entries[at];
    if (item.disabled !== true) {
      state.firstEnabled = item.value;
      return;
    }
  }
}
function ensurePlainValues(state) {
  if (state.values === null) {
    state.values = [];
  }
  if (state.valuesReady) {
    return;
  }
  const next = state.values;
  const entries = state.entries;
  for (let at = 0; at < state.count; at++) {
    if (at < next.length) {
      next[at] = entries[at].value;
    } else {
      next.push(entries[at].value);
    }
  }
  while (next.length > state.count) {
    next.pop();
  }
  state.valuesReady = true;
}
function ensurePlainIndex(state) {
  if (state.indexReady) {
    return;
  }
  ensurePlainValues(state);
  if (state.index === null) {
    state.index = /* @__PURE__ */ new Map();
  }
  const index = state.index;
  index.clear();
  const entries = state.entries;
  for (let at = 0; at < state.count; at++) {
    index.set(entries[at].value, at);
  }
  state.indexReady = true;
}
function refreshPlain(rows, state, wantRows, wantValues, wantIndex, wantFirst) {
  const entries = state.entries;
  const count = state.count;
  const needValues = wantValues || wantIndex;
  if (needValues && state.values === null) {
    state.values = [];
  }
  if (wantIndex && state.index === null) {
    state.index = /* @__PURE__ */ new Map();
  }
  const values = needValues ? state.values : null;
  const index = wantIndex ? state.index : null;
  const previousCount = values === null ? 0 : values.length;
  let rowCount = 0;
  let found = false;
  if (wantFirst) {
    state.firstEnabled = "";
  }
  for (let at = 0; at < count; at++) {
    const item = entries[at];
    if (index !== null && values !== null) {
      const previous = at < previousCount ? values[at] : void 0;
      if (previous !== void 0 && previous !== item.value && index.get(previous) === at) {
        index.delete(previous);
      }
      index.set(item.value, at);
    }
    if (wantRows) {
      const row = rows[at];
      if (row === void 0) {
        rows.push({
          kind: "item",
          value: item.value,
          label: item.label || item.value,
          disabled: item.disabled === true,
          itemIndex: at,
          item
        });
      } else {
        row.kind = "item";
        row.value = item.value;
        row.label = item.label || item.value;
        row.disabled = item.disabled === true;
        row.itemIndex = at;
        row.item = item;
      }
      rowCount++;
    }
    if (values !== null) {
      if (at < values.length) {
        values[at] = item.value;
      } else {
        values.push(item.value);
      }
    }
    if (wantFirst && !found && item.disabled !== true) {
      found = true;
      state.firstEnabled = item.value;
    }
  }
  if (index !== null && values !== null) {
    for (let at = count; at < previousCount; at++) {
      const previous = values[at];
      if (previous !== void 0 && index.get(previous) === at) {
        index.delete(previous);
      }
    }
  }
  if (values !== null) {
    while (values.length > count) {
      values.pop();
    }
  }
  if (wantRows) {
    while (rows.length > rowCount) {
      rows.pop();
    }
  }
  if (wantRows) {
    state.rowsReady = true;
  }
  if (needValues) {
    state.valuesReady = true;
  }
  if (wantIndex) {
    state.indexReady = true;
  }
  if (wantFirst) {
    state.firstReady = true;
  }
}
function buildPlainRows(rows, state) {
  if (!state.rowsReady) {
    refreshPlain(rows, state, true, false, false, false);
  }
  return state.count;
}
function createCollection(options) {
  const rows = [];
  const values = [];
  const items = [];
  const itemIndexByValue = /* @__PURE__ */ new Map();
  const rowIndexByValue = /* @__PURE__ */ new Map();
  let rowCount = 0;
  let itemCount = 0;
  let firstEnabled = "";
  let enabledFound = false;
  let cachedItems = null;
  let cachedEntries = null;
  let cachedGeneration = -1;
  let synced = false;
  let plainState = null;
  function rowAt(index) {
    const row = rows[index];
    if (row !== void 0) {
      return row;
    }
    const fresh = {
      kind: "item",
      value: "",
      label: "",
      disabled: false,
      itemIndex: -1,
      item: null
    };
    rows.push(fresh);
    return fresh;
  }
  function writeRow(kind, value, label, disabled, itemIndex, item) {
    const at = rowCount;
    const row = rowAt(at);
    if ((kind !== "item" || row.value !== value) && rowIndexByValue.get(row.value) === at) {
      rowIndexByValue.delete(row.value);
    }
    row.kind = kind;
    row.value = value;
    row.label = label;
    row.disabled = disabled;
    row.itemIndex = itemIndex;
    row.item = item;
    rowCount++;
    return at;
  }
  function writeItem(item) {
    const at = itemCount;
    const disabled = item.disabled === true;
    const previous = values[at];
    if (previous !== void 0 && previous !== item.value && itemIndexByValue.get(previous) === at) {
      itemIndexByValue.delete(previous);
    }
    values[at] = item.value;
    items[at] = item;
    itemCount++;
    const rowIndex = writeRow("item", item.value, item.label || item.value, disabled, at, item);
    if (itemIndexByValue.get(item.value) !== at) {
      itemIndexByValue.set(item.value, at);
    }
    if (rowIndexByValue.get(item.value) !== rowIndex) {
      rowIndexByValue.set(item.value, rowIndex);
    }
    if (!disabled && !enabledFound) {
      firstEnabled = item.value;
      enabledFound = true;
    }
  }
  function sameItem(item, rowIndex, itemIndex) {
    const row = rows[rowIndex];
    if (row === void 0 || row.kind !== "item") {
      return false;
    }
    return row.value === item.value && row.label === (item.label || item.value) && row.disabled === (item.disabled === true) && row.itemIndex === itemIndex && row.item === item && values[itemIndex] === item.value && items[itemIndex] === item;
  }
  function sameEntries(entries) {
    let rowIndex = 0;
    let itemIndex = 0;
    for (let index = 0; index < entries.length; index++) {
      const entry = entries[index];
      const row = rows[rowIndex];
      if ("type" in entry && entry.type === "group") {
        if (row === void 0 || row.kind !== "group" || row.label !== (entry.label ?? "")) {
          return false;
        }
        rowIndex++;
        for (let child = 0; child < entry.items.length; child++) {
          if (!sameItem(entry.items[child], rowIndex, itemIndex)) {
            return false;
          }
          rowIndex++;
          itemIndex++;
        }
      } else if ("type" in entry && entry.type === "separator") {
        if (row === void 0 || row.kind !== "separator") {
          return false;
        }
        rowIndex++;
      } else {
        if (!sameItem(entry, rowIndex, itemIndex)) {
          return false;
        }
        rowIndex++;
        itemIndex++;
      }
    }
    return rowIndex === rowCount && itemIndex === itemCount;
  }
  function adoptPlain(state, current, eager) {
    const hadRows = state.rowsReady;
    const hadValues = state.valuesReady;
    const hadIndex = state.indexReady;
    const hadFirst = state.firstReady;
    state.entries = current;
    state.count = current.length;
    state.rowsReady = false;
    state.valuesReady = false;
    state.indexReady = false;
    state.firstReady = false;
    if (eager) {
      refreshPlain(rows, state, true, true, true, true);
      return;
    }
    if (hadRows || hadValues || hadIndex) {
      refreshPlain(rows, state, hadRows, hadValues, hadIndex, hadFirst);
    }
  }
  function finishRebuild(previousRowCount, previousItemCount) {
    for (let at = itemCount; at < previousItemCount; at++) {
      const previous = values[at];
      if (previous !== void 0 && itemIndexByValue.get(previous) === at) {
        itemIndexByValue.delete(previous);
      }
    }
    for (let at = rowCount; at < previousRowCount; at++) {
      const row = rows[at];
      if (row !== void 0 && row.kind === "item" && rowIndexByValue.get(row.value) === at) {
        rowIndexByValue.delete(row.value);
      }
    }
    while (rows.length > rowCount) {
      rows.pop();
    }
    while (values.length > itemCount) {
      values.pop();
    }
    while (items.length > itemCount) {
      items.pop();
    }
  }
  function syncItems(itemsOf2) {
    const current = itemsOf2();
    const generation = options.generation ? options.generation() : -1;
    if (synced && current === cachedItems && generation === cachedGeneration) {
      return;
    }
    if (synced && plainState !== null && samePlainEntries(rows, plainState, current)) {
      plainState.entries = current;
      cachedItems = current;
      cachedGeneration = generation;
      return;
    }
    cachedItems = current;
    cachedGeneration = generation;
    synced = true;
    if (plainState === null) {
      plainState = {
        entries: current,
        count: 0,
        values: null,
        valuesReady: false,
        index: null,
        indexReady: false,
        firstEnabled: "",
        firstReady: false,
        rowsReady: false
      };
    }
    adoptPlain(plainState, current, current.length < PLAIN_MIN);
  }
  function rebuildGrouped(entries) {
    const previousRowCount = rowCount;
    const previousItemCount = itemCount;
    rowCount = 0;
    itemCount = 0;
    enabledFound = false;
    firstEnabled = "";
    for (let index = 0; index < entries.length; index++) {
      const entry = entries[index];
      if ("type" in entry && entry.type === "group") {
        writeRow("group", "", entry.label ?? "", false, -1, null);
        for (let child = 0; child < entry.items.length; child++) {
          writeItem(entry.items[child]);
        }
      } else if ("type" in entry && entry.type === "separator") {
        writeRow("separator", "", "", false, -1, null);
      } else {
        writeItem(entry);
      }
    }
    finishRebuild(previousRowCount, previousItemCount);
  }
  function sync() {
    if (options.items !== void 0) {
      syncItems(options.items);
      return;
    }
    const entries = options.entries === void 0 ? [] : options.entries();
    const generation = options.generation ? options.generation() : -1;
    if (synced && entries === cachedEntries && generation === cachedGeneration) {
      return;
    }
    if (synced && plainState === null && sameEntries(entries)) {
      cachedEntries = entries;
      cachedGeneration = generation;
      return;
    }
    cachedEntries = entries;
    cachedGeneration = generation;
    synced = true;
    plainState = null;
    rebuildGrouped(entries);
  }
  function indexOf2(value) {
    sync();
    if (plainState !== null) {
      ensurePlainIndex(plainState);
      const index2 = plainState.index === null ? void 0 : plainState.index.get(value);
      if (index2 === void 0 || index2 < 0 || index2 >= plainState.count) {
        return -1;
      }
      return index2;
    }
    const index = itemIndexByValue.get(value);
    if (index === void 0 || index < 0 || index >= itemCount) {
      return -1;
    }
    return values[index] === value ? index : -1;
  }
  return {
    /** Every drawable row, including group headings and separators, in draw order. */
    rows() {
      sync();
      if (plainState !== null) {
        rowCount = buildPlainRows(rows, plainState);
      }
      return rows;
    },
    /** How many items there are, without group headings or separators. */
    count() {
      sync();
      return plainState === null ? itemCount : plainState.count;
    },
    /** How many drawable rows there are, group headings and separators included. */
    rowCount() {
      sync();
      return plainState === null ? rowCount : plainState.count;
    },
    /** The item values in order, in an array reused until the entries change. */
    values() {
      sync();
      if (plainState === null) {
        return values;
      }
      ensurePlainValues(plainState);
      return plainState.values;
    },
    /** The item at an item index, or undefined. */
    itemAt(index) {
      sync();
      if (plainState !== null) {
        return index >= 0 && index < plainState.count ? plainState.entries[index] : void 0;
      }
      return items[index];
    },
    /** An item's index among items, or -1. */
    indexOf: indexOf2,
    /** Whether an item is in the collection. */
    has(value) {
      return indexOf2(value) >= 0;
    },
    /** An item's label; the value when it has none, or when it is not in the collection. */
    labelOf(value) {
      const index = indexOf2(value);
      if (index < 0) {
        return value;
      }
      const item = plainState === null ? items[index] : plainState.entries[index];
      return item === void 0 ? value : item.label || value;
    },
    /** The label of the item at an item index; empty when there is none. */
    labelAt(index) {
      sync();
      const item = plainState === null ? items[index] : index >= 0 && index < plainState.count ? plainState.entries[index] : void 0;
      return item === void 0 ? "" : item.label || item.value;
    },
    /** Whether an item is disabled; false when it is not in the collection. */
    isDisabled(value) {
      const index = indexOf2(value);
      if (index < 0) {
        return false;
      }
      const item = plainState === null ? items[index] : plainState.entries[index];
      return item?.disabled === true;
    },
    /** Whether the item at an item index is disabled. */
    isDisabledAt(index) {
      sync();
      if (plainState !== null) {
        return index >= 0 && index < plainState.count && plainState.entries[index]?.disabled === true;
      }
      return items[index]?.disabled === true;
    },
    /** The first item that is not disabled, or empty when every item is disabled. */
    firstEnabled() {
      sync();
      if (plainState === null) {
        return firstEnabled;
      }
      ensurePlainFirstEnabled(plainState);
      return plainState.firstEnabled;
    },
    /** The visual row of an item in `rows()`, for scrolling it into view, or -1. */
    rowIndexOf(value) {
      sync();
      if (plainState !== null) {
        return indexOf2(value);
      }
      const index = rowIndexByValue.get(value);
      if (index === void 0 || index < 0 || index >= rowCount) {
        return -1;
      }
      const row = rows[index];
      return row !== void 0 && row.kind === "item" && row.value === value ? index : -1;
    }
  };
}

// package/dist/behaviors/dismiss.js
function createDismiss(options) {
  function refuse(reason, key) {
    options.onDismissAttempt?.({ reason, key });
    return false;
  }
  function outside(key) {
    const closes = options.closeOnOutsidePress?.();
    if (closes !== true) {
      return closes === false ? refuse("outside-press", key) : false;
    }
    return options.close("outside-press", key);
  }
  function escape(key) {
    if (!options.open() || key.name !== "escape") {
      return false;
    }
    if (options.dismissible?.() === false) {
      return refuse("escape-key", key);
    }
    return options.close("escape-key", key);
  }
  function register(frame, config) {
    if (!options.open()) {
      return void 0;
    }
    const layer = {
      id: config.id,
      owner: config.owner,
      rect: config.rect,
      modal: config.modal,
      contains: config.contains ?? null,
      keysFirst: options.keysFirst ?? null,
      keysFirstOwner: config.owner,
      keys: null,
      keysOwner: "",
      onEscape: escape,
      onEscapeOwner: config.owner,
      onOutsidePress: outside,
      onOutsidePressOwner: config.owner,
      initialFocus: config.initialFocus ?? "",
      finalFocus: config.finalFocus ?? "",
      restoreFocus: config.restoreFocus !== false
    };
    frame.layers.push(layer);
    return layer;
  }
  return { register, escape, outside };
}

// package/dist/behaviors/drag.js
function createDrag(options) {
  const threshold = Math.max(0, options.threshold ?? 0);
  const button = options.button ?? "left";
  let sample = null;
  let active = false;
  let started = false;
  let generation = 0;
  let ownedId = 0;
  let activeFrame = null;
  let lastX = 0;
  let lastY = 0;
  function sampleFor(key) {
    if (sample) {
      return sample;
    }
    const created = {
      x: 0,
      y: 0,
      startX: 0,
      startY: 0,
      dx: 0,
      dy: 0,
      stepX: 0,
      stepY: 0,
      key
    };
    sample = created;
    return created;
  }
  function finish(target, canceled, seq) {
    if (!active || !target || seq !== generation) {
      return;
    }
    active = false;
    const frame = activeFrame;
    const owned = ownedId;
    activeFrame = null;
    ownedId = 0;
    if (frame && (owned === 0 || frame.captureId === owned)) {
      frame.releasePointer?.();
    }
    if (started) {
      started = false;
      options.onEnd?.(target, canceled);
    }
  }
  function update(target, key, x, y) {
    target.key = key;
    target.x = x;
    target.y = y;
    target.dx = x - target.startX;
    target.dy = y - target.startY;
    target.stepX = x - lastX;
    target.stepY = y - lastY;
    lastX = x;
    lastY = y;
  }
  function move(target, key, x, y, seq) {
    if (!active) {
      return false;
    }
    update(target, key, x, y);
    if (!started) {
      const distance = Math.max(Math.abs(target.dx), Math.abs(target.dy));
      if (distance < threshold) {
        return true;
      }
      started = true;
      if (options.onStart?.(target) === false) {
        finish(target, true, seq);
        return true;
      }
    }
    if (started) {
      options.onMove(target);
    }
    return true;
  }
  function mouse(key, frame) {
    const report = key.mouse;
    if (!report) {
      return false;
    }
    if (!active) {
      if (report.action !== "press" || report.button !== button) {
        return false;
      }
      const target = sampleFor(key);
      lastX = report.x;
      lastY = report.y;
      target.x = report.x;
      target.y = report.y;
      target.startX = report.x;
      target.startY = report.y;
      target.dx = 0;
      target.dy = 0;
      target.stepX = 0;
      target.stepY = 0;
      target.key = key;
      installPointerCapture(frame);
      const before = frame.captureId ?? 0;
      const seq = ++generation;
      const onKey = (next) => {
        const now = next.mouse;
        if (!now) {
          return false;
        }
        if (now.action === "release") {
          if (now.button !== button) {
            return true;
          }
          update(target, next, now.x, now.y);
          finish(target, false, seq);
          return true;
        }
        if (now.action === "drag" || now.action === "move") {
          return move(target, next, now.x, now.y, seq);
        }
        return true;
      };
      frame.capturePointer?.(onKey, {
        cancelOnEscape: options.cancelOnEscape === true,
        button,
        onCancel: () => finish(target, true, seq)
      });
      if (generation !== seq) {
        return true;
      }
      if (frame.captureId !== void 0 && frame.captureId !== before + 1) {
        return true;
      }
      active = true;
      started = threshold === 0;
      ownedId = frame.captureId ?? 0;
      activeFrame = frame;
      if (started && options.onStart?.(target) === false) {
        finish(target, true, seq);
      }
      return true;
    }
    return false;
  }
  return {
    /** Pass to a slot's `mouse` handler. Takes a press and the reports that follow it. */
    mouse,
    /** Whether a drag is active. */
    isDragging: () => active,
    /** Ends an active drag as canceled. */
    cancel: () => finish(sample, true, generation)
  };
}

// package/dist/behaviors/focus-trap.js
function createFocusTrap(options = {}) {
  function config() {
    return {
      get modal() {
        return options.modal?.() !== false;
      },
      get initialFocus() {
        return options.initialFocus?.() ?? "";
      },
      get finalFocus() {
        return options.finalFocus?.() ?? "";
      },
      get restoreFocus() {
        return options.restoreFocus?.() !== false;
      }
    };
  }
  return {
    /** The settings now, ready for `slot(..., { trap })` or a layer. */
    config,
    /** The part or component id to focus when it opens, or "" for the default. */
    initialFocus: () => options.initialFocus?.() ?? "",
    /** The part or component id to focus when it closes, or "" for the default. */
    finalFocus: () => options.finalFocus?.() ?? ""
  };
}

// package/dist/behaviors/grid-navigation.js
function setting(value) {
  return typeof value === "function" ? value() : value === true;
}
function same(left, right) {
  return left.row === right.row && left.column === right.column;
}
function createGridNavigation(options) {
  function rows() {
    return Math.max(0, Math.floor(options.rows()));
  }
  function columns() {
    return Math.max(0, Math.floor(options.columns()));
  }
  function disabled(row, column) {
    return options.isDisabled?.(row, column) === true;
  }
  function inside(row, column) {
    return row >= 0 && column >= 0 && row < rows() && column < columns();
  }
  function rowCell(row, column, direction) {
    let at = column;
    for (let steps = 0; steps < columns(); steps++) {
      if (!inside(row, at)) {
        return null;
      }
      if (!disabled(row, at)) {
        return { row, column: at };
      }
      at += direction;
    }
    return null;
  }
  function vertical(at, delta, wrap2 = true, clamp6 = false) {
    const height = rows();
    if (!height) {
      return null;
    }
    const loop = wrap2 && setting(options.loopRows);
    let row = at.row + delta;
    for (let steps = 0; steps < height; steps++) {
      if (row < 0 || row >= height) {
        if (!loop) {
          return clamp6 ? { row: row < 0 ? 0 : height - 1, column: at.column } : null;
        }
        row = row < 0 ? height - 1 : 0;
      }
      if (!disabled(row, at.column)) {
        return { row, column: at.column };
      }
      row += delta;
    }
    return null;
  }
  function gridEdge2(first) {
    const height = rows();
    const width = columns();
    if (!height || !width) {
      return null;
    }
    for (let step = 0; step < height; step++) {
      const row = first ? step : height - 1 - step;
      const cell = rowCell(row, first ? 0 : width - 1, first ? 1 : -1);
      if (cell) {
        return cell;
      }
    }
    return null;
  }
  function paged(at, delta) {
    const height = rows();
    if (!height) {
      return null;
    }
    const target = Math.max(0, Math.min(height - 1, at.row + delta));
    const direction = target >= at.row ? 1 : -1;
    for (let row = target; row >= 0 && row < height; row += direction) {
      if (!disabled(row, at.column)) {
        return { row, column: at.column };
      }
    }
    for (let row = target - direction; row >= 0 && row < height; row -= direction) {
      if (!disabled(row, at.column)) {
        return { row, column: at.column };
      }
    }
    return null;
  }
  function horizontal(at, delta) {
    const width = columns();
    if (!width) {
      return null;
    }
    const loop = setting(options.loopColumns);
    const wrap2 = setting(options.wrapRow);
    const height = rows();
    let row = at.row;
    let column = at.column + delta;
    for (let steps = 0; steps < width * Math.max(1, height); steps++) {
      if (column < 0 || column >= width) {
        if (wrap2) {
          row += delta < 0 ? -1 : 1;
          if (row < 0 || row >= height) {
            if (!setting(options.loopRows)) {
              return null;
            }
            row = row < 0 ? height - 1 : 0;
          }
          column = delta < 0 ? width - 1 : 0;
        } else if (loop) {
          column = column < 0 ? width - 1 : 0;
        } else {
          return null;
        }
      }
      if (!disabled(row, column)) {
        return { row, column };
      }
      column += delta;
    }
    return null;
  }
  function move(at, key) {
    if (!rows() || !columns() || key.alt) {
      return null;
    }
    if (key.name === "left") {
      return horizontal(at, -1);
    }
    if (key.name === "right") {
      return horizontal(at, 1);
    }
    if (key.name === "up") {
      return vertical(at, -1);
    }
    if (key.name === "down") {
      return vertical(at, 1);
    }
    if (key.name === "pageup" || key.name === "pagedown") {
      const size = Math.max(1, typeof options.page === "function" ? options.page() : options.page ?? 10);
      return paged(at, key.name === "pageup" ? -size : size);
    }
    if (key.name === "home" || key.name === "end") {
      if (key.ctrl) {
        return gridEdge2(key.name === "home");
      }
      const row = at.row;
      const start = key.name === "home" ? 0 : columns() - 1;
      const next = rowCell(row, start, key.name === "home" ? 1 : -1);
      return next === null || same(next, at) ? null : next;
    }
    return null;
  }
  return { move };
}

// package/dist/behaviors/input-history.js
function createInputHistory(options) {
  let index = -1;
  let draft = "";
  function reset() {
    index = -1;
    draft = "";
  }
  function keys(key) {
    if (key.name !== "up" && key.name !== "down" || key.ctrl || key.alt || key.shift || !key.alone) {
      return false;
    }
    const direction = key.name;
    if (options.atEdge?.(direction) === false) {
      return false;
    }
    const entries = options.entries();
    if (!entries.length) {
      return false;
    }
    if (index >= entries.length) {
      index = entries.length - 1;
    }
    if (direction === "up") {
      let next = index;
      if (index < 0) {
        draft = options.read();
        next = entries.length - 1;
      } else if (index > 0) {
        next = index - 1;
      } else {
        return false;
      }
      if (options.write(entries[next] ?? "", key) === false) {
        return false;
      }
      index = next;
      return true;
    }
    if (index < 0) {
      return false;
    }
    if (index < entries.length - 1) {
      const next = index + 1;
      if (options.write(entries[next] ?? "", key) === false) {
        return false;
      }
      index = next;
      return true;
    }
    if (options.write(draft, key) === false) {
      return false;
    }
    index = -1;
    return true;
  }
  return {
    /** Handles a plain Up or Down when the field is at that edge. */
    keys,
    /** Forgets the position and the draft, as a submit does. */
    reset
  };
}

// package/dist/behaviors/list.js
var NO_VALUES = [];
function rowsOf(source) {
  return source.rowCount === void 0 ? source.values().length : source.rowCount();
}
function listKeys(navigation, typeahead, source, current, key, spaceSelects, spaceCtrl, hooks) {
  if (hooks !== null && hooks.disabled !== void 0 && hooks.disabled() === true) {
    return false;
  }
  if (hooks !== null && hooks.onKey !== void 0 && hooks.onKey(key, current) === true) {
    return true;
  }
  const values = source.values();
  const moved = navigationMove(navigation, values, current, key, source.isDisabled);
  if (moved !== null) {
    if (hooks !== null && hooks.onMove !== void 0) {
      hooks.onMove(moved, key);
    }
    return true;
  }
  if (typeahead !== null) {
    const found = typeaheadFind(typeahead, values, source.labelOf, current, key, source.isDisabled);
    if (found !== null) {
      if (hooks !== null && hooks.onMove !== void 0) {
        hooks.onMove(found, key);
      }
      return true;
    }
  }
  const space = spaceSelects && key.name === "char" && key.text === " " && !key.alt && (!key.ctrl || spaceCtrl);
  const picks = key.name === "enter" || space;
  if (!picks || !key.alone || !current) {
    return false;
  }
  if (key.name === "enter" && hooks !== null && hooks.onEnter !== void 0) {
    if (hooks.onEnter(current, key) === true) {
      return true;
    }
  }
  return hooks !== null && hooks.onPick !== void 0 && hooks.onPick(current, key);
}
function listResolved(source, highlighted) {
  const at = highlighted.get();
  if (!at) {
    return "";
  }
  const resolved = source.resolve === void 0 ? at : source.resolve(at);
  return resolved && source.has(resolved) && !source.isDisabled(resolved) ? resolved : "";
}
function listCurrent(source, highlighted, selected = null) {
  const at = listResolved(source, highlighted);
  if (at) {
    return at;
  }
  if (selected !== null) {
    const chosen = selected();
    for (let index = 0; index < chosen.length; index++) {
      const value = chosen[index];
      if (source.has(value) && !source.isDisabled(value)) {
        return value;
      }
    }
  }
  const values = source.values();
  for (let index = 0; index < values.length; index++) {
    const value = values[index];
    if (!source.isDisabled(value)) {
      return value;
    }
  }
  return "";
}
function listHighlight(source, highlighted, value, key = null) {
  if (!source.has(value) || source.isDisabled(value)) {
    return false;
  }
  return highlighted.set(value, key ? "item-press" : "imperative", key);
}
function createListViewState() {
  return { offset: 0, shownTotal: -1, shownRows: -1, shownIndex: -1, reveal: false };
}
function listSettle(state, source, current, anchor, viewportRows) {
  const rows = Math.max(0, Math.floor(viewportRows));
  const total = rowsOf(source);
  const index = source.rowIndexOf(current);
  let next = anchoredOffset(state.offset, state.shownTotal, total, rows, anchor);
  next = Math.min(next, Math.max(0, total - rows));
  if (state.reveal || index !== state.shownIndex || rows !== state.shownRows) {
    if (index >= 0) {
      next = scrollIntoView(next, index, rows, total);
    }
    state.reveal = false;
    state.shownIndex = index;
    state.shownRows = rows;
  }
  state.offset = next;
  state.shownTotal = total;
  return state.offset;
}
function listWheel(state, source, key, viewportRows, fallbackStep, wheelAsArrows, keys) {
  if (wheelAsArrows) {
    const arrow = wheelKey(key);
    return arrow === null || keys === null ? false : keys(arrow);
  }
  const ticks = wheelSteps(key);
  if (ticks === 0 || viewportRows === 0) {
    return false;
  }
  const next = wheelOffset(state.offset, ticks, viewportRows, rowsOf(source), fallbackStep);
  if (next === state.offset) {
    return false;
  }
  state.offset = next;
  return true;
}
function createList(options) {
  const { source } = options;
  const highlighted = options.highlighted;
  const navigation = createNavigationState({
    loop: options.loop ?? (() => false),
    orientation: () => options.orientation?.() ?? "vertical"
  });
  const typeahead = options.typeahead === void 0 ? null : options.typeahead();
  const view = createListViewState();
  function selectedValues() {
    return options.selected === void 0 ? NO_VALUES : options.selected();
  }
  function setSelected(values, reason, key) {
    return options.setSelected === void 0 ? false : options.setSelected(values, reason, key);
  }
  function mode() {
    return options.selectionMode?.() ?? "single";
  }
  function automatic() {
    return (options.activation?.() ?? "manual") === "automatic";
  }
  function disabled() {
    return options.disabled?.() === true;
  }
  function current() {
    return listCurrent(source, highlighted, options.selected ?? null);
  }
  const selection = options.selection?.({
    mode,
    values: () => source.values(),
    selected: selectedValues,
    has: options.hasSelected,
    set: setSelected,
    current,
    selectable: (value) => !source.isDisabled(value)
  }) ?? null;
  function selectsAll(key) {
    return key.ctrl && !key.alt && !key.shift && key.name === "char" && key.text.toLowerCase() === "a" && mode() === "multiple" && options.selectAll?.() !== false;
  }
  function select(value, key = null) {
    if (selection === null || disabled() || source.isDisabled(value)) {
      return false;
    }
    highlighted.set(value, "item-press", key);
    return selection.selectOnly(value, key);
  }
  function toggle(value, key = null) {
    if (selection === null || disabled() || source.isDisabled(value)) {
      return false;
    }
    highlighted.set(value, "item-press", key);
    return selection.toggle(value, key);
  }
  function pick(value, key = null) {
    if (selection === null || disabled() || source.isDisabled(value)) {
      return false;
    }
    if (mode() === "multiple" && key?.shift) {
      selection.extendTo(value, key);
      highlighted.set(value, "item-press", key);
      return true;
    }
    highlighted.set(value, "item-press", key);
    if (mode() === "multiple" && key?.ctrl) {
      return selection.toggle(value, key);
    }
    if (mode() === "multiple" && (options.multipleClick?.() ?? "replace") === "toggle") {
      return selection.toggle(value, key);
    }
    return selection.selectOnly(value, key);
  }
  const hooks = {
    disabled: options.disabled,
    onKey: (key, at) => {
      if (selection !== null && selectsAll(key)) {
        return selection.toggleAll(key);
      }
      return options.onKey?.(key, at) === true;
    },
    onEnter: options.onEnter,
    onPick: (value, key) => {
      if (options.onItemPress?.(value, key) === true) {
        return true;
      }
      if (selection === null) {
        return false;
      }
      if (mode() === "multiple") {
        toggle(value, key);
      } else {
        select(value, key);
      }
      return true;
    },
    onMove: (value, key) => {
      if (selection !== null && key.shift && mode() === "multiple") {
        selection.extendTo(value, key);
      }
      const moved = highlighted.set(value, "list-navigation", key);
      if (selection !== null && moved && automatic() && mode() === "single") {
        setSelected([value], "list-navigation", key);
      }
      view.reveal = true;
    }
  };
  function keys(key) {
    return listKeys(navigation, typeahead, source, current(), key, options.spaceSelects?.() !== false, mode() === "multiple", hooks);
  }
  function highlight(value, key = null) {
    return disabled() ? false : listHighlight(source, highlighted, value, key);
  }
  function settle(viewportRows) {
    return listSettle(view, source, current(), options.anchor?.() ?? "top", viewportRows);
  }
  function wheel(key, viewportRows, fallbackStep) {
    if (disabled()) {
      return false;
    }
    return listWheel(view, source, key, viewportRows, fallbackStep, options.wheelAsArrows?.() === true, keys);
  }
  return {
    source,
    selection,
    /** The first row in view. */
    offset: () => view.offset,
    /** Scrolls the highlight into view at the next settle. */
    reveal: () => {
      view.reveal = true;
    },
    current,
    highlight,
    select,
    toggle,
    pick,
    keys,
    wheel,
    settle
  };
}

// package/dist/behaviors/position.js
var OPPOSITE = {
  bottom: "top",
  top: "bottom",
  left: "right",
  right: "left"
};
function clamp2(value, low, high) {
  return Math.max(low, Math.min(high, value));
}
function fitAxis(anchorStart, anchorSize, size, boundsStart, boundsSize, padding, align2, offset, shift, shrink) {
  const low = boundsStart + padding;
  const high = Math.max(low, boundsStart + boundsSize - padding);
  const room = Math.max(0, high - low);
  const clippedSize = shrink ? Math.min(size, room) : size;
  const start = align2 === "center" ? anchorStart + Math.floor((anchorSize - clippedSize) / 2) : align2 === "end" ? anchorStart + anchorSize - clippedSize : anchorStart;
  const wanted = start + offset;
  const placed = shift ? clamp2(wanted, low, high - clippedSize) : wanted;
  return { start: placed, size: clippedSize, clipped: clippedSize < size };
}
function fits(anchor, size, bounds2, side, padding, gap) {
  if (side === "bottom") {
    return anchor.y + anchor.rows + gap + size.rows <= bounds2.y + bounds2.rows - padding;
  }
  if (side === "top") {
    return anchor.y - gap - size.rows >= bounds2.y + padding;
  }
  if (side === "right") {
    return anchor.x + anchor.columns + gap + size.columns <= bounds2.x + bounds2.columns - padding;
  }
  return anchor.x - gap - size.columns >= bounds2.x + padding;
}
function positionRect(anchor, size, bounds2, options = {}) {
  const anchorRect = {
    x: anchor.x,
    y: anchor.y,
    columns: "columns" in anchor ? Math.max(0, anchor.columns) : 0,
    rows: "rows" in anchor ? Math.max(0, anchor.rows) : 0
  };
  const wanted = options.side ?? "bottom";
  const align2 = options.align ?? "start";
  const gap = Math.max(0, options.sideOffset ?? 0);
  const offset = options.alignOffset ?? 0;
  const padding = Math.max(0, options.padding ?? 0);
  const columns = Math.max(0, size.columns);
  const rows = Math.max(0, size.rows);
  let side = wanted;
  if (options.flip !== false && !fits(anchorRect, { columns, rows }, bounds2, wanted, padding, gap)) {
    const other = OPPOSITE[wanted];
    if (fits(anchorRect, { columns, rows }, bounds2, other, padding, gap)) {
      side = other;
    }
  }
  const horizontal = side === "bottom" || side === "top";
  const alongAnchor = horizontal ? anchorRect.columns : anchorRect.rows;
  const alongSize = horizontal ? columns : rows;
  const crossSize = horizontal ? rows : columns;
  const along = fitAxis(horizontal ? anchorRect.x : anchorRect.y, alongAnchor, alongSize, horizontal ? bounds2.x : bounds2.y, horizontal ? bounds2.columns : bounds2.rows, padding, align2, offset, options.shift !== false, options.shrink !== false);
  let crossStart;
  let crossRoom;
  if (horizontal) {
    const low = bounds2.y + padding;
    const high = Math.max(low, bounds2.y + bounds2.rows - padding);
    const start = side === "bottom" ? anchorRect.y + anchorRect.rows + gap : anchorRect.y - gap;
    const room = side === "bottom" ? high - Math.max(start, low) : Math.min(start, high) - low;
    crossRoom = Math.max(0, room);
    const placed = options.shrink === false ? crossSize : Math.min(crossSize, crossRoom);
    crossStart = side === "bottom" ? start : start - placed;
  } else {
    const low = bounds2.x + padding;
    const high = Math.max(low, bounds2.x + bounds2.columns - padding);
    const start = side === "right" ? anchorRect.x + anchorRect.columns + gap : anchorRect.x - gap;
    const room = side === "right" ? high - Math.max(start, low) : Math.min(start, high) - low;
    crossRoom = Math.max(0, room);
    const placed = options.shrink === false ? crossSize : Math.min(crossSize, crossRoom);
    crossStart = side === "right" ? start : start - placed;
  }
  const crossSizePlaced = options.shrink === false ? crossSize : Math.min(crossSize, crossRoom);
  const crossPlaced = options.shift === false ? crossStart : clamp2(crossStart, horizontal ? bounds2.y + padding : bounds2.x + padding, horizontal ? bounds2.y + bounds2.rows - padding - crossSizePlaced : bounds2.x + bounds2.columns - padding - crossSizePlaced);
  const rect = horizontal ? { x: along.start, y: crossPlaced, columns: along.size, rows: crossSizePlaced } : { x: crossPlaced, y: along.start, columns: crossSizePlaced, rows: along.size };
  return {
    rect,
    side,
    align: align2,
    clipped: along.clipped || crossSizePlaced < crossSize
  };
}

// package/dist/behaviors/popup.js
function createPopup(options) {
  const dismiss = createDismiss({
    open: () => options.open.get(),
    close: (reason, key) => options.open.set(false, reason, key),
    dismissible: () => options.dismissible?.() ?? true,
    closeOnOutsidePress: () => options.closeOnOutsidePress?.() === true,
    onDismissAttempt: (details) => options.onDismissAttempt?.(details),
    keysFirst: (key) => options.keysFirst?.(key) === true
  });
  const trap = createFocusTrap({
    initialFocus: () => options.initialFocus?.() ?? "",
    finalFocus: () => options.finalFocus?.() ?? "",
    restoreFocus: () => options.restoreFocus?.() !== false,
    modal: () => options.modal?.() !== false
  });
  function isOpen() {
    return options.open.get();
  }
  function open(reason = "imperative", key = null) {
    return options.open.set(true, reason, key);
  }
  function close(reason = "imperative", key = null) {
    return options.open.set(false, reason, key);
  }
  function toggle(reason = "imperative", key = null) {
    return isOpen() ? close(reason, key) : open(reason, key);
  }
  function place(anchor, size, bounds2) {
    return positionRect(anchor, size, bounds2, options.placement?.());
  }
  function trapOptions() {
    return {
      modalRule: () => options.modal?.() !== false,
      initialFocusRule: () => options.initialFocus?.() ?? "",
      finalFocusRule: () => options.finalFocus?.() ?? "",
      restoreFocusRule: () => options.restoreFocus?.() !== false,
      keysFirst: (key) => options.keysFirst?.(key) === true,
      escape: (key) => dismiss.escape(key),
      outsidePress: (key) => dismiss.outside(key)
    };
  }
  function register(frame, config) {
    const settings = trap.config();
    const modal = settings.modal;
    const initialFocus = settings.initialFocus;
    const finalFocus = settings.finalFocus;
    const restoreFocus = settings.restoreFocus;
    return dismiss.register(frame, {
      id: config.id,
      owner: config.owner,
      rect: config.rect,
      modal,
      contains: config.contains,
      initialFocus,
      finalFocus,
      restoreFocus
    });
  }
  return { isOpen, open, close, toggle, place, trap: trapOptions, register };
}

// package/dist/behaviors/press.js
function createPress(options) {
  function disabled() {
    return options.disabled?.() === true;
  }
  function press(key = null) {
    if (disabled()) {
      return false;
    }
    const result = options.onPress(key);
    return !(typeof result === "boolean" && result === false);
  }
  function keys(key) {
    if (disabled() || !key.alone) {
      return false;
    }
    const space = options.space?.() !== false && key.name === "char" && key.text === " " && !key.ctrl && !key.alt;
    const enter = key.name === "enter" && !key.ctrl && !key.alt && !key.shift;
    if (!space && !enter) {
      return false;
    }
    return press(key);
  }
  function mousePress(key) {
    const mouse = key.mouse;
    if (disabled() || mouse?.action !== "press" || mouse.button !== "left") {
      return false;
    }
    press(key);
    return true;
  }
  return {
    /** Whether it can be pressed now. */
    disabled,
    /** Enter or Space, on its own. False when the key is not a press. */
    keys,
    /** A left click. False when the key is not a press. */
    mouse: mousePress,
    /** Presses it from a program or an agent. False when it is disabled. */
    press
  };
}

// package/dist/behaviors/range.js
function precisionOf(step) {
  if (!Number.isFinite(step) || step === 0) {
    return 0;
  }
  const text2 = String(step);
  const cut2 = text2.indexOf("e-");
  const mantissa = cut2 < 0 ? text2 : text2.slice(0, cut2);
  const exponent = cut2 < 0 ? 0 : Number(text2.slice(cut2 + 2));
  const dot = mantissa.indexOf(".");
  const decimals = (dot < 0 ? 0 : mantissa.length - dot - 1) + exponent;
  return Math.max(0, decimals);
}
function round(value, precision) {
  const scale = 10 ** precision;
  if (!Number.isFinite(scale) || Math.abs(value) > Number.MAX_SAFE_INTEGER / scale) {
    return value;
  }
  return Math.round(value * scale) / scale;
}
function denoise(neighbor, offset, precision) {
  const value = neighbor + offset;
  const rounded = round(value, precision);
  const slack = 4 * Number.EPSILON * Math.max(Math.abs(neighbor), Math.abs(offset));
  return Math.abs(rounded - value) <= slack ? rounded : value;
}
function clamp3(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
function lowOf(min) {
  return Number.isFinite(min) ? min : 0;
}
function highOf(max, low) {
  return Number.isFinite(max) && max > low ? max : low;
}
function stepOf(step) {
  return Number.isFinite(step) && step > 0 ? step : 1;
}
function clampValue(value, low, high) {
  return Number.isNaN(value) ? low : clamp3(value, low, high);
}
var gridMin = Number.NaN;
var gridStep = Number.NaN;
var gridPrecision = 0;
function gridPrecisionOf(min, step) {
  if (min !== gridMin || step !== gridStep) {
    gridMin = min;
    gridStep = step;
    gridPrecision = Math.max(precisionOf(min), precisionOf(step));
  }
  return gridPrecision;
}
function stepsFrom(low, size, value) {
  const delta = value - low;
  return Number.isFinite(delta) ? delta / size : value / size - low / size;
}
function atStep(low, size, count) {
  const reach = count * size;
  return Number.isFinite(reach) ? low + reach : (low * 0.5 + count * (size * 0.5)) * 2;
}
function snapToGrid(value, low, high, size, precision) {
  if (!(value > low && value < high)) {
    return clampValue(value, low, high);
  }
  const steps = stepsFrom(low, size, value);
  if (!Number.isFinite(steps)) {
    return value;
  }
  return clamp3(round(atStep(low, size, Math.round(steps)), precision), low, high);
}
function gridEdge(low, size, value, precision, up, slack = 0) {
  const steps = stepsFrom(low, size, value);
  if (!Number.isFinite(steps)) {
    return value;
  }
  const count = up ? Math.ceil(steps - 1e-9) : Math.floor(steps + 1e-9);
  let candidate = round(atStep(low, size, count), precision);
  if (up && candidate + slack < value) {
    const next = round(atStep(low, size, count + 1), precision);
    if (next > candidate) {
      candidate = next;
    }
  }
  if (!up && candidate - slack > value) {
    const next = round(atStep(low, size, count - 1), precision);
    if (next < candidate) {
      candidate = next;
    }
  }
  return candidate;
}
function snapToStep(value, min, max, step) {
  const low = lowOf(min);
  const high = highOf(max, low);
  const size = stepOf(step);
  return snapToGrid(value, low, high, size, gridPrecisionOf(low, size));
}
function stepValue(value, delta, min, max, step) {
  return snapToStep(value + delta, min, max, step);
}
function fractionOfValue(value, min, max) {
  const low = lowOf(min);
  const high = highOf(max, low);
  if (!(high > low) || Number.isNaN(value)) {
    return 0;
  }
  const span = high - low;
  if (Number.isFinite(span)) {
    return clamp3((value - low) / span, 0, 1);
  }
  return clamp3((value * 0.5 - low * 0.5) / (high * 0.5 - low * 0.5), 0, 1);
}
function cellOfValue(value, min, max, length, vertical = false) {
  if (!Number.isFinite(length) || length <= 1) {
    return 0;
  }
  const fraction = fractionOfValue(value, min, max);
  return Math.round((vertical ? 1 - fraction : fraction) * (length - 1));
}
function valueAtCellValue(x, y, track, min, max, step, vertical = false) {
  const length = vertical ? track.rows : track.columns;
  const at = vertical ? y - track.y : x - track.x;
  const low = lowOf(min);
  const high = highOf(max, low);
  const room = length - 1;
  const fraction = Number.isFinite(room) && room > 0 ? clamp3(at / room, 0, 1) : 0;
  const along = vertical ? 1 - fraction : fraction;
  const span = high - low;
  const value = Number.isFinite(span) ? low + along * span : (1 - along) * low + along * high;
  return snapToStep(value, low, high, step);
}
function createRange(options) {
  let pending = null;
  let cachedMin = Number.NaN;
  let cachedStep = Number.NaN;
  let cachedPrecision = 0;
  function snapPrecision(low, size) {
    if (low !== cachedMin || size !== cachedStep) {
      cachedMin = low;
      cachedStep = size;
      cachedPrecision = Math.max(precisionOf(low), precisionOf(size));
    }
    return cachedPrecision;
  }
  function snap(value, low, high, size) {
    return snapToGrid(value, low, high, size, snapPrecision(low, size));
  }
  function min() {
    return lowOf(options.min());
  }
  function max() {
    return highOf(options.max(), min());
  }
  function step() {
    return stepOf(options.step?.() ?? 1);
  }
  function largeStep() {
    const size = options.largeStep?.();
    return size !== void 0 && Number.isFinite(size) && size > 0 ? size : step() * 10;
  }
  function smallStep() {
    const size = options.smallStep?.();
    return size !== void 0 && Number.isFinite(size) && size > 0 ? size : step();
  }
  function gap() {
    const between = options.minStepsBetween?.() ?? 0;
    return Number.isFinite(between) && between > 0 ? between * step() : 0;
  }
  function disabled() {
    return options.disabled?.() === true;
  }
  function values() {
    const given = options.values();
    const low = min();
    const high = max();
    const sorted = [];
    for (let index = 0; index < given.length; index++) {
      sorted.push(clampValue(given[index] ?? low, low, high));
    }
    sorted.sort((left, right) => left - right);
    return sorted;
  }
  function fractionOf(value) {
    return fractionOfValue(value, min(), max());
  }
  function cellOf(value, length) {
    return cellOfValue(value, min(), max(), length, (options.orientation?.() ?? "horizontal") === "vertical");
  }
  function valueAtCell(x, y, track) {
    const vertical = (options.orientation?.() ?? "horizontal") === "vertical";
    const low = min();
    const high = max();
    return valueAtCellValue(x, y, track, low, high, step(), vertical);
  }
  function nearestThumb(value) {
    const all = values();
    let nearest = 0;
    for (let index = 1; index < all.length; index++) {
      const here = all[index] ?? 0;
      const best = all[nearest] ?? 0;
      const distance = Math.abs(here - value);
      const closest = Math.abs(best - value);
      const stacked = here === best && value > best;
      if (distance < closest || stacked && distance === closest) {
        nearest = index;
      }
    }
    return nearest;
  }
  function setThumb(thumb, value, reason, key) {
    if (disabled()) {
      return false;
    }
    const given = options.values();
    const low = min();
    const high = max();
    const size = step();
    if (given.length === 1) {
      const current = clampValue(given[0] ?? low, low, high);
      const next2 = snap(value, low, high, size);
      if (next2 === current) {
        return false;
      }
      const changed2 = options.set([next2], reason, key, 0);
      if (changed2 && !pending) {
        pending = { start: [current], thumb: 0 };
      }
      return changed2;
    }
    const all = values();
    const index = Math.max(0, Math.min(all.length - 1, thumb));
    const before = all[index] ?? low;
    const gapSize = gap();
    const hasPrev = index > 0;
    const hasNext = index < all.length - 1;
    const precision = snapPrecision(low, size);
    const previous = hasPrev ? all[index - 1] ?? low : low;
    const following = hasNext ? all[index + 1] ?? high : high;
    const lower = hasPrev && gapSize > 0 ? denoise(previous, gapSize, precision) : previous;
    const upper = hasNext && gapSize > 0 ? denoise(following, -gapSize, precision) : following;
    const lowerSlack = hasPrev && gapSize > 0 ? 8 * Number.EPSILON * Math.max(Math.abs(low), Math.abs(previous), gapSize, Math.abs(lower)) : 0;
    const upperSlack = hasNext && gapSize > 0 ? 8 * Number.EPSILON * Math.max(Math.abs(low), Math.abs(following), gapSize, Math.abs(upper)) : 0;
    const firstEdge = gridEdge(low, size, lower, precision, true, lowerSlack);
    const lastEdge = gridEdge(low, size, upper, precision, false, upperSlack);
    let first = firstEdge + lowerSlack < lower ? lower : Math.max(firstEdge, previous);
    let last = lastEdge - upperSlack > upper ? upper : Math.min(lastEdge, following);
    if (lower <= low) {
      first = low;
    }
    if (upper >= high) {
      last = high;
    }
    if (first > last) {
      if (upper >= high && lower <= high) {
        first = last = high;
      } else if (lower <= low && upper >= low) {
        first = last = low;
      } else {
        return false;
      }
    }
    const next = clamp3(snap(value, low, high, size), first, last);
    if (next === before) {
      return false;
    }
    const copy = all.slice();
    copy[index] = next;
    copy.sort((left, right) => left - right);
    const changed = options.set(copy, reason, key, index);
    if (changed && !pending) {
      pending = { start: all, thumb: index };
    }
    return changed;
  }
  function keys(key, thumb = 0) {
    if (disabled() || key.ctrl) {
      return false;
    }
    const all = values();
    const index = Math.max(0, Math.min(all.length - 1, thumb));
    const current = all[index] ?? min();
    let target = current;
    if (key.name === "home") {
      target = min();
    } else if (key.name === "end") {
      target = max();
    } else if (key.name === "pageup") {
      target = current + largeStep();
    } else if (key.name === "pagedown") {
      target = current - largeStep();
    } else if (key.name === "left" || key.name === "down") {
      target = current - (key.shift ? largeStep() : key.alt ? smallStep() : step());
    } else if (key.name === "right" || key.name === "up") {
      target = current + (key.shift ? largeStep() : key.alt ? smallStep() : step());
    } else {
      return false;
    }
    setThumb(index, target, "step-key", key);
    return true;
  }
  function commit(reason, key, thumb) {
    const run = pending;
    pending = null;
    if (!run) {
      return;
    }
    const index = thumb === void 0 ? run.thumb : thumb;
    const next = values();
    let changed = next.length !== run.start.length;
    for (let at = 0; !changed && at < next.length; at++) {
      changed = next[at] !== run.start[at];
    }
    if (!changed) {
      return;
    }
    const source = key === null ? "programmatic" : key.name === "mouse" ? "mouse" : "keyboard";
    options.onCommit?.(next, { reason, source, key }, index);
  }
  return {
    /** The values, clamped and sorted. */
    values,
    /** Where a value sits between the bounds, 0 to 1. */
    fractionOf,
    /** The cell a value sits on along a track of `length` cells. */
    cellOf,
    /** The snapped value at a cell on a track. */
    valueAtCell,
    /** The thumb closest to a value. */
    nearestThumb,
    /** Sets one thumb, clamped between its neighbors. */
    setThumb,
    /** Handles the arrows, Shift and Alt, the page keys, Home and End. */
    keys,
    /** Fires `onCommit` if a change since the interaction began is pending. */
    commit
  };
}

// package/dist/behaviors/resize.js
function clamp4(value, low, high) {
  return Math.max(low, Math.min(high, value));
}
function same2(left, right) {
  return left.x === right.x && left.y === right.y && left.columns === right.columns && left.rows === right.rows;
}
function createResize(options) {
  let start = null;
  let draft = null;
  let changed = false;
  let lastFrame = null;
  function limits() {
    const bounds2 = options.bounds?.() ?? lastFrame?.rect;
    const min = options.min?.() ?? { columns: 1, rows: 1 };
    const max = options.max?.() ?? {
      columns: bounds2?.columns ?? Number.MAX_SAFE_INTEGER,
      rows: bounds2?.rows ?? Number.MAX_SAFE_INTEGER
    };
    return {
      bounds: bounds2,
      minColumns: Math.max(1, min.columns),
      minRows: Math.max(1, min.rows),
      maxColumns: Math.max(1, max.columns),
      maxRows: Math.max(1, max.rows)
    };
  }
  function resized(origin, dx, dy) {
    const { bounds: bounds2, minColumns, minRows, maxColumns, maxRows } = limits();
    const next = {
      x: origin.x,
      y: origin.y,
      columns: origin.columns,
      rows: origin.rows
    };
    const east = options.edge === "e" || options.edge === "se" || options.edge === "ne" || options.edge === "divider-x";
    const west = options.edge === "w" || options.edge === "sw" || options.edge === "nw";
    const south = options.edge === "s" || options.edge === "se" || options.edge === "sw" || options.edge === "divider-y";
    const north = options.edge === "n" || options.edge === "ne" || options.edge === "nw";
    if (east) {
      next.columns = clamp4(origin.columns + dx, minColumns, maxColumns);
    }
    if (west) {
      next.columns = clamp4(origin.columns - dx, minColumns, maxColumns);
      next.x = origin.x + origin.columns - next.columns;
    }
    if (south) {
      next.rows = clamp4(origin.rows + dy, minRows, maxRows);
    }
    if (north) {
      next.rows = clamp4(origin.rows - dy, minRows, maxRows);
      next.y = origin.y + origin.rows - next.rows;
    }
    if (bounds2) {
      const right = Math.min(bounds2.x + bounds2.columns, next.x + next.columns);
      const bottom = Math.min(bounds2.y + bounds2.rows, next.y + next.rows);
      next.x = Math.max(bounds2.x, next.x);
      next.y = Math.max(bounds2.y, next.y);
      next.columns = Math.max(minColumns, right - next.x);
      next.rows = Math.max(minRows, bottom - next.y);
    }
    return next;
  }
  function change(next, reason, key, source) {
    if (draft && same2(draft, next)) {
      return false;
    }
    const previous = draft;
    draft = next;
    const details = {
      reason,
      source,
      key,
      canceled: false,
      cancel: () => {
        details.canceled = true;
      }
    };
    options.onChange(next, details);
    if (details.canceled) {
      draft = previous;
      return false;
    }
    changed = true;
    return true;
  }
  const drag = createDrag({
    cancelOnEscape: options.cancelOnEscape === true,
    onStart: () => {
      start = { ...options.rect() };
      draft = start;
      changed = false;
      return true;
    },
    onMove: (sample) => {
      if (!start) {
        return;
      }
      change(resized(start, sample.dx, sample.dy), "drag", sample.key, "mouse");
    },
    onEnd: (_sample, canceled) => {
      if (!start) {
        return;
      }
      if (canceled) {
        if (draft && !same2(draft, start)) {
          change({ ...start }, "cancel", null, "programmatic");
        }
        start = null;
        draft = null;
        changed = false;
        return;
      }
      if (changed && draft) {
        options.onCommit?.(draft, {
          reason: "pointer-release",
          source: "mouse",
          key: null
        });
      }
      start = null;
      draft = null;
      changed = false;
    }
  });
  function keys(key, frame) {
    if (key.alt || key.ctrl) {
      return false;
    }
    if (frame) {
      lastFrame = frame;
    }
    const { minColumns, minRows, maxColumns, maxRows } = limits();
    const current = options.rect();
    let dx = 0;
    let dy = 0;
    const step = key.shift ? options.largeStep?.() ?? (options.step?.() ?? 1) * 5 : options.step?.() ?? 1;
    if (key.name === "left") {
      dx = -step;
    } else if (key.name === "right") {
      dx = step;
    } else if (key.name === "up") {
      dy = -step;
    } else if (key.name === "down") {
      dy = step;
    } else if (key.name === "home" || key.name === "end") {
      const first = key.name === "home";
      const west = options.edge === "w" || options.edge === "sw" || options.edge === "nw";
      const north = options.edge === "n";
      if (options.edge === "e" || options.edge === "w" || options.edge === "divider-x" || options.edge.endsWith("e") || options.edge.endsWith("w")) {
        const sign = west ? -1 : 1;
        dx = (first ? minColumns - current.columns : maxColumns - current.columns) * sign;
      } else {
        const sign = north ? -1 : 1;
        dy = (first ? minRows - current.rows : maxRows - current.rows) * sign;
      }
    } else {
      return false;
    }
    const horizontal = options.edge === "e" || options.edge === "w" || options.edge === "divider-x" || options.edge === "ne" || options.edge === "nw" || options.edge === "se" || options.edge === "sw";
    const vertical = options.edge === "n" || options.edge === "s" || options.edge === "divider-y" || options.edge === "ne" || options.edge === "nw" || options.edge === "se" || options.edge === "sw";
    if (dx !== 0 && !horizontal || dy !== 0 && !vertical) {
      return false;
    }
    const next = resized(current, dx, dy);
    if (same2(next, current)) {
      return true;
    }
    if (!change(next, "list-navigation", key, "keyboard")) {
      return true;
    }
    options.onCommit?.(next, { reason: "keyboard-step", source: "keyboard", key });
    draft = null;
    return true;
  }
  return {
    /** Pass to a slot's mouse handler. */
    mouse: (key, frame) => {
      lastFrame = frame;
      return drag.mouse(key, frame);
    },
    /** Arrows, Shift with them, Home and End. Ctrl or Alt with them is the app's. True when the edge takes the key. */
    keys,
    /** Whether a drag is active. */
    isResizing: () => drag.isDragging(),
    /** The rect while dragging, or the rect now when idle. */
    draft: () => draft ?? options.rect()
  };
}

// package/dist/behaviors/tree-collection.js
var NO_ITEMS = [];
var NO_VALUES2 = [];
function walkTree(items, open, rows, found, limit) {
  const lists = [items];
  const next = [0];
  const owners = [void 0];
  const ancestors = /* @__PURE__ */ new Set();
  while (lists.length > 0) {
    const at = lists.length - 1;
    const list = lists[at];
    const index = next[at];
    if (index >= list.length) {
      const owner = owners[at];
      if (owner) {
        ancestors.delete(owner);
      }
      lists.pop();
      next.pop();
      owners.pop();
      continue;
    }
    next[at] = index + 1;
    const item = list[index];
    if (!item || ancestors.has(item)) {
      continue;
    }
    const children = item.children ?? NO_ITEMS;
    let descend = false;
    if (rows) {
      const hasChildren = children.length > 0;
      const isOpen = hasChildren && open !== null && open.has(item.value);
      rows.push({
        value: item.value,
        label: item.label || item.value,
        depth: at,
        parent: owners[at]?.value ?? "",
        hasChildren,
        expanded: isOpen,
        disabled: item.disabled === true
      });
      descend = isOpen;
    } else if (found && at < limit) {
      found.push(item.value);
      descend = true;
    }
    if (descend && children.length > 0) {
      ancestors.add(item);
      lists.push(children);
      next.push(0);
      owners.push(item);
    }
  }
}
function flattenTree(items, expanded) {
  const rows = [];
  walkTree(items, new Set(expanded), rows, null, 0);
  return rows;
}
function treeFromPaths(paths) {
  const roots = /* @__PURE__ */ new Map();
  for (let index = 0; index < paths.length; index++) {
    const path = paths[index] ?? "";
    if (path === "" || path === "/") {
      continue;
    }
    const parts = path.split("/").filter((part) => part !== "");
    const folderPath = path.endsWith("/");
    let level = roots;
    let value = "";
    for (let part = 0; part < parts.length; part++) {
      const name = parts[part] ?? "";
      value = value === "" ? name : `${value}/${name}`;
      const last = part === parts.length - 1;
      let entry = level.get(value);
      if (!entry) {
        entry = { value, name, children: /* @__PURE__ */ new Map(), folder: false };
        level.set(value, entry);
      }
      if (last) {
        entry.folder = folderPath;
      }
      level = entry.children;
    }
  }
  function sortLevel(level) {
    const byName = (left, right) => Number(right.folder || right.children.size > 0) - Number(left.folder || left.children.size > 0) || left.name.localeCompare(right.name);
    return [...level.values()].toSorted(byName);
  }
  const top = { value: "", label: "", children: [] };
  const stack = sortLevel(roots).toReversed();
  while (stack.length > 0) {
    const entry = stack.pop();
    const item = {
      value: entry.value,
      label: entry.children.size > 0 || entry.folder ? `${entry.name}/` : entry.name
    };
    if (entry.children.size > 0) {
      item.children = [];
    }
    entry.item = item;
    (entry.owner?.item ?? top).children.push(item);
    const children = sortLevel(entry.children);
    for (let index = children.length - 1; index >= 0; index--) {
      const child = children[index];
      if (child) {
        child.owner = entry;
        stack.push(child);
      }
    }
  }
  return top.children;
}
function createTreeCollection(options) {
  const rows = [];
  const values = [];
  const rowIndexByValue = /* @__PURE__ */ new Map();
  const nodeByValue = /* @__PURE__ */ new Map();
  const parentByValue = /* @__PURE__ */ new Map();
  const childrenByValue = /* @__PURE__ */ new Map();
  let cachedItems = null;
  let cachedExpanded = null;
  let cachedGeneration = -1;
  let cached = false;
  function sync() {
    const items = options.items();
    const expanded = options.expanded();
    const generation = options.generation?.() ?? -1;
    if (cached && items === cachedItems && expanded === cachedExpanded && generation === cachedGeneration) {
      return;
    }
    cached = true;
    cachedItems = items;
    cachedExpanded = expanded;
    cachedGeneration = generation;
    rows.length = 0;
    values.length = 0;
    rowIndexByValue.clear();
    nodeByValue.clear();
    parentByValue.clear();
    childrenByValue.clear();
    const stack = [];
    for (let index = items.length - 1; index >= 0; index--) {
      const item = items[index];
      if (item) {
        stack.push({ item, parent: "" });
      }
    }
    const seen = /* @__PURE__ */ new Set();
    while (stack.length) {
      const entry = stack.pop();
      if (!entry || seen.has(entry.item)) {
        continue;
      }
      seen.add(entry.item);
      nodeByValue.set(entry.item.value, entry.item);
      parentByValue.set(entry.item.value, entry.parent);
      const children = entry.item.children ?? NO_ITEMS;
      const childValues = [];
      for (let index = 0; index < children.length; index++) {
        const child = children[index];
        if (child) {
          childValues.push(child.value);
        }
      }
      childrenByValue.set(entry.item.value, childValues);
      for (let index = children.length - 1; index >= 0; index--) {
        const child = children[index];
        if (child) {
          stack.push({ item: child, parent: entry.item.value });
        }
      }
    }
    const walked = flattenTree(items, expanded);
    for (let index = 0; index < walked.length; index++) {
      const walkedRow = walked[index];
      if (!walkedRow) {
        continue;
      }
      rowIndexByValue.set(walkedRow.value, index);
      values.push(walkedRow.value);
      rows.push(walkedRow);
    }
  }
  function row(value) {
    sync();
    const index = rowIndexByValue.get(value);
    return index === void 0 ? void 0 : rows[index];
  }
  function node(value) {
    sync();
    return nodeByValue.get(value);
  }
  function parentOf(value) {
    sync();
    return parentByValue.get(value) ?? "";
  }
  function childrenOf(value) {
    sync();
    return childrenByValue.get(value) ?? NO_VALUES2;
  }
  function ancestorsOf(value) {
    sync();
    const found = [];
    let parent = parentByValue.get(value) ?? "";
    while (parent !== "" && found.length < nodeByValue.size) {
      found.push(parent);
      parent = parentByValue.get(parent) ?? "";
    }
    found.reverse();
    return found;
  }
  function descendantsOf(value) {
    sync();
    const found = [];
    const root = nodeByValue.get(value);
    if (root?.children) {
      walkTree(root.children, null, null, found, nodeByValue.size);
    }
    return found;
  }
  function visibleAbove(value) {
    sync();
    let parent = parentByValue.get(value) ?? "";
    for (let steps = 0; parent !== "" && steps <= nodeByValue.size; steps++) {
      if (rowIndexByValue.has(parent)) {
        return parent;
      }
      parent = parentByValue.get(parent) ?? "";
    }
    return "";
  }
  function branchValues(parent) {
    sync();
    if (parent === void 0) {
      const found2 = [];
      for (const entry of nodeByValue.values()) {
        if ((entry.children?.length ?? 0) > 0) {
          found2.push(entry.value);
        }
      }
      return found2;
    }
    const siblings = parent === "" ? options.items() : node(parent)?.children ?? NO_ITEMS;
    const found = [];
    for (let index = 0; index < siblings.length; index++) {
      const item = siblings[index];
      if (item && (item.children?.length ?? 0) > 0) {
        found.push(item.value);
      }
    }
    return found;
  }
  function subtreeBranches(value) {
    sync();
    const found = [];
    const root = nodeByValue.get(value);
    if (!root) {
      return found;
    }
    const pending = [root];
    const seen = /* @__PURE__ */ new Set();
    while (pending.length) {
      const item = pending.pop();
      if (!item || seen.has(item)) {
        continue;
      }
      seen.add(item);
      if ((item.children?.length ?? 0) > 0) {
        found.push(item.value);
        const children = item.children ?? NO_ITEMS;
        for (let index = 0; index < children.length; index++) {
          const child = children[index];
          if (child) {
            pending.push(child);
          }
        }
      }
    }
    return found;
  }
  return {
    /** Visible rows in draw order. */
    rows() {
      sync();
      return rows;
    },
    /** Visible values in draw order. */
    values() {
      sync();
      return values;
    },
    /** A visible row, or undefined. */
    row,
    /** A visible value's index, or -1. */
    indexOf(value) {
      sync();
      return rowIndexByValue.get(value) ?? -1;
    },
    /** A node anywhere in the tree, visible or not. */
    node,
    /** A node's parent, or "". */
    parentOf,
    /** A node's children's values, visible or not. */
    childrenOf,
    /** A node's ancestors, root first. */
    ancestorsOf,
    /** Every value under a node, depth first. */
    descendantsOf,
    /** Whether a node is disabled. */
    isDisabled(value) {
      return node(value)?.disabled === true;
    },
    /** The nearest visible ancestor of a value inside a folded branch, or "". */
    visibleAbove,
    /** Every branch, or the branches among a parent's children. */
    branchValues,
    /** Every branch at or under a node. */
    subtreeBranches
  };
}

// package/dist/components/dialog.js
function createDialog() {
  return definePrimitive({
    name: "dialog",
    raised: true,
    state: (context) => ({
      open: controllable(context, "open", (props) => props.open, context.props().defaultOpen ?? false, (props, open, details) => props.onOpenChange?.(open, details))
    }),
    api: (context, state) => {
      const dismiss = createDismiss({
        open: () => state.open.get(),
        close: (reason, key) => state.open.set(false, reason, key),
        dismissible: () => context.props().dismissible !== false
      });
      return {
        open: () => state.open.set(true, "imperative", null),
        close: () => state.open.set(false, "imperative", null),
        /** What Escape does while it's open, through the shared dismissal. */
        escape: (key) => dismiss.escape(key)
      };
    },
    agent: (root) => ({
      state: { open: root.state.open.get(), title: root.props.title ?? "" },
      items: [],
      actions: {
        open: () => {
          root.api.open();
          return "";
        },
        close: () => {
          root.api.close();
          return "";
        }
      }
    }),
    slots: (slot, Root) => {
      const Content = slot("content", {
        trap: true,
        present: (content) => content.state.open.get(),
        keysFirst: (key, content) => content.props.keys?.(key) === true,
        keys: (key, content) => content.api.escape(key),
        decorate: (content) => {
          const theme = content.theme;
          paint(content.frame, content.rect, content.style);
          const border = content.glyphs.border;
          if (border === "none") {
            return content.rect;
          }
          return drawBox(content.frame.cells, content.rect, {
            title: content.props.title ?? "",
            border,
            style: content.frame.styles.style(content.props.style ? instanceStyle(theme.border, content.props.style) : theme.border),
            titleStyle: content.frame.styles.style(content.props.style ? instanceStyle(theme.heading, content.props.style) : theme.heading)
          });
        }
      });
      return { Root, Content };
    }
  });
}
var dialogInstance;
function dialogComponent() {
  return dialogInstance ??= createDialog();
}
var Dialog = {
  Root(...args) {
    return dialogComponent().Root(...args);
  },
  Content(...args) {
    return dialogComponent().Content(...args);
  }
};

// package/dist/components/textarea.js
function cachedLayout(cache, value, columns) {
  if (cache.valid && cache.columns === columns && cache.value === value) {
    return cache.rows;
  }
  const rows = wrapTextRows(value, columns, cache.rows);
  cache.value = value;
  cache.columns = columns;
  cache.rows = rows;
  cache.valid = true;
  return rows;
}
function createTextarea() {
  return definePrimitive({
    name: "textarea",
    raised: true,
    state: (context) => {
      const initial = context.props().value ?? context.props().defaultValue ?? "";
      return {
        value: controllable(context, "value", (props) => props.value, context.props().defaultValue ?? "", (props, value, details) => props.onValueChange?.(value, details)),
        /** Where the cursor is: a UTF-16 index into the value. */
        cursor: initial.length,
        /** The first row in view. */
        offset: 0,
        /** How wide the text was last drawn, for Up and Down. */
        columns: 80,
        /** The column Up and Down keep to, or -1 until one of them is pressed. */
        goal: -1,
        /** The rows the value wrapped to last, for the width it wrapped at. */
        layout: { value: "", columns: 0, rows: [], valid: false }
      };
    },
    api: (context, state) => {
      const editing = createMultilineEditing();
      function locked() {
        const props = context.props();
        return props.disabled === true || props.readOnly === true;
      }
      function limit() {
        const max = context.props().maxLength;
        return max === void 0 ? void 0 : wholeLimit(max);
      }
      function change(value, cursor, start, reason, key) {
        const before = state.value.get();
        const max = limit();
        let edited = value;
        let at = Math.min(cursor, value.length);
        if (max !== void 0 && value.length > max && value.length > before.length) {
          const added = value.length - before.length;
          const room = max - before.length;
          if (room <= 0) {
            return true;
          }
          const keep = insertPrefixEnd(value, start, start + room);
          edited = value.slice(0, start) + value.slice(start, start + keep) + value.slice(start + added);
          at = clusterBoundary(edited, start + keep);
        }
        if (edited === before || reason === "cursor" || state.value.set(edited, reason, key)) {
          state.cursor = at;
          context.redraw();
        }
        return true;
      }
      function edit(key) {
        if (locked()) {
          return false;
        }
        const value = state.value.get();
        const cursor = Math.max(0, Math.min(value.length, state.cursor));
        const plain = !key.ctrl && !key.alt && !key.shift;
        const submit = context.props().onSubmit;
        const shortcut = context.props().submitShortcut ?? "enter";
        const submits = shortcut === "mod+enter" ? key.name === "enter" && key.ctrl && !key.alt && !key.shift && key.alone : key.name === "enter" && plain && key.alone;
        if (submits && submit) {
          submit(value, key);
          return true;
        }
        const next = editing.edit({ value, cursor, goal: state.goal }, state.columns, key);
        if (next === null) {
          return false;
        }
        state.goal = next.goal;
        return change(next.value, next.cursor, cursor, next.reason, key);
      }
      return {
        /** Replaces the text and puts the cursor at its end. */
        setValue: (value) => {
          if (locked()) {
            return;
          }
          const max = limit();
          const next = max !== void 0 ? value.slice(0, prefixEnd(value, max)) : value;
          if (state.value.set(next, "imperative", null)) {
            state.cursor = next.length;
          }
        },
        /** Empties the text. False when it was already empty or the change was canceled. */
        clear: () => {
          if (locked() || state.value.get() === "") {
            return false;
          }
          if (state.value.set("", "clear-press", null)) {
            state.cursor = 0;
            return true;
          }
          return false;
        },
        /** Calls `onSubmit` with the text, as Enter does. False when there's no `onSubmit`. */
        submit: () => {
          const submit = context.props().onSubmit;
          if (!submit) {
            return false;
          }
          submit(state.value.get(), null);
          return true;
        },
        /** What a key does to the text, as `Field` does with it. True when it did something. */
        edit,
        /** How many rows the text takes `columns` wide. */
        rows: (columns) => cachedLayout(state.layout, state.value.get(), columns).length
      };
    },
    agent: (root) => ({
      state: { value: root.state.value.get(), placeholder: root.props.placeholder ?? "" },
      items: [],
      actions: {
        setValue: (args) => {
          root.api.setValue(args[0] ?? "");
          return "";
        },
        submit: () => root.api.submit() ? "" : "it has no onSubmit"
      }
    }),
    slots: (slot, Root) => {
      const Field = slot("field", {
        fill: true,
        focusable: (field) => field.props.disabled !== true && field.props.readOnly !== true,
        keys: (key, field) => field.api.edit(key) || (field.props.onKey?.(key) ?? false),
        mouse: (key, field) => {
          const mouse = key.mouse;
          if (mouse?.action !== "press" || mouse.button !== "left" || field.props.disabled || field.props.readOnly) {
            return false;
          }
          const value = field.state.value.get();
          const rows = cachedLayout(field.state.layout, value, Math.max(1, field.rect.columns));
          const row = rows[Math.min(rows.length - 1, field.state.offset + mouse.y - field.rect.y)];
          if (!row) {
            return false;
          }
          field.state.cursor = textIndexAt(value, row, mouse.x - field.rect.x);
          field.state.goal = -1;
          return true;
        },
        draw: (field) => {
          const { x, y, columns } = field.rect;
          const value = field.state.value.get();
          const cursor = Math.max(0, Math.min(value.length, field.state.cursor));
          field.state.cursor = cursor;
          field.state.columns = Math.max(1, columns);
          const placeholder = field.props.placeholder ?? "";
          if (!value && placeholder) {
            const muted = field.props.disabled === true ? field.theme.disabled : field.theme.muted;
            text(field.frame, x, y, placeholder, field.props.style ? instanceStyle(muted, field.props.style) : muted, field.rect);
          }
          const rows = cachedLayout(field.state.layout, value, columns);
          const at = textRowOf(rows, cursor);
          const offset = scrollIntoView(field.state.offset, at, field.rect.rows, rows.length);
          field.state.offset = offset;
          const theme = field.theme;
          const style = field.props.disabled === true ? instanceStyle(theme.disabled, field.props.style ?? {}) : field.props.error ? theme.destructive : field.style;
          for (let row = 0; row < field.rect.rows && offset + row < rows.length; row++) {
            const { start, end } = rows[offset + row];
            text(field.frame, x, y + row, value.slice(start, end), style, field.rect);
          }
          if (field.focused && at >= offset && at < offset + field.rect.rows) {
            const column = Math.min(Math.max(0, columns - 1), widthOf(value.slice(rows[at].start, cursor)));
            field.frame.cursor = { x: x + column, y: y + at - offset };
          }
        }
      });
      const Message = slot("message", {
        draw: (message) => {
          const { x, y } = message.rect;
          const theme = message.frame.theme;
          if (message.props.error) {
            text(message.frame, x, y, message.props.error, theme.destructive, message.rect);
          } else if (message.props.description) {
            text(message.frame, x, y, message.props.description, theme.muted, message.rect);
          }
        }
      });
      return { Root, Field, Message };
    }
  });
}
var textareaInstance;
function textareaComponent() {
  return textareaInstance ??= createTextarea();
}
var Textarea = {
  Root(...args) {
    return textareaComponent().Root(...args);
  },
  Field(...args) {
    return textareaComponent().Field(...args);
  },
  Message(...args) {
    return textareaComponent().Message(...args);
  }
};

// package/dist/components/form.js
var NO_FIELDS = [];
var REQUIRED = "Required";
var PRIVACY = ["", "secret", "hidden"];
function privacyLevel(agent) {
  return agent === "hidden" ? 2 : agent === "secret" ? 1 : 0;
}
function privacyOf(form, field) {
  return PRIVACY[Math.max(privacyLevel(form), privacyLevel(field))] || void 0;
}
function check(field, given, value) {
  if (field.disabled) {
    return null;
  }
  if (field.required && value.trim() === "") {
    return REQUIRED;
  }
  return field.validate ? field.validate(value, given) : null;
}
function createForm() {
  return definePrimitive({
    name: "form",
    state: () => ({
      /** The value of each field, stored while `values` isn't given. */
      values: /* @__PURE__ */ new Map(),
      /** Each field's error, by name. */
      errors: /* @__PURE__ */ new Map(),
      /** The part to focus as the next frame is drawn. */
      pendingFocus: ""
    }),
    api: (context, state) => {
      function fields() {
        return context.props().fields ?? NO_FIELDS;
      }
      function fieldOf(name) {
        return fields().find((field) => field.name === name);
      }
      function initialOf(name) {
        const props = context.props();
        return props.values?.[name] ?? props.defaultValues?.[name] ?? fieldOf(name)?.defaultValue ?? "";
      }
      function controlOf(name) {
        let control = state.values.get(name);
        if (!control) {
          control = controllable(context, name, (props) => props.values?.[name], initialOf(name), (props, value, details) => {
            const next = values();
            next[name] = value;
            props.onValuesChange?.(order(next), details);
          }, () => privacyOf(context.props().agent, fieldOf(name)?.agent));
          state.values.set(name, control);
        }
        return control;
      }
      function valueOf(name) {
        return controlOf(name).get();
      }
      function values() {
        const out = {};
        for (const field of fields()) {
          out[field.name] = valueOf(field.name);
        }
        return out;
      }
      function order(given) {
        const out = {};
        for (const field of fields()) {
          out[field.name] = given[field.name] ?? "";
        }
        return out;
      }
      function recheck(name, value) {
        if (!state.errors.has(name)) {
          return;
        }
        const field = fieldOf(name);
        const given = values();
        given[name] = value;
        const message = field ? check(field, given, value) : null;
        if (message) {
          state.errors.set(name, message);
        } else {
          state.errors.delete(name);
        }
        context.redraw();
      }
      function focusOf(name) {
        return `${context.id}:${name}/field`;
      }
      function cancel(key) {
        const done = context.props().onCancel;
        if (!done) {
          return false;
        }
        done(key);
        return true;
      }
      function submit(key) {
        if (context.props().disabled === true) {
          return false;
        }
        const given = values();
        const errors = /* @__PURE__ */ new Map();
        for (const field of fields()) {
          const message = check(field, given, given[field.name] ?? "");
          if (message) {
            errors.set(field.name, message);
          }
        }
        state.errors = errors;
        if (errors.size > 0) {
          const first = fields().find((field) => errors.has(field.name) && !field.disabled && !field.readOnly);
          if (first) {
            state.pendingFocus = focusOf(first.name);
          }
          context.redraw();
          return true;
        }
        const done = context.props().onSubmit;
        if (!done) {
          return false;
        }
        done(given, key);
        return true;
      }
      return {
        fields,
        /** Every value, in field order. */
        values,
        /** The value of a field. */
        value: valueOf,
        /** A field's error, or null. */
        error: (name) => state.errors.get(name) ?? null,
        /** Every error, in field order. */
        errors: () => {
          const out = {};
          for (const field of fields()) {
            const message = state.errors.get(field.name);
            if (message) {
              out[field.name] = message;
            }
          }
          return out;
        },
        /** Sets a field's value. False when there's no such field, the form is disabled, or the change was canceled. */
        setValue: (name, value) => {
          if (context.props().disabled === true) {
            return false;
          }
          const field = fieldOf(name);
          if (!field || field.disabled || field.readOnly) {
            return false;
          }
          const max = field.maxLength;
          const next = max !== void 0 ? value.slice(0, prefixEnd(value, max)) : value;
          if (!controlOf(name).set(next, "imperative", null)) {
            return false;
          }
          recheck(name, next);
          return true;
        },
        /** Runs the change a field reported, and clears its error once the value is valid again. */
        change: (name, value, details) => {
          if (context.props().disabled === true) {
            details.cancel();
            return false;
          }
          if (!controlOf(name).set(value, details.reason, details.key)) {
            details.cancel();
            return false;
          }
          recheck(name, value);
          return true;
        },
        /** Submits the form, as Enter does. True when it handled it, valid or not. */
        submit: (key) => submit(key),
        /** Calls `onCancel`, as Escape does. False when there's no `onCancel`. */
        cancel,
        /** Whether any field takes keys, so the form itself stays out of the Tab order. */
        hasEditable: () => context.props().disabled !== true && fields().some((field) => field.disabled !== true && field.readOnly !== true)
      };
    },
    keys: (key, part) => {
      if (part.props.disabled === true) {
        return false;
      }
      if (key.name === "escape" && !key.ctrl && !key.alt && part.props.onCancel) {
        return part.api.cancel(key);
      }
      if (key.name === "enter" && !key.ctrl && !key.alt && !key.shift && key.alone) {
        return part.api.submit(key);
      }
      return false;
    },
    agent: (root) => {
      const state = {};
      const listed = [];
      for (const field of root.api.fields()) {
        const privacy = privacyOf(root.props.agent, field.agent);
        if (privacy === "hidden") {
          continue;
        }
        state[field.name] = privacy === "secret" ? REDACTED : root.api.value(field.name);
        listed.push({ value: field.name, label: field.label ?? field.name });
      }
      return {
        state,
        items: listed,
        actions: {
          setValue: (args) => {
            if (root.props.disabled === true) {
              return "it is disabled";
            }
            const name = args[0] ?? "";
            const field = root.api.fields().find((candidate) => candidate.name === name);
            if (!field) {
              return `no field "${name}"`;
            }
            if (field.disabled || field.readOnly) {
              return `"${name}" can't be edited`;
            }
            root.api.setValue(name, args[1] ?? "");
            return "";
          },
          submit: () => {
            if (root.props.disabled === true) {
              return "it is disabled";
            }
            return root.api.submit(null) ? "" : "it has no onSubmit";
          },
          cancel: () => root.api.cancel(null) ? "" : "it has no onCancel"
        }
      };
    },
    slots: (slot, Root) => {
      const Content = slot("content", {
        focusable: (content) => content.props.disabled !== true && !content.api.hasEditable(),
        draw: (content) => {
          const frame = content.frame;
          const theme = frame.theme;
          const { x, columns } = content.rect;
          const bottom = content.rect.y + content.rect.rows;
          if (content.state.pendingFocus) {
            frame.focused = content.state.pendingFocus;
            content.state.pendingFocus = "";
          }
          let y = content.rect.y;
          for (const field of content.api.fields()) {
            if (y >= bottom) {
              break;
            }
            const top = y;
            const error = content.api.error(field.name);
            const agent = privacyOf(content.props.agent, field.agent);
            const disabled = content.props.disabled === true || field.disabled === true;
            if (field.label !== void 0) {
              const at = text(frame, x, y, field.label, error ? theme.destructive : theme.muted, content.rect);
              if (field.required) {
                text(frame, at, y, " *", theme.destructive, content.rect);
              }
              y++;
            }
            const rows = field.type === "textarea" ? Math.max(1, field.rows ?? 3) : 1;
            const rect = {
              x,
              y,
              columns,
              rows: Math.max(0, Math.min(rows, bottom - y))
            };
            const message = error ?? field.description;
            const status = {
              x,
              y: y + rows,
              columns,
              rows: Math.max(0, Math.min(1, bottom - y - rows))
            };
            const shown = message !== void 0 && status.rows > 0;
            const props = {
              id: `${content.core.id}:${field.name}`,
              label: field.label ?? field.name,
              agent,
              value: content.api.value(field.name),
              placeholder: field.placeholder,
              description: field.description,
              error: error ?? void 0,
              required: field.required,
              maxLength: field.maxLength,
              disabled,
              readOnly: field.readOnly,
              focusable: content.props.focusable === false ? false : void 0,
              onValueChange: (value, details) => content.api.change(field.name, value, details),
              onSubmit: (_value, key) => content.api.submit(key),
              onKey: (key) => key.name === "escape" && !key.ctrl && !key.alt ? content.api.cancel(key) : false
            };
            if (field.type === "textarea") {
              const textarea = {
                ...props,
                defaultValue: field.defaultValue,
                submitShortcut: "mod+enter"
              };
              Textarea.Root(frame, textarea, (root) => {
                Textarea.Field(root, rect);
                if (shown) {
                  Textarea.Message(root, status);
                }
              });
            } else {
              const input = { ...props, defaultValue: field.defaultValue };
              Input.Root(frame, input, (root) => {
                Input.Field(root, rect);
                if (shown) {
                  Input.Message(root, status);
                }
              });
            }
            y += rows + (shown ? 1 : 0);
            if (agent === "hidden") {
              frame.privateParts.push({
                rect: { x, y: top, columns, rows: Math.min(bottom, y) - top },
                privacy: "hidden"
              });
            }
          }
        }
      });
      return { Root, Content };
    }
  });
}
var formInstance;
function formComponent() {
  return formInstance ??= createForm();
}
var Form = {
  Root(...args) {
    return formComponent().Root(...args);
  },
  Content(...args) {
    return formComponent().Content(...args);
  }
};

// package/dist/components/scroll-area.js
function createScrollArea() {
  return definePrimitive({
    name: "scroll-area",
    state: (context) => ({
      offset: controllable(context, "offset", (props) => props.offset, context.props().defaultOffset ?? 0, (props, offset, details) => props.onOffsetChange?.(offset, details)),
      /** How many rows were in view when it was last drawn. */
      rows: 0,
      /** At the end, with `stickToEnd`: the offset is the end's, however many rows there are. */
      sticking: true,
      /** The first row drawn last, kept across content changes by the anchor. */
      shown: 0,
      /** The content's row count when the first row was last derived. */
      shownTotal: -1,
      /** The controlled offset last seen, to follow it when its owner changes it. */
      given: context.props().offset,
      /** The last offset reported as `follow`, so a clamp isn't reported again each frame. */
      reported: -1
    }),
    api: (context, state) => {
      function total() {
        const props = context.props();
        return props.total ?? props.lines?.length ?? 0;
      }
      function most() {
        return Math.max(0, total() - state.rows);
      }
      function settle() {
        const props = context.props();
        const count = total();
        const rows = state.rows;
        const limit = Math.max(0, count - rows);
        const given = props.offset;
        if (given !== void 0 && given !== state.given) {
          state.given = given;
          const wanted = Math.max(0, Math.min(given, limit));
          state.shown = wanted;
          state.reported = wanted;
          if (wanted !== given) {
            state.offset.set(wanted, "follow", null);
          }
          state.shownTotal = count;
          state.sticking = wanted >= limit;
          return;
        }
        state.given = given;
        if (props.stickToEnd && state.sticking) {
          state.shown = limit;
          state.shownTotal = count;
          return;
        }
        if (state.shownTotal < 0) {
          const raw = state.offset.get();
          const wanted = Math.max(0, Math.min(raw, limit));
          state.shown = wanted;
          state.reported = wanted;
          if (wanted !== raw) {
            state.offset.set(wanted, "follow", null);
          }
          state.shownTotal = count;
          state.sticking = wanted >= limit;
          return;
        }
        const next = anchoredOffset(state.shown, state.shownTotal, count, rows, props.anchor ?? "top");
        if (next !== state.shown) {
          const accepted = state.offset.set(next, "follow", null);
          state.reported = next;
          if (accepted && state.offset.get() === next) {
            state.shown = next;
          }
        }
        state.shownTotal = count;
        state.sticking = state.shown >= limit;
        const clamped = Math.max(0, Math.min(state.shown, limit));
        if (clamped !== state.shown) {
          state.shown = clamped;
          state.sticking = clamped >= limit;
          if (state.reported !== clamped) {
            state.offset.set(clamped, "follow", null);
            state.reported = clamped;
          }
        }
      }
      function current() {
        settle();
        return state.shown;
      }
      function scrollTo(offset, key, reason = key ? "keyboard" : "imperative") {
        const before = current();
        const limit = most();
        const next = Math.max(0, Math.min(limit, offset));
        if (next !== before) {
          if (!state.offset.set(next, reason, key)) {
            return false;
          }
          if (state.offset.get() !== next) {
            return true;
          }
        }
        state.shown = next;
        state.reported = next;
        state.shownTotal = total();
        state.sticking = next >= limit;
        return current() !== before;
      }
      return {
        total,
        offset: current,
        /** Scrolls so `offset` is the first row in view. */
        scrollTo: (offset) => scrollTo(offset, null),
        /** Scrolls to the end: the newest line of a log. */
        scrollToEnd: () => scrollTo(total(), null),
        /** Scrolls to the start: the first row. */
        scrollToStart: () => scrollTo(0, null),
        /** Whether the first row is in view. */
        isAtStart: () => current() === 0,
        /** Whether the last row is in view. */
        isAtEnd: () => current() >= most(),
        /** What a key does to the view, as `Viewport` does with it. True when it scrolled. */
        scroll: (key) => {
          const next = scrollByKey(current(), key, state.rows, total());
          return next !== null && scrollTo(next, key);
        },
        /** What a wheel report does: `step` rows, or nothing at an end. True when it scrolled. */
        wheel: (key, step) => {
          const ticks = wheelSteps(key);
          if (ticks === 0) {
            return false;
          }
          return scrollTo(wheelOffset(current(), ticks, state.rows, total(), step), key, "wheel");
        }
      };
    },
    agent: (root) => ({
      state: { offset: root.api.offset(), rows: root.state.rows, total: root.api.total() },
      items: [],
      actions: {
        scrollTo: (args) => {
          const offset = Number(args[0]);
          if (!Number.isFinite(offset)) {
            return `"${args[0] ?? ""}" isn't a row`;
          }
          root.api.scrollTo(offset);
          return "";
        },
        scrollToEnd: () => {
          root.api.scrollToEnd();
          return "";
        }
      }
    }),
    slots: (slot, Root) => {
      const Viewport = slot("viewport", {
        focusable: true,
        keys: (key, viewport) => viewport.api.scroll(key),
        wheel: (key, viewport) => {
          const arrow = viewport.props.wheelAsArrows ? wheelKey(key) : null;
          if (arrow) {
            return viewport.api.scroll(arrow);
          }
          return viewport.api.wheel(key, viewport.props.wheelRows ?? viewport.frame.wheelRows);
        },
        decorate: (viewport) => {
          const { rect } = viewport;
          const total = viewport.api.total();
          viewport.state.rows = rect.rows;
          if (total <= rect.rows || rect.columns < 2 || viewport.props.scrollbar === false) {
            return rect;
          }
          const most = total - rect.rows;
          const offset = viewport.api.offset();
          const thumb = Math.max(1, Math.round(rect.rows * rect.rows / total));
          const top = Math.round((rect.rows - thumb) * offset / most);
          const x = rect.x + rect.columns - 1;
          const instance = viewport.props.style;
          const muted = viewport.theme.muted;
          const track = viewport.frame.styles.style(instance ? instanceStyle(muted, instance) : muted);
          const bar = instance ? viewport.frame.styles.style(instance) : 0;
          for (let row = 0; row < rect.rows; row++) {
            const inThumb = row >= top && row < top + thumb;
            text(viewport.frame, x, rect.y + row, inThumb ? viewport.glyphs.scrollThumb : viewport.glyphs.scrollTrack, inThumb ? bar : track, rect);
          }
          return { x: rect.x, y: rect.y, columns: rect.columns - 1, rows: rect.rows };
        },
        draw: (viewport) => {
          const lines = viewport.props.lines ?? [];
          const offset = viewport.api.offset();
          const { x, y, rows } = viewport.rect;
          for (let row = 0; row < rows && offset + row < lines.length; row++) {
            text(viewport.frame, x, y + row, lines[offset + row], viewport.style, viewport.rect);
          }
        }
      });
      return { Root, Viewport };
    }
  });
}
var scrollAreaInstance;
function scrollAreaComponent() {
  return scrollAreaInstance ??= createScrollArea();
}
var ScrollArea = {
  Root(...args) {
    return scrollAreaComponent().Root(...args);
  },
  Viewport(...args) {
    return scrollAreaComponent().Viewport(...args);
  }
};

// package/dist/markdown/markdown.js
var STRONG = 1;
var EMPHASIS = 2;
var CODE = 4;
var STRIKE = 8;
var LINK = 16;
var HEADING = 32;
var MUTED = 64;
var ACCENT = 128;
var HTML_RAW = null;
var HTML_BLOCK = null;
var MAX_INLINE_DEPTH = 32;
var MAX_NESTING = 16;
function append(list, items) {
  for (const item of items) {
    list.push(item);
  }
}
function kindOf(marker) {
  return /\d/.test(marker) ? marker.slice(-1) : marker;
}
function cellsOf(line) {
  let row = line.trim();
  if (row.startsWith("|")) {
    row = row.slice(1);
  }
  if (row.endsWith("|") && !row.endsWith("\\|")) {
    row = row.slice(0, -1);
  }
  const cells = [];
  let cell = "";
  for (let index = 0; index < row.length; index++) {
    const char = row[index];
    if (char === "\\" && row[index + 1] === "|") {
      cell += "|";
      index++;
    } else if (char === "|") {
      cells.push(cell.trim());
      cell = "";
    } else {
      cell += char;
    }
  }
  cells.push(cell.trim());
  return cells;
}
function completeTag(line) {
  let at = 0;
  while (at < 3 && line[at] === " ") {
    at++;
  }
  if (line[at] !== "<") {
    return false;
  }
  at++;
  if (line[at] === "/") {
    at++;
  }
  const nameAt = at;
  while (at < line.length && /[A-Za-z0-9-]/.test(line[at] ?? "")) {
    at++;
  }
  if (at === nameAt || !/[A-Za-z]/.test(line[nameAt] ?? "")) {
    return false;
  }
  while (true) {
    const before = at;
    while (at < line.length && (line[at] === " " || line[at] === "	" || line[at] === "\n")) {
      at++;
    }
    if (line[at] === ">") {
      at++;
      break;
    }
    if (line[at] === "/" && line[at + 1] === ">") {
      at += 2;
      break;
    }
    if (at === before) {
      return false;
    }
    const attrAt = at;
    while (at < line.length && /[A-Za-z0-9_.:-]/.test(line[at] ?? "")) {
      at++;
    }
    if (at === attrAt || !/[A-Za-z_:]/.test(line[attrAt] ?? "")) {
      return false;
    }
    let equals = at;
    while (equals < line.length && (line[equals] === " " || line[equals] === "	" || line[equals] === "\n")) {
      equals++;
    }
    if (line[equals] === "=") {
      at = equals + 1;
      while (at < line.length && (line[at] === " " || line[at] === "	" || line[at] === "\n")) {
        at++;
      }
      const quote = line[at];
      if (quote === '"' || quote === "'") {
        at++;
        while (at < line.length && line[at] !== quote) {
          at++;
        }
        if (at >= line.length) {
          return false;
        }
        at++;
      } else {
        const valueAt = at;
        while (at < line.length && !/[ \t\n"'=<>`]/.test(line[at] ?? "")) {
          at++;
        }
        if (at === valueAt) {
          return false;
        }
      }
    }
  }
  while (at < line.length && (line[at] === " " || line[at] === "	")) {
    at++;
  }
  return at === line.length;
}
function htmlKind(line) {
  const raw = HTML_RAW ?? (HTML_RAW = /^ {0,3}<(script|pre|style|textarea)(?:\s|>|$)/i);
  const rawMatch = raw.exec(line);
  if (rawMatch) {
    return {
      end: `</${(rawMatch[1] ?? "").toLowerCase()}>`,
      insensitive: true,
      interrupt: true
    };
  }
  if (/^ {0,3}<!--/.test(line)) {
    return { end: "-->", insensitive: false, interrupt: true };
  }
  if (/^ {0,3}<\?/.test(line)) {
    return { end: "?>", insensitive: false, interrupt: true };
  }
  if (/^ {0,3}<!\[CDATA\[/.test(line)) {
    return { end: "]]>", insensitive: false, interrupt: true };
  }
  if (/^ {0,3}<![A-Za-z]/.test(line)) {
    return { end: ">", insensitive: false, interrupt: true };
  }
  const block = HTML_BLOCK ?? (HTML_BLOCK = /^ {0,3}<\/?(?:address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul)(?:\s|\/?>|$)/i);
  if (block.test(line)) {
    return { end: "", insensitive: false, interrupt: true };
  }
  if (completeTag(line)) {
    return { end: "", insensitive: false, interrupt: false };
  }
  return null;
}
function fencesFrom(source) {
  const widest = new Int32Array(source.length + 1);
  let run = 0;
  for (let at = source.length - 1; at >= 0; at--) {
    run = source[at] === "`" ? run + 1 : 0;
    const next = widest[at + 1] ?? 0;
    widest[at] = run > next ? run : next;
  }
  return widest;
}
function scanTableOf(source) {
  const length = source.length;
  const greater = new Int32Array(length + 1);
  const double = new Int32Array(length + 1);
  const single = new Int32Array(length + 1);
  const comment = new Int32Array(length + 1);
  greater[length] = -1;
  double[length] = -1;
  single[length] = -1;
  comment[length] = -1;
  for (let at = length - 1; at >= 0; at--) {
    const char = source[at] ?? "";
    greater[at] = char === ">" ? at : greater[at + 1] ?? -1;
    double[at] = char === '"' ? at : double[at + 1] ?? -1;
    single[at] = char === "'" ? at : single[at + 1] ?? -1;
    comment[at] = source.startsWith("-->", at) ? at : comment[at + 1] ?? -1;
  }
  const tagEnd = new Int32Array(length + 1);
  tagEnd[length] = -1;
  for (let at = length - 1; at >= 0; at--) {
    const greaterHere = greater[at] ?? -1;
    if (greaterHere < 0) {
      tagEnd[at] = -1;
      continue;
    }
    const doubleHere = double[at] ?? -1;
    const singleHere = single[at] ?? -1;
    let quote = -1;
    let next = null;
    if (doubleHere >= 0 && doubleHere < greaterHere && (singleHere < 0 || doubleHere < singleHere)) {
      quote = doubleHere;
      next = double;
    } else if (singleHere >= 0 && singleHere < greaterHere) {
      quote = singleHere;
      next = single;
    }
    if (quote < 0 || next === null) {
      tagEnd[at] = greaterHere;
      continue;
    }
    const close = next[quote + 1] ?? -1;
    tagEnd[at] = close < 0 ? -1 : tagEnd[close + 1] ?? -1;
  }
  return { greater, tagEnd, comment };
}
function tagName(inner) {
  const match = /^\/?([A-Za-z][A-Za-z0-9-]*)/.exec(inner);
  return match ? (match[1] ?? "").toLowerCase() : "";
}
function isClosingTag(inner) {
  return inner.startsWith("/");
}
function isVoidTag(name) {
  return /^(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/.test(name);
}
function closingNames(source) {
  const names = /* @__PURE__ */ new Set();
  let at = 0;
  while (true) {
    const found = source.indexOf("</", at);
    if (found < 0) {
      return names;
    }
    const name = tagName(source.slice(found + 1, Math.min(source.length, found + 34)));
    if (name) {
      names.add(name);
    }
    at = found + 2;
  }
}
function startsTag(source, index) {
  const next = source[index + 1] ?? "";
  if (next === "!" || next === "?") {
    return true;
  }
  if (/[A-Za-z]/.test(next)) {
    return true;
  }
  return next === "/" && /[A-Za-z]/.test(source[index + 2] ?? "");
}
function isTag(inner) {
  return tagName(inner) !== "" || inner.startsWith("!") || inner.startsWith("?");
}
function plainHtml(source) {
  const closers = closingNames(source);
  let table = null;
  let out = "";
  let index = 0;
  while (index < source.length) {
    const char = source[index] ?? "";
    if (char !== "<") {
      out += char;
      index++;
      continue;
    }
    table ??= scanTableOf(source);
    if (source.startsWith("<!--", index)) {
      const close2 = table.comment[index + 4] ?? -1;
      if (close2 < 0) {
        index = source.length;
        continue;
      }
      index = close2 + 3;
      continue;
    }
    if (!startsTag(source, index)) {
      out += char;
      index++;
      continue;
    }
    const close = table.tagEnd[index + 1] ?? -1;
    if (close < 0) {
      out += char;
      index++;
      continue;
    }
    const inner = source.slice(index + 1, close);
    if (!isTag(inner)) {
      out += char;
      index++;
      continue;
    }
    const name = tagName(inner);
    if (name === "br" && !isClosingTag(inner)) {
      out += "\n";
    } else if (isClosingTag(inner) || inner.startsWith("!") || inner.startsWith("?") || isVoidTag(name) || inner.trimEnd().endsWith("/") || closers.has(name)) {
    } else {
      out += source.slice(index, close + 1);
    }
    index = close + 1;
  }
  return out;
}
function isAlphanumeric(char) {
  return /[\p{L}\p{N}]/u.test(char);
}
var MAX_LINK_DEPTH = 32;
var MAX_TITLE = 4096;
function isEscapable(char) {
  return /[!-/:-@[-`{-~]/.test(char);
}
function isLineSpace(char) {
  return char === " " || char === "	";
}
function unescaped(raw) {
  return raw.includes("\\") ? raw.replace(/\\([!-/:-@[-`{-~])/g, "$1") : raw;
}
function untitled(raw) {
  if (!raw.endsWith('"')) {
    return raw;
  }
  const open = raw.lastIndexOf('"', raw.length - 2);
  if (open < 1) {
    return raw;
  }
  let cut2 = open;
  while (cut2 > 0 && /\s/.test(raw[cut2 - 1] ?? "")) {
    cut2--;
  }
  return cut2 < open ? raw.slice(0, cut2) : raw;
}
function escapedAt(source, at, floor) {
  let slashes = 0;
  let before = at - 1;
  while (before > floor && source[before] === "\\") {
    slashes++;
    before--;
  }
  return slashes % 2 === 1;
}
function titleEndAt(source, at, ahead) {
  let open = at;
  while (isLineSpace(source[open] ?? "")) {
    open++;
  }
  const kind = source[open] ?? "";
  if (kind !== '"' && kind !== "'" && kind !== "(") {
    return -1;
  }
  const spot = titleSpot(ahead, kind);
  const limit = open + MAX_TITLE;
  let from = open + 1;
  while (from < limit) {
    const end = spotAt(spot, source, from);
    if (end < 0 || end >= limit) {
      return -1;
    }
    if (!escapedAt(source, end, open)) {
      let after = end + 1;
      while (isLineSpace(source[after] ?? "")) {
        after++;
      }
      return source[after] === ")" ? after : -1;
    }
    from = end + 1;
  }
  return -1;
}
function angleCloseAt(source, start) {
  for (let at = start + 1; at < source.length; at++) {
    const char = source[at] ?? "";
    if (char === "\\" && isEscapable(source[at + 1] ?? "")) {
      at++;
      continue;
    }
    if (char === ">") {
      return at;
    }
    if (char === "<" || char === "\n") {
      return -1;
    }
  }
  return -1;
}
function addressAt(source, start, ahead) {
  if (start === ahead.failedAddress) {
    return null;
  }
  ahead.paren ??= spotOf(")");
  const paren = spotAt(ahead.paren, source, start);
  if (paren < 0) {
    ahead.failedAddress = start;
    return null;
  }
  if (source[start] === "<") {
    const close = angleCloseAt(source, start);
    if (close >= 0) {
      let after = close + 1;
      while (isLineSpace(source[after] ?? "")) {
        after++;
      }
      let end2 = source[after] === ")" ? after : -1;
      if (end2 < 0 && after > close + 1) {
        end2 = titleEndAt(source, close + 1, ahead);
      }
      if (end2 >= 0) {
        return { url: unescaped(source.slice(start + 1, close).trim()), end: end2 };
      }
    }
  }
  let depth = 0;
  let title = -1;
  let end = -1;
  for (let at = start; at < source.length; at++) {
    const char = source[at] ?? "";
    if (char === "\\" && isEscapable(source[at + 1] ?? "")) {
      at++;
      continue;
    }
    if (char === "(") {
      depth++;
      if (depth > MAX_LINK_DEPTH) {
        break;
      }
      continue;
    }
    if (char === ")") {
      if (depth === 0) {
        end = at;
        break;
      }
      depth--;
      continue;
    }
    if (depth === 0 && isLineSpace(char) && (at === start || !isLineSpace(source[at - 1] ?? ""))) {
      const titled = titleEndAt(source, at, ahead);
      if (titled >= 0) {
        title = at;
        end = titled;
        break;
      }
    }
  }
  let value;
  if (end < 0) {
    end = paren;
    value = untitled(source.slice(start, end).trim());
  } else {
    value = source.slice(start, title < 0 ? end : title).trim();
  }
  return { url: unescaped(value), end };
}
function spotOf(char) {
  return { char, from: -1, at: -1 };
}
function aheads() {
  const ahead = {
    label: spotOf("]"),
    paren: null,
    quote: null,
    apostrophe: null,
    failedAddress: -1
  };
  return ahead;
}
function titleSpot(ahead, kind) {
  if (kind === "(") {
    ahead.paren ??= spotOf(")");
    return ahead.paren;
  }
  if (kind === '"') {
    ahead.quote ??= spotOf('"');
    return ahead.quote;
  }
  ahead.apostrophe ??= spotOf("'");
  return ahead.apostrophe;
}
function spotAt(spot, source, at) {
  if (spot.from >= 0 && at >= spot.from && at <= spot.at) {
    return spot.at < source.length ? spot.at : -1;
  }
  if (spot.from >= 0 && at < spot.from) {
    const floor = spot.from;
    let found = at;
    while (found < floor && source[found] !== spot.char) {
      found++;
    }
    spot.from = at;
    if (found < floor) {
      spot.at = found;
    }
    return spot.at < source.length ? spot.at : -1;
  }
  spot.from = at;
  spot.at = source.indexOf(spot.char, at);
  if (spot.at >= 0) {
    return spot.at;
  }
  spot.at = source.length;
  return -1;
}
function linkAt(source, open, label, ahead) {
  if (source[label + 1] !== "(") {
    return null;
  }
  const address = addressAt(source, label + 2, ahead);
  return address ? { text: source.slice(open + 1, label), url: address.url, end: address.end } : null;
}
function emitLink(link, flags, out, depth) {
  const { text: label, url } = link;
  const linked = url !== "" && !url.startsWith("#");
  if (label === "") {
    if (url) {
      out.push(linked ? { text: url, flags: flags | LINK, url } : { text: url, flags: flags | LINK });
    }
    return;
  }
  const first = out.length;
  inline(label, flags | LINK, out, depth + 1);
  if (!linked) {
    return;
  }
  for (let at = first; at < out.length; at++) {
    const piece = out[at];
    if (piece) {
      piece.url = url;
    }
  }
  if (url !== label) {
    out.push({ text: ` (${url})`, flags: flags | MUTED });
  }
}
function inline(source, flags, out, depth = 0) {
  if (depth >= MAX_INLINE_DEPTH) {
    if (source) {
      out.push({ text: source, flags });
    }
    return;
  }
  const ahead = aheads();
  let closers = null;
  let table = null;
  let plain = "";
  let fences = null;
  const flush = () => {
    if (plain) {
      out.push({ text: plain, flags });
      plain = "";
    }
  };
  let starOne = 0;
  let starTwo = 0;
  let starThree = 0;
  let underOne = 0;
  let underTwo = 0;
  let underThree = 0;
  let tildeTwo = 0;
  function closerOf(char, run, from) {
    let found = 0;
    if (char === "*") {
      found = run === 1 ? starOne : run === 2 ? starTwo : starThree;
    } else if (char === "_") {
      found = run === 1 ? underOne : run === 2 ? underTwo : underThree;
    } else {
      found = tildeTwo;
    }
    let scan2 = found > from ? found : from;
    const code = char.charCodeAt(0);
    const last = source.length - run;
    let close = -1;
    for (; scan2 <= last; scan2++) {
      let matched = 0;
      while (matched < run && source.charCodeAt(scan2 + matched) === code) {
        matched++;
      }
      if (matched < run || (source[scan2 - 1] ?? "").trim() === "") {
        continue;
      }
      if (char === "_" && isAlphanumeric(source[scan2 + run] ?? " ") || source[scan2 + run] === char) {
        continue;
      }
      close = scan2;
      break;
    }
    const at = close < 0 ? source.length : close + 1;
    if (char === "*") {
      if (run === 1) {
        starOne = at;
      } else if (run === 2) {
        starTwo = at;
      } else {
        starThree = at;
      }
    } else if (char === "_") {
      if (run === 1) {
        underOne = at;
      } else if (run === 2) {
        underTwo = at;
      } else {
        underThree = at;
      }
    } else {
      tildeTwo = at;
    }
    return close;
  }
  let index = 0;
  while (index < source.length) {
    const char = source[index] ?? "";
    if (char === "\\" && index + 1 < source.length && /[!-/:-@[-`{-~]/.test(source[index + 1])) {
      plain += source[index + 1];
      index += 2;
      continue;
    }
    if (char === "`") {
      let run = 1;
      while (source[index + run] === "`") {
        run++;
      }
      const from = index + run;
      let close = -1;
      if (fences === null || (fences[from] ?? 0) >= run) {
        let at = source.indexOf("`", from);
        while (at >= 0) {
          let length = 1;
          while (source[at + length] === "`") {
            length++;
          }
          if (length >= run) {
            close = at;
            break;
          }
          at = source.indexOf("`", at + length);
        }
      }
      if (close > 0) {
        flush();
        let code = source.slice(from, close);
        if (code.length > 2 && code.startsWith(" ") && code.endsWith(" ")) {
          code = code.slice(1, -1);
        }
        out.push({ text: code, flags: flags | CODE });
        index = close + run;
        continue;
      }
      fences ??= fencesFrom(source);
      plain += source.slice(index, from);
      index += run;
      continue;
    }
    if (char === "*" || char === "_" || char === "~") {
      let run = 1;
      while (source[index + run] === char && run < 3) {
        run++;
      }
      const before = index > 0 ? source[index - 1] : " ";
      const after = source[index + run] ?? " ";
      const opens = after.trim() !== "" && !(char === "_" && isAlphanumeric(before)) && !(char === "~" && run !== 2);
      if (opens) {
        const close = closerOf(char, run, index + run);
        if (close > 0) {
          flush();
          const added = char === "~" ? STRIKE : run === 1 ? EMPHASIS : run === 2 ? STRONG : STRONG | EMPHASIS;
          inline(source.slice(index + run, close), flags | added, out, depth + 1);
          index = close + run;
          continue;
        }
      }
      plain += char.repeat(run);
      index += run;
      continue;
    }
    if (char === "[" || char === "!" && source[index + 1] === "[") {
      const open = char === "[" ? index : index + 1;
      const label = spotAt(ahead.label, source, open + 1);
      const link = label >= 0 ? linkAt(source, open, label, ahead) : null;
      if (link) {
        flush();
        emitLink(link, flags, out, depth);
        index = link.end + 1;
        continue;
      }
    }
    if (char === "<") {
      table ??= scanTableOf(source);
      if (source.startsWith("<!--", index)) {
        const close = table.comment[index + 4] ?? -1;
        if (close >= 0) {
          index = close + 3;
          continue;
        }
      }
      if (!startsTag(source, index)) {
        plain += char;
        index++;
        continue;
      }
      const plainEnd = table.greater[index + 1] ?? -1;
      const candidate = plainEnd > 0 ? source.slice(index + 1, plainEnd) : "";
      if (/^[a-z][a-z0-9+.-]*:[^\s<>]+$/i.test(candidate)) {
        flush();
        out.push({ text: candidate, flags: flags | LINK, url: candidate });
        index = plainEnd + 1;
        continue;
      }
      const end = table.tagEnd[index + 1] ?? -1;
      if (end >= 0) {
        const inner = source.slice(index + 1, end);
        if (isTag(inner)) {
          const name = tagName(inner);
          closers ??= closingNames(source);
          if (name === "br" && !isClosingTag(inner)) {
            flush();
            out.push({ text: "\n", flags });
          } else if (isClosingTag(inner) || inner.startsWith("!") || inner.startsWith("?") || isVoidTag(name) || inner.trimEnd().endsWith("/") || closers.has(name)) {
          } else {
            plain += source.slice(index, end + 1);
          }
          index = end + 1;
          continue;
        }
      }
    }
    plain += char;
    index++;
  }
  flush();
}
function paragraphs(lines) {
  const parts = [];
  let current = [];
  for (const line of lines) {
    const hard = line.endsWith("  ") || line.endsWith("\\");
    const content = line.trim().replace(/\\$/, "");
    if (current.length > 0 || content !== "") {
      current.push(content);
    }
    if (hard) {
      parts.push(current.join(" "));
      current = [];
    }
  }
  if (current.length > 0) {
    parts.push(current.join(" "));
  }
  return parts;
}
function fitWidths(widths, floors, room) {
  const totalAt = (cap2) => {
    let total = 0;
    for (let column = 0; column < widths.length; column++) {
      total += Math.max(floors[column], Math.min(widths[column], cap2));
    }
    return total;
  };
  let widest = 0;
  for (const width of widths) {
    if (width > widest) {
      widest = width;
    }
  }
  let cap = widest;
  if (totalAt(widest) > room) {
    let low = 0;
    let high = widest;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if (totalAt(middle) <= room) {
        low = middle;
      } else {
        high = middle - 1;
      }
    }
    cap = low;
  }
  const out = widths.map((width, column) => Math.max(floors[column], Math.min(width, cap)));
  let raised = Math.max(0, room - totalAt(cap));
  for (let column = out.length - 1; column >= 0 && raised > 0; column--) {
    if (widths[column] >= cap + 1 && floors[column] <= cap) {
      out[column] = cap + 1;
      raised--;
    }
  }
  return out;
}
function createMarkdown(styles, theme = defaultTheme, options = {}) {
  const tableBorder = options.tables?.border ?? "box";
  const FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/;
  const HEADING_LINE = /^ {0,3}(#{1,6})(?:\s+(.*?))?\s*#*\s*$/;
  const RULE = /^ {0,3}([-*_])(?:\s*\1){2,}\s*$/;
  const QUOTE_LINE = /^ {0,3}> ?(.*)$/;
  const ITEM = /^( {0,12})([-*+]|\d{1,9}[.)])(\s+(.*))?$/;
  const TABLE_DIVIDER = /^\s*(?:\|\s*)?:?-+:?(?:\s*\|\s*:?-+:?)*(?:\s*\|\s*|\s*)$/;
  const BULLETS = ["\u2022", "\u25E6", "\u25AA"];
  const ids = [];
  const inputs = [];
  const cache = /* @__PURE__ */ new Map();
  let styledGeneration = -1;
  function forgetStyles() {
    styledGeneration = styles.generation();
    ids.length = 0;
    inputs.length = 0;
    cache.clear();
  }
  function readStyles() {
    if (styles.generation() !== styledGeneration) {
      forgetStyles();
    }
  }
  function styleOf(flags, url = void 0) {
    readStyles();
    const known = ids[flags];
    if (known !== void 0) {
      return url ? styles.style(mergeStyles(inputs[flags] ?? {}, { link: url })) : known;
    }
    let style = {
      bold: (flags & STRONG) !== 0,
      italic: (flags & EMPHASIS) !== 0,
      strikethrough: (flags & STRIKE) !== 0
    };
    if (flags & HEADING) {
      style = mergeStyles(style, theme.heading);
    }
    if (flags & ACCENT) {
      style = mergeStyles(style, theme.primary);
    }
    if (flags & CODE) {
      style = mergeStyles(style, theme.code);
    }
    if (flags & LINK) {
      style = mergeStyles(style, theme.link);
    }
    if (flags & MUTED) {
      style = mergeStyles(style, theme.muted);
    }
    const id = styles.style(style);
    ids[flags] = id;
    inputs[flags] = style;
    return url ? styles.style(mergeStyles(style, { link: url })) : id;
  }
  function flow(pieces, columns) {
    const room = Math.max(1, columns);
    const lines = [];
    let line = [];
    let used = 0;
    const add = (value, flags, url) => {
      const style = styleOf(flags, url);
      const last = line[line.length - 1];
      if (last && last.style === style) {
        last.text += value;
      } else {
        line.push({ text: value, style });
      }
    };
    const next = () => {
      const last = line[line.length - 1];
      if (last) {
        last.text = last.text.trimEnd();
      }
      lines.push(line.filter((span) => span.text !== ""));
      line = [];
      used = 0;
    };
    const place = (value, flags, url) => {
      const width = widthOf(value);
      if (used + width > room && used > 0) {
        next();
      }
      if (width <= room) {
        add(value, flags, url);
        used += width;
        return;
      }
      const style = styleOf(flags, url);
      let at = 0;
      let chunk = 0;
      while (at < value.length) {
        const packed = clusterAt(value, at);
        const end = clusterEnd(packed);
        const cluster = clusterWidth(packed);
        if (used + cluster > room && used > 0) {
          if (at > chunk) {
            line.push({ text: value.slice(chunk, at), style });
          }
          next();
          chunk = at;
        }
        used += cluster;
        at = end;
      }
      if (at > chunk) {
        line.push({ text: value.slice(chunk, at), style });
      }
    };
    for (const piece of pieces) {
      const segments = piece.text.split("\n");
      for (let segment = 0; segment < segments.length; segment++) {
        if (segment > 0) {
          next();
        }
        for (const word of (segments[segment] ?? "").split(/([ \t\r]+)/)) {
          if (!word) {
            continue;
          }
          if (isBreakingSpace(word[0] ?? "")) {
            if (used > 0 && used + 1 <= room) {
              add(" ", piece.flags, piece.url);
              used += 1;
            }
            continue;
          }
          let start = 0;
          let at = 0;
          let previous = "";
          while (at < word.length) {
            const packed = clusterAt(word, at);
            const end = clusterEnd(packed);
            const cluster = word.slice(at, end);
            if (start < at && breaksBetween(previous, cluster)) {
              place(word.slice(start, at), piece.flags, piece.url);
              start = at;
            }
            previous = cluster;
            at = end;
          }
          if (start < at) {
            place(word.slice(start, at), piece.flags, piece.url);
          }
        }
      }
    }
    if (line.length || lines.length === 0) {
      next();
    }
    return lines;
  }
  function prefixed(lines, first, rest) {
    const out = [];
    for (let index = 0; index < lines.length; index++) {
      const line = lines[index];
      const row = [index === 0 ? first : rest];
      for (let span = 0; span < line.length; span++) {
        row.push(line[span]);
      }
      out.push(row);
    }
    return out;
  }
  function table(rows, columns) {
    let count = 0;
    for (const row of rows) {
      count = Math.max(count, row.length);
    }
    const pieces = rows.map((row, at) => Array.from({ length: count }, (_, column) => {
      const out = [];
      inline(row[column] ?? "", at === 0 ? STRONG : 0, out);
      return out;
    }));
    const widths = [];
    for (let column = 0; column < count; column++) {
      let widest = 1;
      for (const row of pieces) {
        const width = widthOf(row[column].map((piece) => piece.text).join(""));
        if (width > widest) {
          widest = width;
        }
      }
      widths.push(widest);
    }
    const boxed = tableBorder === "box";
    const minimums = Array.from({ length: count }, (_, column) => {
      let minimum = 1;
      for (const row of pieces) {
        const cellText = row[column].map((piece) => piece.text).join("");
        let at = 0;
        while (at < cellText.length) {
          const packed = clusterAt(cellText, at);
          minimum = Math.max(minimum, clusterWidth(packed));
          at = clusterEnd(packed);
        }
      }
      return minimum;
    });
    let padding = boxed && columns >= 4 * count + 1 ? 1 : 0;
    let room = boxed ? columns - (count + 1 + 2 * count * padding) : columns - 3 * (count - 1);
    const minimumTotal = minimums.reduce((sum, width) => sum + width, 0);
    if (boxed && padding > 0 && minimumTotal > room) {
      padding = 0;
      room = columns - (count + 1);
    }
    const floors = boxed ? minimums : widths.map((width) => Math.min(3, width));
    const fitted = fitWidths(widths, floors, room);
    for (let column = 0; column < count; column++) {
      widths[column] = fitted[column] ?? widths[column];
    }
    const muted = styleOf(MUTED);
    const lines = [];
    const wrappedOf = (row) => row.map((cell, column) => flow(cell, widths[column]));
    if (!boxed) {
      pieces.forEach((row, at) => {
        const wrapped = wrappedOf(row);
        let height = 0;
        for (const cell of wrapped) {
          if (cell.length > height) {
            height = cell.length;
          }
        }
        for (let y = 0; y < height; y++) {
          const line = [];
          wrapped.forEach((cell, column) => {
            if (column > 0) {
              line.push({ text: " \u2502 ", style: muted });
            }
            const spans = cell[y] ?? [];
            append(line, spans);
            const used = widthOf(spans.map((span) => span.text).join(""));
            if (column < count - 1) {
              line.push({ text: " ".repeat(Math.max(0, widths[column] - used)), style: 0 });
            }
          });
          lines.push(line);
        }
        if (at === 0) {
          lines.push([{ text: widths.map((width) => "\u2500".repeat(width)).join("\u2500\u253C\u2500"), style: muted }]);
        }
      });
      return lines;
    }
    const rule = (left, join, right) => {
      const line = [{ text: left, style: muted }];
      widths.forEach((width, column) => {
        line.push({ text: "\u2500".repeat(width + 2 * padding), style: muted });
        line.push({ text: column === count - 1 ? right : join, style: muted });
      });
      return line;
    };
    const body = (row) => {
      const wrapped = wrappedOf(row);
      let height = 1;
      for (const cell of wrapped) {
        if (cell.length > height) {
          height = cell.length;
        }
      }
      for (let y = 0; y < height; y++) {
        const line = [{ text: "\u2502", style: muted }];
        wrapped.forEach((cell, column) => {
          if (padding) {
            line.push({ text: " ", style: 0 });
          }
          const spans = cell[y] ?? [];
          append(line, spans);
          const used = widthOf(spans.map((span) => span.text).join(""));
          line.push({ text: " ".repeat(Math.max(0, widths[column] - used + padding)), style: 0 });
          line.push({ text: "\u2502", style: muted });
        });
        lines.push(line);
      }
    };
    lines.push(rule("\u250C", "\u252C", "\u2510"));
    body(pieces[0] ?? []);
    lines.push(rule("\u251C", "\u253C", "\u2524"));
    for (let at = 1; at < pieces.length; at++) {
      body(pieces[at] ?? []);
      if (at < pieces.length - 1) {
        lines.push(rule("\u251C", "\u253C", "\u2524"));
      }
    }
    lines.push(rule("\u2514", "\u2534", "\u2518"));
    return lines;
  }
  function code(lines, columns) {
    const out = [];
    const style = styleOf(CODE);
    for (const line of lines) {
      const expanded = line.replace(/\t/g, "  ");
      if (!expanded) {
        out.push([]);
        continue;
      }
      let start = 0;
      let used = 0;
      let at = 0;
      while (at < expanded.length) {
        const packed = clusterAt(expanded, at);
        const width = clusterWidth(packed);
        if (used + width > Math.max(1, columns) && used > 0) {
          out.push([{ text: expanded.slice(start, at), style }]);
          start = at;
          used = 0;
        }
        used += width;
        at = clusterEnd(packed);
      }
      out.push([{ text: expanded.slice(start), style }]);
    }
    return out;
  }
  function blocks(source, columns, depth, nesting = depth) {
    const out = [];
    if (nesting >= MAX_NESTING) {
      for (const part of paragraphs(source)) {
        const pieces = [];
        inline(part, 0, pieces);
        append(out, flow(pieces, columns));
      }
      return out;
    }
    let blank = false;
    const gap = () => {
      if (out.length && (depth === 0 || blank)) {
        out.push([]);
      }
      blank = false;
    };
    let index = 0;
    while (index < source.length) {
      const line = source[index] ?? "";
      if (!line.trim()) {
        blank = true;
        index++;
        continue;
      }
      const fence = FENCE.exec(line);
      if (fence) {
        const marker = fence[1] ?? "";
        const body2 = [];
        index++;
        while (index < source.length && !(source[index] ?? "").trim().startsWith(marker)) {
          body2.push(source[index] ?? "");
          index++;
        }
        index++;
        gap();
        append(out, prefixed(code(body2, columns - 2), { text: "  ", style: 0 }, { text: "  ", style: 0 }));
        continue;
      }
      const html = htmlKind(line);
      if (html) {
        gap();
        const parts = [line];
        index++;
        const end = html.insensitive ? html.end.toLowerCase() : html.end;
        const ends = (value) => html.end !== "" && (html.insensitive ? value.toLowerCase().includes(end) : value.includes(end));
        if (html.end) {
          let closed = ends(line);
          while (!closed && index < source.length) {
            const next = source[index] ?? "";
            parts.push(next);
            index++;
            closed = ends(next);
          }
        } else {
          while (index < source.length && (source[index] ?? "").trim()) {
            parts.push(source[index] ?? "");
            index++;
          }
        }
        const plain = plainHtml(parts.join(" ")).trim();
        if (plain) {
          append(out, flow([{ text: plain, flags: 0 }], columns));
        }
        continue;
      }
      const heading = HEADING_LINE.exec(line);
      if (heading) {
        gap();
        const pieces = [];
        inline(heading[2] ?? "", HEADING | ((heading[1] ?? "").length === 1 ? ACCENT : 0), pieces);
        append(out, flow(pieces, columns));
        index++;
        continue;
      }
      if (RULE.test(line)) {
        gap();
        out.push([{ text: "\u2500".repeat(Math.max(1, columns)), style: styleOf(MUTED) }]);
        index++;
        continue;
      }
      if (QUOTE_LINE.test(line)) {
        const body2 = [];
        while (index < source.length && (source[index] ?? "").trim()) {
          const quoted = QUOTE_LINE.exec(source[index] ?? "");
          body2.push(quoted ? quoted[1] ?? "" : source[index] ?? "");
          index++;
        }
        gap();
        const bar = { text: "\u2502 ", style: styleOf(MUTED) };
        const inner = blocks(body2, columns - 2, depth, nesting + 1).map((row) => row.map((span) => ({
          text: span.text,
          style: span.style === 0 ? styleOf(MUTED) : span.style
        })));
        append(out, prefixed(inner, bar, bar));
        continue;
      }
      const item = ITEM.exec(line);
      if (item) {
        gap();
        const indent = (item[1] ?? "").length;
        const kind = kindOf(item[2] ?? "");
        const same3 = (found) => found !== null && (found[1] ?? "").length === indent && kindOf(found[2] ?? "") === kind;
        while (index < source.length) {
          const current = ITEM.exec(source[index] ?? "");
          if (!current || !same3(current)) {
            break;
          }
          const ordered = /\d/.test(current[2] ?? "");
          let content = current[4] ?? "";
          let marker = ordered ? current[2] ?? "" : BULLETS[depth % BULLETS.length] ?? "\u2022";
          const task = /^\[([ xX])\]\s+/.exec(content);
          if (task) {
            marker = (task[1] ?? "") === " " ? "\u2610" : "\u2611";
            content = content.slice((task[0] ?? "").length);
          }
          const body2 = [content];
          const under = indent + (current[2] ?? "").length + 1;
          index++;
          while (index < source.length) {
            const next = source[index] ?? "";
            const spaces = next.length - next.trimStart().length;
            if (next.trim() && spaces < under && (ITEM.test(next) || spaces <= indent)) {
              break;
            }
            if (!next.trim()) {
              const after = source[index + 1] ?? "";
              if (!after.trim() || after.length - after.trimStart().length < under) {
                break;
              }
            }
            body2.push(next.slice(Math.min(spaces, under)));
            index++;
          }
          const width = widthOf(marker) + 1;
          const inner = blocks(body2, columns - width, depth + 1, nesting + 1);
          append(out, prefixed(inner, { text: `${marker} `, style: styleOf(MUTED) }, { text: " ".repeat(width), style: 0 }));
          while (index < source.length && !(source[index] ?? "").trim()) {
            if (!same3(ITEM.exec(source[index + 1] ?? ""))) {
              break;
            }
            index++;
          }
        }
        continue;
      }
      if (line.includes("|") && TABLE_DIVIDER.test(source[index + 1] ?? "")) {
        const rows = [cellsOf(line)];
        index += 2;
        while (index < source.length && (source[index] ?? "").includes("|") && (source[index] ?? "").trim()) {
          rows.push(cellsOf(source[index] ?? ""));
          index++;
        }
        gap();
        append(out, table(rows, columns));
        continue;
      }
      const body = [line];
      index++;
      while (index < source.length) {
        const next = source[index] ?? "";
        if (!next.trim() || FENCE.test(next) || HEADING_LINE.test(next) || QUOTE_LINE.test(next) || RULE.test(next) || ITEM.test(next) || htmlKind(next)?.interrupt === true) {
          break;
        }
        body.push(next);
        index++;
      }
      gap();
      for (const part of paragraphs(body)) {
        const pieces = [];
        inline(part, 0, pieces);
        append(out, flow(pieces, columns));
      }
    }
    return out;
  }
  function layoutOf(source, columns) {
    return blocks(source.replace(/\r\n?/g, "\n").split("\n"), Math.max(4, columns), 0);
  }
  return {
    /** The rows `source` takes `columns` wide. Laid out once for each source and width. */
    lines: (source, columns) => {
      readStyles();
      const key = `${columns}
${source}`;
      const known = cache.get(key);
      if (known) {
        return known;
      }
      const started = styles.generation();
      let lines = layoutOf(source, columns);
      if (styles.generation() !== started) {
        forgetStyles();
        lines = layoutOf(source, columns);
      }
      if (cache.size >= 2e3) {
        cache.clear();
      }
      cache.set(key, lines);
      return lines;
    }
  };
}
function drawLines(frame, rect, lines, offset = 0) {
  for (let row = 0; row < rect.rows && offset + row < lines.length; row++) {
    let x = rect.x;
    for (const span of lines[offset + row]) {
      x = text(frame, x, rect.y + row, span.text, span.style, rect);
    }
  }
}

// package/dist/components/tabs.js
var NO_ITEMS2 = [];
function createTabs() {
  return definePrimitive({
    name: "tabs",
    state: (context) => ({
      value: controllable(context, "value", (props) => props.value, context.props().defaultValue ?? "", (props, value, details) => props.onValueChange?.(value, details)),
      /**
       * Where the open tab was found last: each read checks that the tab there is still the
       * open one.
       */
      highlightIndex: -1
    }),
    api: (context, state) => {
      const navigation = createNavigationState({
        orientation: "horizontal",
        loop: () => context.props().loop ?? true
      });
      function items() {
        return context.props().items ?? NO_ITEMS2;
      }
      function openIndex() {
        const all = items();
        if (!all.length) {
          return -1;
        }
        const found = hintedIndex(all, state.value.get(), state.highlightIndex);
        state.highlightIndex = found;
        return found < 0 ? 0 : found;
      }
      function value() {
        const all = items();
        const index = openIndex();
        return index < 0 ? "" : all[index]?.value ?? "";
      }
      function open(next, key) {
        const reason = key?.mouse ? "item-press" : key ? "list-navigation" : "imperative";
        return next !== value() && state.value.set(next, reason, key);
      }
      function move(key) {
        const all = items();
        if (!all.length || key.ctrl || key.alt || key.name === "pageup" || key.name === "pagedown") {
          return false;
        }
        const index = navigationMoveIndex(navigation, all.length, openIndex(), key);
        if (index === null) {
          return false;
        }
        const next = all[index]?.value;
        if (next === void 0) {
          return false;
        }
        open(next, key);
        if (state.value.get() === next) {
          state.highlightIndex = index;
        }
        return true;
      }
      return {
        items,
        value,
        /** Opens a tab. */
        open: (next, key = null) => open(next, key),
        /** What a key does to the tabs, as `List` does with it. True when it took the key. */
        move
      };
    },
    agent: (root) => ({
      state: { value: root.api.value() },
      items: root.api.items(),
      actions: {
        open: (args) => {
          const next = args[0] ?? "";
          if (!root.api.items().some((item) => item.value === next)) {
            return `no tab "${next}"`;
          }
          root.api.open(next);
          return "";
        }
      }
    }),
    slots: (slot, Root) => {
      const Item = slot("item", {
        style: (item) => {
          const theme = item.theme;
          const open = item.api.value() === item.value;
          const chosen = open ? theme.active : theme.muted;
          if (item.props.disabled === true) {
            return mergeStyles(chosen, theme.disabled);
          }
          return open && item.focusWithin ? mergeStyles(chosen, theme.highlight) : chosen;
        },
        press: (item, key) => {
          if (item.props.disabled !== true) {
            item.api.open(item.value, key);
          }
        },
        draw: (item) => {
          const pad = " ".repeat(item.spacing.padding);
          text(item.frame, item.rect.x, item.rect.y, pad + item.label + pad, item.style, item.rect);
        }
      });
      const List = slot("list", {
        focusable: true,
        keys: (key, list) => list.api.move(key),
        mouse: (key, list) => {
          const mouse = key.mouse;
          if (mouse?.action !== "press" || mouse.button !== "left" || list.props.disabled === true || list.drew.indexOf("item") >= 0) {
            return false;
          }
          const right = list.rect.x + list.rect.columns;
          let column = list.rect.x;
          for (const item of list.api.items()) {
            const width = widthOf(item.label || item.value) + list.spacing.padding * 2;
            if (column + width > right) {
              break;
            }
            if (mouse.x >= column && mouse.x < column + width) {
              list.api.open(item.value, key);
              return true;
            }
            column += width;
          }
          return false;
        },
        draw: (list) => {
          const { x, y, columns } = list.rect;
          const right = x + columns;
          let column = x;
          const items = list.rect.rows > 0 ? list.api.items() : [];
          for (const item of items) {
            const width = widthOf(item.label || item.value) + list.spacing.padding * 2;
            if (column + width > right) {
              break;
            }
            Item(list, { x: column, y, columns: width, rows: 1 }, null, item);
            column += width;
          }
        }
      });
      return { Root, List, Item };
    }
  });
}
var tabsInstance;
function tabsComponent() {
  return tabsInstance ??= createTabs();
}
var Tabs = {
  Root(...args) {
    return tabsComponent().Root(...args);
  },
  List(...args) {
    return tabsComponent().List(...args);
  },
  Item(...args) {
    return tabsComponent().Item(...args);
  }
};

// package/dist/components/table.js
var NONE = {};
var NO_COLUMNS = [];
var NO_ROWS = [];
var NO_ROW = { value: "", cells: [] };
var NO_STYLE = {};
var NO_VALUES3 = [];
function widthsOf(given, columns, gap) {
  const gaps = Math.max(0, given.length - 1) * gap;
  let fixed = 0;
  let shared = 0;
  for (const column of given) {
    if (column.width !== void 0) {
      fixed += Math.max(0, column.width);
    } else {
      shared++;
    }
  }
  const left = Math.max(0, columns - gaps - fixed);
  let handed = 0;
  let seen = 0;
  return given.map((column) => {
    if (column.width !== void 0) {
      return Math.max(0, column.width);
    }
    seen++;
    const share = seen === shared ? left - handed : Math.floor(left / Math.max(1, shared));
    handed += share;
    return share;
  });
}
function fit2(value, width, align2) {
  const cut2 = truncate(value, width);
  const pad = " ".repeat(Math.max(0, width - widthOf(cut2)));
  return align2 === "right" ? pad + cut2 : cut2 + pad;
}
function createTable() {
  return definePrimitive({
    name: "table",
    state: (context) => ({
      value: controllable(context, "value", (props) => props.value, context.props().defaultValue ?? "", (props, value, details) => props.onValueChange?.(value, details)),
      selectedValues: controllable(context, "selectedValues", (props) => props.selectedValues, context.props().defaultSelectedValues ?? NO_VALUES3, (props, values, details) => props.onSelectedValuesChange?.(values, details)),
      highlighted: controllable(context, "highlighted", (props) => props.highlighted, context.props().defaultHighlighted ?? context.props().defaultValue ?? context.props().defaultSelectedValues?.[0] ?? "", (props, value, details) => props.onHighlight?.(value, details)),
      /** The first row in view. */
      offset: 0,
      /** The number of rows settled last, to anchor the view as they change. */
      shownTotal: -1,
      /** The highlighted row's index at the last settle: the view scrolls to it when it changes. */
      shownIndex: -1,
      /** The height settled last: a resize scrolls back to the highlight. */
      shownRows: -1,
      /** Whether the next settle scrolls the highlight into view, even when it didn't move. */
      reveal: false,
      /** The row `Content` is drawing, so its `Item` finds its cells without a search. */
      drawing: NO_ROW
    }),
    api: (context, state) => {
      function rows() {
        return context.props().rows ?? NO_ROWS;
      }
      let known = -1;
      function indexOf2(value) {
        const list = rows();
        if (list[known]?.value !== value) {
          known = list.findIndex((row) => row.value === value);
        }
        return known;
      }
      const valueList = [];
      const valueLabels = /* @__PURE__ */ new Map();
      let labelsReady = true;
      function rowValues() {
        const list = rows();
        if (valueList.length !== list.length) {
          valueList.length = list.length;
        }
        for (let index = 0; index < list.length; index++) {
          const row = list[index];
          valueList[index] = row === void 0 ? "" : row.value;
        }
        labelsReady = false;
        return valueList;
      }
      function labelOf2(value) {
        if (!labelsReady) {
          labelsReady = true;
          valueLabels.clear();
          const list = rows();
          for (let index = 0; index < list.length; index++) {
            const row = list[index];
            if (row !== void 0) {
              valueLabels.set(row.value, row.cells[0] ?? row.value);
            }
          }
        }
        return valueLabels.get(value) ?? value;
      }
      const source = {
        rowCount: () => rows().length,
        values: rowValues,
        has: (value) => indexOf2(value) >= 0,
        isDisabled: () => false,
        labelOf: labelOf2,
        rowIndexOf: (value) => indexOf2(value)
      };
      const navigation = createNavigationState({ loop: () => context.props().loop ?? true });
      const typed = createTypeaheadState();
      function current() {
        return listResolved(source, state.highlighted) || (rows()[0]?.value ?? "");
      }
      function settle(viewportRows) {
        return listSettle(state, source, current(), context.props().anchor ?? "top", viewportRows);
      }
      function wheel(key, viewportRows, fallbackStep) {
        return listWheel(state, source, key, viewportRows, fallbackStep, context.props().wheelAsArrows === true, navigate);
      }
      function selectionMode() {
        return context.props().selectionMode ?? "single";
      }
      function selectedValues() {
        const given = context.props().selectedValues;
        if (given !== void 0) {
          return selectionMode() === "single" ? given.slice(given.length - 1) : given;
        }
        if (selectionMode() === "multiple") {
          return state.selectedValues.get();
        }
        const value = state.value.get();
        return value ? [value] : NO_VALUES3;
      }
      function isSelected(value) {
        const given = context.props().selectedValues;
        if (given !== void 0) {
          return selectionMode() === "single" ? given[given.length - 1] === value : given.includes(value);
        }
        if (selectionMode() === "multiple") {
          return state.selectedValues.get().includes(value);
        }
        return state.value.get() === value;
      }
      function setSelectedValues(values, reason, key) {
        if (selectionMode() === "multiple") {
          return state.selectedValues.set(values, reason, key);
        }
        const single = values.length ? values[values.length - 1] : "";
        if (context.props().selectedValues !== void 0) {
          return state.selectedValues.set(single ? [single] : NO_VALUES3, reason, key);
        }
        return state.value.set(single, reason, key);
      }
      const selectionOptions = {
        mode: selectionMode,
        values: () => rows().map((row) => row.value),
        selected: selectedValues,
        has: isSelected,
        set: setSelectedValues,
        current
      };
      const selection = createSelectionState();
      function moveTo(value, reason, key) {
        const changed = state.highlighted.set(value, reason, key);
        state.reveal = true;
        return changed;
      }
      function select(value, key) {
        moveTo(value, "item-press", key);
        return selectionSelectOnly(selection, selectionOptions, value, key);
      }
      function toggle(value, key) {
        moveTo(value, "item-press", key);
        return selectionToggle(selection, selectionOptions, value, key);
      }
      function pick(value, key) {
        if (context.props().disabled === true) {
          return false;
        }
        const extending = selectionMode() === "multiple" && key?.shift === true;
        if (!extending) {
          moveTo(value, "item-press", key);
        }
        const changed = selectionPick(selection, selectionOptions, value, key);
        if (extending) {
          moveTo(value, "item-press", key);
        }
        return changed;
      }
      const hooks = {
        disabled: () => context.props().disabled === true,
        onMove: (value, key) => {
          const typing = key.name === "char" && !key.ctrl && !key.alt;
          if (key.shift && !typing && selectionMode() === "multiple") {
            selectionExtendTo(selection, selectionOptions, value, key);
          }
          moveTo(value, "list-navigation", key);
        },
        onPick: (value, key) => {
          if (selectionMode() === "multiple") {
            toggle(value, key);
          } else {
            select(value, key);
          }
          return true;
        }
      };
      function navigate(key) {
        return listKeys(navigation, context.props().typeahead === false ? null : typed, source, current(), key, context.props().spaceSelects !== false, selectionMode() === "multiple", hooks);
      }
      return {
        rows,
        columns: () => context.props().columns ?? NO_COLUMNS,
        current,
        selectionMode,
        /** The selected values: `[value]` in single mode, `selectedValues` in multiple mode. */
        selectedValues,
        /** Whether a row is selected. */
        isSelected,
        /** The highlighted row's index in `rows`, or -1. */
        index: () => indexOf2(current()),
        /** Settles the view for a height and returns the first row in view, below the header. */
        settle,
        /** What a wheel report does: scrolls the rows, or moves the highlight with `wheelAsArrows`. */
        wheel,
        /** Moves the highlight to a row, and scrolls it into view. */
        highlight: (value) => moveTo(value, "imperative", null),
        /** Picks a row, dropping the rest of the selection. */
        select,
        /** Toggles a row in multiple mode; in single mode it picks or clears it. */
        toggle,
        /** Picks a row as a click or Enter does, with its modifiers. */
        pick,
        /** What a key does in the table, as `Content` does with it. True when it did something. */
        navigate
      };
    },
    agent: (root) => ({
      state: {
        value: root.api.selectedValues()[0] ?? "",
        highlighted: root.api.current(),
        selectedValues: root.api.selectedValues(),
        selectionMode: root.api.selectionMode(),
        disabled: root.props.disabled === true
      },
      items: root.api.rows().map((row) => ({ value: row.value, label: row.cells.join(" \xB7 ") })),
      actions: {
        select: (args) => {
          const value = args[0] ?? "";
          if (root.props.disabled === true) {
            return "it is disabled";
          }
          if (!root.api.rows().some((row) => row.value === value)) {
            return `no row "${value}"`;
          }
          root.api.select(value, null);
          return "";
        },
        toggle: (args) => {
          const value = args[0] ?? "";
          if (root.props.disabled === true) {
            return "it is disabled";
          }
          if (!root.api.rows().some((row) => row.value === value)) {
            return `no row "${value}"`;
          }
          root.api.toggle(value, null);
          return "";
        },
        highlight: (args) => {
          const value = args[0] ?? "";
          if (!root.api.rows().some((row) => row.value === value)) {
            return `no row "${value}"`;
          }
          root.api.highlight(value);
          return "";
        }
      }
    }),
    slots: (slot, Root) => {
      function lineOf(part, cells, room) {
        const columns = part.api.columns();
        const widths = widthsOf(columns, room, part.spacing.columnGap);
        return columns.map((column, index) => fit2(cells[index] ?? "", widths[index] ?? 0, column.align ?? "left")).join(" ".repeat(part.spacing.columnGap));
      }
      function rowStyle(part, value) {
        const theme = part.theme;
        const selected = part.api.isSelected(value) ? theme.selected : NONE;
        if (part.props.disabled === true) {
          return mergeStyles(selected, theme.disabled);
        }
        if (part.api.current() !== value) {
          return selected;
        }
        return part.focusWithin ? mergeStyles(selected, theme.highlight) : resting(part.frame, theme, selected, part.props.style);
      }
      const Item = slot("item", {
        style: (item) => rowStyle(item, item.value),
        press: (item, key) => {
          if (item.props.disabled !== true) {
            item.api.pick(item.value, key);
          }
        },
        draw: (item) => {
          const drawing = item.state.drawing;
          const row = drawing.value === item.value ? drawing : item.api.rows().find((candidate) => candidate.value === item.value);
          const { x, y, columns } = item.rect;
          const drawn = lineOf(item, row?.cells ?? [], columns);
          const padding = " ".repeat(Math.max(0, columns - widthOf(drawn)));
          text(item.frame, x, y, drawn + padding, item.style, item.rect);
        }
      });
      const Content = slot("content", {
        focusable: true,
        keys: (key, content) => content.api.navigate(key),
        mouse: (key, content) => {
          const mouse = key.mouse;
          if (mouse?.action !== "press" || mouse.button !== "left" || content.props.disabled === true || content.drew.indexOf("item") >= 0 || mouse.y <= content.rect.y) {
            return false;
          }
          const row = content.api.rows()[content.state.offset + mouse.y - content.rect.y - 1];
          if (!row) {
            return false;
          }
          content.api.pick(row.value, key);
          return true;
        },
        wheel: (key, content) => content.api.wheel(key, Math.max(0, content.rect.rows - 1), content.frame.wheelRows),
        draw: (content) => {
          const theme = content.theme;
          const instance = content.props.style ?? NONE;
          const columns = content.api.columns();
          const rows = content.api.rows();
          const { x, y, columns: room, rows: height } = content.rect;
          text(content.frame, x, y, lineOf(content, columns.map((column) => column.label), room), instanceStyle(mergeStyles(theme.heading, theme.muted), instance), content.rect);
          const visible = Math.max(0, height - 1);
          const offset = content.api.settle(visible);
          for (let row = 0; row < visible && offset + row < rows.length; row++) {
            const item = rows[offset + row];
            if (!item) {
              continue;
            }
            const style = content.frame.styles.style(instanceStyle(rowStyle(content, item.value), content.props.style ?? NO_STYLE));
            const drawn = lineOf(content, item.cells, room);
            const padding = " ".repeat(Math.max(0, room - widthOf(drawn)));
            text(content.frame, x, y + 1 + row, drawn + padding, style, content.rect);
          }
        }
      });
      return { Root, Content, Item };
    }
  });
}
var tableInstance;
function tableComponent() {
  return tableInstance ??= createTable();
}
var Table = {
  Root(...args) {
    return tableComponent().Root(...args);
  },
  Content(...args) {
    return tableComponent().Content(...args);
  },
  Item(...args) {
    return tableComponent().Item(...args);
  }
};

// package/dist/components/tree.js
var NONE2 = {};
var NO_ITEMS3 = [];
var NO_VALUES4 = [];
function find(list, value) {
  const pending = [...list];
  const seen = /* @__PURE__ */ new Set();
  while (pending.length) {
    const item = pending.pop();
    if (!item || seen.has(item)) {
      continue;
    }
    seen.add(item);
    if (item.value === value) {
      return item;
    }
    if (item.children) {
      const children = item.children;
      for (let index = 0; index < children.length; index++) {
        const child = children[index];
        if (child) {
          pending.push(child);
        }
      }
    }
  }
  return void 0;
}
function createTree() {
  return definePrimitive({
    name: "tree",
    state: (context) => ({
      expanded: controllable(context, "expanded", (props) => props.expanded, context.props().defaultExpanded ?? NO_VALUES4, (props, expanded, details) => props.onExpandedChange?.(expanded, details)),
      value: controllable(context, "value", (props) => props.value, context.props().defaultValue ?? "", (props, value, details) => props.onValueChange?.(value, details)),
      highlighted: controllable(context, "highlighted", (props) => props.highlighted, context.props().defaultHighlighted ?? context.props().defaultValue ?? "", (props, value, details) => props.onHighlight?.(value, details)),
      /** The first row in view. */
      offset: 0,
      /** The row count when the first row was last derived. */
      shownTotal: -1,
      /** The height settled last: a resize scrolls back to the highlight. */
      shownRows: -1,
      /** The highlighted row's row at the last settle: the view scrolls to it when it changes. */
      shownIndex: -1,
      /** Whether the next settle scrolls the highlight into view, even when it didn't move. */
      reveal: false,
      /**
       * The index the highlight was found at last among the visible rows: each read checks that
       * the row there is still the highlighted one.
       */
      highlightIndex: -1
    }),
    api: (context, state) => {
      let cachedGeneration = -1;
      let cachedItems;
      let cachedExpanded;
      let cachedRows = [];
      let cachedValues = [];
      let cachedByValue = /* @__PURE__ */ new Map();
      let cachedParentGeneration = -1;
      let cachedParents = /* @__PURE__ */ new Map();
      function items() {
        return context.props().items ?? NO_ITEMS3;
      }
      function rows() {
        const generation = context.generation();
        const next = items();
        const expanded = state.expanded.get();
        if (generation !== cachedGeneration || next !== cachedItems || expanded !== cachedExpanded) {
          cachedGeneration = generation;
          cachedItems = next;
          cachedExpanded = expanded;
          cachedRows = flattenTree(next, expanded);
          cachedValues = cachedRows.map((entry) => entry.value);
          cachedByValue = new Map(cachedRows.map((entry) => [entry.value, entry]));
        }
        return cachedRows;
      }
      function values() {
        rows();
        return cachedValues;
      }
      function row(value) {
        rows();
        return cachedByValue.get(value);
      }
      function node(value) {
        return find(items(), value);
      }
      function parents() {
        const generation = context.generation();
        if (generation !== cachedParentGeneration) {
          cachedParentGeneration = generation;
          const map = /* @__PURE__ */ new Map();
          const pending = [...items()];
          const seen = /* @__PURE__ */ new Set();
          while (pending.length) {
            const item = pending.pop();
            if (!item || seen.has(item)) {
              continue;
            }
            seen.add(item);
            for (const child of item.children ?? NO_ITEMS3) {
              if (!map.has(child.value)) {
                map.set(child.value, item.value);
              }
              pending.push(child);
            }
          }
          cachedParents = map;
        }
        return cachedParents;
      }
      function visibleAbove(value) {
        const up = parents();
        let above = up.get(value);
        for (let steps = 0; above !== void 0 && steps < up.size; steps++) {
          if (row(above)) {
            return above;
          }
          above = up.get(above);
        }
        return "";
      }
      function resolve(value) {
        return row(value) ? value : visibleAbove(value);
      }
      const source = {
        values,
        has: (value) => cachedByValue.has(value),
        isDisabled: (value) => row(value)?.disabled === true,
        labelOf: (value) => cachedByValue.get(value)?.label ?? value,
        rowIndexOf: (value) => {
          const index = hintedIndex(rows(), value, state.highlightIndex);
          state.highlightIndex = index;
          return index;
        },
        resolve
      };
      const typed = createTypeaheadState();
      const navigation = createNavigationState({ loop: () => context.props().loop ?? true });
      const hooks = {
        onKey: branches,
        onPick: (value, key) => {
          select(value, key);
          return true;
        },
        onMove: (value, key) => {
          state.highlighted.set(value, "list-navigation", key);
          state.reveal = true;
          const at = current();
          if (at) {
            state.highlightIndex = hintedIndex(rows(), at, state.highlightIndex);
          }
        }
      };
      function current() {
        const at = listResolved(source, state.highlighted);
        return at || (values()[0] ?? "");
      }
      function settle(viewportRows) {
        return listSettle(state, source, current(), context.props().anchor ?? "top", viewportRows);
      }
      function wheel(key, viewportRows, fallbackStep) {
        return listWheel(state, source, key, viewportRows, fallbackStep, context.props().wheelAsArrows === true, navigate);
      }
      function navigate(key) {
        return listKeys(navigation, context.props().typeahead === false ? null : typed, source, current(), key, context.props().spaceSelects !== false, false, hooks);
      }
      function isExpanded(value) {
        return state.expanded.get().includes(value);
      }
      function setExpanded(value, nextOpen, reason, key) {
        const was = state.expanded.get();
        if (was.includes(value) === nextOpen) {
          return false;
        }
        const next = nextOpen ? [...was, value] : was.filter((candidate) => candidate !== value);
        const changed = state.expanded.set(next, reason, key);
        const at = state.highlighted.get();
        if (!nextOpen && at !== "" && !row(at)) {
          state.highlighted.set(resolve(at) || (values()[0] ?? ""), reason, key);
        }
        return changed;
      }
      function moveTo(value, reason, key) {
        const changed = state.highlighted.set(value, reason, key);
        state.reveal = true;
        return changed;
      }
      function select(value, key) {
        moveTo(value, "item-press", key);
        return state.value.set(value, key ? "item-press" : "imperative", key);
      }
      function open(value, key = null) {
        return setExpanded(value, true, key ? "item-press" : "imperative", key);
      }
      function close(value, key = null) {
        return setExpanded(value, false, key ? "item-press" : "imperative", key);
      }
      function toggle(value, key = null) {
        return setExpanded(value, !isExpanded(value), key ? "item-press" : "imperative", key);
      }
      function branches(key, at) {
        const right = key.name === "right";
        if (!right && key.name !== "left" || key.ctrl || key.alt) {
          return false;
        }
        const all = rows();
        const index = hintedIndex(all, at, state.highlightIndex);
        const onRow = all[index];
        if (!onRow) {
          return false;
        }
        if (right) {
          if (!onRow.hasChildren) {
            return false;
          }
          if (!onRow.expanded) {
            setExpanded(onRow.value, true, "list-navigation", key);
            return true;
          }
          const child = all[index + 1];
          if (child && child.parent === onRow.value) {
            moveTo(child.value, "list-navigation", key);
            state.highlightIndex = current() === child.value ? index + 1 : index;
            return true;
          }
          return false;
        }
        if (onRow.hasChildren && onRow.expanded) {
          setExpanded(onRow.value, false, "list-navigation", key);
          return true;
        }
        if (onRow.parent) {
          moveTo(onRow.parent, "list-navigation", key);
          return true;
        }
        return false;
      }
      return {
        items,
        /** The visible rows, in drawing order. */
        rows,
        /** The visible nodes' values, in drawing order. */
        values,
        /** A visible row, or undefined. */
        row,
        /** A node anywhere in the tree, or undefined. */
        node,
        current,
        /** The first row in view, as `Content` last drew it. */
        offset: () => state.offset,
        /** Settles the view for a height and returns the first row in view. */
        settle,
        /** What a wheel report does: scrolls the view, or moves the highlight with `wheelAsArrows`. */
        wheel,
        /** Whether a node is expanded. */
        isExpanded,
        /** Selects a node. */
        select,
        /** Moves the highlight to a visible node, and scrolls it into view. */
        highlight: (value) => moveTo(value, "imperative", null),
        /** Expands a node. */
        expand: (value) => open(value),
        /** Collapses a node. */
        collapse: (value) => close(value),
        /** Expands a collapsed node and collapses an expanded one. */
        toggle: (value, key = null) => toggle(value, key),
        navigate
      };
    },
    agent: (root) => ({
      state: {
        value: root.state.value.get(),
        highlighted: root.api.current(),
        expanded: root.state.expanded.get()
      },
      items: root.api.rows().map((row) => ({ value: row.value, label: row.label })),
      actions: {
        select: (args) => {
          const value = args[0] ?? "";
          if (!root.api.node(value)) {
            return `no node "${value}"`;
          }
          root.api.select(value, null);
          return "";
        },
        highlight: (args) => {
          const value = args[0] ?? "";
          if (!root.api.row(value)) {
            return `no visible node "${value}"`;
          }
          root.api.highlight(value);
          return "";
        },
        expand: (args) => {
          const value = args[0] ?? "";
          if (!root.api.node(value)) {
            return `no node "${value}"`;
          }
          root.api.expand(value);
          return "";
        },
        collapse: (args) => {
          const value = args[0] ?? "";
          if (!root.api.node(value)) {
            return `no node "${value}"`;
          }
          root.api.collapse(value);
          return "";
        },
        toggle: (args) => {
          const value = args[0] ?? "";
          if (!root.api.node(value)) {
            return `no node "${value}"`;
          }
          root.api.toggle(value);
          return "";
        }
      }
    }),
    slots: (slot, Root) => {
      const Item = slot("item", {
        style: (item) => {
          const theme = item.theme;
          const selected = item.state.value.get() === item.value ? theme.selected : NONE2;
          if (item.props.disabled === true) {
            return mergeStyles(selected, theme.disabled);
          }
          if (item.api.current() !== item.value) {
            return selected;
          }
          return item.focusWithin ? mergeStyles(selected, theme.highlight) : resting(item.frame, theme, selected, item.props.style);
        },
        press: (item, key) => {
          const onRow = item.api.row(item.value);
          if (!onRow) {
            return;
          }
          const marker = item.rect.x + onRow.depth * item.spacing.indent;
          const across = Math.max(1, widthOf(onRow.expanded ? item.glyphs.expanded : item.glyphs.collapsed));
          const mouse = key?.mouse;
          if (onRow.hasChildren && mouse?.action === "press" && mouse.button === "left" && mouse.x >= marker && mouse.x < marker + across) {
            item.api.toggle(item.value, key);
            return;
          }
          item.api.select(item.value, key);
        },
        draw: (item) => {
          const onRow = item.api.row(item.value);
          if (!onRow) {
            return;
          }
          const { expanded, collapsed } = item.glyphs;
          const marker = onRow.hasChildren ? (onRow.expanded ? expanded : collapsed) + " ".repeat(item.spacing.gap) : " ".repeat(Math.max(widthOf(expanded), widthOf(collapsed)) + item.spacing.gap);
          const prefix = " ".repeat(onRow.depth * item.spacing.indent) + marker;
          const { x, y, columns } = item.rect;
          const room = Math.max(0, columns - widthOf(prefix));
          const label = truncate(onRow.label, room);
          const padding = " ".repeat(Math.max(0, columns - widthOf(prefix) - widthOf(label)));
          text(item.frame, x, y, prefix + label + padding, item.style, item.rect);
        }
      });
      const Content = slot("content", {
        focusable: true,
        keys: (key, content) => content.api.navigate(key),
        mouse: (key, content) => {
          const mouse = key.mouse;
          if (mouse?.action !== "press" || mouse.button !== "left" || content.props.disabled === true || content.drew.indexOf("item") >= 0) {
            return false;
          }
          const top = content.api.settle(content.rect.rows);
          const row = content.api.rows()[top + mouse.y - content.rect.y];
          if (!row) {
            return false;
          }
          const marker = content.rect.x + row.depth * content.spacing.indent;
          const across = Math.max(1, widthOf(row.expanded ? content.glyphs.expanded : content.glyphs.collapsed));
          if (row.hasChildren && mouse.x >= marker && mouse.x < marker + across) {
            content.api.toggle(row.value, key);
          } else {
            content.api.select(row.value, key);
          }
          return true;
        },
        wheel: (key, content) => content.api.wheel(key, content.rect.rows, content.frame.wheelRows),
        draw: (content) => {
          const all = content.api.rows();
          const { x, y, columns, rows } = content.rect;
          const offset = content.api.settle(rows);
          for (let row = 0; row < rows && offset + row < all.length; row++) {
            Item(content, { x, y: y + row, columns, rows: 1 }, null, all[offset + row]);
          }
        }
      });
      return { Root, Content, Item };
    }
  });
}
var treeInstance;
function treeComponent() {
  return treeInstance ??= createTree();
}
var Tree = {
  Root(...args) {
    return treeComponent().Root(...args);
  },
  Content(...args) {
    return treeComponent().Content(...args);
  },
  Item(...args) {
    return treeComponent().Item(...args);
  }
};

// package/dist/components/control.js
function skippable(enabled, disabled) {
  return ((part, rect, body, item) => {
    const draw = part.props.disabled === true ? disabled : enabled;
    draw(part, rect, body, item);
  });
}

// package/dist/components/button.js
function createButton() {
  return definePrimitive({
    name: "button",
    raised: true,
    state: (context) => ({
      activation: createPress({
        disabled: () => context.props().disabled === true,
        onPress: (key) => {
          context.props().onPress?.(key);
        }
      })
    }),
    api: (context, state) => ({
      /** Presses it, as Enter does. False when it's disabled or has no `onPress`. */
      press: () => context.props().onPress ? state.activation.press(null) : false
    }),
    agent: (root) => ({
      state: { disabled: root.props.disabled === true, label: root.props.label ?? "" },
      items: [],
      actions: {
        press: () => {
          if (root.props.disabled === true) {
            return "it is disabled";
          }
          return root.api.press() ? "" : "it has no onPress";
        }
      }
    }),
    slots: (slot, Root) => {
      const live = slot("content", {
        focusable: true,
        keys: (key, part) => part.state.activation.keys(key),
        mouse: (key, part) => part.state.activation.mouse(key),
        draw: (part) => drawButton(part)
      });
      const off = slot("content", { draw: (part) => drawButton(part) });
      function drawButton(part) {
        const theme = part.theme;
        const { buttonStart, buttonEnd } = part.glyphs;
        const pad = " ".repeat(part.spacing.padding);
        const label = truncate(part.props.label ?? "", Math.max(0, part.rect.columns - widthOf(buttonStart) - widthOf(buttonEnd) - part.spacing.padding * 2));
        const base = part.props.disabled === true ? theme.disabled : part.focused ? mergeStyles(theme.primary, theme.highlight) : theme.primary;
        const style = part.props.style ? instanceStyle(base, part.props.style) : base;
        text(
          part.frame,
          part.rect.x,
          part.rect.y,
          // On a surface the fill says it's a button: the brackets leave their room empty.
          (part.raised ? " ".repeat(widthOf(buttonStart)) : buttonStart) + pad + label + pad + (part.raised ? " ".repeat(widthOf(buttonEnd)) : buttonEnd),
          style,
          part.rect
        );
      }
      return { Root, Content: skippable(live, off) };
    }
  });
}
var buttonInstance;
function buttonComponent() {
  return buttonInstance ??= createButton();
}
var Button = {
  Root(...args) {
    return buttonComponent().Root(...args);
  },
  Content(...args) {
    return buttonComponent().Content(...args);
  }
};

// package/dist/components/radio-group.js
var NONE3 = {};
var NO_ITEMS4 = [];
function createRadioGroup() {
  return definePrimitive({
    name: "radio-group",
    state: (context) => ({
      value: controllable(context, "value", (props) => props.value, context.props().defaultValue ?? "", (props, value, details) => props.onValueChange?.(value, details)),
      highlighted: controllable(context, "highlighted", (props) => props.highlighted, context.props().defaultHighlighted ?? context.props().defaultValue ?? "", (props, value, details) => props.onHighlight?.(value, details)),
      /** The first row in view. */
      offset: 0
    }),
    api: (context, state) => {
      const navigation = createNavigationState({
        orientation: "both",
        loop: () => context.props().loop ?? true
      });
      const typeahead = createTypeaheadState();
      function items() {
        return context.props().items ?? NO_ITEMS4;
      }
      function values() {
        return items().map((item) => item.value);
      }
      function labelOf2(value) {
        const item = items().find((candidate) => candidate.value === value);
        return item ? item.label || item.value : value;
      }
      function current() {
        return state.highlighted.get() || state.value.get() || items()[0]?.value || "";
      }
      function choose(value, key) {
        if (context.props().disabled === true) {
          return false;
        }
        const reason = key ? "item-press" : "imperative";
        state.highlighted.set(value, reason, key);
        return state.value.set(value, reason, key);
      }
      function moveTo(value, key) {
        if (!state.highlighted.set(value, "list-navigation", key)) {
          return;
        }
        state.value.set(value, "list-navigation", key);
      }
      function navigate(key) {
        if (context.props().disabled === true) {
          return false;
        }
        if (key.ctrl && (key.name === "left" || key.name === "right")) {
          return false;
        }
        const all = items();
        const at = current();
        const index = navigationMoveIndex(navigation, all.length, all.findIndex((item) => item.value === at), key);
        if (index !== null) {
          const moved = all[index]?.value;
          if (moved !== void 0) {
            moveTo(moved, key);
            return true;
          }
        }
        if (context.props().typeahead !== false) {
          const found = typeaheadFind(typeahead, values(), labelOf2, at, key);
          if (found !== null) {
            moveTo(found, key);
            return true;
          }
        }
        const plain = !key.ctrl && !key.alt && !key.shift;
        const space = context.props().spaceSelects !== false && key.name === "char" && key.text === " " && plain;
        if ((space || key.name === "enter" && plain) && key.alone && at) {
          choose(at, key);
          return true;
        }
        return false;
      }
      return {
        items,
        values,
        current,
        /** Chooses an item. */
        select: (value, key = null) => choose(value, key),
        /** Moves the highlight to an item. */
        highlight: (value) => state.highlighted.set(value, "imperative", null),
        /** What a key does in the group, as `Content` does with it. True when it did something. */
        navigate
      };
    },
    agent: (root) => ({
      state: {
        value: root.state.value.get(),
        highlighted: root.api.current(),
        disabled: root.props.disabled === true
      },
      items: root.api.items(),
      actions: {
        select: (args) => {
          const value = args[0] ?? "";
          if (root.props.disabled === true) {
            return "it is disabled";
          }
          if (!root.api.values().includes(value)) {
            return `no item "${value}"`;
          }
          root.api.select(value);
          return "";
        },
        highlight: (args) => {
          const value = args[0] ?? "";
          if (!root.api.values().includes(value)) {
            return `no item "${value}"`;
          }
          root.api.highlight(value);
          return "";
        }
      }
    }),
    slots: (slot, Root) => {
      const Item = slot("item", {
        style: (item) => {
          const theme = item.theme;
          const chosen = item.state.value.get() === item.value ? theme.selected : NONE3;
          if (item.props.disabled === true) {
            return mergeStyles(chosen, theme.disabled);
          }
          return item.api.current() === item.value && item.focusWithin ? focusStyle(chosen, theme.highlight) : chosen;
        },
        press: (item, key) => {
          item.api.select(item.value, key);
        },
        draw: (item) => {
          const theme = item.theme;
          const { x, y, columns } = item.rect;
          const on = item.state.value.get() === item.value;
          const role = item.props.disabled === true ? theme.disabled : on ? theme.primary : theme.muted;
          const markRole = item.api.current() === item.value && item.focusWithin ? focusStyle(role, theme.highlight) : role;
          const mark = text(item.frame, x, y, (on ? item.glyphs.radioOn : item.glyphs.radioOff) + " ".repeat(item.spacing.gap), item.props.style ? instanceStyle(markRole, item.props.style) : markRole, item.rect);
          text(item.frame, mark, y, truncate(item.label, Math.max(0, x + columns - mark)), item.style, item.rect);
        }
      });
      const live = slot("content", {
        focusable: true,
        keys: (key, part) => part.api.navigate(key),
        mouse: (key, part) => {
          const mouse = key.mouse;
          if (mouse?.action !== "press" || mouse.button !== "left" || part.props.disabled === true || part.drew.indexOf("item") >= 0) {
            return false;
          }
          const item = part.api.items()[part.state.offset + mouse.y - part.rect.y];
          if (!item) {
            return false;
          }
          part.api.select(item.value, key);
          return true;
        },
        draw: (part) => drawRadioGroup(part)
      });
      const off = slot("content", { draw: (part) => drawRadioGroup(part) });
      function drawRadioGroup(part) {
        const items = part.api.items();
        const at = part.api.current();
        const index = Math.max(0, items.findIndex((item) => item.value === at));
        const { x, y, columns, rows } = part.rect;
        const offset = scrollIntoView(part.state.offset, index, rows, items.length);
        part.state.offset = offset;
        for (let row = 0; row < rows && offset + row < items.length; row++) {
          Item(part, { x, y: y + row, columns, rows: 1 }, null, items[offset + row]);
        }
      }
      return { Root, Content: skippable(live, off), Item };
    }
  });
}
var radioGroupInstance;
function radioGroupComponent() {
  return radioGroupInstance ??= createRadioGroup();
}
var RadioGroup = {
  Root(...args) {
    return radioGroupComponent().Root(...args);
  },
  Content(...args) {
    return radioGroupComponent().Content(...args);
  },
  Item(...args) {
    return radioGroupComponent().Item(...args);
  }
};

// package/dist/components/select.js
var NONE4 = {};
var NO_ITEMS5 = [];
function itemsOf(props) {
  return props.items ?? NO_ITEMS5;
}
function positionOf(items, value) {
  for (let index = 0; index < items.length; index++) {
    if (items[index]?.value === value) {
      return index;
    }
  }
  return -1;
}
function firstOf(items) {
  for (let index = 0; index < items.length; index++) {
    const item = items[index];
    if (item) {
      return item.value;
    }
  }
  return "";
}
function indexOf(state, items, value, frame) {
  if (state.frame !== frame || state.items !== items) {
    state.frame = frame;
    state.items = items;
    state.places.clear();
  }
  const known = state.places.get(value);
  if (known !== void 0) {
    return known;
  }
  const at = positionOf(items, value);
  state.places.set(value, at);
  return at;
}
function isValid(state, items, value, frame) {
  return indexOf(state, items, value, frame) >= 0;
}
function labelOf(state, items, value, frame) {
  const at = indexOf(state, items, value, frame);
  const item = at < 0 ? void 0 : items[at];
  return item ? item.label || item.value : "";
}
function currentOf(state, props, frame) {
  const items = itemsOf(props);
  const highlighted = state.highlighted.get();
  if (isValid(state, items, highlighted, frame)) {
    return highlighted;
  }
  const chosen = state.value.get();
  if (isValid(state, items, chosen, frame)) {
    return chosen;
  }
  return firstOf(items);
}
function currentNow(state, items) {
  const highlighted = state.highlighted.get();
  if (positionOf(items, highlighted) >= 0) {
    return highlighted;
  }
  const chosen = state.value.get();
  if (positionOf(items, chosen) >= 0) {
    return chosen;
  }
  return firstOf(items);
}
function createSelect() {
  return definePrimitive({
    name: "select",
    raised: true,
    state: (context) => ({
      value: controllable(context, "value", (props) => props.value, context.props().defaultValue ?? "", (props, value, details) => props.onValueChange?.(value, details)),
      open: controllable(context, "open", (props) => props.open, context.props().defaultOpen ?? false, (props, open, details) => props.onOpenChange?.(open, details)),
      highlighted: controllable(context, "highlighted", (props) => props.highlighted, context.props().defaultHighlighted ?? context.props().defaultValue ?? "", (props, value, details) => props.onHighlight?.(value, details)),
      /** The first row in view while the list is open. */
      offset: 0,
      frame: -1,
      items: void 0,
      places: /* @__PURE__ */ new Map()
    }),
    api: (context, state) => {
      let navigating = NO_ITEMS5;
      const isMissing = (position) => !navigating[position];
      const navigation = createNavigationState({
        loop: () => context.props().loop ?? true
      });
      const typeahead = createTypeaheadState();
      function items() {
        return itemsOf(context.props());
      }
      function current() {
        return currentNow(state, items());
      }
      function value() {
        const chosen = state.value.get();
        return positionOf(items(), chosen) >= 0 ? chosen : "";
      }
      function drawnValue() {
        const chosen = state.value.get();
        return isValid(state, items(), chosen, context.generation()) ? chosen : "";
      }
      function drawnCurrent() {
        return currentOf(state, context.props(), context.generation());
      }
      function openList(key = null) {
        if (context.props().disabled === true) {
          return false;
        }
        return state.open.set(true, key ? "item-press" : "imperative", key);
      }
      function closeList(reason, key = null) {
        return state.open.set(false, reason, key);
      }
      function select(next, key = null) {
        if (context.props().disabled === true) {
          return false;
        }
        const reason = key ? "item-press" : "imperative";
        state.highlighted.set(next, reason, key);
        state.value.set(next, reason, key);
        if (state.open.get()) {
          state.open.set(false, reason, key);
        }
        return true;
      }
      function navigate(key) {
        if (context.props().disabled === true) {
          return false;
        }
        const plain = !key.ctrl && !key.alt && !key.shift;
        if (!state.open.get()) {
          const space2 = context.props().spaceSelects !== false && key.name === "char" && key.text === " ";
          const opens = key.alone && plain && (key.name === "enter" || key.name === "down" || space2);
          return opens ? openList(key) : false;
        }
        const all = items();
        const at = current();
        const from = positionOf(all, at);
        navigating = all;
        const index = navigationMoveIndex(navigation, all.length, from, key, isMissing);
        navigating = NO_ITEMS5;
        const moved = index === null ? null : all[index]?.value ?? null;
        if (moved !== null) {
          state.highlighted.set(moved, "list-navigation", key);
          return true;
        }
        if (context.props().typeahead !== false) {
          const found = typeaheadFindIndex(typeahead, all.length, (position) => {
            const item = all[position];
            return item ? item.label || item.value : "";
          }, from, key);
          if (found !== null) {
            const next = all[found]?.value;
            if (next !== void 0) {
              state.highlighted.set(next, "list-navigation", key);
              return true;
            }
          }
        }
        if (key.name === "escape") {
          return closeList("escape-key", key);
        }
        const space = context.props().spaceSelects !== false && key.name === "char" && key.text === " ";
        if ((key.name === "enter" || space) && key.alone && plain && at) {
          return select(at, key);
        }
        return false;
      }
      return {
        items,
        /** The chosen value, or "" when there is none. */
        value,
        /** The item the keys are on. */
        current,
        /** The chosen value and the current item as the frame drew them, one lookup a frame. */
        drawnValue,
        drawnCurrent,
        /** Opens the list. */
        open: (key = null) => openList(key),
        /** Closes the list. */
        close: (key = null) => closeList(key ? "item-press" : "imperative", key),
        /** Chooses an item and closes the list. */
        select,
        /** Moves the highlight to an item. */
        highlight: (next) => state.highlighted.set(next, "imperative", null),
        /** What a key does to the select, as `Content` does with it. True when it did something. */
        navigate
      };
    },
    agent: (root) => ({
      state: {
        value: root.api.value(),
        open: root.state.open.get(),
        highlighted: root.api.current(),
        disabled: root.props.disabled === true
      },
      items: root.api.items(),
      actions: {
        open: () => {
          if (root.props.disabled === true) {
            return "it is disabled";
          }
          root.api.open();
          return "";
        },
        close: () => {
          root.api.close();
          return "";
        },
        select: (args) => {
          const value = args[0] ?? "";
          if (root.props.disabled === true) {
            return "it is disabled";
          }
          if (positionOf(root.api.items(), value) < 0) {
            return `no item "${value}"`;
          }
          root.api.select(value);
          return "";
        },
        highlight: (args) => {
          const value = args[0] ?? "";
          if (positionOf(root.api.items(), value) < 0) {
            return `no item "${value}"`;
          }
          root.api.highlight(value);
          return "";
        }
      }
    }),
    slots: (slot, Root) => {
      const Item = slot("item", {
        style: (item) => {
          const theme = item.theme;
          const chosen = item.api.drawnValue() === item.value ? theme.selected : NONE4;
          if (item.props.disabled === true) {
            return mergeStyles(chosen, theme.disabled);
          }
          return item.api.drawnCurrent() === item.value && item.focusWithin ? focusStyle(chosen, theme.highlight) : chosen;
        },
        press: (item, key) => {
          if (item.props.disabled !== true) {
            item.api.select(item.value, key);
          }
        },
        draw: (item) => {
          const { selected } = item.glyphs;
          const mark = item.api.drawnValue() === item.value ? selected : " ".repeat(widthOf(selected));
          const { columns } = item.rect;
          const row = truncate(mark + " ".repeat(item.spacing.gap) + item.label, columns);
          const line = item.raised ? row.padEnd(row.length + columns - widthOf(row)) : row;
          text(item.frame, item.rect.x, item.rect.y, line, item.style, item.rect);
        }
      });
      const live = slot("content", {
        focusable: true,
        keys: (key, part) => part.api.navigate(key),
        mouse: (key, part) => {
          const mouse = key.mouse;
          if (mouse?.action !== "press" || mouse.button !== "left") {
            return false;
          }
          if (mouse.y === part.rect.y) {
            if (part.state.open.get()) {
              part.api.close(key);
            } else {
              part.api.open(key);
            }
            return true;
          }
          if (!part.state.open.get() || part.drew.indexOf("item") >= 0) {
            return false;
          }
          const items = itemsOf(part.props);
          const item = items[part.state.offset + mouse.y - part.rect.y - 1];
          if (!item) {
            return false;
          }
          part.api.select(item.value, key);
          return true;
        },
        draw: (part) => drawSelect(part)
      });
      const off = slot("content", { draw: (part) => drawSelect(part) });
      function drawSelect(part) {
        const theme = part.theme;
        const disabled = part.props.disabled === true;
        const items = itemsOf(part.props);
        const frame = part.frame.generation;
        const chosen = part.api.drawnValue();
        const open = !disabled && part.state.open.get();
        const shown = chosen ? labelOf(part.state, items, chosen, frame) : part.props.placeholder ?? "";
        const label = part.props.label ? `${part.props.label}: ` : "";
        const columns = Math.max(0, part.rect.columns);
        const arrow = open ? part.glyphs.selectOpen : part.glyphs.selectClosed;
        const gap = " ".repeat(part.spacing.gap);
        const room = Math.max(0, columns - part.spacing.gap - widthOf(arrow));
        const field = truncate(label + shown, room) + gap + arrow;
        const line = part.raised ? field.padEnd(field.length + columns - widthOf(field)) : field;
        const base = disabled ? theme.disabled : part.focused ? focusStyle(chosen ? theme.selected : theme.muted, theme.highlight) : chosen ? theme.selected : theme.muted;
        const style = part.props.style ? instanceStyle(base, part.props.style) : base;
        text(part.frame, part.rect.x, part.rect.y, line, style, part.rect);
        if (!open) {
          return;
        }
        const rows = Math.max(0, part.rect.rows - 1);
        const at = part.api.drawnCurrent();
        const index = Math.max(0, indexOf(part.state, items, at, frame));
        const offset = scrollIntoView(part.state.offset, index, rows, items.length);
        part.state.offset = offset;
        for (let row = 0; row < rows && offset + row < items.length; row++) {
          const item = items[offset + row];
          if (!item) {
            continue;
          }
          Item(part, { x: part.rect.x, y: part.rect.y + 1 + row, columns, rows: 1 }, null, item);
        }
      }
      return { Root, Content: skippable(live, off), Item };
    }
  });
}
var selectInstance;
function selectComponent() {
  return selectInstance ??= createSelect();
}
var Select = {
  Root(...args) {
    return selectComponent().Root(...args);
  },
  Content(...args) {
    return selectComponent().Content(...args);
  },
  Item(...args) {
    return selectComponent().Item(...args);
  }
};

// package/dist/components/slider.js
var NONE5 = {};
function bounds(props) {
  const min = Number.isFinite(props.min) ? props.min : 0;
  const high = Number.isFinite(props.max) ? props.max : 100;
  const max = high > min ? high : min + 1;
  const step = typeof props.step === "number" && props.step > 0 ? props.step : 1;
  return { min, max, step };
}
function clamp5(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
function createSlider() {
  return definePrimitive({
    name: "slider",
    state: (context) => ({
      value: controllable(context, "value", (props) => props.value, context.props().defaultValue ?? bounds(context.props()).min, (props, value, details) => props.onValueChange?.(value, details))
    }),
    api: (context, state) => {
      function setValue(value, reason, key) {
        if (context.props().disabled === true || !Number.isFinite(value)) {
          return false;
        }
        const { min, max, step } = bounds(context.props());
        return state.value.set(snapToStep(value, min, max, step), reason, key);
      }
      function navigate(key) {
        if (context.props().disabled === true || key.ctrl || key.alt) {
          return false;
        }
        const { min, max, step } = bounds(context.props());
        const current = clamp5(state.value.get(), min, max);
        const page = step * 10;
        let next = current;
        if (key.name === "left" || key.name === "down") {
          next = current - step;
        } else if (key.name === "right" || key.name === "up") {
          next = current + step;
        } else if (key.name === "home") {
          next = min;
        } else if (key.name === "end") {
          next = max;
        } else if (key.name === "pageup") {
          next = current - page;
        } else if (key.name === "pagedown") {
          next = current + page;
        } else {
          return false;
        }
        const value = snapToStep(next, min, max, step);
        if (value !== current) {
          setValue(value, "list-navigation", key);
        }
        return true;
      }
      return {
        /** The value now. */
        value: () => state.value.get(),
        /** Sets the value, moved to the nearest step and kept in the range. */
        setValue: (value, key = null) => setValue(value, key ? "item-press" : "imperative", key),
        /** Moves by `amount` steps. */
        stepBy: (amount) => setValue(state.value.get() + amount * bounds(context.props()).step, "imperative", null),
        /** What a key does to the slider, as `Content` does with it. True when it did something. */
        navigate
      };
    },
    agent: (root) => ({
      state: {
        value: root.state.value.get(),
        min: bounds(root.props).min,
        max: bounds(root.props).max,
        disabled: root.props.disabled === true
      },
      items: [],
      actions: {
        setValue: (args) => {
          const value = Number(args[0] ?? "");
          if (!Number.isFinite(value)) {
            return `not a number "${args[0] ?? ""}"`;
          }
          if (root.props.disabled === true) {
            return "it is disabled";
          }
          root.api.setValue(value);
          return "";
        },
        stepBy: (args) => {
          const amount = Number(args[0] ?? "1");
          if (!Number.isFinite(amount)) {
            return `not a number "${args[0] ?? ""}"`;
          }
          if (root.props.disabled === true) {
            return "it is disabled";
          }
          root.api.stepBy(amount);
          return "";
        }
      }
    }),
    slots: (slot, Root) => {
      const Track = slot("track", {
        // The knob's style, and the one a body draws with: the highlight is on it with the focus.
        style: (track) => {
          const theme = track.theme;
          if (track.props.disabled === true) {
            return theme.disabled;
          }
          return track.focusWithin ? mergeStyles(theme.primary, theme.highlight) : theme.primary;
        },
        mouse: (key, track) => {
          const mouse = key.mouse;
          const drags = mouse?.action === "press" || mouse?.action === "drag";
          const { columns } = track.rect;
          if (!drags || mouse.button !== "left" || track.props.disabled === true || columns <= 0) {
            return false;
          }
          const { min, max, step } = bounds(track.props);
          track.state.value.set(valueAtCellValue(mouse.x, mouse.y, track.rect, min, max, step), "item-press", key);
          return true;
        },
        draw: (track) => {
          const theme = track.theme;
          const styleOf = (role) => track.props.style ? instanceStyle(role, track.props.style) : role;
          const disabled = track.props.disabled === true;
          const { min, max } = bounds(track.props);
          const { x, y, columns: width } = track.rect;
          if (width <= 0) {
            return;
          }
          const knob = Math.min(width - 1, Math.max(0, cellOfValue(track.state.value.get(), min, max, width)));
          const filledStyle = styleOf(disabled ? theme.disabled : theme.primary);
          let at = x;
          if (knob > 0) {
            at = text(track.frame, at, y, track.glyphs.sliderFilled.repeat(knob), filledStyle, track.rect);
          }
          at = text(track.frame, at, y, track.glyphs.sliderKnob, track.style, track.rect);
          text(track.frame, at, y, track.glyphs.sliderEmpty.repeat(Math.max(0, width - knob - 1)), styleOf(disabled ? theme.disabled : theme.muted), track.rect);
        }
      });
      const live = slot("content", {
        focusable: true,
        keys: (key, part) => part.api.navigate(key),
        mouse: (key, part) => {
          const mouse = key.mouse;
          const drags = mouse?.action === "press" || mouse?.action === "drag";
          if (!drags || mouse.button !== "left" || part.props.disabled === true || part.drew.indexOf("track") >= 0) {
            return false;
          }
          const { columns } = part.rect;
          if (columns <= 0) {
            return false;
          }
          const { min, max, step } = bounds(part.props);
          part.state.value.set(valueAtCellValue(mouse.x, mouse.y, part.rect, min, max, step), "item-press", key);
          return true;
        },
        draw: (part) => drawSlider(part)
      });
      const off = slot("content", { draw: (part) => drawSlider(part) });
      function drawSlider(part) {
        const theme = part.theme;
        const styleOf = (role) => part.props.style ? instanceStyle(role, part.props.style) : role;
        const disabled = part.props.disabled === true;
        const gap = " ".repeat(part.spacing.gap);
        const value = part.state.value.get();
        const shown = part.props.format ? part.props.format(value) : String(value);
        const label = part.props.label ? part.props.label + gap : "";
        const { x, y } = part.rect;
        const columns = Math.max(0, part.rect.columns);
        const labelWidth = Math.min(widthOf(label), columns);
        const valueRoom = Math.max(0, columns - labelWidth);
        let valueText = "";
        let valueWidth = 0;
        if (part.props.showValue !== false) {
          const shownWidth = widthOf(shown);
          const wholeWidth = gap.length + shownWidth;
          if (wholeWidth <= valueRoom) {
            valueText = gap + shown;
            valueWidth = wholeWidth;
          } else {
            valueText = truncate(shown, valueRoom);
            valueWidth = widthOf(valueText);
          }
        }
        text(part.frame, x, y, label, styleOf(disabled ? theme.disabled : theme.muted), part.rect);
        if (part.rect.rows > 0) {
          Track(part, { x: x + labelWidth, y, columns: columns - labelWidth - valueWidth, rows: 1 });
        }
        const valueStyle = styleOf(disabled ? theme.disabled : part.focused ? mergeStyles(NONE5, theme.highlight) : NONE5);
        text(part.frame, x + columns - valueWidth, y, valueText, valueStyle, part.rect);
      }
      return { Root, Content: skippable(live, off), Track };
    }
  });
}
var sliderInstance;
function sliderComponent() {
  return sliderInstance ??= createSlider();
}
var Slider = {
  Root(...args) {
    return sliderComponent().Root(...args);
  },
  Content(...args) {
    return sliderComponent().Content(...args);
  },
  Track(...args) {
    return sliderComponent().Track(...args);
  }
};

// package/dist/components/switch.js
function createSwitch() {
  return definePrimitive({
    name: "switch",
    state: (context) => {
      const checked = controllable(context, "checked", (props) => props.checked, context.props().defaultChecked ?? false, (props, value, details) => props.onCheckedChange?.(value, details));
      return {
        checked,
        activation: createPress({
          disabled: () => context.props().disabled === true,
          onPress: (key) => checked.set(!checked.get(), key ? "item-press" : "imperative", key)
        })
      };
    },
    api: (context, state) => {
      const set = (checked) => context.props().disabled === true ? false : state.checked.set(checked, "imperative", null);
      return {
        /** Whether it is on. */
        checked: () => state.checked.get(),
        /** Turns it on or off. False when it is disabled or the change was canceled. */
        setChecked: set,
        /** Turns it on when it is off, and off when it is on. */
        toggle: () => set(!state.checked.get())
      };
    },
    agent: (root) => ({
      state: { checked: root.state.checked.get(), disabled: root.props.disabled === true },
      items: [],
      actions: {
        toggle: () => {
          if (root.props.disabled === true) {
            return "it is disabled";
          }
          root.api.toggle();
          return "";
        },
        setChecked: (args) => {
          const value = args[0] ?? "";
          if (root.props.disabled === true) {
            return "it is disabled";
          }
          if (value !== "true" && value !== "false") {
            return 'expected "true" or "false"';
          }
          root.api.setChecked(value === "true");
          return "";
        }
      }
    }),
    slots: (slot, Root) => {
      const live = slot("content", {
        focusable: true,
        keys: (key, part) => part.state.activation.keys(key),
        mouse: (key, part) => part.state.activation.mouse(key),
        draw: (part) => drawSwitch(part)
      });
      const off = slot("content", { draw: (part) => drawSwitch(part) });
      function drawSwitch(part) {
        const theme = part.theme;
        const on = part.state.checked.get();
        const role = on ? theme.primary : theme.muted;
        const base = part.props.disabled === true ? theme.disabled : part.focused ? focusStyle(role, theme.highlight) : role;
        const style = part.props.style ? instanceStyle(base, part.props.style) : base;
        const mark = on ? part.glyphs.switchOn : part.glyphs.switchOff;
        const label = part.props.label ? " ".repeat(part.spacing.gap) + part.props.label : "";
        text(part.frame, part.rect.x, part.rect.y, truncate(mark + label, part.rect.columns), style, part.rect);
      }
      return { Root, Content: skippable(live, off) };
    }
  });
}
var switchInstance;
function switchComponent() {
  return switchInstance ??= createSwitch();
}
var Switch = {
  Root(...args) {
    return switchComponent().Root(...args);
  },
  Content(...args) {
    return switchComponent().Content(...args);
  }
};
export {
  Button,
  CheckboxGroup,
  Dialog,
  Form,
  Hit,
  Input,
  Listbox,
  RadioGroup,
  ScrollArea,
  Select,
  Slider,
  Switch,
  Table,
  Tabs,
  Textarea,
  Tree,
  align,
  anchoredOffset,
  asciiGlyphs,
  bindTerminal,
  capturePointer,
  cellOfValue,
  center,
  classic,
  classicGlyphs,
  classicTheme,
  clear,
  clusterAt,
  clusterEnd,
  clusterWidth,
  codePointWidth,
  colorDepthOf,
  controllable,
  createCamera,
  createCanvas,
  createCells,
  createChart,
  createCollection,
  createDismiss,
  createDrag,
  createFilter,
  createFixedStep,
  createFocusTrap,
  createGridNavigation,
  createImage,
  createInputHistory,
  createKeyReader,
  createKeymap,
  createList,
  createListNavigation,
  createListViewState,
  createMarkdown,
  createMultilineEditing,
  createPopup,
  createPress,
  createRange,
  createRenderer,
  createResize,
  createScroll,
  createSelection,
  createSpring,
  createSprite,
  createStyles,
  createTestApp,
  createTextEditing,
  createTilemap,
  createTransition,
  createTreeCollection,
  createTypeahead,
  createTypeaheadState,
  defaultGlyphs,
  defaultSpacing,
  defaultTheme,
  definePrimitive,
  drawBox,
  drawCanvas,
  drawHelp,
  drawImage,
  drawLines,
  drawMatches,
  drawMeter,
  drawShader,
  drawSparkline,
  drawSprite,
  drawTilemap,
  easeIn,
  easeInOut,
  easeOut,
  fill,
  findMatch,
  flattenTree,
  fractionOfValue,
  freeImage,
  inset,
  installPointerCapture,
  isPictographic,
  lerp,
  linear,
  listCurrent,
  listHighlight,
  listKeys,
  listResolved,
  listSettle,
  listWheel,
  matchesShortcut,
  mergeGlyphs,
  mergeSpacing,
  mergeStyles,
  mergeThemes,
  moveBody,
  overlaps,
  paint,
  positionRect,
  releasePointer,
  rgb,
  rowText,
  runApp,
  scrollByKey,
  scrollIntoView,
  setCell,
  setCluster,
  snapToStep,
  split,
  stepValue,
  surfaceFor,
  surfaceOf,
  text,
  textIndexAt,
  textRowOf,
  touches,
  treeFromPaths,
  truncate,
  unicodeVersion,
  updateImage,
  valueAtCellValue,
  wheelOffset,
  widthOf,
  wrap,
  wrapTextRows,
  write
};
