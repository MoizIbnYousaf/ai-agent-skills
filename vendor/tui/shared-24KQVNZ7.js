// tui 0.5.3, Copyright Vercel, Inc. Apache-2.0: see LICENSE in this folder. Built by scripts/vendor-tui.js; do not edit.
import {
  CLUSTER,
  backgroundFrom,
  beginDraw,
  breaksBetweenCodes,
  cellText,
  clear,
  clusterAt,
  clusterBoundary,
  clusterEnd,
  clusterWidth,
  controllable,
  createCells,
  createFrame,
  defaultGlyphs,
  defaultSpacing,
  defaultTheme,
  definePrimitive,
  endDraw,
  focusStyle,
  insertPrefixEnd,
  instanceStyle,
  isBreakingSpaceCode,
  mergeGlyphs,
  mergeSpacing,
  mergeStyles,
  prefixEnd,
  resting,
  rowText,
  surfaceFor,
  takeControlledChange,
  text,
  truncate,
  wholeLimit,
  widthOf
} from "./shared-A2ZG3HG5.js";

// package/dist/terminal/keys.js
var ESC = "\x1B";
var SS3 = "O";
var PASTE_START = "\x1B[200~";
var PASTE_END = "\x1B[201~";
var REPLY_OSC = "\x1B]";
var REPLY_APC = "\x1B_";
var tildeKeys = {
  "1": "home",
  "2": "insert",
  "3": "delete",
  "4": "end",
  "5": "pageup",
  "6": "pagedown",
  "7": "home",
  "8": "end",
  "11": "f1",
  "12": "f2",
  "13": "f3",
  "14": "f4",
  "15": "f5",
  "17": "f6",
  "18": "f7",
  "19": "f8",
  "20": "f9",
  "21": "f10",
  "23": "f11",
  "24": "f12"
};
var letterKeys = {
  A: "up",
  B: "down",
  C: "right",
  D: "left",
  H: "home",
  F: "end",
  P: "f1",
  Q: "f2",
  R: "f3",
  S: "f4"
};
function baseOf(name, text2) {
  if (name !== "char") {
    return name;
  }
  return text2 === " " ? "space" : text2.toLowerCase();
}
function key(name, text2 = "", modifiers = 0, event = "press", base = baseOf(name, text2)) {
  const bits = Math.max(0, modifiers - 1);
  return {
    name,
    text: text2,
    base,
    event,
    ctrl: (bits & 4) !== 0,
    alt: (bits & 2) !== 0,
    shift: (bits & 1) !== 0,
    newline: void 0,
    mouse: void 0,
    alone: false
  };
}
function newlineKey(modifiers, from, event = "press") {
  const item = key("newline", "", modifiers, event);
  item.newline = from;
  return item;
}
function controlKey(code, alt) {
  const modifiers = alt ? 3 : 1;
  if (code === 13) {
    return alt ? newlineKey(modifiers, "cr") : key("enter");
  }
  if (code === 10) {
    return newlineKey(modifiers, "lf");
  }
  if (code === 9) {
    return key("tab", "", modifiers);
  }
  if (code === 127) {
    return key("backspace", "", modifiers);
  }
  if (code === 0) {
    return key("char", " ", alt ? 7 : 5);
  }
  return key("char", String.fromCharCode(code + 96), alt ? 7 : 5);
}
function fromCodePoint(code, modifiers, event = "press", typed2 = "") {
  if (code === 13) {
    return modifiers > 1 ? newlineKey(modifiers, "cr", event) : key("enter", "", 1, event);
  }
  if (code === 9) {
    return key("tab", "", modifiers, event);
  }
  if (code === 27) {
    return key("escape", "", modifiers, event);
  }
  if (code === 127 || code === 8) {
    return key("backspace", "", modifiers, event);
  }
  const plain = String.fromCodePoint(code);
  return key("char", typed2 || plain, modifiers, event, baseOf("char", plain));
}
var PRIVATE_START = 57344;
var PRIVATE_END = 63743;
var modifierKeys = {
  57441: "shift",
  57442: "ctrl",
  57443: "alt",
  57447: "shift",
  57448: "ctrl",
  57449: "alt"
};
var KEYPAD_TEXT = "0123456789./*-+";
var keypadKeys = {
  57414: "enter",
  57417: "left",
  57418: "right",
  57419: "up",
  57420: "down",
  57421: "pageup",
  57422: "pagedown",
  57423: "home",
  57424: "end",
  57425: "insert",
  57426: "delete"
};
function eventOf(field) {
  const event = field.split(":")[1];
  return event === "2" ? "repeat" : event === "3" ? "release" : "press";
}
function codeKey(parts, modifiers, event) {
  const code = parseInt((parts[0] ?? "").split(":")[0] ?? "", 10) || 0;
  const modifier = modifierKeys[code];
  if (modifier) {
    return key(modifier, "", modifiers, event);
  }
  if (modifiers - 1 & 56) {
    return null;
  }
  if (code >= 57399 && code < 57399 + KEYPAD_TEXT.length) {
    return key("char", KEYPAD_TEXT[code - 57399] ?? "", modifiers, event);
  }
  const keypad = keypadKeys[code];
  if (keypad) {
    return key(keypad, "", modifiers, event);
  }
  if (code >= PRIVATE_START && code <= PRIVATE_END || code > 1114111) {
    return null;
  }
  const typed2 = parts[2];
  let text2 = "";
  if (typed2) {
    for (const unit of typed2.split(":")) {
      const point = parseInt(unit, 10);
      if (point > 31 && point <= 1114111 && (point < PRIVATE_START || point > PRIVATE_END)) {
        text2 += String.fromCodePoint(point);
      }
    }
  }
  return fromCodePoint(code, modifiers, event, text2);
}
var BUTTONS = ["left", "middle", "right", "none"];
var SCROLLS = ["scroll-up", "scroll-down", "scroll-left", "scroll-right"];
function mouseKey(params, final) {
  const parts = params.slice(1).split(";");
  const code = parseInt(parts[0] ?? "", 10);
  const x = parseInt(parts[1] ?? "", 10);
  const y = parseInt(parts[2] ?? "", 10);
  if (!(code >= 0 && code < 128 && x >= 1 && y >= 1) || final !== "M" && final !== "m") {
    return null;
  }
  const item = key("mouse", "", 1 + (code >> 2 & 7));
  const button = BUTTONS[code & 3] ?? "none";
  let action = final === "m" ? "release" : "press";
  if (code & 64) {
    action = SCROLLS[code & 3] ?? "scroll-up";
  } else if (code & 32) {
    action = button === "none" ? "move" : "drag";
  }
  item.mouse = { action, button: code & 64 ? "none" : button, x: x - 1, y: y - 1 };
  return item;
}
function csiKey(params, final) {
  if (params.startsWith("<")) {
    return mouseKey(params, final);
  }
  if (params === "" && (final === "I" || final === "O")) {
    return key(final === "I" ? "focus" : "blur");
  }
  if (params.startsWith("?")) {
    return null;
  }
  if (final === "t") {
    const report = params.split(";");
    if (report.length === 3 && /^[0-9]+$/.test(report[0] ?? "") && /^[0-9]+$/.test(report[1] ?? "") && /^[0-9]+$/.test(report[2] ?? "")) {
      return key("reply", `[${params}t`);
    }
    return null;
  }
  const parts = params.split(";");
  const modifiers = parseInt(parts[1] ?? "1", 10) || 1;
  const event = eventOf(parts[1] ?? "");
  if (final === "~") {
    if (parts[0] === "27" && parts.length >= 3) {
      const code = parseInt(parts[2] ?? "", 10) || 0;
      if (code <= 0 || code > 1114111 || code >= 55296 && code <= 57343 || code >= PRIVATE_START && code <= PRIVATE_END) {
        return null;
      }
      return fromCodePoint(code, modifiers, event);
    }
    const name2 = tildeKeys[parts[0] ?? ""];
    return name2 ? key(name2, "", modifiers, event) : null;
  }
  if (final === "u") {
    return codeKey(parts, modifiers, event);
  }
  if (final === "Z") {
    return key("tab", "", 2, event);
  }
  const name = letterKeys[final];
  return name ? key(name, "", modifiers, event) : null;
}
function isTyped(item) {
  if (item.event === "release") {
    return false;
  }
  const name = item.name;
  return name !== "reply" && name !== "focus" && name !== "blur" && name !== "shift" && name !== "ctrl" && name !== "alt" && name !== "mouse";
}
function createKeyReader(options = {}) {
  const escapeDelay = options.escapeDelay ?? 25;
  const sequenceDelay = options.sequenceDelay ?? 250;
  let pasting = false;
  let pasted = "";
  let discarding = "";
  let held = "";
  let heldDelay = 0;
  let heldAlone = false;
  function holdFor(prefix, delay) {
    held = prefix;
    heldDelay = delay;
  }
  function read(input) {
    const keys = [];
    let chunk;
    if (held && !pasting && input.startsWith(ESC) && !held.startsWith(REPLY_OSC) && !held.startsWith(REPLY_APC)) {
      if (held === ESC) {
        chunk = held + input;
      } else if (held === ESC + ESC) {
        const escape = key("escape", "", 3);
        escape.alone = true;
        keys.push(escape);
        chunk = input;
      } else {
        chunk = input;
      }
    } else {
      chunk = held + input;
    }
    held = "";
    heldDelay = 0;
    heldAlone = false;
    let index = 0;
    while (index < chunk.length) {
      if (pasting) {
        const close = chunk.indexOf(PASTE_END, index);
        if (close < 0) {
          const tail = chunk.slice(index);
          let keep = 0;
          for (let size = Math.min(PASTE_END.length - 1, tail.length); size > 0; size--) {
            if (tail.endsWith(PASTE_END.slice(0, size))) {
              keep = size;
              break;
            }
          }
          pasted += tail.slice(0, tail.length - keep);
          if (keep > 0) {
            holdFor(tail.slice(tail.length - keep), 0);
          }
          break;
        }
        keys.push(key("paste", pasted + chunk.slice(index, close)));
        pasting = false;
        pasted = "";
        index = close + PASTE_END.length;
        continue;
      }
      if (discarding) {
        const st = chunk.indexOf("\x1B\\", index);
        const bell = discarding === "osc" ? chunk.indexOf("\x07", index) : -1;
        const close = st < 0 ? bell : bell < 0 ? st : Math.min(st, bell);
        if (close < 0) {
          if (chunk.length > index && chunk.endsWith(ESC)) {
            holdFor(ESC, sequenceDelay);
          }
          break;
        }
        discarding = "";
        index = close + (close === bell ? 1 : 2);
        continue;
      }
      if (chunk.startsWith(PASTE_START, index)) {
        pasting = true;
        index += PASTE_START.length;
        continue;
      }
      if (chunk.startsWith(REPLY_APC, index)) {
        const close = chunk.indexOf("\x1B\\", index);
        if (close < 0) {
          if (chunk.length - index < 4096) {
            holdFor(chunk.slice(index), sequenceDelay);
            break;
          }
          discarding = "apc";
          index += 2;
          continue;
        }
        keys.push(key("reply", chunk.slice(index + 2, close)));
        index = close + 2;
        continue;
      }
      if (chunk.startsWith(REPLY_OSC, index)) {
        const bell = chunk.indexOf("\x07", index);
        const st = chunk.indexOf("\x1B\\", index);
        const close = bell < 0 ? st : st < 0 ? bell : Math.min(bell, st);
        if (close < 0) {
          if (chunk.length - index < 256) {
            holdFor(chunk.slice(index), sequenceDelay);
            break;
          }
          discarding = "osc";
          index += 2;
          continue;
        }
        keys.push(key("reply", chunk.slice(index + 2, close)));
        index = close + (close === bell ? 1 : 2);
        continue;
      }
      const char = chunk[index];
      if (char === ESC) {
        const next = chunk[index + 1];
        const alt = next === ESC;
        const at = alt ? index + 1 : index;
        if (alt) {
          if (chunk.startsWith(PASTE_START, at) || chunk.startsWith(REPLY_OSC, at) || chunk.startsWith(REPLY_APC, at)) {
            keys.push(key("escape"));
            index = at;
            continue;
          }
        }
        const symbol = chunk[at + 1];
        if (symbol === "[" || symbol === "O") {
          let end = at + 2;
          while (end < chunk.length && chunk.charCodeAt(end) >= 48 && chunk.charCodeAt(end) <= 63) {
            end++;
          }
          while (end < chunk.length && chunk.charCodeAt(end) >= 32 && chunk.charCodeAt(end) <= 47) {
            end++;
          }
          if (end >= chunk.length) {
            if (chunk.length - index < 32) {
              holdFor(chunk.slice(index), sequenceDelay);
              break;
            }
            index = end;
            continue;
          }
          const parsed = csiKey(chunk.slice(at + 2, end), chunk[end] ?? "");
          if (parsed) {
            if (alt) {
              parsed.alt = true;
            }
            keys.push(parsed);
            index = end + 1;
            continue;
          }
          const point3 = chunk.codePointAt(end);
          const width = point3 !== void 0 && point3 > 65535 ? 2 : 1;
          if (!alt && point3 !== void 0 && end === at + 2 && point3 >= 32 && point3 !== 127) {
            keys.push(key("char", String.fromCodePoint(point3)));
          }
          index = end + width;
          continue;
        }
        if (symbol === void 0) {
          holdFor(chunk.slice(index), escapeDelay);
          break;
        }
        if (alt) {
          keys.push(key("escape", "", 3));
          index = at + 1;
          continue;
        }
        const code2 = symbol.charCodeAt(0);
        if (code2 < 32 || code2 === 127) {
          keys.push(controlKey(code2, true));
          index = at + 2;
          continue;
        }
        const point2 = chunk.codePointAt(at + 1) ?? code2;
        keys.push(key("char", String.fromCodePoint(point2), 3));
        index = at + 2 + (point2 > 65535 ? 1 : 0);
        continue;
      }
      const code = chunk.charCodeAt(index);
      if (code < 32 || code === 127) {
        keys.push(controlKey(code, false));
        index += 1;
        continue;
      }
      const point = chunk.codePointAt(index) ?? code;
      keys.push(key("char", String.fromCodePoint(point)));
      index += point > 65535 ? 2 : 1;
    }
    let typed2 = 0;
    for (const item of keys) {
      if (isTyped(item)) {
        typed2++;
      }
    }
    if (typed2 + (held === ESC || held === ESC + ESC || held === ESC + SS3 ? 1 : 0) === 1) {
      for (const item of keys) {
        if (isTyped(item) && item.name !== "paste") {
          item.alone = true;
        }
      }
    }
    if (held === ESC || held === ESC + ESC || held === ESC + SS3) {
      heldAlone = typed2 === 0;
    }
    if (held && heldDelay === 0) {
      for (const item of flush()) {
        keys.push(item);
      }
    }
    return keys;
  }
  function flushDelay() {
    if (discarding) {
      return sequenceDelay;
    }
    return held ? heldDelay : 0;
  }
  function flush() {
    if (pasting) {
      return [];
    }
    if (discarding) {
      discarding = "";
      held = "";
      heldDelay = 0;
      heldAlone = false;
      return [];
    }
    if (!held) {
      return [];
    }
    const prefix = held;
    const alone = heldAlone;
    held = "";
    heldDelay = 0;
    heldAlone = false;
    if (prefix === ESC) {
      const escape = key("escape");
      escape.alone = alone;
      return [escape];
    }
    if (prefix === ESC + ESC) {
      const escape = key("escape", "", 3);
      escape.alone = alone;
      return [escape];
    }
    if (prefix === ESC + SS3) {
      const letter = key("char", "O", 4);
      letter.alone = alone;
      return [letter];
    }
    return [];
  }
  return { read, flush, flushDelay };
}
function matchesShortcut(item, shortcut) {
  const parts = shortcut.toLowerCase().split("+");
  const name = parts[parts.length - 1];
  const wants = (modifier) => parts.includes(modifier);
  if (wants("ctrl") !== item.ctrl || wants("alt") !== item.alt || wants("shift") !== item.shift) {
    return false;
  }
  if (item.name !== "char") {
    return item.name === name;
  }
  return item.text === " " ? name === "space" : item.text.toLowerCase() === name;
}

