// tui 0.5.3, Copyright Vercel, Inc. Apache-2.0: see LICENSE in this folder. Built by scripts/vendor-tui.js; do not edit.
import {
  REDACTED,
  cellText,
  runAsAgent
} from "./shared-A2ZG3HG5.js";

// package/dist/agent/focus-transaction.js
var FOCUS_HOPS = 8;
function installFocusTransaction(frame) {
  if (frame.focusTransaction) {
    return;
  }
  const hooks = frame.focusHooks;
  if (!hooks) {
    return;
  }
  const available = hooks;
  let transaction = null;
  function record() {
    const tx = transaction;
    if (!tx) {
      return false;
    }
    if (!tx.recording || frame.focused === tx.last) {
      return true;
    }
    tx.last = frame.focused;
    const part = frame.focusables.find((item) => item.id === frame.focused) ?? null;
    tx.queue.push({ part, root: part ? part.root : "", reason: available.reason(), chain: 0 });
    return true;
  }
  function begin() {
    const heard = available.getHeard();
    transaction = {
      focused: frame.focused,
      heard: heard ? heard.id : "",
      snapshot: available.snapshot(),
      queue: [],
      last: frame.focused,
      recording: true
    };
  }
  function rollback(tx, settle) {
    tx.recording = false;
    available.restore(tx.snapshot);
    frame.focused = tx.focused;
    available.setHeard(tx.heard ? frame.focusables.find((item) => item.id === tx.heard) ?? null : null);
    frame.redraw();
    settle();
    available.setHeard(frame.focusables.find((item) => item.id === frame.focused) ?? null);
    available.setReason("auto");
    transaction = null;
  }
  function end(allowed, settle) {
    const tx = transaction;
    if (!tx) {
      return false;
    }
    try {
      settle();
      const checked = /* @__PURE__ */ new Map();
      const check = (root) => {
        if (!root) {
          return true;
        }
        const known = checked.get(root);
        if (known !== void 0) {
          return known;
        }
        const allowedRoot = allowed(root);
        checked.set(root, allowedRoot);
        return allowedRoot;
      };
      const firstHeard = tx.heard ? frame.focusables.find((item) => item.id === tx.heard) ?? null : null;
      for (const event of tx.queue) {
        if (event.part && !check(event.root)) {
          rollback(tx, settle);
          return false;
        }
      }
      let heard = firstHeard;
      let index = 0;
      while (index < tx.queue.length) {
        const event = tx.queue[index];
        index++;
        const queued = tx.queue.length;
        if (event.part) {
          if (!check(event.root)) {
            rollback(tx, settle);
            return false;
          }
          if ((heard?.id ?? "") !== event.part.id) {
            if (heard && check(heard.root)) {
              heard.onBlur?.({ id: heard.root, part: heard.id, reason: event.reason });
            }
            event.part.onFocus?.({
              id: event.part.root,
              part: event.part.id,
              reason: event.reason
            });
            heard = event.part;
          }
        } else if (heard) {
          if (check(heard.root)) {
            heard.onBlur?.({ id: heard.root, part: heard.id, reason: event.reason });
          }
          heard = null;
        }
        settle();
        const chain = event.chain + 1;
        for (let added = queued; added < tx.queue.length; added++) {
          tx.queue[added].chain = Math.max(tx.queue[added].chain, chain);
          if (tx.queue[added].chain >= FOCUS_HOPS) {
            rollback(tx, settle);
            return false;
          }
        }
      }
      available.setHeard(heard);
      available.setReason("auto");
      transaction = null;
      return true;
    } catch (failure) {
      try {
        rollback(tx, settle);
      } catch {
      }
      transaction = null;
      throw failure;
    }
  }
  frame.focusTransaction = { begin, end, record };
}

