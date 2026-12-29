#!/usr/bin/env node
'use strict';

// Hands over to the program for this machine. Node only gets here because npm starts commands with it.

const { accessSync, constants } = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const windows = process.platform === 'win32';
const machine = `${process.platform}-${process.arch}`;
const program = path.join(__dirname, machine, windows ? 'ai-agent-skills.exe' : 'ai-agent-skills');
const args = process.argv.slice(2);

function giveUp(reason) {
  console.error(`ai-agent-skills ${reason}. Use npx ai-agent-skills@5 instead.`);
  process.exit(1);
}

// macOS 15 has Darwin 24.
if (process.platform === 'darwin' && parseInt(os.release(), 10) < 24) giveUp('6 needs macOS 15 or newer');

try {
  accessSync(program, constants.X_OK);
} catch (error) {
  giveUp(error.code === 'ENOENT' ? `has no program for ${machine}` : `cannot start ${program} (${error.code})`);
}

if (process.execve && !windows) {
  // Node ignores SIGPIPE, and a program inherits that. A signal that is handled goes back to normal instead.
  process.on('SIGPIPE', () => {});
  process.execve(program, [program, ...args]);
} else {
  runAsChild();
}

function runAsChild() {
  // What is typed in a terminal, such as Ctrl-C, reaches the child without us. Sent again, it would count twice.
  // Windows tells the child everything itself, and sending a signal there ends a program at once, with no time to tidy up.
  const typed = require('node:tty').isatty(0) ? ['SIGINT'] : [];
  const signals = ['SIGINT', 'SIGTERM', 'SIGHUP', ...(windows ? [] : ['SIGWINCH'])];
  for (const signal of signals) process.on(signal, () => windows || typed.includes(signal) || child.kill(signal));

  const child = require('node:child_process').spawn(program, args, { stdio: 'inherit' });
  child.on('error', (error) => giveUp(`cannot start ${program} (${error.code})`));
  child.on('exit', (code, signal) => {
    // Windows ends a program with this code when a library that it needs is missing.
    if (windows && code === 0xc0000135) giveUp('needs the Microsoft Visual C++ Redistributable (x64), which is not installed');
    if (!signal) process.exit(code);
    process.exitCode = 128 + os.constants.signals[signal];
    process.removeAllListeners(signal);
    process.kill(process.pid, signal);
  });
}