// package/dist/terminal/terminal.js
import { writeSync } from "node:fs";
function plainOutput(env, isTTY) {
  return !isTTY || (env.TERM ?? "").toLowerCase() === "dumb";
}
var PASTE_ON = "\x1B[?2004h";
var PASTE_OFF = "\x1B[?2004l";
var inputFramed = true;
function pasteFramed() {
  return inputFramed;
}
var ENTER = "\x1B[?1049h\x1B[?2004h\x1B[>1u\x1B[H\x1B[2J";
var LEAVE = "\x1B[0m\x1B[?25h\x1B[<u\x1B[?1007l\x1B[?2004l\x1B[?1049l";
var CURSOR_DEFAULT = "\x1B[0 q";
var ALT_SCROLL_ON = "\x1B[?1007h";
var ALT_SCROLL_OFF = "\x1B[?1007l";
var ENTER_INLINE = "\x1B[?2004h\x1B[>1u";
var LEAVE_INLINE = "\x1B[0m\x1B[?25h\x1B[<u\x1B[?2004l";
var FOCUS_ON = "\x1B[?1004h";
var FOCUS_OFF = "\x1B[?1004l";
var EVENTS_ON = "\x1B[<u\x1B[>27u" + FOCUS_ON;
var EVENTS_OFF = FOCUS_OFF;
var MOUSE_ON = ALT_SCROLL_OFF + "\x1B[?1003h\x1B[?1006h";
var MOUSE_CLICKS_ON = ALT_SCROLL_OFF + "\x1B[?1000h\x1B[?1006h";
var MOUSE_OFF = "\x1B[?1006l\x1B[?1003l\x1B[?1000l";
function mouseMode(setting) {
  if (setting === void 0 || setting === false) {
    return "off";
  }
  if (setting === true) {
    return "motion";
  }
  return setting.motion === false ? "clicks" : "motion";
}
var BASE64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function base64(text2) {
  return base64Bytes(new TextEncoder().encode(text2));
}
function base64Bytes(bytes) {
  let out = "";
  for (let at = 0; at < bytes.length; at += 3) {
    const first = bytes[at] ?? 0;
    const second = bytes[at + 1] ?? 0;
    const third = bytes[at + 2] ?? 0;
    const group = first << 16 | second << 8 | third;
    out += BASE64[group >> 18 & 63] ?? "";
    out += BASE64[group >> 12 & 63] ?? "";
    out += at + 1 < bytes.length ? BASE64[group >> 6 & 63] ?? "" : "=";
    out += at + 2 < bytes.length ? BASE64[group & 63] ?? "" : "=";
  }
  return out;
}
function watch(name, handler) {
  try {
    process.on(name, handler);
  } catch {
  }
}
function unwatch(name, handler) {
  try {
    process.off(name, handler);
  } catch {
  }
}
var SIGNALS = [
  { name: "SIGHUP", code: 129 },
  { name: "SIGINT", code: 130 },
  { name: "SIGQUIT", code: 131 },
  { name: "SIGTERM", code: 143 }
];
var SIGNAL_TIMEOUT = 2e3;
var SUSPEND_RESTART = 100;
function bindTerminal(options) {
  const customInput = options.input;
  const customOutput = options.output;
  const reader = createKeyReader(options.keyDelays);
  const inline = options.inline ?? false;
  let mouse = inline ? "off" : mouseMode(options.mouse);
  const plain = options.plain ?? plainOutput(process.env, customOutput ? customOutput.isTTY === true : process.stdout.isTTY === true);
  let bound = false;
  let suspended = false;
  let pasteOn = false;
  let keeper = null;
  let restartTimer = null;
  let inputWatched = false;
  let resizeWatched = false;
  let lastSize = size();
  let terminating = false;
  let cellReport = null;
  let screenReport = null;
  const signals = SIGNALS.map(({ name, code }) => ({
    name,
    handler: () => {
      void terminate(code, name);
    }
  }));
  function size() {
    if (customOutput) {
      return { columns: customOutput.columns || 80, rows: customOutput.rows || 24 };
    }
    return { columns: process.stdout.columns || 80, rows: process.stdout.rows || 24 };
  }
  function cellSize() {
    if (cellReport) {
      return cellReport;
    }
    if (!screenReport) {
      return null;
    }
    const screen = size();
    return {
      width: Math.max(1, Math.round(screenReport.width / screen.columns)),
      height: Math.max(1, Math.round(screenReport.height / screen.rows))
    };
  }
  function pixelSize() {
    if (screenReport) {
      return screenReport;
    }
    if (!cellReport) {
      return null;
    }
    const screen = size();
    return {
      width: cellReport.width * screen.columns,
      height: cellReport.height * screen.rows
    };
  }
  function reportPixels() {
    options.onPixels?.(cellSize(), pixelSize());
  }
  function askPixels() {
    if (!plain) {
      write("\x1B[14t\x1B[16t");
    }
  }
  function readPixels(report) {
    const parts = report.slice(1, -1).split(";");
    if (parts.length !== 3) {
      return false;
    }
    const code = parseInt(parts[0] ?? "", 10);
    const height = parseInt(parts[1] ?? "", 10);
    const width = parseInt(parts[2] ?? "", 10);
    if (!(width > 0 && height > 0) || code !== 4 && code !== 6) {
      return false;
    }
    const found = { width, height };
    if (code === 6) {
      cellReport = found;
    } else {
      screenReport = found;
    }
    reportPixels();
    return true;
  }
  function write(bytes) {
    if (customOutput) {
      customOutput.write(bytes);
    } else {
      process.stdout.write(bytes);
    }
  }
  function rawMode(on) {
    if (customInput) {
      if (customInput.isTTY && customInput.setRawMode) {
        customInput.setRawMode(on);
      }
    } else if (process.stdin.isTTY) {
      process.stdin.setRawMode(on);
    }
  }
  function frameInput(on) {
    if (customInput) {
      if (!customInput.write) {
        return false;
      }
      try {
        customInput.write(on ? PASTE_ON : PASTE_OFF);
        return true;
      } catch {
        return false;
      }
    }
    try {
      writeSync(process.stdin.fd, on ? PASTE_ON : PASTE_OFF);
      return true;
    } catch {
      return false;
    }
  }
  const decoder = new TextDecoder();
  let flushTimer = null;
  function scheduleFlush() {
    if (flushTimer !== null) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
    const delay = reader.flushDelay();
    if (delay > 0) {
      flushTimer = setTimeout(() => {
        flushTimer = null;
        if (bound) {
          deliver(reader.flush());
        }
      }, delay);
    }
  }
  function readReply(item) {
    return item.name === "reply" && item.text.startsWith("[") && item.text.endsWith("t") && readPixels(item.text);
  }
  function deliver(keys) {
    let kept = null;
    for (let index = 0; index < keys.length; index++) {
      if (readReply(keys[index])) {
        if (!kept) {
          kept = keys.slice(0, index);
        }
      } else if (kept) {
        kept.push(keys[index]);
      }
    }
    const out = kept ?? keys;
    if (out.length === 0) {
      return;
    }
    if (options.onKeys) {
      options.onKeys(out);
    } else {
      for (const item of out) {
        options.onKey(item);
      }
    }
  }
  const onData = (chunk) => {
    if (!bound) {
      return;
    }
    deliver(reader.read(decoder.decode(chunk, { stream: true })));
    scheduleFlush();
  };
  const onResize = () => {
    if (!bound) {
      return;
    }
    lastSize = size();
    screenReport = null;
    options.onResize?.(lastSize);
    reportPixels();
    askPixels();
  };
  function leave() {
    if (restartTimer !== null) {
      clearTimeout(restartTimer);
      restartTimer = null;
    }
    if (keeper !== null) {
      clearInterval(keeper);
      keeper = null;
    }
    if (!bound) {
      return;
    }
    bound = false;
    if (flushTimer !== null) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
    if (pasteOn) {
      frameInput(false);
      pasteOn = false;
    }
    inputFramed = true;
    if (!plain) {
      if (options.onRestore) {
        write(options.onRestore());
      }
      write(
        // Ends a synchronized update a signal caught in the middle of.
        "\x1B[?2026l" + (options.keyEvents ? EVENTS_OFF : mouse === "off" ? "" : FOCUS_OFF) + (mouse === "off" ? "" : MOUSE_OFF) + (inline ? LEAVE_INLINE : LEAVE)
      );
    }
    rawMode(false);
    if (customInput) {
      customInput.pause();
      if (inputWatched) {
        if (customInput.off) {
          customInput.off("data", onData);
          inputWatched = false;
        } else if (customInput.removeListener) {
          customInput.removeListener("data", onData);
          inputWatched = false;
        }
      }
    } else {
      process.stdin.pause();
    }
    if (customOutput && resizeWatched) {
      if (customOutput.off) {
        customOutput.off("resize", onResize);
        resizeWatched = false;
      } else if (customOutput.removeListener) {
        customOutput.removeListener("resize", onResize);
        resizeWatched = false;
      }
    }
    process.off("exit", onExit);
    unwatch("SIGCONT", onContinue);
    unwatch("SIGTSTP", suspend);
    process.off("uncaughtException", onCrash);
    for (const { name, handler } of signals) {
      unwatch(name, handler);
    }
  }
  function setMouse(setting) {
    const next = inline ? "off" : mouseMode(setting);
    if (next === mouse) {
      return;
    }
    const previous = mouse;
    mouse = next;
    if (!bound || plain) {
      return;
    }
    if (!options.keyEvents && previous === "off" !== (next === "off")) {
      write(next === "off" ? FOCUS_OFF : FOCUS_ON);
    }
    if (previous !== "off") {
      write(MOUSE_OFF);
    }
    if (next === "motion") {
      write(MOUSE_ON);
    } else if (next === "clicks") {
      write(MOUSE_CLICKS_ON);
    } else {
      write(ALT_SCROLL_ON);
    }
  }
  function enter() {
    bound = true;
    inputFramed = !plain;
    scheduleFlush();
    if (!plain) {
      write((inline ? ENTER_INLINE : ENTER) + (options.keyEvents ? EVENTS_ON : mouse === "off" ? "" : FOCUS_ON) + (mouse === "motion" ? MOUSE_ON : mouse === "clicks" ? MOUSE_CLICKS_ON : inline ? "" : ALT_SCROLL_ON));
    } else {
      const inputTTY = customInput ? customInput.isTTY === true : process.stdin.isTTY === true;
      inputFramed = false;
      if (inputTTY) {
        pasteOn = frameInput(true);
      }
    }
    rawMode(true);
    if (customInput) {
      if (!inputWatched) {
        customInput.on("data", onData);
        inputWatched = true;
      }
      customInput.resume();
    } else {
      if (!inputWatched) {
        process.stdin.on("data", onData);
        inputWatched = true;
      }
      process.stdin.resume();
    }
    if (!plain) {
      if (customOutput) {
        if (customOutput.on && !resizeWatched) {
          customOutput.on("resize", onResize);
          resizeWatched = true;
        }
      } else if (!resizeWatched) {
        process.stdout.on("resize", onResize);
        resizeWatched = true;
      }
    }
    process.on("exit", onExit);
    watch("SIGCONT", onContinue);
    watch("SIGTSTP", suspend);
    process.on("uncaughtException", onCrash);
    for (const { name, handler } of signals) {
      watch(name, handler);
    }
    askPixels();
    reportPixels();
  }
  function restore() {
    leave();
  }
  async function terminate(code, name) {
    if (terminating) {
      return;
    }
    terminating = true;
    try {
      options.onSignalStart?.();
    } catch {
    }
    leave();
    const timer = setTimeout(() => process.exit(code), SIGNAL_TIMEOUT);
    try {
      await options.onSignal?.(name);
    } catch {
    }
    clearTimeout(timer);
    process.exit(code);
  }
  const onExit = () => leave();
  function onCrash(error) {
    leave();
    process.stderr.write(`${error instanceof Error ? error.stack ?? error.message : String(error)}
`);
    process.exit(1);
  }
  function suspend() {
    if (!bound || suspended) {
      return;
    }
    suspended = true;
    leave();
    keeper = setInterval(() => {
    }, 1e3);
    watch("SIGCONT", onContinue);
    try {
      process.kill(process.pid, "SIGTSTP");
    } catch {
      suspended = false;
      if (keeper !== null) {
        clearInterval(keeper);
        keeper = null;
      }
      restart();
      return;
    }
    restartTimer = setTimeout(onContinue, SUSPEND_RESTART);
  }
  function restart() {
    enter();
    const next = size();
    if (next.columns !== lastSize.columns || next.rows !== lastSize.rows) {
      lastSize = next;
      options.onResize?.(next);
    }
    options.onResume?.();
  }
  function onContinue() {
    if (restartTimer !== null) {
      clearTimeout(restartTimer);
      restartTimer = null;
    }
    unwatch("SIGCONT", onContinue);
    if (!suspended) {
      return;
    }
    suspended = false;
    if (keeper !== null) {
      clearInterval(keeper);
      keeper = null;
    }
    restart();
  }
  enter();
  return {
    get columns() {
      return size().columns;
    },
    get rows() {
      return size().rows;
    },
    /** One cell's size in device pixels, or null when the terminal hasn't reported it. */
    get cellSize() {
      return cellSize();
    },
    /** The screen's size in device pixels, or null when the terminal hasn't reported it. */
    get pixelSize() {
      return pixelSize();
    },
    /** Writes bytes as they are: a renderer's frame. */
    write: (bytes) => write(bytes),
    /**
     * Puts text on the system clipboard, through the terminal (OSC 52): it works over SSH too.
     * Some terminals ask first, or need it turned on.
     */
    copy: (text2) => {
      if (!plain) {
        write(`\x1B]52;c;${base64(text2)}\x07`);
      }
    },
    /** Asks for the terminal's background color; the answer comes as a `reply` key. */
    askBackground: () => {
      if (!plain) {
        write("\x1B]11;?\x1B\\");
      }
    },
    /** Changes how much of the mouse the terminal sends, while the app runs. */
    setMouse,
    /** Puts the terminal back and stops the process until it's continued. */
    suspend,
    restore
  };
}

// package/dist/cells/style.js
var BOLD = 1;
var DIM = 2;
var ITALIC = 4;
var UNDERLINE = 8;
var INVERSE = 16;
var STRIKETHROUGH = 32;
var DEFAULT_COLOR = -1;
var RGB = 16777216;
var PACKED = 2147483648;
var MOST_STYLES = 1 << 16;
var MOST_ALIASES = 1 << 13;
function unpack(value) {
  const red = value >> 10 & 31;
  const green = value >> 5 & 31;
  const blue = value & 31;
  return (red << 3 | red >> 2) << 16 | (green << 3 | green >> 2) << 8 | blue << 3 | blue >> 2;
}
function packedColor(id, background) {
  return unpack(background ? id & 32767 : id >>> 15 & 32767);
}
function hexDigit(code) {
  if (code >= 48 && code <= 57) {
    return code - 48;
  }
  if (code >= 97 && code <= 102) {
    return code - 87;
  }
  if (code >= 65 && code <= 70) {
    return code - 55;
  }
  return -1;
}
function colorOf(color) {
  if (color === void 0 || color === "default") {
    return DEFAULT_COLOR;
  }
  if (typeof color === "number") {
    return Math.max(0, Math.min(255, color | 0));
  }
  if (color.length !== 7 || color.charCodeAt(0) !== 35) {
    return DEFAULT_COLOR;
  }
  let value = 0;
  for (let index = 1; index < 7; index++) {
    const digit = hexDigit(color.charCodeAt(index));
    if (digit < 0) {
      return DEFAULT_COLOR;
    }
    value = value * 16 + digit;
  }
  return RGB | value;
}
function level(value, threshold) {
  const channel = value >= 0 ? Math.min(value, 255) : 0;
  const raise = threshold >= 0 ? Math.min(threshold, 1) : 0;
  const raised = Math.floor(channel * 31 / 255 + raise);
  return raised > 31 ? 31 : raised;
}
function rgb(fg, bg, fgThreshold = 0.5, bgThreshold = 0.5) {
  return (PACKED | level(fg >> 16 & 255, fgThreshold) << 25 | level(fg >> 8 & 255, fgThreshold) << 20 | level(fg & 255, fgThreshold) << 15 | level(bg >> 16 & 255, bgThreshold) << 10 | level(bg >> 8 & 255, bgThreshold) << 5 | level(bg & 255, bgThreshold)) >>> 0;
}
function createStyles() {
  const foregrounds = [DEFAULT_COLOR];
  const backgrounds = [DEFAULT_COLOR];
  const attributes = [0];
  const links = [""];
  const linkIds = /* @__PURE__ */ new Map([["", 0]]);
  const linkUrls = [""];
  let aliasCount = 0;
  const tables = [/* @__PURE__ */ new Map([[0, 0]])];
  let generation = 0;
  function dropAliases() {
    linkIds.clear();
    linkIds.set("", 0);
    for (let id = 1; id < linkUrls.length; id++) {
      linkIds.set(linkUrls[id] ?? "", id);
    }
    aliasCount = 0;
  }
  function reset() {
    foregrounds.length = 1;
    backgrounds.length = 1;
    attributes.length = 1;
    links.length = 1;
    linkIds.clear();
    linkIds.set("", 0);
    linkUrls.length = 1;
    aliasCount = 0;
    tables.length = 0;
    tables.push(/* @__PURE__ */ new Map([[0, 0]]));
    generation++;
  }
  function linkOf(url) {
    if (!url) {
      return 0;
    }
    const known = linkIds.get(url);
    if (known !== void 0) {
      return known;
    }
    let clean = "";
    for (let index = 0; index < url.length; index++) {
      const code = url.charCodeAt(index);
      if (code >= 32 && code !== 127 && !(code >= 128 && code < 160)) {
        clean += url[index] ?? "";
      }
    }
    const shared = linkIds.get(clean);
    if (shared !== void 0) {
      if (aliasCount >= MOST_ALIASES) {
        dropAliases();
      }
      linkIds.set(url, shared);
      aliasCount++;
      return shared;
    }
    const id = linkUrls.length;
    linkIds.set(clean, id);
    linkUrls.push(clean);
    return id;
  }
  function idOf(fg, bg, attrs, link = 0) {
    const slot = attrs + link * 64;
    let table = tables[slot];
    if (!table) {
      table = /* @__PURE__ */ new Map();
      tables[slot] = table;
    }
    const key2 = (fg + 1) * 67108864 + (bg + 1);
    const known = table.get(key2);
    if (known !== void 0) {
      return known;
    }
    const id = foregrounds.length;
    foregrounds.push(fg);
    backgrounds.push(bg);
    attributes.push(attrs);
    links.push(linkUrls[link] ?? "");
    table.set(key2, id);
    return id;
  }
  function style(input) {
    if (foregrounds.length >= MOST_STYLES) {
      reset();
    }
    const attrs = (input.bold ? BOLD : 0) | (input.dim ? DIM : 0) | (input.italic ? ITALIC : 0) | (input.underline ? UNDERLINE : 0) | (input.inverse ? INVERSE : 0) | (input.strikethrough ? STRIKETHROUGH : 0);
    return idOf(colorOf(input.fg), colorOf(input.bg), attrs, linkOf(input.link));
  }
  function colors(fg, bg) {
    if (foregrounds.length >= MOST_STYLES) {
      reset();
    }
    return idOf(fg < 0 ? DEFAULT_COLOR : RGB | fg & 16777215, bg < 0 ? DEFAULT_COLOR : RGB | bg & 16777215, 0);
  }
  return {
    // How many URLs the map holds that are aliases of a link's, kept for the next ask.
    aliases: () => aliasCount,
    attributes,
    backgrounds,
    colors,
    foregrounds,
    // Counts the times the tables started over, as they do when they fill: ids from before a
    // start are gone.
    generation: () => generation,
    links,
    rgb,
    style
  };
}