// package/dist/agent/agent.js
var MASK = "#";
var BUILT_IN = ["focus", "press", "type"];
function screenFor(frame) {
  const { cells, privateParts } = frame;
  const { columns, rows } = cells;
  const privacy = new Uint8Array(columns * rows);
  for (const part of privateParts) {
    const level = part.privacy === "hidden" ? 2 : 1;
    const left = Math.max(0, Math.floor(part.rect.x));
    let top = Math.max(0, Math.floor(part.rect.y));
    const right = Math.min(columns, Math.ceil(part.rect.x + part.rect.columns));
    let bottom = Math.min(rows, Math.ceil(part.rect.y + part.rect.rows));
    const count = Math.max(1, Math.ceil(part.rect.rows));
    const first = part.rect.y | 0;
    const last = part.rect.y + count - 1 | 0;
    if (last >= 0 && first < rows) {
      top = Math.min(top, Math.max(0, first));
      bottom = Math.max(bottom, Math.min(rows, last + 1));
    }
    for (let y = top; y < bottom; y++) {
      const row = y * columns;
      for (let x = left; x < right; x++) {
        const at = row + x;
        if (level > (privacy[at] ?? 0)) {
          privacy[at] = level;
        }
      }
    }
  }
  const lines2 = [];
  for (let y = 0; y < rows; y++) {
    let line = "";
    const row = y * columns;
    for (let x = 0; x < columns; x++) {
      const at = row + x;
      const width = cells.widths[at] ?? 1;
      if (width === 0) {
        continue;
      }
      let level = privacy[at] ?? 0;
      for (let step = 1; step < width && x + step < columns; step++) {
        const inside = privacy[at + step] ?? 0;
        if (inside > level) {
          level = inside;
        }
      }
      if (level === 2) {
        line += " ".repeat(width);
      } else if (level === 1) {
        line += MASK.repeat(width);
      } else {
        line += cellText(cells, at);
      }
    }
    lines2.push(line.trimEnd());
  }
  return lines2;
}
function redact(state) {
  const out = {};
  for (const name of Object.keys(state)) {
    out[name] = REDACTED;
  }
  return out;
}
function actionFor(entry, step) {
  return {
    ref: entry.ref,
    component: entry.component,
    label: entry.label,
    action: step.action,
    args: step.args
  };
}
function describe(entry, focused) {
  const description = entry.describe();
  return {
    ref: entry.ref,
    component: entry.component,
    label: entry.label,
    state: entry.secret ? redact(description.state) : description.state,
    items: entry.secret ? [] : description.items,
    actions: Object.keys(description.actions),
    focused: entry.ref === focused
  };
}
function createAgent(app, options = {}) {
  installFocusTransaction(app.frame);
  function entries() {
    app.settle();
    return app.frame.agents;
  }
  function focusedRoot() {
    const part = app.frame.focusables.find((item) => item.id === app.frame.focused);
    return part ? part.root : "";
  }
  function snapshot() {
    const list = entries();
    const focused = focusedRoot();
    return {
      components: list.map((entry) => describe(entry, focused)),
      screen: screenFor(app.frame)
    };
  }
  function find(ref) {
    const list = entries();
    return list.find((entry) => entry.ref === ref) ?? list.find((entry) => entry.label === ref) ?? null;
  }
  function resolve(ref) {
    const list = entries();
    const exact = list.filter((entry) => entry.ref === ref);
    const labels = list.filter((entry) => entry.label === ref);
    if (exact.length > 1 || labels.length > 1) {
      return "ambiguous";
    }
    const byRef = exact[0];
    if (byRef) {
      return labels.some((entry) => entry.ref !== byRef.ref) ? "ambiguous" : byRef;
    }
    return labels[0] ?? null;
  }
  function focus(entry) {
    if (!app.frame.focusComponent(entry.ref)) {
      return `${entry.ref} takes no keys`;
    }
    app.settle();
    return "";
  }
  function keys(step) {
    if (step.action === "press") {
      for (const shortcut of step.args) {
        app.press(shortcut);
      }
      return "";
    }
    if (step.action === "type") {
      app.type(step.args.join(""));
      return "";
    }
    return `"${step.action}" needs a ref`;
  }
  function permitted(root, step, approved) {
    if (approved.has(root)) {
      return true;
    }
    if (!options.allow) {
      approved.add(root);
      return true;
    }
    const listed = app.frame.agents.find((entry) => entry.ref === root);
    const allowed = options.allow({
      ref: root,
      component: listed ? listed.component : "",
      label: listed ? listed.label : "",
      action: step.action,
      args: step.args
    });
    if (allowed) {
      approved.add(root);
    }
    return allowed;
  }
  function approver(step, entry) {
    const approved = new Set(entry ? [entry.ref] : []);
    const decided = /* @__PURE__ */ new Map();
    return (root) => {
      if (entry && root === entry.ref) {
        return true;
      }
      const known = decided.get(root);
      if (known !== void 0) {
        return known;
      }
      const allowed = permitted(root, step, approved);
      decided.set(root, allowed);
      return allowed;
    };
  }
  function deliver(step, mayTake) {
    const outer = app.frame.keysFirstAllowed;
    app.frame.keysFirstAllowed = mayTake;
    try {
      if (step.action === "type") {
        for (const char of step.args.join("")) {
          if (!mayTake(focusedRoot())) {
            return "refused";
          }
          app.type(char);
          app.settle();
        }
        return "";
      }
      for (const shortcut of step.args) {
        const name = shortcut.split("+").pop() ?? "";
        if (name === "focus" || name === "blur") {
          return `not a key an agent can press: "${shortcut}"`;
        }
        if (!mayTake(focusedRoot())) {
          return "refused";
        }
        app.press(shortcut);
        app.settle();
      }
      return "";
    } finally {
      app.frame.keysFirstAllowed = outer;
    }
  }
  function runHeld(step, entry, mayTake) {
    if (!step.ref) {
      return step.action === "press" || step.action === "type" ? deliver(step, mayTake) : keys(step);
    }
    if (!entry) {
      return `no component "${step.ref}"`;
    }
    if (BUILT_IN.includes(step.action)) {
      const focused = focus(entry);
      if (focused) {
        return focused;
      }
      return step.action === "focus" ? "" : deliver(step, mayTake);
    }
    const actions = entry.describe().actions;
    const call = actions[step.action];
    if (!call) {
      return `${entry.component} has no action "${step.action}"; it has ${[...Object.keys(actions), ...BUILT_IN].join(", ")}`;
    }
    const error = call(step.args);
    app.settle();
    return error;
  }
  function transact(step, entry, mayTake) {
    app.frame.beginFocusTransaction();
    let error = "";
    try {
      error = runHeld(step, entry, mayTake);
    } catch (failure) {
      app.frame.endFocusTransaction(mayTake, app.settle);
      throw failure;
    }
    return app.frame.endFocusTransaction(mayTake, app.settle) ? error : "refused";
  }
  function run(step) {
    if (!step.ref) {
      const allowed = options.allow?.({
        ref: "",
        component: "",
        label: "",
        action: step.action,
        args: step.args
      }) ?? true;
      if (!allowed) {
        return "refused";
      }
      return transact(step, null, approver(step, null));
    }
    const entry = resolve(step.ref);
    if (entry === "ambiguous") {
      return `ambiguous "${step.ref}"`;
    }
    if (!entry) {
      return `no component "${step.ref}"`;
    }
    const action = actionFor(entry, step);
    if (options.allow && !options.allow(action)) {
      return "refused";
    }
    return transact(step, entry, approver(step, entry));
  }
  function act(input) {
    const changes = [];
    let error = "";
    for (const step of input.steps) {
      const result = runAsAgent(() => run(step));
      for (const change of result.changes) {
        const entry = find(change.ref);
        const secret = entry?.secret === true || result.secrets.has(change);
        changes.push({
          ref: change.ref,
          key: change.key,
          value: secret ? REDACTED : change.value
        });
      }
      if (result.error) {
        error = `${step.ref || "keys"} ${step.action}: ${result.error}`;
        break;
      }
    }
    return { ok: error === "", error, changes, snapshot: snapshot() };
  }
  return { act, snapshot };
}
var agentTools = [
  {
    name: "snapshot",
    description: "Lists the terminal app's components with their state, items and actions, and the screen as text.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false }
  },
  {
    name: "act",
    description: "Runs steps in order, each on a component by its ref or label: one of its actions, or focus, press (shortcuts like enter, down, ctrl+k) or type (text). A step with no ref presses or types into whatever has the keys. Stops at the first step that fails, and returns the changes and a new snapshot.",
    inputSchema: {
      type: "object",
      properties: {
        steps: {
          type: "array",
          items: {
            type: "object",
            properties: {
              ref: { type: "string" },
              action: { type: "string" },
              args: { type: "array", items: { type: "string" } }
            },
            required: ["ref", "action", "args"],
            additionalProperties: false
          }
        }
      },
      required: ["steps"],
      additionalProperties: false
    }
  }
];

