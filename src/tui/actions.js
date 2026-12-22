import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { AGENT_PATHS, SCOPES } from '../paths.js';

const CLI_PATH = fileURLToPath(new URL('../../bin/cli.js', import.meta.url));

const URL_OPENERS = { darwin: 'open', win32: 'explorer' };

export function openInBrowser(url) {
  if (!/^https?:\/\//.test(url)) return;
  const opener = spawn(URL_OPENERS[process.platform] || 'xdg-open', [url], {
    stdio: 'ignore',
    detached: true,
  });
  opener.on('error', () => {});
  opener.unref();
}

const running = new Set();
const isWindows = process.platform === 'win32';

/** Stop a program and what it started, such as git. */
function stop(child) {
  try {
    if (isWindows) child.kill();
    else process.kill(-child.pid, 'SIGTERM');
  } catch {
    // It ended by itself in the meantime.
  }
}

process.on('exit', () => running.forEach(stop));

/**
 * Run a program without blocking the screen. Never rejects. It has no terminal of its own to ask anything on.
 * Aborting `signal` stops it.
 */
export function runProgram(binary, args, { signal, env = process.env } = {}) {
  return new Promise((resolve) => {
    const child = spawn(binary, args, { stdio: ['ignore', 'pipe', 'pipe'], detached: !isWindows, env });
    const output = { stdout: '', stderr: '' };
    for (const stream of ['stdout', 'stderr']) {
      child[stream].setEncoding('utf8').on('data', (chunk) => {
        output[stream] += chunk;
      });
    }
    const abort = () => stop(child);
    const finish = (result) => {
      running.delete(child);
      signal?.removeEventListener('abort', abort);
      resolve({ pid: child.pid, ...output, ...result });
    };
    running.add(child);
    signal?.addEventListener('abort', abort);
    if (signal?.aborted) abort();
    child.on('error', (error) => finish({ ok: false, stderr: error.message }));
    child.on('close', (status) => finish({ ok: status === 0 }));
  });
}

/**
 * Tidy up after a command that was stopped while it copied a skill. It copies to `.NAME.new-PID`, moves the
 * old one to `.NAME.old-PID` and puts the new one in its place, so the old one can be all there is.
 */
export function cleanUpAfter(pid, roots = [...Object.values(SCOPES), ...Object.values(AGENT_PATHS)]) {
  for (const root of new Set(roots)) {
    let names = [];
    try {
      names = fs.readdirSync(root);
    } catch {
      // Nothing was ever installed there.
    }
    for (const entry of names) {
      const [, name, kind, owner] = entry.match(/^\.(.+)\.(new|old)-(\d+)$/) || [];
      if (Number(owner) !== pid) continue;
      const leftover = path.join(root, entry);
      const target = path.join(root, name);
      if (kind === 'old' && !fs.existsSync(target)) fs.renameSync(leftover, target);
      else fs.rmSync(leftover, { recursive: true, force: true });
    }
  }
}

/** The JSON objects in a command's output: one document, or one on each line. */
function parseJsonOutput(stdout) {
  try {
    return [JSON.parse(stdout)];
  } catch {
    return stdout.split('\n').flatMap((line) => {
      try {
        return [JSON.parse(line)];
      } catch {
        return [];
      }
    });
  }
}

/** Run one of this CLI's own commands, so the browser and the commands share one set of rules. */
export async function runCli(args, { signal } = {}) {
  // Downloads go to a folder of their own, so that nothing of them is left when the command is stopped.
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-skills-browser-'));
  try {
    const env = { ...process.env, TMPDIR: temporary, TEMP: temporary, TMP: temporary };
    const command = [CLI_PATH, ...args, '--format', 'json'];
    const { ok, stdout, stderr, pid } = await runProgram(process.execPath, command, { signal, env });
    if (signal?.aborted) cleanUpAfter(pid);
    const results = parseJsonOutput(stdout);
    const failure = results.flatMap((result) => result.errors || [])[0]?.message;
    return { ok, results, message: ok ? '' : failure || stderr.trim() || 'The command did not finish.' };
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true, maxRetries: 3 });
  }
}

/**
 * Put text on the clipboard of this Mac. False when that is not possible, as over SSH.
 * Terminals can be asked to copy too, but they do not say whether they did.
 */
export async function copyText(value) {
  const isRemote = process.env.SSH_CONNECTION || process.env.SSH_TTY;
  if (process.platform !== 'darwin' || isRemote) return false;
  return new Promise((resolve) => {
    const child = spawn('pbcopy', { stdio: ['pipe', 'ignore', 'ignore'] });
    child.on('error', () => resolve(false));
    child.on('close', (status) => resolve(status === 0));
    child.stdin.on('error', () => {});
    child.stdin.end(value);
  });
}

/** The skills in a GitHub repository, for adding one to a library. */
export async function listRepoSkills(source, options) {
  const args = ['install', source, '--list', '--limit', '500'];
  const { ok, results, message } = await runCli(args, options);
  if (!ok) throw new Error(message);
  const skills = results.map((result) => result.data?.skill).filter(Boolean);
  if (skills.length === 0) throw new Error('No skills found in that repository.');
  return skills;
}