// package/dist/cells/renderer.js
var GAP = 4;
var NO_BYTES = new Uint8Array(0);
function createOutput() {
  const out = { bytes: new Uint8Array(64 * 1024), length: 0 };
  return out;
}
function room(out, more) {
  if (out.length + more <= out.bytes.length) {
    return;
  }
  const grown = new Uint8Array(Math.max(out.bytes.length * 2, out.length + more));
  grown.set(out.bytes.subarray(0, out.length));
  out.bytes = grown;
}
function writeAscii(out, value) {
  room(out, value.length);
  const bytes = out.bytes;
  let length = out.length;
  for (let index = 0; index < value.length; index++) {
    bytes[length++] = value.charCodeAt(index);
  }
  out.length = length;
}
function writeNumber(out, value) {
  room(out, 10);
  const bytes = out.bytes;
  if (value === 0) {
    bytes[out.length++] = 48;
    return;
  }
  let divisor = 1;
  while (divisor * 10 <= value) {
    divisor *= 10;
  }
  let length = out.length;
  while (divisor > 0) {
    bytes[length++] = 48 + (value / divisor | 0) % 10;
    divisor = divisor / 10 | 0;
  }
  out.length = length;
}
function drawable(value) {
  if (value > 31 && value < 127) {
    return value;
  }
  if (value > 159 && (value < 55296 || value > 57343 && value <= 1114111)) {
    return value;
  }
  return 65533;
}
function writeCodePoint(out, value) {
  const point = drawable(value);
  room(out, 4);
  const bytes = out.bytes;
  let length = out.length;
  if (point < 128) {
    bytes[length++] = point;
  } else if (point < 2048) {
    bytes[length++] = 192 | point >> 6;
    bytes[length++] = 128 | point & 63;
  } else if (point < 65536) {
    bytes[length++] = 224 | point >> 12;
    bytes[length++] = 128 | point >> 6 & 63;
    bytes[length++] = 128 | point & 63;
  } else {
    bytes[length++] = 240 | point >> 18;
    bytes[length++] = 128 | point >> 12 & 63;
    bytes[length++] = 128 | point >> 6 & 63;
    bytes[length++] = 128 | point & 63;
  }
  out.length = length;
}
function writeText(out, value) {
  for (let index = 0; index < value.length; ) {
    const point = value.codePointAt(index) ?? 32;
    writeCodePoint(out, point);
    index += point > 65535 ? 2 : 1;
  }
}
function clampCursor(value, limit) {
  if (!Number.isFinite(value) || value <= 0 || limit <= 0) {
    return 0;
  }
  const whole = Math.floor(value);
  return whole < limit ? whole : limit;
}
var cube = [0, 95, 135, 175, 215, 255];
function nearestLevel(value) {
  let best = 0;
  for (let index = 1; index < 6; index++) {
    if (Math.abs(cube[index] - value) < Math.abs(cube[best] - value)) {
      best = index;
    }
  }
  return best;
}
function rgbTo256(rgb2) {
  const red = rgb2 >> 16 & 255;
  const green = rgb2 >> 8 & 255;
  const blue = rgb2 & 255;
  const r = nearestLevel(red);
  const g = nearestLevel(green);
  const b = nearestLevel(blue);
  const cubeIndex = 16 + 36 * r + 6 * g + b;
  const cubeDistance = (cube[r] - red) ** 2 + (cube[g] - green) ** 2 + (cube[b] - blue) ** 2;
  const gray = Math.max(0, Math.min(23, Math.round(((red + green + blue) / 3 - 8) / 10)));
  const level2 = 8 + gray * 10;
  const grayDistance = (level2 - red) ** 2 + (level2 - green) ** 2 + (level2 - blue) ** 2;
  return grayDistance < cubeDistance ? 232 + gray : cubeIndex;
}
var basic = [
  0,
  8388608,
  32768,
  8421376,
  128,
  8388736,
  32896,
  12632256,
  8421504,
  16711680,
  65280,
  16776960,
  255,
  16711935,
  65535,
  16777215
];
function rgbOfIndex(index) {
  if (index < 16) {
    return basic[index];
  }
  if (index >= 232) {
    const level2 = 8 + (index - 232) * 10;
    return level2 << 16 | level2 << 8 | level2;
  }
  const value = index - 16;
  return cube[value / 36 | 0] << 16 | cube[(value / 6 | 0) % 6] << 8 | cube[value % 6];
}
function rgbTo16(rgb2) {
  let best = 0;
  let bestDistance = Infinity;
  for (let index = 0; index < 16; index++) {
    const color = basic[index] | 0;
    const distance = ((color >> 16 & 255) - (rgb2 >> 16 & 255)) ** 2 + ((color >> 8 & 255) - (rgb2 >> 8 & 255)) ** 2 + ((color & 255) - (rgb2 & 255)) ** 2;
    if (distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
  }
  return best;
}
function lengthOf(cells, y) {
  const start = y * cells.columns;
  for (let x = cells.columns - 1; x >= 0; x--) {
    const at = start + x;
    if (cells.chars[at] !== 32 || cells.styles[at] !== 0) {
      return x + Math.max(1, cells.widths[at] | 0);
    }
  }
  return 0;
}
function unchanged(next, before2, start, end) {
  const chars = next.chars;
  const beforeChars = before2.chars;
  for (let at = start; at < end; at++) {
    if (chars[at] !== beforeChars[at]) {
      return false;
    }
  }
  const cellStyles = next.styles;
  const beforeStyles = before2.styles;
  for (let at = start; at < end; at++) {
    if (cellStyles[at] !== beforeStyles[at]) {
      return false;
    }
  }
  const widths = next.widths;
  const beforeWidths = before2.widths;
  for (let at = start; at < end; at++) {
    if (widths[at] !== beforeWidths[at]) {
      return false;
    }
  }
  const clusters = next.clusters;
  const beforeClusters = before2.clusters;
  for (let at = start; at < end; at++) {
    if (chars[at] >= CLUSTER && clusters[chars[at] - CLUSTER] !== beforeClusters[beforeChars[at] - CLUSTER]) {
      return false;
    }
  }
  return true;
}
function shapeOf(cursor) {
  const named = cursor.shape;
  if (!named) {
    return 0;
  }
  const steady = cursor.blink === false ? 1 : 0;
  return (named === "block" ? 1 : named === "underline" ? 3 : 5) + steady;
}
function createRenderer(styles, options = {}) {
  const colors = options.colors ?? "truecolor";
  const inline = options.inline ?? false;
  const plain = options.plain ?? false;
  const out = createOutput();
  const shapeOut = { bytes: new Uint8Array(6), length: 0 };
  let previous = null;
  let style = -1;
  let link = "";
  const trimmed = [];
  let cursorX = -1;
  let placed = false;
  let cursorY = inline ? 0 : -1;
  let frameColumns = 0;
  let frameRows = 0;
  let generation = styles.generation();
  let shape = 0;
  function resetShape() {
    if (shape === 0) {
      return;
    }
    shape = 0;
    writeAscii(out, CURSOR_DEFAULT);
  }
  function shapeBytes(cursor) {
    if (!cursor) {
      return NO_BYTES;
    }
    const code = shapeOf(cursor);
    if (code === shape) {
      return NO_BYTES;
    }
    shape = code;
    shapeOut.length = 0;
    writeAscii(shapeOut, "\x1B[");
    writeNumber(shapeOut, code);
    writeAscii(shapeOut, " q");
    return shapeOut.bytes.slice(0, shapeOut.length);
  }
  function color(value, background) {
    if (value === DEFAULT_COLOR || colors === "none") {
      return;
    }
    const isRgb = (value & RGB) !== 0;
    const rgb2 = value & 16777215;
    if (colors === "truecolor" && isRgb) {
      rgbOut(background ? ";48;2;" : ";38;2;", rgb2);
      return;
    }
    if (colors === "16") {
      const index = isRgb ? rgbTo16(rgb2) : value < 16 ? value : rgbTo16(rgbOfIndex(value));
      writeAscii(out, ";");
      writeNumber(out, (background ? 40 : 30) + (index < 8 ? index : 60 + index - 8));
      return;
    }
    writeAscii(out, background ? ";48;5;" : ";38;5;");
    writeNumber(out, isRgb ? rgbTo256(rgb2) : value);
  }
  function rgbOut(prefix, rgb2) {
    writeAscii(out, prefix);
    writeNumber(out, rgb2 >> 16 & 255);
    writeAscii(out, ";");
    writeNumber(out, rgb2 >> 8 & 255);
    writeAscii(out, ";");
    writeNumber(out, rgb2 & 255);
  }
  function setPacked(id) {
    const fg = packedColor(id, false);
    const bg = packedColor(id, true);
    if (style >= PACKED && colors === "truecolor") {
      const fgChanged = fg !== packedColor(style, false);
      const bgChanged = bg !== packedColor(style, true);
      style = id;
      if (fgChanged) {
        rgbOut("\x1B[38;2;", fg);
        if (bgChanged) {
          rgbOut(";48;2;", bg);
        }
      } else {
        rgbOut("\x1B[48;2;", bg);
      }
      writeAscii(out, "m");
      return;
    }
    style = id;
    writeAscii(out, "\x1B[0");
    color(RGB | fg, false);
    color(RGB | bg, true);
    writeAscii(out, "m");
    if (link) {
      writeAscii(out, "\x1B]8;;\x1B\\");
      link = "";
    }
  }
  function setStyle(id) {
    if (id === style) {
      return;
    }
    if (id >= PACKED) {
      setPacked(id);
      return;
    }
    style = id;
    const attrs = styles.attributes[id] ?? 0;
    writeAscii(out, "\x1B[0");
    if (attrs & BOLD) {
      writeAscii(out, ";1");
    }
    if (attrs & DIM) {
      writeAscii(out, ";2");
    }
    if (attrs & ITALIC) {
      writeAscii(out, ";3");
    }
    if (attrs & UNDERLINE) {
      writeAscii(out, ";4");
    }
    if (attrs & INVERSE) {
      writeAscii(out, ";7");
    }
    if (attrs & STRIKETHROUGH) {
      writeAscii(out, ";9");
    }
    color(styles.foregrounds[id] ?? DEFAULT_COLOR, false);
    color(styles.backgrounds[id] ?? DEFAULT_COLOR, true);
    writeAscii(out, "m");
    const next = styles.links[id] ?? "";
    if (next !== link) {
      writeAscii(out, "\x1B]8;;");
      writeText(out, next);
      writeAscii(out, "\x1B\\");
      link = next;
    }
  }
  function endLink() {
    if (link) {
      writeAscii(out, "\x1B]8;;\x1B\\");
      link = "";
      style = -1;
    }
  }
  function moveTo(x, y) {
    const column = clampCursor(x, frameColumns - 1);
    const line = clampCursor(y, frameRows - 1);
    if (column === cursorX && line === cursorY && placed) {
      return;
    }
    if (inline) {
      if (line < cursorY) {
        writeAscii(out, "\x1B[");
        writeNumber(out, cursorY - line);
        writeAscii(out, "A");
      } else if (line > cursorY) {
        writeAscii(out, "\x1B[");
        writeNumber(out, line - cursorY);
        writeAscii(out, "B");
      }
      writeAscii(out, "\x1B[");
      writeNumber(out, column + 1);
      writeAscii(out, "G");
      cursorX = column;
      cursorY = line;
      placed = true;
      return;
    }
    writeAscii(out, "\x1B[");
    writeNumber(out, line + 1);
    writeAscii(out, ";");
    writeNumber(out, column + 1);
    writeAscii(out, "H");
    cursorX = column;
    cursorY = line;
    placed = true;
  }
  function row(next, y) {
    const columns = next.columns;
    const start = y * columns;
    const before2 = previous;
    if (before2 !== null && unchanged(next, before2, start, start + columns)) {
      return false;
    }
    const chars = next.chars;
    const cellStyles = next.styles;
    const widths = next.widths;
    const clusters = next.clusters;
    const beforeChars = before2 === null ? chars : before2.chars;
    const beforeStyles = before2 === null ? cellStyles : before2.styles;
    const beforeWidths = before2 === null ? widths : before2.widths;
    const beforeClusters = before2 === null ? clusters : before2.clusters;
    let x = 0;
    while (x < columns) {
      if (before2 !== null) {
        const at = start + x;
        const char = chars[at];
        const kept = beforeChars[at];
        if (cellStyles[at] === beforeStyles[at] && widths[at] === beforeWidths[at] && (char >= CLUSTER && kept >= CLUSTER ? clusters[char - CLUSTER] === beforeClusters[kept - CLUSTER] : char === kept)) {
          x++;
          continue;
        }
      }
      if (widths[start + x] === 0 && x > 0) {
        x--;
      }
      while (x < columns) {
        const at = start + x;
        const width = widths[at] | 0;
        const char = chars[at];
        if (before2 === null && char === 32 && cellStyles[at] === 0) {
          x++;
          continue;
        }
        if (width !== 0) {
          if (x !== cursorX || y !== cursorY || !placed) {
            moveTo(x, y);
          }
          const id = cellStyles[at] >>> 0;
          if (id !== style) {
            setStyle(id);
          }
          if (char >= CLUSTER) {
            const entry = clusters[char - CLUSTER];
            if (entry !== void 0) {
              writeText(out, entry);
            } else {
              writeCodePoint(out, 65533);
            }
          } else if (char > 31 && char < 127) {
            if (out.length + 1 > out.bytes.length) {
              room(out, 1);
            }
            out.bytes[out.length++] = char;
          } else {
            writeCodePoint(out, char);
          }
          cursorX += width;
          if (width === 2 || char >= CLUSTER) {
            placed = false;
          }
        }
        x += width > 0 ? width : 1;
        if (before2 === null) {
          continue;
        }
        let ahead = 0;
        while (ahead < GAP && x + ahead < columns) {
          const later = start + x + ahead;
          const now = chars[later];
          const old = beforeChars[later];
          if (cellStyles[later] !== beforeStyles[later] || widths[later] !== beforeWidths[later]) {
            break;
          }
          if (now >= CLUSTER && old >= CLUSTER ? clusters[now - CLUSTER] !== beforeClusters[old - CLUSTER] : now !== old) {
            break;
          }
          ahead++;
        }
        if (ahead === GAP || x + ahead >= columns) {
          x += ahead;
          break;
        }
      }
    }
    return true;
  }
  function plainFrame(next) {
    out.length = 0;
    trimmed.length = next.rows;
    let last = -1;
    for (let y = 0; y < next.rows; y++) {
      const line = rowText(next, y).trimEnd();
      trimmed[y] = line;
      if (line.length > 0) {
        last = y;
      }
    }
    for (let y = 0; y <= last; y++) {
      writeText(out, trimmed[y] ?? "");
      writeAscii(out, "\n");
    }
    return out.bytes.subarray(0, out.length);
  }
  function render(next, cursor = null) {
    if (plain) {
      return plainFrame(next);
    }
    out.length = 0;
    writeAscii(out, "\x1B[?2026h\x1B[?25l");
    frameColumns = next.columns;
    frameRows = next.rows;
    const current = styles.generation();
    if (current !== generation) {
      generation = current;
      previous = null;
    }
    if (previous === null || previous.columns !== next.columns || previous.rows !== next.rows) {
      previous = null;
      style = -1;
      if (inline) {
        begin(next.rows);
      } else {
        cursorX = -1;
        placed = false;
        writeAscii(out, "\x1B[0m\x1B[2J");
      }
    }
    let changed = previous === null;
    for (let y = 0; y < next.rows; y++) {
      if (row(next, y)) {
        changed = true;
      }
    }
    endLink();
    if (cursor) {
      moveTo(cursor.x, cursor.y);
      writeAscii(out, "\x1B[?25h");
    }
    writeAscii(out, "\x1B[?2026l");
    if (changed) {
      if (previous === null) {
        previous = createCells(next.columns, next.rows);
      }
      previous.chars.set(next.chars);
      previous.styles.set(next.styles);
      previous.widths.set(next.widths);
      const clusters = next.clusters;
      const kept = previous.clusters;
      const count = clusters.length;
      for (let index = 0; index < count; index++) {
        kept[index] = clusters[index];
      }
      kept.length = count;
    }
    return out.bytes.subarray(0, out.length);
  }
  function begin(rows) {
    moveTo(0, 0);
    writeAscii(out, "\x1B[0m\x1B[J");
    if (rows > 1) {
      for (let line = 1; line < rows; line++) {
        writeAscii(out, "\n");
      }
      writeAscii(out, "\x1B[");
      writeNumber(out, rows - 1);
      writeAscii(out, "A");
    }
    cursorX = 0;
    cursorY = 0;
    placed = true;
  }
  function leave() {
    if (plain) {
      return new Uint8Array(0);
    }
    out.length = 0;
    endLink();
    resetShape();
    let rows = 0;
    if (previous !== null) {
      for (let y = previous.rows - 1; y >= 0 && rows === 0; y--) {
        const at = y * previous.columns;
        for (let x = 0; x < previous.columns; x++) {
          if (previous.chars[at + x] !== 32 || previous.styles[at + x] !== 0) {
            rows = y + 1;
            break;
          }
        }
      }
    }
    if (rows > 0) {
      moveTo(0, rows - 1);
      writeAscii(out, "\x1B[0m\r\n");
    } else {
      moveTo(0, 0);
    }
    writeAscii(out, "\x1B[0m\x1B[J\x1B[?25h");
    previous = null;
    style = -1;
    cursorX = -1;
    cursorY = 0;
    placed = false;
    return out.bytes.subarray(0, out.length);
  }
  function invalidate() {
    previous = null;
  }
  function shapeReset() {
    if (shape === 0) {
      return new Uint8Array(0);
    }
    out.length = 0;
    resetShape();
    return out.bytes.subarray(0, out.length);
  }
  function resize(columns) {
    if (inline && previous !== null && columns > 0 && columns !== previous.columns) {
      let above = 0;
      for (let y = 0; y < cursorY && y < previous.rows; y++) {
        above += Math.max(1, Math.ceil(lengthOf(previous, y) / columns));
      }
      if (cursorY < previous.rows) {
        above += Math.floor(Math.min(Math.max(0, cursorX), lengthOf(previous, cursorY)) / columns);
      }
      cursorY = above;
      cursorX = -1;
      placed = false;
    }
    previous = null;
  }
  return { invalidate, leave, render, resize, shapeBytes, shapeReset };
}
function colorDepthOf(env) {
  if (env.NO_COLOR) {
    return "none";
  }
  const colorterm = env.COLORTERM ?? "";
  if (colorterm === "truecolor" || colorterm === "24bit") {
    return "truecolor";
  }
  if ((env.TERM ?? "").includes("256color")) {
    return "256";
  }
  return "16";
}

// package/dist/app/app.js
var HOLD_WITHOUT_RELEASE = 500;
function imageTerm(term) {
  return term === "xterm-kitty" || term === "xterm-ghostty" || term === "xterm-rex";
}
function graphicsOf(env) {
  if (env.TMUX || (env.TERM ?? "").startsWith("screen")) {
    return false;
  }
  return imageTerm(env.TERM ?? "") || env.TERM_PROGRAM === "rex";
}
var DCS_START = [27, 80, 116, 109, 117, 120, 59];
var DCS_END = [27, 92];
function passthroughPieces(piece) {
  const pieces = [];
  let at = 0;
  while (at + 1 < piece.length) {
    if (piece[at] !== 27 || piece[at + 1] !== 95) {
      at++;
      continue;
    }
    let end = at + 2;
    while (end + 1 < piece.length && !(piece[end] === 27 && piece[end + 1] === 92)) {
      end++;
    }
    const stop = Math.min(piece.length, end + 2);
    let escapes = 0;
    for (let index = at; index < stop; index++) {
      if (piece[index] === 27) {
        escapes++;
      }
    }
    const wrapped = new Uint8Array(DCS_START.length + stop - at + escapes + DCS_END.length);
    wrapped.set(DCS_START, 0);
    let to = DCS_START.length;
    for (let index = at; index < stop; index++) {
      if (piece[index] === 27) {
        wrapped[to++] = 27;
      }
      wrapped[to++] = piece[index] ?? 0;
    }
    wrapped.set(DCS_END, to);
    pieces.push(wrapped);
    at = stop;
  }
  return pieces;
}
var ARROWS = {
  "scroll-up": "up",
  "scroll-down": "down",
  "scroll-left": "left",
  "scroll-right": "right"
};
function arrowKey(name) {
  return {
    name,
    text: "",
    base: name,
    event: "press",
    ctrl: false,
    alt: false,
    shift: false,
    alone: true
  };
}
function wheeled(item) {
  return item.mouse !== void 0 && item.mouse.action.startsWith("scroll-");
}
function navigation(item) {
  if (item.mouse) {
    return wheeled(item);
  }
  return item.name === "up" || item.name === "down" || item.name === "left" || item.name === "right" || item.name === "home" || item.name === "end" || item.name === "pageup" || item.name === "pagedown";
}
var UNHANDLED = 0;
var COMPONENT = 1;
var APP = 2;
function inside(rect, x, y) {
  return x >= rect.x && y >= rect.y && x < rect.x + rect.columns && y < rect.y + rect.rows;
}
function positive(value, fallback) {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}
function sameBytes(first, second) {
  if (first.length !== second.length) {
    return false;
  }
  for (let index = 0; index < first.length; index++) {
    if (first[index] !== second[index]) {
      return false;
    }
  }
  return true;
}
var ANIMATION_INTERVAL = 1e3 / 60;
var SYNC_START = "\x1B[?2026h";
var FPS_WINDOW = 240;
function createLoop(options, columns, rows, clock) {
  const styles = createStyles();
  let cells = createCells(columns, rows);
  let dirty = true;
  let unpainted = false;
  let scheduled = null;
  const frame = createFrame(cells, styles, () => {
    dirty = true;
    scheduled?.();
  }, options.theme ?? defaultTheme, mergeGlyphs(defaultGlyphs, options.glyphs), mergeSpacing(defaultSpacing, options.spacing));
  frame.animate = () => {
    frame.animating = true;
  };
  frame.focusHooks = {
    getHeard: () => focusHeard,
    reason: () => focusReason,
    setHeard: (part) => {
      focusHeard = part;
    },
    setReason: (reason) => {
      focusReason = reason;
    },
    deliver: deliverFocus,
    compose,
    snapshot: () => ({
      layers: openLayers.slice(),
      saved: new Map(savedFocus)
    }),
    restore: (snapshot) => {
      openLayers.length = 0;
      for (const layer of snapshot.layers) {
        openLayers.push(layer);
      }
      savedFocus.clear();
      snapshot.saved.forEach((saved, id) => savedFocus.set(id, saved));
    }
  };
  frame.focus = focus;
  frame.focusComponent = focusComponent;
  function draw(again = false) {
    const generation = styles.generation();
    const now = clock();
    frame.delta = frame.generation ? Math.max(0, now - frame.time) : 0;
    frame.time = now;
    beginDraw(frame);
    try {
      compose();
    } finally {
      endDraw();
    }
    takeControlledChange();
    if (!again && styles.generation() !== generation) {
      draw(true);
    }
  }
  let focusReason = "auto";
  let focusHeard = null;
  const savedFocus = /* @__PURE__ */ new Map();
  const openLayers = [];
  function topLayer() {
    return frame.layers.length ? frame.layers[frame.layers.length - 1] ?? null : null;
  }
  function modalOpen() {
    for (let index = 0; index < frame.layers.length; index++) {
      if (frame.layers[index]?.modal) {
        return true;
      }
    }
    return false;
  }
  function allowedOwner(owner) {
    return !frame.keysFirstAllowed || owner === "" || frame.keysFirstAllowed(owner);
  }
  function candidates() {
    return modalOpen() ? frame.focusables.filter((item) => item.trapped) : frame.focusables;
  }
  function eligible() {
    return candidates().filter((item) => !item.disabled);
  }
  function tabOrder() {
    const all = eligible();
    const ranked = all.filter((item) => item.tabIndex !== void 0 && (item.tabIndex ?? 0) >= 0);
    ranked.sort((left, right) => (left.tabIndex ?? 0) - (right.tabIndex ?? 0));
    return ranked.concat(all.filter((item) => item.tabIndex === void 0));
  }
  function targetOf(id) {
    return frame.focusables.find((item) => item.id === id) ?? frame.focusables.find((item) => item.root === id && !item.disabled);
  }
  function layerTarget(id) {
    const exact = frame.focusables.find((item) => item.id === id);
    if (exact) {
      return exact.disabled ? void 0 : exact;
    }
    return frame.focusables.find((item) => item.root === id && !item.disabled);
  }
  function focusOn(target, reason) {
    if (!target || target.disabled) {
      return false;
    }
    if (modalOpen() && !target.trapped) {
      return false;
    }
    if (frame.focused !== target.id) {
      frame.focused = target.id;
      focusReason = reason;
      frame.redraw();
    }
    return true;
  }
  function focus(id, reason = "programmatic") {
    return focusOn(targetOf(id), reason);
  }
  function focusComponent(id) {
    return focusOn(frame.focusables.find((item) => item.root === id && !item.disabled), "programmatic");
  }
  function deliverFocus(allowed) {
    const next = frame.focusables.find((item) => item.id === frame.focused) ?? null;
    if ((next?.id ?? "") === (focusHeard?.id ?? "")) {
      focusHeard = next;
      return false;
    }
    if (next && allowed && !allowed(next.root)) {
      return false;
    }
    const reason = next ? focusReason : "removed";
    if (focusHeard) {
      focusHeard.onBlur?.({ id: focusHeard.root, part: focusHeard.id, reason });
    }
    if (next) {
      next.onFocus?.({ id: next.root, part: next.id, reason });
    }
    focusHeard = next;
    focusReason = "auto";
    return true;
  }
  function compose() {
    dirty = false;
    unpainted = true;
    frame.surfaceUsed = false;
    clear(cells);
    frame.focusables.length = 0;
    frame.seen.clear();
    frame.suffixes.clear();
    frame.generation++;
    frame.cursor = null;
    frame.trapDepth = 0;
    frame.layers.length = 0;
    frame.trapIds.length = 0;
    frame.agents.length = 0;
    frame.privateParts.length = 0;
    frame.regions.length = 0;
    frame.owner = "";
    frame.blocked = false;
    frame.keysHandler = null;
    frame.keysHandlerOwner = "";
    frame.animating = false;
    const before2 = frame.focused;
    options.view(frame);
    const layers = frame.layers;
    let restored = "";
    let finalTarget = "";
    for (let index = openLayers.length - 1; index >= 0; index--) {
      const closed = openLayers[index];
      if (!closed) {
        continue;
      }
      let open = false;
      for (let next = 0; next < layers.length; next++) {
        if (layers[next]?.id === closed.id) {
          open = true;
          break;
        }
      }
      if (open) {
        continue;
      }
      if (closed.finalFocus) {
        finalTarget = closed.finalFocus;
      }
      if (closed.restoreFocus) {
        const saved = savedFocus.get(closed.id);
        if (saved !== void 0) {
          restored = saved;
        }
      }
      savedFocus.delete(closed.id);
    }
    let opened = null;
    for (let index = 0; index < layers.length; index++) {
      const layer = layers[index];
      if (!layer) {
        continue;
      }
      let known = false;
      for (let previous = 0; previous < openLayers.length; previous++) {
        if (openLayers[previous]?.id === layer.id) {
          known = true;
          break;
        }
      }
      if (known) {
        continue;
      }
      if (layer.restoreFocus && (layer.modal || layer.initialFocus)) {
        savedFocus.set(layer.id, before2);
      }
      if (layer.initialFocus || layer.modal) {
        opened = layer;
      }
    }
    openLayers.length = 0;
    for (let index = 0; index < layers.length; index++) {
      const layer = layers[index];
      if (layer) {
        openLayers.push(layer);
      }
    }
    let refocus = false;
    if (opened) {
      let next = opened.initialFocus ? layerTarget(opened.initialFocus) : void 0;
      if (next && modalOpen() && !next.trapped) {
        next = void 0;
      }
      if (!next && opened.modal) {
        const members = eligible().filter((item) => item.trap === opened.id);
        next = members.find((item) => item.autoFocus) ?? members[0];
      }
      if (next && frame.focused !== next.id) {
        frame.focused = next.id;
        focusReason = "auto";
        refocus = true;
      }
    }
    let back = finalTarget ? layerTarget(finalTarget) : void 0;
    if (back && modalOpen() && !back.trapped) {
      back = void 0;
    }
    if (!back && restored) {
      back = eligible().find((item) => item.id === restored);
    }
    if (back) {
      if (frame.focused !== back.id) {
        frame.focused = back.id;
        focusReason = "restore";
        refocus = true;
      }
    }
    const restoring = restored !== "" || finalTarget !== "";
    const order = eligible();
    if (order.length && !order.some((item) => item.id === frame.focused)) {
      const next = restoring ? order[0] : order.find((item) => item.autoFocus) ?? order[0];
      frame.focused = next.id;
      focusReason = restoring ? "restore" : "auto";
      compose();
      return;
    }
    if (!order.length && frame.focused) {
      frame.focused = "";
      focusReason = "removed";
      refocus = true;
    }
    if (refocus) {
      compose();
      return;
    }
    if (!frame.focusTransaction?.record()) {
      deliverFocus();
    }
  }
  function key2(item) {
    const handled = route(item) !== UNHANDLED;
    if (dirty) {
      draw();
    }
    return handled;
  }
  function keys(items, unhandled) {
    let wheelBefore = false;
    for (let index = 0; index < items.length; index++) {
      const item = items[index];
      const moves = navigation(item);
      const wheel = wheeled(item);
      if (dirty && (wheel ? !wheelBefore : !moves)) {
        draw();
      }
      const handled = route(item);
      if (handled === UNHANDLED && unhandled) {
        unhandled(item);
      }
      const controlled = takeControlledChange();
      const shares = moves && handled === COMPONENT && !controlled;
      if (dirty && (!shares || index === items.length - 1)) {
        draw();
      }
      wheelBefore = wheel;
    }
  }
  const held = /* @__PURE__ */ new Map();
  let releases = false;
  frame.held = (name) => {
    const at = held.get(name);
    if (at === void 0) {
      return false;
    }
    return releases || clock() - at < HOLD_WITHOUT_RELEASE;
  };
  function track(item) {
    if (item.name === "blur") {
      held.clear();
      options.onFocusChange?.(false);
      return true;
    }
    if (item.name === "focus") {
      options.onFocusChange?.(true);
      return true;
    }
    if (item.event === "release") {
      releases = true;
      held.delete(item.base);
      return true;
    }
    if (item.name !== "paste" && item.name !== "reply") {
      held.set(item.base, clock());
    }
    return item.name === "shift" || item.name === "ctrl" || item.name === "alt";
  }
  frame.mouse = options.mouse === true || typeof options.mouse === "object" && options.mouse !== null;
  frame.wheelRows = positive(options.wheelRows, 3);
  const surfaces = options.surfaces !== false && (options.colors ?? colorDepthOf(process.env)) === "truecolor";
  frame.surfaces = surfaces;
  function setBackground(background) {
    if (background === null || background === frame.background) {
      return;
    }
    frame.background = background;
    if (!surfaces) {
      return;
    }
    frame.tint = surfaceFor(background);
    if (frame.surfaceUsed) {
      frame.redraw();
    }
  }
  function unhandledMouse(item) {
    if (modalOpen()) {
      return UNHANDLED;
    }
    if (options.keys?.(item, frame)) {
      frame.redraw();
      return APP;
    }
    return UNHANDLED;
  }
  function point(item, mouse) {
    frame.pointer.x = mouse.x;
    frame.pointer.y = mouse.y;
    const top = topLayer();
    const outsideOwner = top?.onOutsidePressOwner ?? "";
    if (top?.onOutsidePress && mouse.action === "press") {
      const on = top.contains ? top.contains(mouse.x, mouse.y) : inside(top.rect, mouse.x, mouse.y);
      if (!on && allowedOwner(outsideOwner) && top.onOutsidePress(item)) {
        frame.redraw();
        return COMPONENT;
      }
    }
    const trapping = modalOpen();
    const regions = frame.regions;
    if (mouse.action.startsWith("scroll-") && !options.wheelAsArrows) {
      for (let index = regions.length - 1; index >= 0; index--) {
        const region = regions[index];
        if (!region || trapping && !region.trapped || !inside(region.rect, mouse.x, mouse.y)) {
          continue;
        }
        if (region.disabled) {
          continue;
        }
        frame.pointerRoot = region.root;
        const took = region.wheel?.(item) === true || region.mouse?.(item) === true;
        frame.pointerRoot = "";
        if (took) {
          frame.redraw();
          return COMPONENT;
        }
      }
      return trapping ? UNHANDLED : unhandledMouse(item);
    }
    for (let index = regions.length - 1; index >= 0; index--) {
      const region = regions[index];
      if (!region || trapping && !region.trapped || !inside(region.rect, mouse.x, mouse.y)) {
        continue;
      }
      const click = mouse.action === "press" && mouse.button === "left";
      if (click && region.owner && !region.disabled) {
        focus(region.owner, "click");
      }
      let tookMouse = false;
      if (!region.disabled) {
        frame.pointerRoot = region.root;
        tookMouse = region.mouse?.(item) === true;
        frame.pointerRoot = "";
      }
      if (tookMouse) {
        frame.redraw();
        return COMPONENT;
      }
      if (click && !region.disabled && (region.owner || region.press)) {
        frame.pointerRoot = region.root;
        region.press?.(item);
        frame.pointerRoot = "";
        frame.redraw();
        return COMPONENT;
      }
      const arrow = ARROWS[mouse.action];
      if (arrow && !region.disabled) {
        const owner = region.owner ? targetOf(region.owner) : void 0;
        if (region.keys?.(arrowKey(arrow))) {
          frame.redraw();
          return COMPONENT;
        }
        if (owner && owner.keys !== region.keys && owner.keys(arrowKey(arrow))) {
          frame.redraw();
          return COMPONENT;
        }
      }
    }
    if (trapping) {
      return UNHANDLED;
    }
    return unhandledMouse(item);
  }
  function route(item) {
    if (item.name === "reply") {
      setBackground(backgroundFrom(item.text));
    }
    if (frame.captureKey !== null) {
      const result = frame.captureKey(item);
      if (result === 3) {
        return unhandledMouse(item);
      }
      if (result !== 0) {
        frame.redraw();
        return result === 2 ? APP : COMPONENT;
      }
    }
    if (track(item)) {
      return UNHANDLED;
    }
    if (item.mouse) {
      return point(item, item.mouse);
    }
    const top = topLayer();
    const firstOwner = top?.keysFirstOwner ?? "";
    if (top?.keysFirst && allowedOwner(firstOwner) && top.keysFirst(item)) {
      frame.redraw();
      return APP;
    }
    if (frame.keysFirstAllowed) {
      const current = frame.focusables.find((candidate) => candidate.id === frame.focused);
      if (current && !frame.keysFirstAllowed(current.root)) {
        return UNHANDLED;
      }
    }
    if (item.name === "tab" && !item.ctrl && !item.alt || matchesShortcut(item, "shift+tab")) {
      const current = eligible().find((candidate) => candidate.id === frame.focused);
      if (current?.acceptsTab && current.keys(item)) {
        frame.redraw();
        return COMPONENT;
      }
      const order = tabOrder();
      if (order.length && item.name !== "paste") {
        const at = order.findIndex((candidate) => candidate.id === frame.focused);
        if (at < 0) {
          frame.focused = order[item.shift ? order.length - 1 : 0].id;
          focusReason = item.shift ? "shift-tab" : "tab";
        } else {
          const step = item.shift ? order.length - 1 : 1;
          frame.focused = order[(at + step) % order.length].id;
          focusReason = item.shift ? "shift-tab" : "tab";
        }
        frame.redraw();
        return COMPONENT;
      }
    }
    const focused = eligible().find((candidate) => candidate.id === frame.focused);
    if (focused?.keys(item)) {
      frame.redraw();
      return COMPONENT;
    }
    const keysOwner = top?.keysOwner ?? "";
    if (top?.keys && allowedOwner(keysOwner) && top.keys(item)) {
      frame.redraw();
      return APP;
    }
    const escapeOwner = top?.onEscapeOwner ?? "";
    if (item.name === "escape" && top?.onEscape && allowedOwner(escapeOwner) && top.onEscape(item)) {
      frame.redraw();
      return APP;
    }
    if (modalOpen()) {
      return UNHANDLED;
    }
    if (options.keys?.(item, frame)) {
      frame.redraw();
      return APP;
    }
    return UNHANDLED;
  }
  function resize(nextColumns, nextRows) {
    cells = createCells(nextColumns, nextRows);
    frame.cells = cells;
    frame.rect = { x: 0, y: 0, columns: nextColumns, rows: nextRows };
    frame.redraw();
  }
  function press(shortcut) {
    const parts = shortcut.split("+");
    const name = parts[parts.length - 1];
    const space = name === "space";
    const single = space || name.length === 1;
    return key2({
      name: single ? "char" : name,
      text: single ? space ? " " : name : "",
      base: single ? space || name === " " ? "space" : name.toLowerCase() : name,
      event: "press",
      ctrl: parts.includes("ctrl"),
      alt: parts.includes("alt"),
      shift: parts.includes("shift"),
      alone: true
    });
  }
  function type(text2) {
    for (const char of text2) {
      key2({
        name: "char",
        text: char,
        base: char === " " ? "space" : char.toLowerCase(),
        event: "press",
        ctrl: false,
        alt: false,
        shift: false,
        alone: true
      });
    }
  }
  function screen() {
    const lines = [];
    for (let row = 0; row < frame.cells.rows; row++) {
      lines.push(rowText(frame.cells, row).trimEnd());
    }
    return lines;
  }
  return {
    frame,
    styles,
    surfaces,
    setBackground,
    draw,
    key: key2,
    keys,
    press,
    type,
    screen,
    resize,
    get dirty() {
      return dirty;
    },
    /** Takes the frame drawn since the last call, if there is one. */
    takeFrame: () => {
      const fresh = unpainted;
      unpainted = false;
      return fresh;
    },
    onDirty: (callback) => {
      scheduled = callback;
    }
  };
}
function runApp(options) {
  const agent = options.agent;
  const mcp = agent?.serve() ?? false;
  let terminal = null;
  const inline = options.rows !== void 0;
  const height = (screen) => inline ? Math.max(1, Math.min(options.rows ?? 1, screen)) : screen;
  const columns = options.output ? options.output.columns || 80 : process.stdout.columns || 80;
  const rows = height(options.output ? options.output.rows || 24 : process.stdout.rows || 24);
  const started = performance.now();
  const clock = () => performance.now() - started;
  const loop = createLoop(options, columns, rows, clock);
  const capture = options.mouse === void 0 || options.mouse === false ? true : options.mouse;
  let wantedMouse = loop.frame.mouse;
  let asked = false;
  const plain = plainOutput(process.env, options.output ? options.output.isTTY === true : process.stdout.isTTY === true);
  const renderer = createRenderer(loop.styles, {
    colors: options.colors ?? colorDepthOf(process.env),
    inline,
    plain
  });
  let pending = false;
  let shown = null;
  const painted = new Float64Array(FPS_WINDOW);
  let paints = 0;
  const interval = options.fps && options.fps > 0 ? 1e3 / options.fps : 0;
  let ticker = null;
  let animator = null;
  let due = 0;
  let stoppedWith = null;
  let awaiting = false;
  let halted = false;
  let settleDone = null;
  const completion = new Promise((resolve) => {
    settleDone = resolve;
  });
  function finish(code) {
    if (stoppedWith !== null) {
      return;
    }
    stoppedWith = code;
    settleDone?.(code);
  }
  function measure(now) {
    let count = 0;
    const kept = Math.min(paints, FPS_WINDOW);
    for (let index = 0; index < kept; index++) {
      if (now - (painted[index] ?? 0) < 1e3) {
        count++;
      }
    }
    return count;
  }
  function paint(final = false) {
    pending = false;
    if (!terminal || halted) {
      return;
    }
    if (loop.dirty) {
      loop.frame.fps = measure(clock());
      loop.draw();
    }
    if (loop.frame.mouse !== wantedMouse) {
      wantedMouse = loop.frame.mouse;
      terminal.setMouse(wantedMouse ? capture : false);
    }
    if (!loop.takeFrame()) {
      return;
    }
    if ((!plain || inline) && loop.frame.animating && !interval && !animator) {
      animator = setTimeout(animateFrame, ANIMATION_INTERVAL);
    }
    if (!plain) {
      const graphics = loop.frame.graphicsOut;
      if (graphics.length) {
        terminal.write(SYNC_START);
        for (const piece of graphics) {
          if (passthrough) {
            for (const wrapped of passthroughPieces(piece)) {
              terminal.write(wrapped);
            }
          } else {
            terminal.write(piece);
          }
        }
        graphics.length = 0;
      }
    }
    if (!plain) {
      const shape = renderer.shapeBytes(loop.frame.cursor);
      if (shape.length) {
        terminal.write(shape);
      }
    }
    const bytes = renderer.render(loop.frame.cells, loop.frame.cursor);
    if (plain) {
      if (!inline && !final) {
        return;
      }
      if (shown && sameBytes(shown, bytes)) {
        return;
      }
      shown = bytes.slice();
    }
    terminal.write(bytes);
    if (!asked && !final && !plain && loop.surfaces && loop.frame.surfaceUsed && process.env.TERM !== "linux") {
      asked = true;
      terminal.askBackground();
    }
    painted[paints % FPS_WINDOW] = clock();
    paints++;
  }
  function animateFrame() {
    animator = null;
    if (terminal && !halted) {
      loop.frame.redraw();
    }
  }
  function tick() {
    ticker = null;
    if (!terminal || halted) {
      return;
    }
    loop.frame.redraw();
    const now = clock();
    due = Math.max(due + interval, now);
    ticker = setTimeout(tick, due - now);
  }
  loop.onDirty(() => {
    if (!pending && !halted) {
      pending = true;
      setImmediate(paint);
    }
  });
  function halt() {
    halted = true;
    if (ticker) {
      clearTimeout(ticker);
      ticker = null;
    }
    if (animator) {
      clearTimeout(animator);
      animator = null;
    }
  }
  function release() {
    if (ticker) {
      clearTimeout(ticker);
      ticker = null;
    }
    if (animator) {
      clearTimeout(animator);
      animator = null;
    }
    loop.frame.redraw();
    paint(true);
    terminal?.restore();
    terminal = null;
  }
  function stop() {
    release();
    finish(0);
  }
  function exit(code = 0) {
    release();
    finish(code);
    process.exit(code);
  }
  function interrupt(code) {
    release();
    finish(code);
    if (awaiting) {
      process.exitCode = code;
    } else {
      process.exit(code);
    }
  }
  const app = {
    frame: loop.frame,
    stop,
    exit,
    /**
     * A promise that settles when the app stops, with the code it stopped with: 0 for `stop`,
     * `exit`'s code, or 130 for an unhandled Ctrl+C. Calling it takes over Ctrl+C: the terminal
     * is given back and the promise settles, instead of the process exiting at once.
     */
    done: () => {
      awaiting = true;
      return completion;
    },
    redraw: () => loop.frame.redraw(),
    /**
     * Moves the focus to a part by its id, or to a component's id for its first part that takes
     * keys. False when it isn't drawn, takes no keys, or a dialog keeps it out.
     */
    focus: (id) => {
      const moved = loop.frame.focus(id);
      if (moved) {
        paint();
      }
      return moved;
    },
    /** The id of the part with the focus, or "" when none takes it. */
    focused: () => loop.frame.focused,
    /** Draws now what changed, instead of on the next turn of the event loop. */
    settle: paint,
    press: (shortcut) => {
      loop.press(shortcut);
      paint();
    },
    type: (text2) => {
      loop.type(text2);
      paint();
    },
    screen: () => {
      paint();
      return loop.screen();
    }
  };
  if (mcp) {
    return app;
  }
  loop.frame.copy = (value) => {
    terminal?.copy(value);
  };
  const passthrough = !plain && options.graphicsPassthrough === true;
  loop.frame.graphics = !plain && (graphicsOf(process.env) || passthrough) && (options.colors ?? colorDepthOf(process.env)) === "truecolor";
  function unhandled(item) {
    if (matchesShortcut(item, "ctrl+c")) {
      interrupt(130);
    } else if (matchesShortcut(item, "ctrl+z")) {
      terminal?.suspend();
    }
  }
  terminal = bindTerminal({
    input: options.input,
    output: options.output,
    inline,
    plain,
    keyEvents: options.heldKeys ?? false,
    keyDelays: options.keyDelays,
    mouse: inline ? false : options.mouse ?? false,
    onSignal: options.onSignal,
    onSignalStart: halt,
    onKey: (item) => {
      if (!loop.key(item)) {
        unhandled(item);
      }
    },
    onKeys: (items) => loop.keys(items, unhandled),
    onResize: (size) => {
      renderer.resize(size.columns);
      loop.resize(size.columns, height(size.rows));
    },
    onPixels: (cell, screen) => {
      loop.frame.cellSize = cell;
      loop.frame.pixelSize = screen;
      loop.frame.redraw();
      paint();
    },
    onRestore: () => inline ? renderer.leave() : renderer.shapeReset(),
    onResume: () => {
      renderer.invalidate();
      loop.frame.redraw();
      paint();
    }
  });
  paint();
  if (interval) {
    due = clock();
    tick();
  }
  agent?.listen(app);
  return app;
}
function mouseReport(code, x, y, end) {
  return `\x1B[<${code};${Math.max(0, x | 0) + 1};${Math.max(0, y | 0) + 1}${end}`;
}
function hex(value) {
  return `#${(value & 16777215).toString(16).padStart(6, "0")}`;
}
function colorName(value) {
  if (value < 0) {
    return "default";
  }
  return value >= RGB ? hex(value) : value;
}
function createTestApp(options) {
  let now = 0;
  const loop = createLoop(options, options.columns ?? 80, options.rows ?? 24, () => now);
  const reader = createKeyReader(options.keyDelays);
  let cellReport = options.cellSize ?? null;
  let screenReport = options.pixelSize ?? null;
  function applyPixels() {
    const rect = loop.frame.rect;
    const columns = Math.max(1, rect.columns);
    const rows = Math.max(1, rect.rows);
    loop.frame.cellSize = cellReport ? cellReport : screenReport ? {
      width: Math.max(1, Math.round(screenReport.width / columns)),
      height: Math.max(1, Math.round(screenReport.height / rows))
    } : null;
    loop.frame.pixelSize = screenReport ? screenReport : cellReport ? { width: cellReport.width * columns, height: cellReport.height * rows } : null;
  }
  applyPixels();
  let flushAt = 0;
  const copied = [];
  loop.frame.copy = (value) => {
    copied.push(value);
  };
  loop.frame.graphics = options.graphics ?? false;
  loop.setBackground(options.background ?? null);
  loop.draw();
  function settle() {
    if (loop.dirty) {
      loop.draw();
    }
  }
  function input(data) {
    loop.keys(reader.read(data));
    const delay = reader.flushDelay();
    flushAt = delay > 0 ? now + delay : 0;
    settle();
  }
  return {
    frame: loop.frame,
    /** Sends what the terminal would: `"\r"`, `"\x1b[B"`, a bracketed paste. */
    input,
    /** Presses one key by its shortcut: `"down"`, `"enter"`, `"space"`, `"ctrl+k"`, `"x"`. */
    press(shortcut) {
      loop.press(shortcut);
      settle();
    },
    /** Types text one keystroke at a time. */
    type(text2) {
      loop.type(text2);
      settle();
    },
    /** The screen as lines of text, without trailing spaces. */
    screen() {
      settle();
      return loop.screen();
    },
    /** Draws now what changed. */
    settle,
    /**
     * Clicks the left button on a cell, counted from 0 at the top left: a press and a release,
     * as the terminal sends them. Parts take the mouse in an app run with `mouse: true`.
     */
    click(x, y) {
      input(mouseReport(0, x, y, "M") + mouseReport(0, x, y, "m"));
    },
    /** Turns the mouse wheel once over a cell, `"up"` or `"down"`. */
    wheel(x, y, direction) {
      input(mouseReport(direction === "up" ? 64 : 65, x, y, "M"));
    },
    /**
     * Where `text` first is on the screen, from the top, as the cell it starts at: what `click`
     * takes. Null when it isn't on the screen.
     */
    find(text2) {
      settle();
      const cells = loop.frame.cells;
      for (let y = 0; y < cells.rows; y++) {
        const line = rowText(cells, y);
        const at = text2 ? line.indexOf(text2) : -1;
        if (at < 0) {
          continue;
        }
        let x = 0;
        let index = 0;
        const rowStart = y * cells.columns;
        while (x < cells.columns && index < at) {
          index += cellText(cells, rowStart + x).length;
          x++;
        }
        while (x < cells.columns && cells.widths[rowStart + x] === 0) {
          x++;
        }
        return { x, y };
      }
      return null;
    },
    /** A cell of the screen, counted from 0 at the top left: its text and style. */
    cell(x, y) {
      settle();
      const cells = loop.frame.cells;
      const styles = loop.styles;
      const onScreen = x >= 0 && y >= 0 && x < cells.columns && y < cells.rows;
      const at = onScreen ? (y | 0) * cells.columns + (x | 0) : -1;
      const id = at >= 0 ? (cells.styles[at] ?? 0) >>> 0 : 0;
      const packed = id >= PACKED;
      const attrs = packed ? 0 : styles.attributes[id] ?? 0;
      const cell = {
        text: at >= 0 ? cellText(cells, at) : "",
        fg: packed ? hex(packedColor(id, false)) : colorName(styles.foregrounds[id] ?? -1),
        bg: packed ? hex(packedColor(id, true)) : colorName(styles.backgrounds[id] ?? -1),
        bold: (attrs & BOLD) !== 0,
        dim: (attrs & DIM) !== 0,
        italic: (attrs & ITALIC) !== 0,
        underline: (attrs & UNDERLINE) !== 0,
        inverse: (attrs & INVERSE) !== 0,
        strikethrough: (attrs & STRIKETHROUGH) !== 0,
        link: packed ? "" : styles.links[id] ?? ""
      };
      return cell;
    },
    /**
     * Moves the app's clock on by `ms` and draws: with `fps`, or after a frame that called
     * `animate`, a frame as the timer would; otherwise only what changed.
     */
    advance(ms) {
      now += Math.max(0, ms);
      if (flushAt > 0 && now >= flushAt) {
        flushAt = 0;
        loop.keys(reader.flush());
      }
      if (options.fps && options.fps > 0 || loop.frame.animating) {
        loop.frame.redraw();
      }
      settle();
    },
    /** What images sent the terminal, and empties it: their data and placements. */
    graphics: () => {
      let out = "";
      for (const piece of loop.frame.graphicsOut.splice(0)) {
        for (let at = 0; at < piece.length; at += 8192) {
          out += String.fromCharCode(...piece.subarray(at, at + 8192));
        }
      }
      return out;
    },
    /** What the app put on the clipboard, oldest first. */
    copied: () => copied.slice(),
    /**
     * Moves the focus to a part by its id, or to a component's id for its first part that takes
     * keys. False when it isn't drawn, takes no keys, or a dialog keeps it out.
     */
    focus(id) {
      const moved = loop.frame.focus(id);
      settle();
      return moved;
    },
    /** The id of the part with the focus. */
    focused: () => loop.frame.focused,
    /**
     * Changes the screen's size, as a terminal would: the screen's pixel report describes the old
     * window, so it's dropped unless given again. A cell's report still holds and gives the new
     * screen's size.
     */
    resize(columns, rows, pixels = {}) {
      loop.resize(columns, rows);
      screenReport = pixels.pixelSize ?? null;
      if (pixels.cellSize) {
        cellReport = pixels.cellSize;
      }
      applyPixels();
      settle();
    }
  };
}

// package/dist/behaviors/list-navigation.js
function edgeIndex(count, direction, isDisabled) {
  let index = direction > 0 ? 0 : count - 1;
  if (isDisabled === void 0) {
    return index;
  }
  for (let moved = 0; moved < count; moved++) {
    if (!isDisabled(index)) {
      return index;
    }
    index += direction;
  }
  return null;
}
function createNavigationState(options = {}) {
  return {
    loop: options.loop,
    page: options.page,
    orientation: options.orientation,
    checkedValues: null,
    valueIsDisabled: null
  };
}
function hintedIndex(items, value, hint) {
  if (hint >= 0 && hint < items.length && items[hint]?.value === value) {
    return hint;
  }
  for (let index = 0; index < items.length; index++) {
    if (items[index]?.value === value) {
      return index;
    }
  }
  return -1;
}
function loopSetting(state) {
  const value = state.loop;
  return value === void 0 ? false : typeof value === "function" ? value() : value;
}
function pageSetting(state) {
  const value = state.page;
  return Math.max(1, value === void 0 ? 10 : typeof value === "function" ? value() : value);
}
function orientationSetting(state) {
  const value = state.orientation;
  return value === void 0 ? "vertical" : typeof value === "function" ? value() : value;
}
function stepIndex(state, count, at, by, isDisabled) {
  const last = count - 1;
  const loop = loopSetting(state);
  let next;
  if (at < 0) {
    next = by > 0 ? 0 : last;
  } else {
    next = at + by;
    if (loop && (next < 0 || next > last) && Math.abs(by) === 1) {
      next = next < 0 ? last : 0;
    } else {
      next = Math.max(0, Math.min(last, next));
    }
  }
  if (isDisabled === void 0) {
    return next;
  }
  if (!isDisabled(next)) {
    return next;
  }
  const direction = by > 0 ? 1 : -1;
  const wraps = loop && Math.abs(by) === 1;
  let index = next;
  for (let moved = 0; moved < count; moved++) {
    index += direction;
    if (index < 0 || index > last) {
      if (!wraps) {
        break;
      }
      index = direction > 0 ? 0 : last;
    }
    if (!isDisabled(index)) {
      return index;
    }
  }
  if (at >= 0 && at <= last) {
    const back = -direction;
    for (let scan = next + back; back > 0 ? scan <= at : scan >= at; scan += back) {
      if (!isDisabled(scan)) {
        return scan;
      }
    }
  }
  return null;
}
function navigationMoveIndex(state, count, at, key2, isDisabled) {
  if (!count || key2.alt) {
    return null;
  }
  const orientation = orientationSetting(state);
  const vertical = orientation !== "horizontal";
  const horizontal = orientation !== "vertical";
  if (vertical && (key2.name === "down" || key2.ctrl && key2.name === "char" && key2.text === "n")) {
    return stepIndex(state, count, at, 1, isDisabled);
  }
  if (vertical && (key2.name === "up" || key2.ctrl && key2.name === "char" && key2.text === "p")) {
    return stepIndex(state, count, at, -1, isDisabled);
  }
  if (horizontal && key2.name === "left") {
    return stepIndex(state, count, at, -1, isDisabled);
  }
  if (horizontal && key2.name === "right") {
    return stepIndex(state, count, at, 1, isDisabled);
  }
  if (key2.name === "home" && !key2.ctrl) {
    return edgeIndex(count, 1, isDisabled);
  }
  if (key2.name === "end" && !key2.ctrl) {
    return edgeIndex(count, -1, isDisabled);
  }
  if (key2.name === "pagedown") {
    return stepIndex(state, count, at, pageSetting(state), isDisabled);
  }
  if (key2.name === "pageup") {
    return stepIndex(state, count, at, -pageSetting(state), isDisabled);
  }
  return null;
}
function indexIsDisabled(state, index) {
  const values = state.checkedValues;
  const check = state.valueIsDisabled;
  return values === null || check === null ? false : check(values[index] ?? "");
}
function navigationMove(state, values, current, key2, isDisabled) {
  if (isDisabled === void 0) {
    const index2 = navigationMoveIndex(state, values.length, values.indexOf(current), key2);
    return index2 === null ? null : values[index2] ?? null;
  }
  state.checkedValues = values;
  state.valueIsDisabled = isDisabled;
  const index = navigationMoveIndex(state, values.length, values.indexOf(current), key2, (position) => indexIsDisabled(state, position));
  state.checkedValues = null;
  state.valueIsDisabled = null;
  return index === null ? null : values[index] ?? null;
}
function createListNavigation(options = {}) {
  const state = createNavigationState(options);
  return {
    /** Where a key moves the highlight of `values`, or the next enabled value; null when none. */
    move: (values, current, key2, isDisabled) => navigationMove(state, values, current, key2, isDisabled),
    /**
     * Where a key moves the highlight from index `at` of `count` items, -1 for none; null when it
     * doesn't move it or when every item is disabled.
     */
    moveIndex: (count, at, key2, isDisabled) => navigationMoveIndex(state, count, at, key2, isDisabled)
  };
}

// package/dist/behaviors/scroll.js
function anchoredOffset(offset, previousTotal, total, rows, anchor) {
  const most = Math.max(0, total - Math.max(0, rows));
  if (anchor !== "end" || previousTotal < 0 || total === previousTotal) {
    return Math.max(0, Math.min(offset, most));
  }
  return Math.max(0, Math.min(most, offset + (total - previousTotal)));
}
function scrollIntoView(offset, index, rows, total) {
  const most = Math.max(0, total - rows);
  let next = offset;
  if (index < next) {
    next = index;
  } else if (index >= next + rows) {
    next = index - rows + 1;
  }
  return Math.max(0, Math.min(most, next));
}
function scrollByKey(offset, key2, rows, total) {
  const most = Math.max(0, total - rows);
  const page = Math.max(1, rows - 1);
  let next = offset;
  if (key2.name === "down" || key2.ctrl && key2.name === "char" && key2.text === "n") {
    next += 1;
  } else if (key2.name === "up" || key2.ctrl && key2.name === "char" && key2.text === "p") {
    next -= 1;
  } else if (key2.name === "pagedown" || key2.name === "char" && key2.text === " " && !key2.ctrl) {
    next += page;
  } else if (key2.name === "pageup") {
    next -= page;
  } else if (key2.name === "home") {
    next = 0;
  } else if (key2.name === "end") {
    next = most;
  } else {
    return null;
  }
  return Math.max(0, Math.min(most, next));
}
function wheelOffset(offset, ticks, rows, total, step = 3) {
  const most = Math.max(0, total - Math.max(0, rows));
  const size = Number.isFinite(step) && step > 0 ? Math.floor(step) : 3;
  return Math.max(0, Math.min(most, offset + ticks * size));
}
function wheelSteps(key2) {
  const action = key2.mouse?.action;
  return action === "scroll-up" ? -1 : action === "scroll-down" ? 1 : 0;
}
function wheelKey(key2) {
  const action = key2.mouse?.action;
  const name = action === "scroll-up" ? "up" : action === "scroll-down" ? "down" : action === "scroll-left" ? "left" : action === "scroll-right" ? "right" : null;
  return name === null ? null : {
    name,
    text: "",
    base: name,
    event: "press",
    ctrl: false,
    alt: false,
    shift: false,
    alone: true
  };
}
function createScroll(options) {
  let rows = 0;
  let shown = 0;
  let shownTotal = -1;
  let sticking = true;
  let given = options.offset.get();
  let reported = 0;
  let revealAt = -1;
  const thumbValue = { top: 0, height: 0 };
  function limitOf(total) {
    return Math.max(0, total - rows);
  }
  function settle(viewportRows) {
    rows = Math.max(0, Math.floor(viewportRows));
    const total = options.total();
    const limit = limitOf(total);
    const raw = options.offset.get();
    if (raw !== given) {
      given = raw;
      const wanted = Math.max(0, Math.min(limit, raw));
      shown = wanted;
      reported = wanted;
      if (wanted !== raw) {
        options.offset.set(wanted, "follow", null);
        given = options.offset.get();
      }
    } else if (sticking && options.stickToEnd?.() === true) {
      shown = limit;
    } else if (shownTotal < 0) {
      const wanted = Math.max(0, Math.min(limit, raw));
      shown = wanted;
      reported = wanted;
      if (wanted !== raw) {
        options.offset.set(wanted, "follow", null);
        given = options.offset.get();
      }
    } else {
      const next = anchoredOffset(shown, shownTotal, total, rows, options.anchor?.() ?? "top");
      if (next !== shown) {
        const accepted = options.offset.set(next, "follow", null);
        reported = next;
        if (accepted && options.offset.get() === next) {
          shown = next;
        }
      }
    }
    shownTotal = total;
    const clamped = Math.max(0, Math.min(limit, shown));
    if (clamped !== shown) {
      shown = clamped;
      if (reported !== clamped) {
        options.offset.set(clamped, "follow", null);
        reported = clamped;
      }
    }
    if (revealAt >= 0) {
      const next = scrollIntoView(shown, revealAt, rows, total);
      revealAt = -1;
      if (next !== shown) {
        const accepted = options.offset.set(next, "follow", null);
        reported = next;
        if (accepted && options.offset.get() === next) {
          shown = next;
        }
      }
    }
    sticking = shown >= limit;
    given = options.offset.get();
    return shown;
  }
  function current() {
    return settle(rows);
  }
  function scrollTo(offset, key2 = null, reason = key2 === null ? "imperative" : "keyboard") {
    const before2 = current();
    const total = options.total();
    const limit = limitOf(total);
    const next = Math.max(0, Math.min(limit, offset));
    const stored = options.offset.get();
    if (next !== before2 || next !== stored) {
      const changed = options.offset.set(next, reason, key2);
      if (options.offset.canceled?.() === true) {
        return false;
      }
      if (!changed && next !== stored) {
        return false;
      }
    }
    const after2 = options.offset.get();
    if (after2 === next) {
      shown = next;
      reported = next;
      shownTotal = total;
      sticking = next >= limit;
      given = after2;
    }
    revealAt = -1;
    return current() !== before2;
  }
  return {
    /** Settles the first row for a view `viewportRows` tall and returns it. */
    settle,
    /** The first row in view. */
    offset: current,
    /** Reveals an item on the next settle, even when it didn't move the highlight. */
    reveal(index) {
      revealAt = index < 0 ? -1 : index;
    },
    /** Scrolls so an item is visible now, and returns the first row in view. */
    scrollToIndex(index, viewportRows) {
      const height = viewportRows === void 0 ? rows : Math.max(0, Math.floor(viewportRows));
      const start = settle(height);
      if (index < 0) {
        return start;
      }
      const next = scrollIntoView(start, index, height, options.total());
      if (next !== start) {
        scrollTo(next, null, "imperative");
      }
      return current();
    },
    /** Scrolls so `offset` is the first row in view, clamped to the content. */
    scrollTo,
    /** Scrolls to the first row. */
    scrollToStart() {
      return scrollTo(0, null, "imperative");
    },
    /** Scrolls to the last page: the newest row of a log. */
    scrollToEnd() {
      return scrollTo(options.total(), null, "imperative");
    },
    /** Whether the first row is in view. */
    isAtStart() {
      return current() === 0;
    },
    /** Whether the last row is in view. */
    isAtEnd() {
      return current() >= limitOf(options.total());
    },
    /** What a key does to the view: arrows by a row, page keys by a page, End to the end. */
    keys(key2) {
      const next = scrollByKey(current(), key2, rows, options.total());
      return next === null ? false : scrollTo(next, key2, "keyboard");
    },
    /**
     * What a wheel report does: `wheelRows` rows, or one row as an arrow when `wheelAsArrows`
     * is set. Returns false at a boundary, so the wheel can bubble to an outer view.
     */
    wheel(key2, fallbackStep) {
      const ticks = wheelSteps(key2);
      if (ticks === 0) {
        return false;
      }
      if (options.wheelAsArrows?.() === true) {
        return scrollTo(current() + ticks, key2, "wheel");
      }
      const step = options.wheelRows ? options.wheelRows() : fallbackStep;
      return scrollTo(wheelOffset(current(), ticks, rows, options.total(), step), key2, "wheel");
    },
    /**
     * The scrollbar thumb in viewport rows, or null when the content fits. The returned object
     * is reused: read `top` and `height` before the next call.
     */
    thumb(viewportRows) {
      const height = Math.max(0, Math.floor(viewportRows));
      const total = options.total();
      if (total <= height) {
        return null;
      }
      const offset = settle(height);
      const most = total - height;
      const size = Math.max(1, Math.round(height * height / total));
      thumbValue.top = most === 0 ? 0 : Math.max(0, Math.round((height - size) * offset / most));
      thumbValue.height = size;
      return thumbValue;
    }
  };
}

// package/dist/behaviors/typeahead.js
function prefixOf(needle) {
  let repeated = needle.length > 1;
  for (let index = 1; repeated && index < needle.length; index++) {
    if (needle[index] !== needle[0]) {
      repeated = false;
    }
  }
  return repeated ? needle[0] : needle;
}
function searchValues(values, labelOf, current, needle, isDisabled) {
  const prefix = prefixOf(needle.toLowerCase());
  const at = values.indexOf(current);
  const start = Math.max(0, at);
  const offset = prefix.length === 1 && at >= 0 ? 1 : 0;
  for (let step = 0; step < values.length; step++) {
    const value = values[(start + offset + step) % values.length];
    if (isDisabled && isDisabled(value)) {
      continue;
    }
    if (labelOf(value).toLowerCase().startsWith(prefix)) {
      return value;
    }
  }
  return null;
}
function searchIndex(count, labelAt, at, needle, isDisabled) {
  const prefix = prefixOf(needle.toLowerCase());
  const start = Math.max(0, at);
  const offset = prefix.length === 1 && at >= 0 ? 1 : 0;
  for (let step = 0; step < count; step++) {
    const index = (start + offset + step) % count;
    if (isDisabled && isDisabled(index)) {
      continue;
    }
    if (labelAt(index).toLowerCase().startsWith(prefix)) {
      return index;
    }
  }
  return null;
}
function createTypeaheadState(options = {}) {
  return {
    timeout: options.timeout ?? 500,
    now: options.now ?? (() => Date.now()),
    query: "",
    last: 0
  };
}
function typed(state, key2) {
  if (key2.name !== "char" || key2.ctrl || key2.alt || key2.text === " ") {
    return null;
  }
  const time = state.now();
  state.query = time - state.last > state.timeout ? key2.text : state.query + key2.text;
  state.last = time;
  return state.query;
}
function typeaheadFind(state, values, labelOf, current, key2, isDisabled) {
  if (!values.length) {
    return null;
  }
  const needle = typed(state, key2);
  if (needle === null) {
    return null;
  }
  const found = searchValues(values, labelOf, current, needle, isDisabled);
  if (found !== null || needle.length === 1) {
    return found;
  }
  state.query = key2.text;
  return searchValues(values, labelOf, current, state.query, isDisabled);
}
function typeaheadFindIndex(state, count, labelAt, at, key2, isDisabled) {
  if (!count) {
    return null;
  }
  const needle = typed(state, key2);
  if (needle === null) {
    return null;
  }
  const found = searchIndex(count, labelAt, at, needle, isDisabled);
  if (found !== null || needle.length === 1) {
    return found;
  }
  state.query = key2.text;
  return searchIndex(count, labelAt, at, state.query, isDisabled);
}
function typeaheadIsTyping(state) {
  return state.query.length > 1 && state.now() - state.last <= state.timeout;
}
function typeaheadReset(state) {
  state.query = "";
  state.last = 0;
}
function createTypeahead(options = {}) {
  const state = createTypeaheadState(options);
  return {
    /** The value whose label starts with the typed query, or null. */
    find: (values, labelOf, current, key2, isDisabled) => typeaheadFind(state, values, labelOf, current, key2, isDisabled),
    /** The index whose label starts with the typed query, or null. */
    findIndex: (count, labelAt, at, key2, isDisabled) => typeaheadFindIndex(state, count, labelAt, at, key2, isDisabled),
    /** Whether a query of more than one letter is still within the timeout. */
    isTyping: () => typeaheadIsTyping(state),
    /** Forgets the query, so the next key starts it. */
    reset: () => typeaheadReset(state)
  };
}

// package/dist/behaviors/selection.js
function createSelectionState() {
  return { anchor: "", base: [], confirmed: null, pending: [] };
}
function selectedOf(options) {
  return options.selected();
}
function hasValue(options, value) {
  return options.has ? options.has(value) : options.selected().includes(value);
}
function canSelect(options, value) {
  return options.selectable ? options.selectable(value) : true;
}
function orderedIn(all, wanted) {
  const selected = new Set(wanted);
  return all.filter((value) => selected.has(value));
}
function ordered(options, values) {
  return orderedIn(options.values(), values);
}
function sameValues(left, right) {
  const counts = /* @__PURE__ */ new Map();
  for (let index = 0; index < right.length; index++) {
    const value = right[index];
    const seen = counts.get(value);
    counts.set(value, seen === void 0 ? 1 : seen + 1);
  }
  for (let index = 0; index < left.length; index++) {
    const value = left[index];
    const seen = counts.get(value);
    if (seen === void 0) {
      return false;
    }
    if (seen === 1) {
      counts.delete(value);
    } else {
      counts.set(value, seen - 1);
    }
  }
  return counts.size === 0;
}
function matchesValues(left, right) {
  if (left === null || left.length !== right.length) {
    return false;
  }
  let inOrder = true;
  for (let index = 0; index < left.length; index++) {
    if (left[index] !== right[index]) {
      inOrder = false;
      break;
    }
  }
  return inOrder || sameValues(left, right);
}
function observedSelection(state, options) {
  const selected = options.selected();
  if (matchesValues(state.confirmed, selected)) {
    return selected;
  }
  for (let index = 0; index < state.pending.length; index++) {
    const proposal = state.pending[index];
    if (matchesValues(proposal, selected)) {
      state.confirmed = proposal;
      state.pending.splice(0, index + 1);
      break;
    }
  }
  return selected;
}
function queuePending(state, snapshot) {
  const last = state.pending[state.pending.length - 1];
  if (last !== void 0 && matchesValues(last, snapshot)) {
    return;
  }
  state.pending.push(snapshot);
}
function replaceBase(state, options, anchor, values, reason, key2) {
  const held = values.slice();
  if (!options.set(values, reason, key2)) {
    return false;
  }
  state.anchor = anchor;
  state.base = held;
  state.confirmed = null;
  state.pending = [held];
  return true;
}
function selectionSelectOnly(state, options, value, key2) {
  if (!canSelect(options, value)) {
    return false;
  }
  const reason = key2 ? "item-press" : "imperative";
  return replaceBase(state, options, value, ordered(options, [value]), reason, key2);
}
function selectionClear(state, options, key2) {
  return replaceBase(state, options, "", [], key2 ? "item-press" : "imperative", key2);
}
function selectionToggle(state, options, value, key2) {
  if (!canSelect(options, value)) {
    return false;
  }
  if (options.mode() === "single") {
    return hasValue(options, value) ? selectionClear(state, options, key2) : selectionSelectOnly(state, options, value, key2);
  }
  const was = observedSelection(state, options);
  const next = was.includes(value) ? ordered(options, was.filter((candidate) => candidate !== value)) : ordered(options, [...was, value]);
  return replaceBase(state, options, value, next, key2 ? "item-press" : "imperative", key2);
}
function selectionExtendTo(state, options, value, key2) {
  if (!canSelect(options, value)) {
    return false;
  }
  if (options.mode() === "single") {
    return selectionSelectOnly(state, options, value, key2);
  }
  const all = options.values();
  const from = state.anchor || options.current() || value;
  let start = -1;
  let end = -1;
  for (let index = 0; index < all.length; index++) {
    const candidate = all[index];
    if (start < 0 && candidate === from) {
      start = index;
    }
    if (end < 0 && candidate === value) {
      end = index;
    }
    if (start >= 0 && end >= 0) {
      break;
    }
  }
  if (start < 0 || end < 0) {
    const pressed = key2 ? "item-press" : "imperative";
    return replaceBase(state, options, value, orderedIn(all, [value]), pressed, key2);
  }
  const first = Math.min(start, end);
  const last = Math.max(start, end);
  const selectable = options.selectable;
  const selected = observedSelection(state, options);
  const own = matchesValues(state.confirmed, selected);
  const before2 = state.anchor !== "" && own ? state.base : selected;
  const wanted = /* @__PURE__ */ new Set();
  for (let index = first; index <= last; index++) {
    const candidate = all[index];
    if (selectable === void 0 || selectable(candidate)) {
      wanted.add(candidate);
    }
  }
  const keep = before2.length === 0 ? null : new Set(before2);
  const kept = [];
  const next = [];
  for (let index = 0; index < all.length; index++) {
    const candidate = all[index];
    const held = keep !== null && keep.has(candidate);
    if (held) {
      kept.push(candidate);
    }
    if (held || wanted.has(candidate)) {
      next.push(candidate);
    }
  }
  const reason = key2 && key2.name !== "mouse" ? "list-navigation" : key2 ? "item-press" : "imperative";
  const baseline = own ? null : selected.slice();
  const snapshot = next.slice();
  const changed = options.set(next, reason, key2);
  if (changed) {
    state.anchor = from;
    state.base = kept;
    if (own) {
      queuePending(state, snapshot);
    } else {
      state.confirmed = baseline;
      state.pending = matchesValues(baseline, snapshot) ? [] : [snapshot];
    }
  }
  return changed;
}
function selectionPick(state, options, value, key2) {
  if (options.mode() === "single") {
    return selectionSelectOnly(state, options, value, key2);
  }
  if (key2?.shift) {
    return selectionExtendTo(state, options, value, key2);
  }
  if (key2?.ctrl) {
    return selectionToggle(state, options, value, key2);
  }
  return selectionSelectOnly(state, options, value, key2);
}
function allSelectable(options) {
  const values = options.values();
  if (!options.selectable) {
    return values;
  }
  const seen = /* @__PURE__ */ new Set();
  const next = [];
  for (let index = 0; index < values.length; index++) {
    const value = values[index];
    if (!seen.has(value) && canSelect(options, value)) {
      seen.add(value);
      next.push(value);
    }
  }
  return next;
}
function everySelectable(options) {
  const values = options.values();
  for (let index = 0; index < values.length; index++) {
    const value = values[index];
    if (canSelect(options, value) && !hasValue(options, value)) {
      return false;
    }
  }
  return true;
}
function selectionSelectAll(state, options, key2) {
  if (options.mode() === "single") {
    return false;
  }
  const reason = key2 ? "select-all" : "imperative";
  return replaceBase(state, options, "", allSelectable(options), reason, key2);
}
function selectionToggleAll(state, options, key2) {
  if (options.mode() === "single") {
    return false;
  }
  if (!everySelectable(options)) {
    return selectionSelectAll(state, options, key2);
  }
  return replaceBase(state, options, "", [], key2 ? "select-all" : "imperative", key2);
}
function createSelection(options) {
  const state = createSelectionState();
  return {
    /** The selected values now. */
    selected: () => selectedOf(options),
    /** Whether a value is selected. */
    has: (value) => hasValue(options, value),
    /** Chooses one value and drops the rest. */
    selectOnly: (value, key2) => selectionSelectOnly(state, options, value, key2),
    /** Checks a value that is not selected, and unchecks one that is. */
    toggle: (value, key2) => selectionToggle(state, options, value, key2),
    /** Extends the selection from the anchor to `value`. */
    extendTo: (value, key2) => selectionExtendTo(state, options, value, key2),
    /** What a click does, by its modifiers. */
    pick: (value, key2) => selectionPick(state, options, value, key2),
    /** Selects every selectable value. Multiple mode only. */
    selectAll: (key2) => selectionSelectAll(state, options, key2),
    /** Selects every selectable value, or clears the selection when they all are. */
    toggleAll: (key2) => selectionToggleAll(state, options, key2),
    /** Drops every selected value. */
    clear: (key2) => selectionClear(state, options, key2)
  };
}

// package/dist/behaviors/text-editing.js
function after(text2, index) {
  return index >= text2.length ? text2.length : clusterEnd(clusterAt(text2, index));
}
function before(text2, index) {
  let at = 0;
  let previous = 0;
  while (at < index && at < text2.length) {
    previous = at;
    at = clusterEnd(clusterAt(text2, at));
  }
  return previous;
}
function isWordChar(char) {
  return char !== "" && !/\s/.test(char) && !/[.,;:!?'"()[\]{}<>/\\|`~@#$%^&*+=-]/.test(char);
}
function wordAfter(text2, index) {
  let at = index;
  while (at < text2.length && !isWordChar(text2[at] ?? "")) {
    at = after(text2, at);
  }
  while (at < text2.length && isWordChar(text2[at] ?? "")) {
    at = after(text2, at);
  }
  return at;
}
function wordBefore(text2, index) {
  let at = 0;
  let start = 0;
  let ended = 0;
  let word = false;
  while (at < index && at < text2.length) {
    const next = isWordChar(text2[at] ?? "");
    if (next && !word) {
      start = at;
    } else if (!next && word) {
      ended = start;
    }
    word = next;
    at = clusterEnd(clusterAt(text2, at));
  }
  return word ? start : ended;
}
function editText(state, key2) {
  const { value } = state;
  const cursor = Math.max(0, Math.min(value.length, state.cursor));
  const replace = (start, end, text2, reason) => {
    const edited = value.slice(0, start) + text2 + value.slice(end);
    return {
      value: edited,
      cursor: clusterBoundary(edited, start + text2.length),
      reason
    };
  };
  const move = (to) => ({ value, cursor: to, reason: "cursor" });
  const ctrl = (letter) => key2.ctrl && !key2.alt && key2.name === "char" && key2.text === letter;
  const alt = (letter) => key2.alt && !key2.ctrl && key2.name === "char" && key2.text === letter;
  if (key2.name === "paste") {
    return replace(cursor, cursor, key2.text.replace(/\r\n|\r|\n|\t/g, " "), "input-change");
  }
  if (key2.name === "char" && !key2.ctrl && !key2.alt) {
    return replace(cursor, cursor, key2.text, "input-change");
  }
  if (key2.name === "left") {
    return move(key2.alt || key2.ctrl ? wordBefore(value, cursor) : before(value, cursor));
  }
  if (key2.name === "right") {
    return move(key2.alt || key2.ctrl ? wordAfter(value, cursor) : after(value, cursor));
  }
  if (key2.name === "home" || ctrl("a")) {
    return move(0);
  }
  if (key2.name === "end" || ctrl("e")) {
    return move(value.length);
  }
  if (alt("b")) {
    return move(wordBefore(value, cursor));
  }
  if (alt("f")) {
    return move(wordAfter(value, cursor));
  }
  if (key2.name === "backspace") {
    const start = key2.alt || key2.ctrl ? wordBefore(value, cursor) : before(value, cursor);
    return start === cursor ? null : replace(start, cursor, "", "input-change");
  }
  if (ctrl("w")) {
    const start = wordBefore(value, cursor);
    return start === cursor ? null : replace(start, cursor, "", "input-change");
  }
  if (key2.name === "delete" || ctrl("d")) {
    const end = after(value, cursor);
    return end === cursor ? null : replace(cursor, end, "", "input-change");
  }
  if (alt("d")) {
    const end = wordAfter(value, cursor);
    return end === cursor ? null : replace(cursor, end, "", "input-change");
  }
  if (ctrl("u")) {
    return cursor === 0 ? null : replace(0, cursor, "", "input-change");
  }
  if (ctrl("k")) {
    return cursor === value.length ? null : replace(cursor, value.length, "", "input-change");
  }
  return null;
}
function createTextEditing() {
  return { edit: editText };
}
function wrapTextRows(value, columns, out = []) {
  out.length = 0;
  const room2 = Math.max(1, columns);
  let start = 0;
  while (true) {
    const newline = value.indexOf("\n", start);
    const stop = newline < 0 ? value.length : newline;
    let plain = true;
    for (let index = start; index < stop; index++) {
      if (value.charCodeAt(index) >= 128) {
        plain = false;
        break;
      }
    }
    let rowStart = start;
    let used = 0;
    let breakAt = -1;
    let previousFirst = 0;
    let previousLast = 0;
    let previousWide = false;
    let at = start;
    while (at < stop) {
      const packed = clusterAt(value, at);
      const end = clusterEnd(packed);
      const width = clusterWidth(packed);
      const unit = value.charCodeAt(at);
      const space = end === at + 1 && isBreakingSpaceCode(unit);
      let wide = false;
      let first = unit;
      if (!plain) {
        wide = end > at + 1 || unit >= 128;
        first = wide ? value.codePointAt(at) ?? 0 : unit;
        if (!space && at > rowStart && used > 0 && (wide || previousWide)) {
          if (breaksBetweenCodes(previousFirst, previousLast, first)) {
            breakAt = at;
          }
        }
      }
      if (used + width > room2 && at > rowStart && (!space || used > room2)) {
        const cut = breakAt > rowStart ? breakAt : at;
        out.push({ start: rowStart, end: cut });
        used = widthOf(value.slice(cut, at));
        rowStart = cut;
        breakAt = -1;
      }
      used += width;
      at = end;
      if (space) {
        breakAt = at;
        previousWide = false;
      } else if (!plain) {
        previousWide = wide;
        previousFirst = first;
        previousLast = wide ? value.charCodeAt(end - 1) : unit;
      }
    }
    out.push({ start: rowStart, end: stop });
    if (newline < 0) {
      return out;
    }
    start = newline + 1;
  }
}
function textRowOf(rows, cursor) {
  let found = 0;
  for (let index = 0; index < rows.length; index++) {
    if ((rows[index]?.start ?? 0) <= cursor) {
      found = index;
    }
  }
  return found;
}
function textIndexAt(value, row, column) {
  let used = 0;
  let at = row.start;
  let previous = at;
  while (at < row.end) {
    const packed = clusterAt(value, at);
    const width = clusterWidth(packed);
    if (used + width > column) {
      break;
    }
    used += width;
    previous = at;
    at = clusterEnd(packed);
  }
  if (at === row.end && row.end < value.length && value.charCodeAt(row.end) !== 10) {
    return previous;
  }
  return at;
}
function isAtEdge(value, cursor, columns, direction) {
  const rows = wrapTextRows(value, columns);
  const at = textRowOf(rows, Math.max(0, Math.min(value.length, cursor)));
  return direction === "up" ? at === 0 : at === rows.length - 1;
}
function createMultilineEditing() {
  const editing = createTextEditing();
  function edit(state, columns, key2) {
    const value = state.value;
    const cursor = Math.max(0, Math.min(value.length, state.cursor));
    const goal = state.goal;
    const plain = !key2.ctrl && !key2.alt && !key2.shift;
    if ((key2.name === "up" || key2.name === "down") && plain) {
      const rows = wrapTextRows(value, columns);
      const at = textRowOf(rows, cursor);
      const target = key2.name === "up" ? at - 1 : at + 1;
      if (target < 0 || target >= rows.length) {
        return null;
      }
      const stuck = goal < 0 ? widthOf(value.slice(rows[at]?.start ?? 0, cursor)) : goal;
      const row = rows[target];
      if (!row) {
        return null;
      }
      return {
        value,
        cursor: textIndexAt(value, row, stuck),
        goal: stuck,
        reason: "cursor"
      };
    }
    const replace = (start, end, text2, why) => {
      const edited = value.slice(0, start) + text2 + value.slice(end);
      return {
        value: edited,
        cursor: clusterBoundary(edited, start + text2.length),
        goal: -1,
        reason: why
      };
    };
    const move = (to) => ({
      value,
      cursor: to,
      goal: -1,
      reason: "cursor"
    });
    if (key2.name === "enter" || key2.name === "newline" || matchesShortcut(key2, "ctrl+j")) {
      return replace(cursor, cursor, "\n", "input-change");
    }
    if (key2.name === "paste") {
      return replace(cursor, cursor, key2.text.replace(/\r\n|\r/g, "\n").replace(/\t/g, "  "), "input-change");
    }
    const lineStart = cursor === 0 ? 0 : value.lastIndexOf("\n", cursor - 1) + 1;
    const found = value.indexOf("\n", cursor);
    const lineEnd = found < 0 ? value.length : found;
    const ctrlLetter = (letter) => key2.ctrl && !key2.alt && key2.name === "char" && key2.text === letter;
    if (cursor === lineStart && cursor > 0) {
      if (key2.name === "left") {
        return move(cursor - 1);
      }
      if (key2.name === "backspace" || ctrlLetter("w")) {
        return replace(cursor - 1, cursor, "", "input-change");
      }
    }
    if (cursor === lineEnd && cursor < value.length) {
      if (key2.name === "right") {
        return move(cursor + 1);
      }
      if (key2.name === "delete" || ctrlLetter("d")) {
        return replace(cursor, cursor + 1, "", "input-change");
      }
    }
    const next = editing.edit({ value: value.slice(lineStart, lineEnd), cursor: cursor - lineStart }, key2);
    if (next === null) {
      return null;
    }
    return {
      value: value.slice(0, lineStart) + next.value + value.slice(lineEnd),
      cursor: lineStart + next.cursor,
      goal: -1,
      reason: next.reason
    };
  }
  return { edit, atEdge: isAtEdge };
}

// package/dist/components/input.js
function createInput() {
  return definePrimitive({
    name: "input",
    raised: true,
    state: (context) => {
      const initial = context.props().value ?? context.props().defaultValue ?? "";
      return {
        value: controllable(context, "value", (props) => props.value, context.props().defaultValue ?? "", (props, value, details) => props.onValueChange?.(value, details)),
        /** Where the cursor is: a UTF-16 index into the value. */
        cursor: initial.length,
        /** The first column in view. */
        offset: 0
      };
    },
    api: (context, state) => {
      const editing = createTextEditing();
      function locked() {
        const props = context.props();
        return props.disabled === true || props.readOnly === true;
      }
      function limit() {
        const max = context.props().maxLength;
        return max === void 0 ? void 0 : wholeLimit(max);
      }
      function limited(value) {
        const max = limit();
        return max === void 0 ? value : value.slice(0, prefixEnd(value, max));
      }
      function edit(key2) {
        if (locked()) {
          return false;
        }
        const value = state.value.get();
        if (key2.name === "enter" && !key2.ctrl && !key2.alt && !key2.shift) {
          const submit = context.props().onSubmit;
          if (!submit || !key2.alone) {
            return false;
          }
          submit(value, key2);
          return true;
        }
        const cursor = Math.max(0, Math.min(value.length, state.cursor));
        const next = editing.edit({ value, cursor }, key2);
        if (next === null) {
          return false;
        }
        const max = limit();
        let edited = next;
        if (max !== void 0 && next.value.length > max && next.value.length > value.length) {
          const added = next.value.length - value.length;
          const room2 = max - value.length;
          const start = cursor;
          if (room2 <= 0) {
            return true;
          }
          const keep = insertPrefixEnd(next.value, start, start + room2);
          const clamped = next.value.slice(0, start) + next.value.slice(start, start + keep) + next.value.slice(start + added);
          edited = {
            ...next,
            value: clamped,
            cursor: clusterBoundary(clamped, start + keep)
          };
        }
        if (edited.value === value || state.value.set(edited.value, edited.reason, key2)) {
          state.cursor = edited.cursor;
          context.redraw();
        }
        return true;
      }
      return {
        /** Replaces the text and puts the cursor at its end. */
        setValue: (value) => {
          if (locked()) {
            return;
          }
          const next = limited(value);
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
        edit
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
        keys: (key2, field) => field.api.edit(key2) || (field.props.onKey?.(key2) ?? false),
        mouse: (key2, field) => {
          const mouse = key2.mouse;
          if (mouse?.action !== "press" || mouse.button !== "left" || field.props.disabled || field.props.readOnly) {
            return false;
          }
          const value = field.state.value.get();
          const target = field.state.offset + mouse.x - field.rect.x;
          let column = 0;
          let at = 0;
          while (at < value.length) {
            const packed = clusterAt(value, at);
            const width = clusterWidth(packed);
            if (column + width > target) {
              break;
            }
            column += width;
            at = clusterEnd(packed);
          }
          field.state.cursor = at;
          return true;
        },
        draw: (field) => {
          const { x, y, columns } = field.rect;
          const value = field.state.value.get();
          const cursor = Math.max(0, Math.min(value.length, field.state.cursor));
          field.state.cursor = cursor;
          const placeholder = field.props.placeholder ?? "";
          if (!value && placeholder) {
            const muted = field.props.disabled === true ? field.theme.disabled : field.theme.muted;
            text(field.frame, x, y, placeholder, field.props.style ? instanceStyle(muted, field.props.style) : muted, field.rect);
          }
          const column = widthOf(value.slice(0, cursor));
          const scrolled = scrollIntoView(field.state.offset, column, columns, widthOf(value) + 1);
          let at = 0;
          let shown = 0;
          while (at < value.length && shown < scrolled) {
            const packed = clusterAt(value, at);
            shown += clusterWidth(packed);
            at = clusterEnd(packed);
          }
          const from = at;
          const offset = Math.min(column, shown);
          const end = offset + columns;
          let to = value.length;
          while (at < value.length) {
            const packed = clusterAt(value, at);
            const width = clusterWidth(packed);
            if (shown + width > end) {
              to = at;
              break;
            }
            shown += width;
            at = clusterEnd(packed);
          }
          field.state.offset = offset;
          const theme = field.theme;
          const style = field.props.disabled === true ? instanceStyle(theme.disabled, field.props.style ?? {}) : field.props.error ? theme.destructive : field.style;
          text(field.frame, x, y, value.slice(from, to), style, field.rect);
          if (field.focused) {
            field.frame.cursor = { x: x + column - offset, y };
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
var inputInstance;
function inputComponent() {
  return inputInstance ??= createInput();
}
var Input = {
  Root(...args) {
    return inputComponent().Root(...args);
  },
  Field(...args) {
    return inputComponent().Field(...args);
  },
  Message(...args) {
    return inputComponent().Message(...args);
  }
};

// package/dist/components/listbox.js
var NONE = {};
var NO_ITEMS = [];
var NO_VALUES = [];
function createListbox() {
  return definePrimitive({
    name: "listbox",
    state: (context) => ({
      value: controllable(context, "value", (props) => props.value, context.props().defaultValue ?? "", (props, value, details) => props.onValueChange?.(value, details)),
      selectedValues: controllable(context, "selectedValues", (props) => props.selectedValues, context.props().defaultSelectedValues ?? NO_VALUES, (props, values, details) => props.onSelectedValuesChange?.(values, details)),
      highlighted: controllable(context, "highlighted", (props) => props.highlighted, context.props().defaultHighlighted ?? context.props().defaultValue ?? context.props().defaultSelectedValues?.[0] ?? "", (props, value, details) => props.onHighlight?.(value, details)),
      /** The first row in view. */
      offset: 0,
      /** The number of items drawn last, to anchor the view as they change. */
      shownTotal: -1,
      /** The highlighted index drawn last: the view scrolls to it when it changes. */
      shown: -1,
      /** The height drawn last: a resize scrolls back to the highlight. */
      shownRows: -1,
      /** Whether the next draw scrolls the highlight into view, even when it didn't move. */
      reveal: false,
      /**
       * Where the highlight was found last: each read checks that the item there is still the
       * highlighted one.
       */
      highlightIndex: -1
    }),
    api: (context, state) => {
      const navigation2 = createNavigationState({
        loop: () => context.props().loop ?? true
      });
      const automatic = () => context.props().activation === "automatic";
      const typeahead = createTypeaheadState();
      function items() {
        return context.props().items ?? NO_ITEMS;
      }
      function valuesNow() {
        const given = context.props().items;
        return given ? given.map((item) => item.value) : context.items();
      }
      function values() {
        return valuesNow();
      }
      let firstGeneration = -1;
      let firstCached = "";
      function firstValue() {
        const generation = context.generation();
        if (generation !== firstGeneration) {
          firstGeneration = generation;
          const given = context.props().items;
          firstCached = given ? given[0]?.value ?? "" : context.items()[0] ?? "";
        }
        return firstCached;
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
        return value ? [value] : NO_VALUES;
      }
      function setSelectedValues(next, reason, key2) {
        if (selectionMode() === "multiple") {
          return state.selectedValues.set(next, reason, key2);
        }
        const single = next.length ? next[next.length - 1] : "";
        if (context.props().selectedValues !== void 0) {
          return state.selectedValues.set(single ? [single] : NO_VALUES, reason, key2);
        }
        return state.value.set(single, reason, key2);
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
      function current() {
        return state.highlighted.get() || firstValue();
      }
      const selectionOptions = {
        mode: selectionMode,
        values: valuesNow,
        selected: selectedValues,
        has: isSelected,
        set: setSelectedValues,
        current
      };
      const selection = createSelectionState();
      function select(value, key2) {
        state.reveal = true;
        state.highlighted.set(value, "item-press", key2);
        return selectionSelectOnly(selection, selectionOptions, value, key2);
      }
      function toggle(value, key2) {
        state.reveal = true;
        state.highlighted.set(value, "item-press", key2);
        return selectionToggle(selection, selectionOptions, value, key2);
      }
      function pick(value, key2) {
        if (context.props().disabled === true) {
          return false;
        }
        state.reveal = true;
        const extending = selectionMode() === "multiple" && key2?.shift === true;
        if (!extending) {
          state.highlighted.set(value, "item-press", key2);
        }
        const changed = selectionPick(selection, selectionOptions, value, key2);
        if (extending) {
          state.highlighted.set(value, "item-press", key2);
        }
        return changed;
      }
      function moveTo(value, key2) {
        if (!state.highlighted.set(value, "list-navigation", key2)) {
          return;
        }
        state.reveal = true;
        if (automatic() && selectionMode() === "single") {
          setSelectedValues([value], "list-navigation", key2);
        }
      }
      function navigate(key2) {
        if (context.props().disabled === true) {
          return false;
        }
        const given = context.props().items;
        const drawn = given ? NO_VALUES : context.items();
        const count = given ? given.length : drawn.length;
        const at = current();
        const from = given ? hintedIndex(given, at, state.highlightIndex) : drawn.indexOf(at);
        const index = navigationMoveIndex(navigation2, count, from, key2);
        const moved = index === null ? null : (given ? given[index]?.value : drawn[index]) ?? null;
        if (moved !== null && index !== null) {
          if (key2.shift && selectionMode() === "multiple") {
            selectionExtendTo(selection, selectionOptions, moved, key2);
          }
          moveTo(moved, key2);
          if (current() === moved) {
            state.highlightIndex = index;
          }
          return true;
        }
        if (context.props().typeahead !== false) {
          const found = typeaheadFindIndex(typeahead, count, (position) => {
            if (given) {
              const item = given[position];
              return item ? item.label || item.value : "";
            }
            return context.labelOf(drawn[position] ?? "");
          }, from, key2);
          if (found !== null) {
            const next = given ? given[found]?.value : drawn[found];
            if (next !== void 0) {
              moveTo(next, key2);
              return true;
            }
          }
        }
        const space = context.props().spaceSelects !== false && key2.name === "char" && key2.text === " " && !key2.alt && (!key2.ctrl || selectionMode() === "multiple");
        const picks = key2.name === "enter" || space;
        if (picks && key2.alone && at) {
          if (selectionMode() === "multiple") {
            toggle(at, key2);
          } else if (!context.press(at, key2)) {
            select(at, key2);
          }
          return true;
        }
        return false;
      }
      return {
        items,
        /** The values of its items: the `items` prop's, or the ones drawn last. */
        values,
        current,
        selectionMode,
        /** The selected values: `[value]` in single mode, `selectedValues` in multiple mode. */
        selectedValues,
        /** Whether an item is selected. */
        isSelected,
        /** Moves the highlight to an item, and scrolls it into view. */
        highlight: (value) => {
          state.reveal = true;
          return state.highlighted.set(value, "imperative", null);
        },
        /** Picks an item, dropping the rest of the selection. */
        select,
        /** Toggles an item in multiple mode; in single mode it picks or clears it. */
        toggle,
        /** Picks an item as a click or Enter does, with its modifiers. */
        pick,
        /** What a key does in the list, as `Content` does with it. True when it did something. */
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
      items: root.props.items ?? root.core.last.map((value) => ({ value, label: root.core.labels.get(value) ?? value })),
      actions: {
        select: (args) => {
          const value = args[0] ?? "";
          if (root.props.disabled === true) {
            return "it is disabled";
          }
          if (!root.api.values().includes(value)) {
            return `no item "${value}"`;
          }
          root.api.select(value, null);
          return "";
        },
        toggle: (args) => {
          const value = args[0] ?? "";
          if (root.props.disabled === true) {
            return "it is disabled";
          }
          if (!root.api.values().includes(value)) {
            return `no item "${value}"`;
          }
          root.api.toggle(value, null);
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
          const selected = item.api.isSelected(item.value) ? theme.selected : NONE;
          if (item.props.disabled === true) {
            return mergeStyles(selected, theme.disabled);
          }
          if (item.api.current() !== item.value) {
            return selected;
          }
          return item.focusWithin ? mergeStyles(selected, theme.highlight) : resting(item.frame, theme, selected, item.props.style);
        },
        press: (item, key2) => {
          item.api.pick(item.value, key2);
        },
        draw: (item) => {
          const { x, y, columns } = item.rect;
          const pad = item.spacing.padding;
          const check = item.api.isSelected(item.value) ? item.glyphs.check : "";
          const mark = check ? widthOf(check) + 1 : 0;
          const line = truncate(item.label, Math.max(0, columns - pad * 2 - mark));
          const rest = " ".repeat(Math.max(0, columns - pad * 2 - mark - widthOf(line)));
          const end = check ? ` ${check}` : "";
          text(item.frame, x, y, " ".repeat(pad) + line + rest + end + " ".repeat(pad), item.style, item.rect);
        }
      });
      const Content = slot("content", {
        focusable: true,
        keys: (key2, content) => content.api.navigate(key2),
        mouse: (key2, content) => {
          const mouse = key2.mouse;
          if (mouse?.action !== "press" || mouse.button !== "left" || content.props.disabled === true || content.drew.indexOf("item") >= 0) {
            return false;
          }
          const item = content.api.items()[content.state.offset + mouse.y - content.rect.y];
          if (!item) {
            return false;
          }
          content.api.pick(item.value, key2);
          return true;
        },
        wheel: (key2, content) => {
          if (content.props.wheelAsArrows) {
            const arrow = wheelKey(key2);
            return arrow ? content.api.navigate(arrow) : false;
          }
          const ticks = wheelSteps(key2);
          if (ticks === 0 || content.rect.rows === 0) {
            return false;
          }
          const items = content.api.items();
          const next = wheelOffset(content.state.offset, ticks, content.rect.rows, items.length, content.frame.wheelRows);
          if (next === content.state.offset) {
            return false;
          }
          content.state.offset = next;
          return true;
        },
        draw: (content) => {
          const items = content.api.items();
          const at = content.api.current();
          const found = hintedIndex(items, at, content.state.highlightIndex);
          content.state.highlightIndex = found;
          const index = Math.max(0, found);
          const { x, y, columns, rows } = content.rect;
          let offset = anchoredOffset(content.state.offset, content.state.shownTotal, items.length, rows, content.props.anchor ?? "top");
          content.state.shownTotal = items.length;
          offset = Math.min(offset, Math.max(0, items.length - rows));
          if (content.state.reveal || index !== content.state.shown || rows !== content.state.shownRows) {
            offset = scrollIntoView(offset, index, rows, items.length);
            content.state.reveal = false;
            content.state.shown = index;
            content.state.shownRows = rows;
          }
          content.state.offset = offset;
          for (let row = 0; row < rows && offset + row < items.length; row++) {
            Item(content, { x, y: y + row, columns, rows: 1 }, null, items[offset + row]);
          }
        }
      });
      return { Root, Content, Item };
    }
  });
}
var listboxInstance;
function listboxComponent() {
  return listboxInstance ??= createListbox();
}
var Listbox = {
  Root(...args) {
    return listboxComponent().Root(...args);
  },
  Content(...args) {
    return listboxComponent().Content(...args);
  },
  Item(...args) {
    return listboxComponent().Item(...args);
  }
};

// package/dist/components/checkbox-group.js
var NONE2 = {};
var NO_ITEMS2 = [];
var NO_VALUES2 = [];
function createCheckboxGroup() {
  return definePrimitive({
    name: "checkbox-group",
    state: (context) => ({
      value: controllable(context, "value", (props) => props.value, context.props().defaultValue ?? NO_VALUES2, (props, value, details) => props.onValueChange?.(value, details)),
      highlighted: controllable(context, "highlighted", (props) => props.highlighted, context.props().defaultHighlighted ?? "", (props, value, details) => props.onHighlight?.(value, details)),
      /** The first row in view. */
      offset: 0
    }),
    api: (context, state) => {
      const navigation2 = createNavigationState({ loop: context.props().loop ?? true });
      const typeahead = createTypeaheadState();
      function items() {
        return context.props().items ?? NO_ITEMS2;
      }
      function values() {
        return items().map((item) => item.value);
      }
      function labelOf(value) {
        const item = items().find((candidate) => candidate.value === value);
        return item ? item.label || item.value : value;
      }
      function current() {
        return state.highlighted.get() || items()[0]?.value || "";
      }
      function checked(value) {
        return state.value.get().includes(value);
      }
      const selectionOptions = {
        mode: () => "multiple",
        values,
        selected: () => state.value.get(),
        has: checked,
        set: (next, reason, key2) => state.value.set(next, reason, key2),
        current
      };
      const selection = createSelectionState();
      function toggle(value, key2) {
        if (context.props().disabled === true) {
          return false;
        }
        return selectionToggle(selection, selectionOptions, value, key2);
      }
      function submit(key2) {
        if (context.props().disabled === true) {
          return false;
        }
        const done = context.props().onSubmit;
        if (!done) {
          return false;
        }
        done(state.value.get(), key2);
        return true;
      }
      function navigate(key2) {
        if (context.props().disabled === true) {
          return false;
        }
        const all = items();
        const at = current();
        const index = navigationMoveIndex(navigation2, all.length, all.findIndex((item) => item.value === at), key2);
        if (index !== null) {
          const moved = all[index]?.value;
          if (moved !== void 0) {
            state.highlighted.set(moved, "list-navigation", key2);
            return true;
          }
        }
        const space = context.props().spaceSelects !== false && key2.name === "char" && key2.text === " " && !key2.ctrl && !key2.alt;
        if (space && key2.alone && at) {
          toggle(at, key2);
          return true;
        }
        if (key2.name === "enter" && key2.alone && !key2.ctrl && !key2.alt && !key2.shift) {
          if (!submit(key2) && at) {
            toggle(at, key2);
          }
          return true;
        }
        if (context.props().typeahead !== false) {
          const found = typeaheadFind(typeahead, values(), labelOf, at, key2);
          if (found !== null) {
            state.highlighted.set(found, "list-navigation", key2);
            return true;
          }
        }
        return false;
      }
      return {
        items,
        current,
        /** Whether an item is checked. */
        checked,
        /** Checks or unchecks an item. */
        toggle,
        /** Moves the highlight to an item. */
        highlight: (value) => state.highlighted.set(value, "imperative", null),
        /** Calls `onSubmit` with what's checked, as Enter does. False when there's no `onSubmit`. */
        submit: () => submit(null),
        /** What a key does in the list, as `Content` does with it. True when it did something. */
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
        toggle: (args) => {
          const value = args[0] ?? "";
          if (root.props.disabled === true) {
            return "it is disabled";
          }
          if (!root.api.items().some((item) => item.value === value)) {
            return `no item "${value}"`;
          }
          root.api.toggle(value, null);
          return "";
        },
        submit: () => {
          if (root.props.disabled === true) {
            return "it is disabled";
          }
          return root.api.submit() ? "" : "it has no onSubmit";
        }
      }
    }),
    slots: (slot, Root) => {
      const Item = slot("item", {
        style: (item) => {
          const theme = item.theme;
          const chosen = item.api.checked(item.value) ? theme.selected : NONE2;
          if (item.props.disabled === true) {
            return mergeStyles(chosen, theme.disabled);
          }
          return item.api.current() === item.value && item.focusWithin ? focusStyle(chosen, theme.highlight) : chosen;
        },
        press: (item, key2) => {
          if (item.props.disabled === true) {
            return;
          }
          item.state.highlighted.set(item.value, key2 ? "item-press" : "imperative", key2);
          item.api.toggle(item.value, key2);
        },
        draw: (item) => {
          const theme = item.theme;
          const { x, y, columns } = item.rect;
          const on = item.api.checked(item.value);
          const role = item.props.disabled === true ? theme.disabled : on ? theme.primary : theme.muted;
          const markRole = item.api.current() === item.value && item.focusWithin ? focusStyle(role, theme.highlight) : role;
          const mark = text(item.frame, x, y, (on ? item.glyphs.checked : item.glyphs.unchecked) + " ".repeat(item.spacing.gap), item.props.style ? instanceStyle(markRole, item.props.style) : markRole, item.rect);
          text(item.frame, mark, y, truncate(item.label, Math.max(0, x + columns - mark)), item.style, item.rect);
        }
      });
      const Content = slot("content", {
        focusable: true,
        keys: (key2, content) => content.api.navigate(key2),
        mouse: (key2, content) => {
          const mouse = key2.mouse;
          if (mouse?.action !== "press" || mouse.button !== "left" || content.props.disabled === true || content.drew.indexOf("item") >= 0) {
            return false;
          }
          const item = content.api.items()[content.state.offset + mouse.y - content.rect.y];
          if (!item) {
            return false;
          }
          content.state.highlighted.set(item.value, "item-press", key2);
          content.api.toggle(item.value, key2);
          return true;
        },
        draw: (content) => {
          const items = content.api.items();
          const at = content.api.current();
          const index = Math.max(0, items.findIndex((item) => item.value === at));
          const { x, y, columns, rows } = content.rect;
          const offset = scrollIntoView(content.state.offset, index, rows, items.length);
          content.state.offset = offset;
          for (let row = 0; row < rows && offset + row < items.length; row++) {
            Item(content, { x, y: y + row, columns, rows: 1 }, null, items[offset + row]);
          }
        }
      });
      return { Root, Content, Item };
    }
  });
}
var checkboxGroupInstance;
function checkboxGroupComponent() {
  return checkboxGroupInstance ??= createCheckboxGroup();
}
var CheckboxGroup = {
  Root(...args) {
    return checkboxGroupComponent().Root(...args);
  },
  Content(...args) {
    return checkboxGroupComponent().Content(...args);
  },
  Item(...args) {
    return checkboxGroupComponent().Item(...args);
  }
};

export {
  createKeyReader,
  matchesShortcut,
  plainOutput,
  pasteFramed,
  bindTerminal,
  createStyles,
  createRenderer,
  colorDepthOf,
  runApp,
  createTestApp,
  createNavigationState,
  hintedIndex,
  navigationMoveIndex,
  navigationMove,
  createListNavigation,
  anchoredOffset,
  scrollIntoView,
  scrollByKey,
  wheelOffset,
  wheelSteps,
  wheelKey,
  createScroll,
  createTypeaheadState,
  typeaheadFind,
  typeaheadFindIndex,
  createTypeahead,
  createSelectionState,
  selectionSelectOnly,
  selectionToggle,
  selectionExtendTo,
  selectionPick,
  createSelection,
  createTextEditing,
  wrapTextRows,
  textRowOf,
  textIndexAt,
  createMultilineEditing,
  Input,
  Listbox,
  CheckboxGroup
};