// package/dist/agent/serve.js
import { chmodSync, mkdirSync, readdirSync, statSync, unlinkSync } from "node:fs";
import { createConnection, createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
var SOCKET_PATH_LIMIT = 100;
var SOCKET_FILE_LENGTH = 16;
function hashOf(name) {
  let value = 2166136261;
  for (let index = 0; index < name.length; index++) {
    value ^= name.charCodeAt(index);
    value = Math.imul(value, 16777619) >>> 0;
  }
  return value.toString(16).padStart(8, "0");
}
function directoryNameOf(name, root) {
  const cleaned = name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const room = SOCKET_PATH_LIMIT - root.length - 1 - SOCKET_FILE_LENGTH;
  if (cleaned.length <= room) {
    return cleaned;
  }
  const hash = hashOf(name);
  if (room <= hash.length) {
    return hash.slice(0, Math.max(1, room));
  }
  return `${cleaned.slice(0, room - hash.length - 1)}-${hash}`;
}
function directoryOf(name) {
  const uid = process.getuid?.() ?? 0;
  const root = join(tmpdir(), `tui-agent-${uid}`);
  mkdirSync(root, { recursive: true, mode: 448 });
  chmodSync(root, 448);
  const directory = join(root, directoryNameOf(name, root));
  mkdirSync(directory, { recursive: true, mode: 448 });
  chmodSync(directory, 448);
  return directory;
}
function agentSocketPath(name) {
  return join(directoryOf(name), `${process.pid}.sock`);
}
function warnListen(name, error) {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`tui: ${name} can't listen for agents: ${message}
`);
}
function createDecoder() {
  return new TextDecoder();
}
function lines(onLine) {
  const decoder = createDecoder();
  let buffer = "";
  return (chunk) => {
    buffer += decoder.decode(chunk, { stream: true });
    let end = buffer.indexOf("\n");
    while (end >= 0) {
      const line = buffer.slice(0, end).trim();
      buffer = buffer.slice(end + 1);
      if (line) {
        onLine(line);
      }
      end = buffer.indexOf("\n");
    }
  };
}
function parseJson(source) {
  return JSON.parse(source);
}
function objectOf(value) {
  return value !== null && value !== void 0 && typeof value === "object" && !Array.isArray(value) ? value : null;
}
function stringOf(value) {
  return typeof value === "string" ? value : "";
}
function textOf(value) {
  return typeof value === "string" ? value : JSON.stringify(value);
}
function stepOf(value) {
  const step = objectOf(value);
  if (!step) {
    return { ref: "", action: "", args: [] };
  }
  const args = step.args;
  return {
    ref: stringOf(step.ref),
    action: stringOf(step.action),
    args: Array.isArray(args) ? args.map((arg) => textOf(arg)) : []
  };
}
function stepsOf(input) {
  const steps = objectOf(input)?.steps;
  return Array.isArray(steps) ? steps.map((step) => stepOf(step)) : [];
}
function listenForAgents(name, handle, onError = (error) => warnListen(name, error)) {
  let path = "";
  let server = null;
  let listening = false;
  let stopped = false;
  function stop() {
    if (stopped) {
      return;
    }
    stopped = true;
    process.off("exit", stop);
    if (server) {
      server.close();
      server = null;
    }
    if (listening) {
      listening = false;
      try {
        unlinkSync(path);
      } catch {
      }
    }
  }
  try {
    path = agentSocketPath(name);
  } catch (error) {
    onError(error);
    return stop;
  }
  try {
    unlinkSync(path);
  } catch {
  }
  server = createServer((socket) => {
    socket.on("error", () => {
      socket.destroy();
    });
    socket.on("data", lines((line) => {
      let request = null;
      try {
        request = parseJson(line);
      } catch {
        socket.write(`${JSON.stringify({ error: "not JSON" })}
`);
        return;
      }
      const asked = objectOf(request);
      socket.write(`${handle(stringOf(asked?.tool), stepsOf(asked?.input))}
`);
    }));
  });
  server.on("error", (error) => {
    onError(error);
    stop();
  });
  server.listen(path, () => {
    try {
      chmodSync(path, 384);
      listening = true;
    } catch (error) {
      onError(error);
      stop();
    }
  });
  process.on("exit", stop);
  return stop;
}
function socketMtime(path) {
  try {
    return statSync(path).mtimeMs;
  } catch {
    return 0;
  }
}
function changesApp(request) {
  try {
    return stringOf(objectOf(parseJson(request))?.tool) === "act";
  } catch {
    return false;
  }
}
function ask(name, request) {
  const directory = directoryOf(name);
  const changes = changesApp(request);
  const sockets = readdirSync(directory).filter((file) => file.endsWith(".sock")).map((file) => join(directory, file)).toSorted((a, b) => socketMtime(b) - socketMtime(a));
  return new Promise((resolve) => {
    function next(index) {
      const path = sockets[index];
      if (!path) {
        resolve({ answer: "", unknown: false });
        return;
      }
      const socket = createConnection(path);
      let settled = false;
      let connected = false;
      function settle(answer) {
        if (settled) {
          return;
        }
        settled = true;
        if (answer !== null) {
          socket.end();
          resolve({ answer, unknown: false });
          return;
        }
        socket.destroy();
        if (!connected) {
          try {
            unlinkSync(path);
          } catch {
          }
        } else if (changes) {
          resolve({ answer: "", unknown: true });
          return;
        }
        next(index + 1);
      }
      socket.on("connect", () => {
        connected = true;
      });
      socket.on("data", lines((line) => settle(line)));
      socket.on("end", () => settle(null));
      socket.on("close", () => settle(null));
      socket.on("error", () => settle(null));
      socket.write(`${request}
`);
    }
    next(0);
  });
}
var noOptions = {};
var PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
var annotations = {
  snapshot: { readOnlyHint: true, destructiveHint: false },
  act: { readOnlyHint: false, destructiveHint: true }
};
function send(message) {
  process.stdout.write(`${message}
`);
}
function reply(id, result) {
  send(`{"jsonrpc":"2.0","id":${JSON.stringify(id)},"result":${result}}`);
}
function fail(id, code, message) {
  send(JSON.stringify({ jsonrpc: "2.0", id, error: { code, message } }));
}
function text(content, isError) {
  return JSON.stringify({ content: [{ type: "text", text: content }], isError });
}
function serveMcp(name) {
  async function call(id, tool, input) {
    if (tool !== "snapshot" && tool !== "act") {
      fail(id, -32602, `no tool "${tool}"`);
      return;
    }
    const outcome = await ask(name, JSON.stringify({ tool, input }));
    if (outcome.unknown) {
      reply(id, text(`${name} quit before answering the act, so whether it ran is unknown. Take a snapshot once it's running again to see what changed.`, true));
      return;
    }
    if (!outcome.answer) {
      reply(id, text(`${name} isn't running. Start it in a terminal, then call ${tool} again.`, true));
      return;
    }
    reply(id, text(outcome.answer, false));
  }
  const read = lines((line) => {
    let parsed = null;
    try {
      parsed = parseJson(line);
    } catch {
      fail(null, -32700, "not JSON");
      return;
    }
    const message = objectOf(parsed);
    if (!message || message.method === void 0) {
      return;
    }
    const method = stringOf(message.method);
    const id = message.id ?? null;
    const params = objectOf(message.params);
    if (id === null) {
      return;
    }
    if (method === "initialize") {
      const asked = stringOf(params?.protocolVersion);
      const version = PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0];
      reply(id, JSON.stringify({
        protocolVersion: version,
        capabilities: { tools: noOptions },
        serverInfo: { name, title: name, version: "0.0.0" },
        instructions: `Drives ${name}, a terminal app running on this computer, through its components. Call snapshot to see it, and act to use it.`
      }));
    } else if (method === "ping") {
      reply(id, "{}");
    } else if (method === "tools/list") {
      const tools = agentTools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
        annotations: annotations[tool.name]
      }));
      reply(id, JSON.stringify({ tools }));
    } else if (method === "tools/call") {
      void call(id, stringOf(params?.name), params?.arguments);
    } else {
      fail(id, -32601, `no method "${method}"`);
    }
  });
  process.stdin.on("data", read);
}
function agentServer(options) {
  return {
    serve: () => {
      if (process.argv[2] !== "mcp") {
        return false;
      }
      serveMcp(options.name);
      return true;
    },
    listen: (app) => {
      const driver = createAgent(app, { allow: options.allow });
      listenForAgents(options.name, (tool, steps) => JSON.stringify(tool === "act" ? driver.act({ steps }) : driver.snapshot()));
    }
  };
}
export {
  agentServer,
  agentTools,
  createAgent
};
