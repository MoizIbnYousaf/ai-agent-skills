import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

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

/** Run a program without blocking the screen. Never rejects. */
export function runProgram(binary, args) {
  return new Promise((resolve) => {
    const child = spawn(binary, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    const output = { stdout: '', stderr: '' };
    for (const stream of ['stdout', 'stderr']) {
      child[stream].setEncoding('utf8').on('data', (chunk) => {
        output[stream] += chunk;
      });
    }
    child.on('error', (error) => resolve({ ok: false, ...output, stderr: error.message }));
    child.on('close', (status) => resolve({ ok: status === 0, ...output }));
  });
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
export async function runCli(args) {
  const { ok, stdout, stderr } = await runProgram(process.execPath, [CLI_PATH, ...args, '--format', 'json']);
  const results = parseJsonOutput(stdout);
  const failure = results.flatMap((result) => result.errors || [])[0]?.message;
  return { ok, results, message: ok ? '' : failure || stderr.trim() || 'The command did not finish.' };
}

/** The skills in a GitHub repository, for adding one to a library. */
export async function listRepoSkills(source) {
  const { ok, results, message } = await runCli(['install', source, '--list', '--limit', '500']);
  if (!ok) throw new Error(message);
  const skills = results.map((result) => result.data?.skill).filter(Boolean);
  if (skills.length === 0) throw new Error('No skills found in that repository.');
  return skills;
}
