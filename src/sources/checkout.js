import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { expandPath, parseSource, sanitizeGitUrl, sanitizeSubpath } from './parse.js';

/**
 * Make a source readable on disk. A remote repository is downloaded once per run and
 * shared by every skill that needs it; the copies are deleted when the process exits.
 *
 * `prefetchSubpaths` names other folders in the same repository that will be needed
 * later, so they arrive in the same download.
 */
export function prepareSource(
  source,
  { parsed = parseSource(source), sparseSubpath, prefetchSubpaths } = {},
) {
  if (parsed.type === 'local') {
    const repoRoot = expandPath(parsed.url);
    if (!fs.existsSync(repoRoot)) throw new Error(`Path not found: ${repoRoot}`);
    return { parsed, repoRoot, rootDir: resolveSubpath(repoRoot, parsed.subpath), usedSparse: false };
  }

  const checkout = openCheckout(parsed, sanitizeSubpath(sparseSubpath), prefetchSubpaths);
  return {
    parsed,
    repoRoot: checkout.dir,
    rootDir: resolveSubpath(checkout.dir, parsed.subpath, ' in repository'),
    usedSparse: checkout.sparse,
  };
}

function resolveSubpath(root, subpath, where = '') {
  const target = subpath ? path.join(root, subpath) : root;
  if (!fs.existsSync(target)) throw new Error(`Subpath "${subpath}" not found${where}`);
  return target;
}

const checkouts = new Map();

process.on('exit', () => {
  for (const { dir } of checkouts.values()) {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      // The skills are installed. The system clears its temporary folder by itself.
    }
  }
});

function openCheckout(parsed, subpath, prefetchSubpaths = []) {
  const key = `${parsed.url}#${parsed.ref || ''}`;
  const existing = checkouts.get(key);

  if (existing) {
    if (existing.sparse && !subpath) {
      git(['-C', existing.dir, 'sparse-checkout', 'disable']);
      existing.sparse = false;
    } else if (existing.sparse && !fs.existsSync(path.join(existing.dir, subpath))) {
      git(['-C', existing.dir, 'sparse-checkout', 'add', subpath]);
    }
    return existing;
  }

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-skills-'));
  try {
    const wanted = subpath ? [...new Set([subpath, ...prefetchSubpaths])] : [];
    const checkout = { dir, sparse: cloneRepository(parsed, dir, wanted) };
    checkouts.set(key, checkout);
    return checkout;
  } catch (cause) {
    fs.rmSync(dir, { recursive: true, force: true });
    throw cause;
  }
}

/** Clone into `dir`, fetching only `subpaths` when possible. Returns whether it did. */
function cloneRepository(parsed, dir, subpaths) {
  const url = parsed.type === 'github' ? `${parsed.url}.git` : parsed.url;
  const shallow = url.startsWith('file://') ? [] : ['--depth', '1'];
  const branch = parsed.ref ? ['--branch', parsed.ref] : [];

  if (parsed.type === 'github' && subpaths.length > 0) {
    try {
      git(['clone', '--sparse', '--filter=blob:none', ...shallow, ...branch, url, dir]);
      git(['-C', dir, 'sparse-checkout', 'set', '--no-cone', ...subpaths]);
      return true;
    } catch {
      // Older git versions and some hosts lack sparse clones. Start again with a full one.
      fs.rmSync(dir, { recursive: true, force: true });
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  try {
    git(['clone', ...shallow, ...branch, url, dir]);
  } catch (cause) {
    // Git repeats the URL in its errors, along with any password in it.
    const message = String(cause.message || cause.stderr).replaceAll(url, sanitizeGitUrl(url));
    throw new Error(classifyGitError(message), { cause });
  }
  return false;
}

// Inside a Git hook these point at the user's own repository, and Git would write there.
const REPOSITORY_VARIABLES = [
  'GIT_DIR',
  'GIT_COMMON_DIR',
  'GIT_WORK_TREE',
  'GIT_INDEX_FILE',
  'GIT_OBJECT_DIRECTORY',
  'GIT_ALTERNATE_OBJECT_DIRECTORIES',
  'GIT_PREFIX',
  'GIT_SHALLOW_FILE',
];

function git(args) {
  const env = { ...process.env, GIT_TERMINAL_PROMPT: '0' };
  for (const name of REPOSITORY_VARIABLES) delete env[name];
  execFileSync('git', args, { stdio: 'pipe', timeout: 60_000, env });
}

export function classifyGitError(message) {
  const msg = String(message || '');
  if (msg.includes('git ENOENT')) {
    return 'Git was not found. Install it from https://git-scm.com and try again.';
  }
  if (msg.includes('timed out') || msg.includes('block timeout') || msg.includes('ETIMEDOUT')) {
    return 'Clone timed out. If this is a private repo, check your credentials.';
  }
  if (msg.includes('Authentication failed') || msg.includes('Permission denied')) {
    return 'Authentication failed. Check your git credentials or SSH keys.';
  }
  if (msg.includes('Repository not found') || msg.includes('not found')) {
    return 'Repository not found. It may be private or the URL may be wrong.';
  }
  return msg;
}
