import { spawnSync } from 'node:child_process';

function parsePositiveNumber(value) {
  const parsed = Number.parseInt(String(value || ''), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function readTerminalMetric(name) {
  const result = spawnSync('tput', [name], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  });

  if (result.status !== 0) return null;
  return parsePositiveNumber(result.stdout.trim());
}

export function resolveTerminalSize(stdout) {
  const columns =
    stdout?.columns ||
    process.stdout.columns ||
    parsePositiveNumber(process.env.COLUMNS) ||
    readTerminalMetric('cols') ||
    120;

  const rows =
    stdout?.rows ||
    process.stdout.rows ||
    parsePositiveNumber(process.env.LINES) ||
    readTerminalMetric('lines') ||
    40;

  return { columns, rows };
}

function wait(milliseconds) {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

export async function waitForStableTerminalSize(stdout, attempts = 4, intervalMs = 35) {
  let previous = resolveTerminalSize(stdout);

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    await wait(intervalMs);
    const next = resolveTerminalSize(stdout);
    if (next.columns === previous.columns && next.rows === previous.rows) {
      return next;
    }
    previous = next;
  }

  return previous;
}

export function enterInteractiveScreen(stdout) {
  if (!stdout?.isTTY) {
    return () => {};
  }

  const useAlternateScreen = process.env.TERM !== 'dumb';

  try {
    if (useAlternateScreen) {
      stdout.write('\u001B[?1049h');
    }
    stdout.write('\u001B[2J\u001B[H');
  } catch {}

  return () => {
    try {
      if (useAlternateScreen) {
        stdout.write('\u001B[?1049l');
      } else {
        stdout.write('\u001B[2J\u001B[H');
      }
    } catch {}
  };
}
