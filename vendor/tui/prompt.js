// tui 0.5.3, Copyright Vercel, Inc. Apache-2.0: see LICENSE in this folder. Built by scripts/vendor-tui.js; do not edit.
import {
  CheckboxGroup,
  Input,
  Listbox,
  matchesShortcut,
  pasteFramed,
  plainOutput,
  runApp
} from "./shared-24KQVNZ7.js";
import {
  isControl,
  text,
  truncate
} from "./shared-A2ZG3HG5.js";

// package/dist/prompt/prompt.js
var QUESTION = { bold: true };
var SPINNER = ["\u280B", "\u2819", "\u2839", "\u2838", "\u283C", "\u2834", "\u2826", "\u2827", "\u2807", "\u280F"];
var SPINNER_STEP = 80;
function heading(frame, status, message) {
  const mark = status === "asking" ? "?" : status === "done" ? "\u2714" : "\u2716";
  const theme = frame.theme;
  const style = status === "asking" ? theme.primary : status === "done" ? theme.success : theme.destructive;
  const x = text(frame, 0, 0, mark, style);
  return text(frame, x + 1, 0, message, QUESTION) + 1;
}
function cancels(key) {
  return matchesShortcut(key, "ctrl+c") || key.name === "escape";
}
function ask(build, options) {
  return new Promise((resolve) => {
    const app = runApp({
      ...build((value) => {
        app.stop();
        resolve(value);
      }),
      output: options.output,
      input: options.input
    });
  });
}
function readsLines(input) {
  return (input ? input.isTTY : process.stdin.isTTY) !== true;
}
var received = [];
var partial = "";
var closed = false;
var waiting = null;
var listening = false;
var decoder = new TextDecoder();
function deliver(line) {
  if (waiting) {
    const resolve = waiting;
    waiting = null;
    resolve(line);
    holdStdin(false);
    return;
  }
  received.push(line);
}
function listen() {
  if (listening) {
    return;
  }
  listening = true;
  process.stdin.on("data", (chunk) => {
    partial += decoder.decode(chunk, { stream: true });
    let at = partial.indexOf("\n");
    while (at >= 0) {
      let line = partial.slice(0, at);
      partial = partial.slice(at + 1);
      if (line.endsWith("\r")) {
        line = line.slice(0, -1);
      }
      deliver(line);
      at = partial.indexOf("\n");
    }
  });
  process.stdin.on("end", () => {
    closed = true;
    if (partial) {
      let line = partial;
      partial = "";
      if (line.endsWith("\r")) {
        line = line.slice(0, -1);
      }
      deliver(line);
      return;
    }
    if (waiting) {
      const resolve = waiting;
      waiting = null;
      resolve(null);
    }
  });
  process.stdin.resume();
}
function holdStdin(hold) {
  if (hold) {
    process.stdin.resume();
  } else {
    process.stdin.pause();
  }
  const input = process.stdin;
  try {
    if (typeof input !== "object" || input === null) {
      return;
    }
    if (hold) {
      if ("ref" in input && typeof input.ref === "function") {
        input.ref();
      }
    } else if ("unref" in input && typeof input.unref === "function") {
      input.unref();
    }
  } catch {
  }
}
var readers = /* @__PURE__ */ new Map();
function nextLineOf(input) {
  let reader = readers.get(input);
  if (!reader) {
    const made = { received: [], partial: "", waiting: null };
    reader = made;
    readers.set(input, made);
    const decode = new TextDecoder();
    input.on("data", (chunk) => {
      made.partial += decode.decode(chunk, { stream: true });
      let at = made.partial.indexOf("\n");
      while (at >= 0) {
        let line = made.partial.slice(0, at);
        made.partial = made.partial.slice(at + 1);
        if (line.endsWith("\r")) {
          line = line.slice(0, -1);
        }
        const resolve = made.waiting;
        if (resolve) {
          made.waiting = null;
          input.pause();
          resolve(line);
        } else {
          made.received.push(line);
        }
        at = made.partial.indexOf("\n");
      }
    });
  }
  const ready = reader.received.shift();
  if (ready !== void 0) {
    return Promise.resolve(ready);
  }
  const waits = reader;
  input.resume();
  return new Promise((resolve) => {
    waits.waiting = (line) => resolve(line);
  });
}
function nextLine(input) {
  if (input) {
    return nextLineOf(input);
  }
  if (received.length) {
    return Promise.resolve(received.shift() ?? null);
  }
  if (closed) {
    return Promise.resolve(null);
  }
  listen();
  holdStdin(true);
  return new Promise((resolve) => {
    waiting = resolve;
  });
}
function shownText(value) {
  let out = "";
  for (const char of value) {
    const code = char.codePointAt(0) ?? 32;
    if (!isControl(code)) {
      out += char;
    } else if (code === 9) {
      out += " ";
    } else if (code < 32) {
      out += String.fromCodePoint(9216 + code);
    } else if (code === 127) {
      out += "\u2421";
    } else {
      out += "\uFFFD";
    }
  }
  return out;
}
function noAnswer(message) {
  process.stderr.write(`No answer to "${shownText(message)}": standard input is closed.
`);
  process.exit(1);
}
function emit(output, value) {
  if (output) {
    output.write(value);
  } else {
    process.stdout.write(value);
  }
}
function writeLine(output, value) {
  emit(output, shownText(value) + "\n");
}
function answerMark(output) {
  if (process.stdin.isTTY === true) {
    emit(output, "> ");
  }
}
async function textLines(options) {
  writeLine(options.output, `? ${options.message}`);
  while (true) {
    answerMark(options.output);
    const answer = await nextLine(options.input);
    if (answer === null) {
      noAnswer(options.message);
    }
    const value = answer.length ? answer : options.defaultValue ?? "";
    const problem = options.validate?.(value) ?? "";
    if (problem) {
      writeLine(options.output, problem);
      continue;
    }
    writeLine(options.output, `\u2714 ${options.message}${value ? ` ${value}` : ""}`);
    return value;
  }
}
function itemOf(items, answer) {
  const word = answer.trim();
  if (word.length === 0) {
    return void 0;
  }
  const lower = word.toLowerCase();
  const named = items.find((item) => (item.label || item.value).toLowerCase() === lower || item.value.toLowerCase() === lower);
  if (named) {
    return named;
  }
  if (/^[0-9]+$/.test(word)) {
    return items[Number(word) - 1];
  }
  return void 0;
}
async function selectLines(options) {
  writeLine(options.output, `? ${options.message}`);
  for (let index = 0; index < options.items.length; index++) {
    const item = options.items[index];
    writeLine(options.output, `  ${index + 1}) ${item.label || item.value}`);
  }
  while (true) {
    answerMark(options.output);
    const answer = await nextLine(options.input);
    if (answer === null) {
      noAnswer(options.message);
    }
    const fallback = options.items.find((item2) => item2.value === options.defaultValue) ?? options.items[0];
    const item = answer.trim().length ? itemOf(options.items, answer) : fallback;
    if (!item) {
      writeLine(options.output, `No item matches "${answer.trim()}".`);
      continue;
    }
    writeLine(options.output, `\u2714 ${options.message} ${item.label || item.value}`);
    return item.value;
  }
}
function valuesOf(items, answer) {
  const line = answer.trim();
  const whole = itemOf(items, line);
  if (whole) {
    return [whole.value];
  }
  return valuesOfParts(items, line.split(",")) ?? valuesOfParts(items, line.split(/[,\s]+/));
}
function valuesOfParts(items, parts) {
  const values = [];
  for (const part of parts) {
    const word = part.trim();
    if (!word) {
      continue;
    }
    const item = itemOf(items, word);
    if (!item) {
      return null;
    }
    values.push(item.value);
  }
  return values.length > 0 ? values : null;
}
async function multiselectLines(options) {
  writeLine(options.output, `? ${options.message}`);
  for (let index = 0; index < options.items.length; index++) {
    const item = options.items[index];
    writeLine(options.output, `  ${index + 1}) ${item.label || item.value}`);
  }
  while (true) {
    answerMark(options.output);
    const answer = await nextLine(options.input);
    if (answer === null) {
      noAnswer(options.message);
    }
    const picked = answer.trim().length ? valuesOf(options.items, answer) : options.defaultValues ?? [];
    if (picked === null) {
      writeLine(options.output, `No item matches "${answer.trim()}".`);
      continue;
    }
    if (options.required && picked.length === 0) {
      writeLine(options.output, "Check one at least.");
      continue;
    }
    const labels = options.items.filter((item) => picked.includes(item.value)).map((item) => item.label || item.value);
    writeLine(options.output, `\u2714 ${options.message}${labels.length ? ` ${labels.join(", ")}` : ""}`);
    return picked;
  }
}
async function confirmLines(options) {
  const fallback = options.defaultValue ?? true;
  writeLine(options.output, `? ${options.message} (${fallback ? "Y/n" : "y/N"})`);
  while (true) {
    answerMark(options.output);
    const answer = await nextLine(options.input);
    if (answer === null) {
      noAnswer(options.message);
    }
    const word = answer.trim().toLowerCase();
    if (word === "") {
      writeLine(options.output, `\u2714 ${options.message} ${fallback ? "Yes" : "No"}`);
      return fallback;
    }
    if (word === "y" || word === "yes") {
      writeLine(options.output, `\u2714 ${options.message} Yes`);
      return true;
    }
    if (word === "n" || word === "no") {
      writeLine(options.output, `\u2714 ${options.message} No`);
      return false;
    }
    writeLine(options.output, "Answer y or n.");
  }
}
function textPrompt(options, done) {
  let status = "asking";
  let value = "";
  let problem = "";
  const app = {
    rows: 2,
    theme: options.theme,
    view: (frame) => {
      const x = heading(frame, status, options.message);
      if (status !== "asking") {
        text(frame, x, 0, value, frame.theme.muted);
        return;
      }
      Input.Root(frame, {
        id: "answer",
        label: options.message,
        value,
        placeholder: options.placeholder ?? options.defaultValue ?? "",
        onValueChange: (next) => {
          value = next;
          problem = "";
        },
        onSubmit: (next) => {
          const answer = next || (options.defaultValue ?? "");
          problem = options.validate?.(answer) ?? "";
          if (!problem) {
            status = "done";
            value = answer;
            done(answer);
          }
        }
      }, (root) => Input.Field(root, { x, y: 0, columns: Math.max(1, frame.rect.columns - x), rows: 1 }));
      if (problem) {
        text(frame, 2, 1, problem, frame.theme.destructive);
      }
    },
    keys: (key) => {
      if (!cancels(key)) {
        return false;
      }
      status = "canceled";
      value = "";
      done(null);
      return true;
    }
  };
  return app;
}
function textInput(options) {
  if (readsLines(options.input)) {
    return textLines(options);
  }
  return ask((done) => textPrompt(options, done), options);
}
function selectPrompt(options, done) {
  let status = "asking";
  let chosen = "";
  const shown = Math.max(1, Math.min(options.items.length, options.visible ?? 7));
  const app = {
    rows: 1 + shown,
    theme: options.theme,
    view: (frame) => {
      const x = heading(frame, status, options.message);
      if (status !== "asking") {
        text(frame, x, 0, chosen, frame.theme.muted);
        return;
      }
      Listbox.Root(frame, {
        id: "choices",
        label: options.message,
        items: options.items,
        defaultHighlighted: options.defaultValue,
        onValueChange: (value) => {
          const item = options.items.find((candidate) => candidate.value === value);
          status = "done";
          chosen = item?.label || value;
          done(value);
        }
      }, (root) => Listbox.Content(root, {
        x: 1,
        y: 1,
        columns: Math.max(1, frame.rect.columns - 1),
        rows: shown
      }));
    },
    keys: (key) => {
      if (!cancels(key)) {
        return false;
      }
      status = "canceled";
      done(null);
      return true;
    }
  };
  return app;
}
function select(options) {
  if (readsLines(options.input)) {
    return selectLines(options);
  }
  return ask((done) => selectPrompt(options, done), options);
}
function multiselectPrompt(options, done) {
  let status = "asking";
  let chosen = "";
  let problem = false;
  const shown = Math.max(1, Math.min(options.items.length, options.visible ?? 7));
  const app = {
    rows: 1 + shown,
    theme: options.theme,
    view: (frame) => {
      const x = heading(frame, status, options.message);
      if (status !== "asking") {
        text(frame, x, 0, chosen, frame.theme.muted);
        return;
      }
      text(frame, x, 0, problem ? "check one at least" : "space checks \xB7 enter submits", problem ? frame.theme.destructive : frame.theme.muted);
      CheckboxGroup.Root(frame, {
        id: "choices",
        label: options.message,
        items: options.items,
        defaultValue: options.defaultValues,
        onValueChange: () => {
          problem = false;
        },
        onSubmit: (values) => {
          if (options.required && values.length === 0) {
            problem = true;
            return;
          }
          status = "done";
          chosen = options.items.filter((item) => values.includes(item.value)).map((item) => item.label || item.value).join(", ");
          done(values);
        }
      }, (root) => CheckboxGroup.Content(root, {
        x: 2,
        y: 1,
        columns: Math.max(1, frame.rect.columns - 2),
        rows: shown
      }));
    },
    keys: (key) => {
      if (!cancels(key)) {
        return false;
      }
      status = "canceled";
      done(null);
      return true;
    }
  };
  return app;
}
function multiselect(options) {
  if (readsLines(options.input)) {
    return multiselectLines(options);
  }
  return ask((done) => multiselectPrompt(options, done), options);
}
function confirmPrompt(options, done) {
  let status = "asking";
  let answer = options.defaultValue ?? true;
  let typed = null;
  const app = {
    rows: 1,
    theme: options.theme,
    view: (frame) => {
      const x = heading(frame, status, options.message);
      if (status === "asking") {
        text(frame, x, 0, answer ? "(Y/n)" : "(y/N)", frame.theme.muted);
      } else if (status === "done") {
        text(frame, x, 0, answer ? "Yes" : "No", frame.theme.muted);
      }
    },
    keys: (key) => {
      if (cancels(key)) {
        status = "canceled";
        done(null);
        return true;
      }
      const alone = key.alone && !key.ctrl && !key.alt;
      if (!pasteFramed()) {
        const letter2 = key.name === "char" && alone;
        const yes2 = letter2 && key.text.toLowerCase() === "y";
        const no2 = letter2 && key.text.toLowerCase() === "n";
        if (yes2 || no2) {
          typed = yes2;
          return true;
        }
        if (key.name === "enter" && alone && typed !== null) {
          answer = typed;
          status = "done";
          done(answer);
          return true;
        }
        return false;
      }
      const letter = key.name === "char" && alone;
      const yes = letter && key.text.toLowerCase() === "y";
      const no = letter && key.text.toLowerCase() === "n";
      if (!yes && !no && !(key.name === "enter" && alone)) {
        return false;
      }
      if (yes || no) {
        answer = yes;
      }
      status = "done";
      done(answer);
      return true;
    }
  };
  return app;
}
function confirm(options) {
  if (readsLines(options.input)) {
    return confirmLines(options);
  }
  return ask((done) => confirmPrompt(options, done), options);
}
function liveLine(theme, fps, draw, output, input) {
  let ended = "asking";
  let message = "";
  const stream = output;
  const terminal = !plainOutput(process.env, stream ? stream.isTTY === true : process.stdout.isTTY === true);
  const app = terminal ? runApp({
    rows: 1,
    theme,
    fps,
    output,
    input,
    view: (frame) => {
      if (ended === "asking") {
        draw(frame);
      } else if (message) {
        const x = text(frame, 0, 0, ended === "done" ? "\u2714" : "\u2716", ended === "done" ? frame.theme.success : frame.theme.destructive);
        text(frame, x + 1, 0, message);
      }
    },
    keys: (key) => {
      if (matchesShortcut(key, "ctrl+c")) {
        app?.exit(130);
      }
      return true;
    }
  }) : null;
  function end(as, ending) {
    if (ended !== "asking") {
      return;
    }
    ended = as;
    message = ending;
    if (app) {
      app.stop();
    } else if (ending) {
      const line = `${as === "done" ? "\u2714" : "\u2716"} ${shownText(ending)}
`;
      if (stream) {
        stream.write(line);
      } else {
        process.stdout.write(line);
      }
    }
  }
  return {
    redraw: () => app?.redraw(),
    /** Ends with ✔ and `message`, or without a line when it's empty. */
    stop: (ending = "") => end("done", ending),
    /** Ends with ✖ and `message`. */
    fail: (ending) => end("canceled", ending)
  };
}
function spinner(options) {
  let label = options.message;
  const line = liveLine(options.theme, 1e3 / SPINNER_STEP, (frame) => {
    const step = Math.floor(frame.time / SPINNER_STEP) % SPINNER.length;
    const x = text(frame, 0, 0, SPINNER[step] ?? "", frame.theme.primary);
    text(frame, x + 1, 0, label);
  }, options.output, options.input);
  return {
    /** Changes the message. */
    update: (next) => {
      label = next;
      line.redraw();
    },
    stop: line.stop,
    fail: line.fail
  };
}
function progress(options) {
  let label = options.message;
  let done = 0;
  const line = liveLine(options.theme, 0, (frame) => {
    const share = options.max > 0 ? Math.max(0, Math.min(1, done / options.max)) : 0;
    const percent = `${Math.floor(share * 100)}%`;
    const width = Math.max(0, Math.min(30, frame.rect.columns - percent.length - 12));
    const filled = Math.round(share * width);
    let x = text(frame, 0, 0, "\u2501".repeat(filled), frame.theme.primary);
    x = text(frame, x, 0, "\u2501".repeat(width - filled), frame.theme.muted);
    x = text(frame, x + 1, 0, percent.padStart(4));
    text(frame, x + 1, 0, truncate(label, Math.max(0, frame.rect.columns - x - 1)));
  }, options.output, options.input);
  return {
    /** How much is done, out of `max`, and optionally a new message. */
    update: (value, message = label) => {
      done = value;
      label = message;
      line.redraw();
    },
    stop: line.stop,
    fail: line.fail
  };
}
export {
  confirm,
  confirmPrompt,
  multiselect,
  multiselectPrompt,
  progress,
  select,
  selectPrompt,
  spinner,
  textInput as text,
  textPrompt
};
