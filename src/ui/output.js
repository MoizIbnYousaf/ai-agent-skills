import { FORMAT_ENUM, resolveCommandAlias } from '../commands/registry.js';
import { colors } from './colors.js';

const ANSI_PATTERN = /\x1b\[[0-9;]*m/g;

let OUTPUT_STATE = {
  format: 'text',
  explicitFormat: false,
  command: null,
  emitted: false,
  data: null,
  messages: [],
  errors: [],
};

function stripAnsi(value) {
  return String(value == null ? '' : value).replace(ANSI_PATTERN, '');
}

export function resolveOutputFormat(parsed = {}) {
  if (!parsed.format) return process.stdout.isTTY ? 'text' : 'json';
  if (!FORMAT_ENUM.includes(parsed.format)) {
    throw new Error(`Invalid format "${parsed.format}". Expected one of: ${FORMAT_ENUM.join(', ')}`);
  }
  return parsed.format;
}

export function resetOutputState(format = 'text', command = null, explicitFormat = false) {
  OUTPUT_STATE = {
    format,
    explicitFormat,
    command,
    emitted: false,
    data: null,
    messages: [],
    errors: [],
  };
}

export function isJsonOutput() {
  return OUTPUT_STATE.format === 'json';
}

function captureMessage(level, value) {
  const message = stripAnsi(value);
  OUTPUT_STATE.messages.push({ level, message });
  if (level === 'error') {
    OUTPUT_STATE.errors.push({ code: 'ERROR', message, hint: null });
  }
}

export function log(msg) {
  if (isJsonOutput()) {
    captureMessage('log', msg);
    return;
  }
  console.log(msg);
}

export function success(msg) {
  if (isJsonOutput()) {
    captureMessage('success', msg);
    return;
  }
  console.log(`${colors.green}${colors.bold}${msg}${colors.reset}`);
}

export function info(msg) {
  if (isJsonOutput()) {
    captureMessage('info', msg);
    return;
  }
  console.log(`${colors.cyan}${msg}${colors.reset}`);
}

export function warn(msg) {
  if (isJsonOutput()) {
    captureMessage('warn', msg);
    return;
  }
  console.log(`${colors.yellow}${msg}${colors.reset}`);
}

export function error(msg) {
  if (isJsonOutput()) {
    captureMessage('error', msg);
    return;
  }
  console.log(`${colors.red}${msg}${colors.reset}`);
}

export function setJsonResultData(data) {
  OUTPUT_STATE.data = data;
}

export function emitJsonEnvelope(command, data = null, errors = null, options = {}) {
  const payload = {
    command: resolveCommandAlias(command || OUTPUT_STATE.command || 'help'),
    status: options.status || (process.exitCode ? 'error' : 'ok'),
    data:
      data != null
        ? data
        : OUTPUT_STATE.data != null
          ? OUTPUT_STATE.data
          : { messages: OUTPUT_STATE.messages },
    errors: errors != null ? errors : OUTPUT_STATE.errors,
  };
  console.log(JSON.stringify(payload, null, 2));
  OUTPUT_STATE.emitted = true;
}

export function emitJsonRecord(command, data = null, errors = null, options = {}) {
  const payload = {
    command: resolveCommandAlias(command || OUTPUT_STATE.command || 'help'),
    status: options.status || (process.exitCode ? 'error' : 'ok'),
    data: data != null ? data : null,
    errors: errors != null ? errors : [],
  };
  console.log(JSON.stringify(payload));
  OUTPUT_STATE.emitted = true;
}

export function finalizeJsonOutput() {
  if (!isJsonOutput() || OUTPUT_STATE.emitted) return;
  emitJsonEnvelope(OUTPUT_STATE.command);
}

export function isMachineReadableOutput() {
  return isJsonOutput() || (!process.stdout.isTTY && !OUTPUT_STATE.explicitFormat);
}

function sanitizeMachineField(value) {
  return String(value == null ? '' : value)
    .replace(/\t/g, ' ')
    .replace(/\r?\n/g, ' ')
    .trim();
}

export function emitMachineLine(kind, fields = []) {
  log([kind, ...fields.map(sanitizeMachineField)].join('\t'));
}

export function emitActionableError(message, hint = '', options = {}) {
  if (isJsonOutput()) {
    OUTPUT_STATE.errors.push({
      code: options.code || 'ERROR',
      message: stripAnsi(message),
      hint: hint ? stripAnsi(hint) : null,
    });
    return;
  }

  if (options.machine || isMachineReadableOutput()) {
    emitMachineLine('ERROR', [options.code || 'ERROR', message]);
    if (hint) {
      emitMachineLine('HINT', [hint]);
    }
    return;
  }

  error(message);
  if (hint) {
    log(`${colors.dim}${hint}${colors.reset}`);
  }
}

export function emitDryRunResult(command, actions = [], extra = {}) {
  if (isJsonOutput()) {
    setJsonResultData({
      dryRun: true,
      actions,
      ...extra,
    });
    return;
  }

  log(`\n${colors.bold}Dry Run${colors.reset} (no changes made)\n`);
  for (const action of actions) {
    const target = action.target ? `${action.target}` : action.type;
    const detail = action.detail ? ` ${colors.dim}${action.detail}${colors.reset}` : '';
    log(`  ${colors.green}${target}${colors.reset}${detail}`);
  }
}

export function isInteractiveTerminal() {
  return Boolean(process.stdin.isTTY && process.stdout.isTTY);
}
