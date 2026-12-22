import os from 'node:os';
import path from 'node:path';

export function sanitizeSubpath(subpath) {
  if (!subpath) return null;
  const segments = String(subpath).replace(/\\/g, '/').split('/').filter(Boolean);
  for (const seg of segments) {
    if (seg === '..') {
      throw new Error(`Path traversal rejected: "${subpath}" contains ".." segment`);
    }
  }
  return segments.join('/') || null;
}

export function isWindowsPath(source) {
  return /^[a-zA-Z]:[\\/]/.test(source);
}

export function isLocalPath(source) {
  return (
    source.startsWith('./') ||
    source.startsWith('../') ||
    source.startsWith('/') ||
    source.startsWith('~/') ||
    isWindowsPath(source)
  );
}

export function isGitUrl(source) {
  if (!source || typeof source !== 'string') return false;
  if (isLocalPath(source)) return false;
  const sshLike = /^git@[a-zA-Z0-9._-]+:[a-zA-Z0-9._/-]+(?:\.git)?(?:#[a-zA-Z0-9._/-]+)?$/;
  const protocolLike = /^(https?|git|ssh|file):\/\/[a-zA-Z0-9._@:/-]+(?:#[a-zA-Z0-9._/-]+)?$/;
  return sshLike.test(source) || protocolLike.test(source);
}

export function parseGitUrl(source) {
  if (!source || typeof source !== 'string') return { url: null, ref: null };
  const hashIndex = source.indexOf('#');
  if (hashIndex === -1) return { url: source, ref: null };
  return {
    url: source.slice(0, hashIndex),
    ref: source.slice(hashIndex + 1) || null,
  };
}

export function getRepoNameFromUrl(url) {
  if (!url || typeof url !== 'string') return null;
  const cleaned = url.replace(/\/+$/, '').replace(/\.git$/, '');
  if (cleaned.includes('@') && cleaned.includes(':')) {
    const colonIndex = cleaned.lastIndexOf(':');
    const pathPart = cleaned.slice(colonIndex + 1);
    const segments = pathPart.split('/').filter(Boolean);
    return segments.length > 0 ? segments[segments.length - 1] : null;
  }
  const segments = cleaned.split('/').filter(Boolean);
  return segments.length > 0 ? segments[segments.length - 1] : null;
}

export function validateGitUrl(url) {
  if (!url || typeof url !== 'string') {
    throw new Error('Invalid git URL: empty or not a string');
  }
  if (url.length > 2048) {
    throw new Error('Git URL too long (max 2048 characters)');
  }
  if (/[\x00-\x1f\x7f`$\\]/.test(url)) {
    throw new Error('Git URL contains invalid characters');
  }
  if (!isGitUrl(url)) {
    throw new Error('Invalid git URL format');
  }
  return true;
}

/** Take the password out of a URL, so that it can be shown and saved. */
export function sanitizeGitUrl(url) {
  if (!url?.includes('://')) return url;
  try {
    const parsed = new URL(url);
    parsed.password = '';
    // SSH needs the user to connect. Over HTTPS the user can itself be an access token.
    if (parsed.protocol !== 'ssh:') parsed.username = '';
    return parsed.toString();
  } catch {
    return url.replace(/:\/\/.*@/, '://');
  }
}

export function expandPath(p) {
  if (p.startsWith('~')) {
    return path.join(os.homedir(), p.slice(1));
  }
  return path.resolve(p);
}

const GITHUB = String.raw`^(?:https?:\/\/)?github\.com\/(?<owner>[^/]+)\/`;
const SHORTHAND = String.raw`^(?<owner>[^/:@.]+)\/(?<repo>[^/:@.]+)`;

/** The ways to write a GitHub source, tried in this order. */
const GITHUB_FORMS = [
  new RegExp(String.raw`${GITHUB}(?<repo>[^/]+)\/tree\/(?<ref>[^/]+)(?:\/(?<subpath>.+))?$`),
  new RegExp(String.raw`${GITHUB}(?<repo>[^/]+?)(?:\.git)?\/?$`),
  new RegExp(String.raw`${SHORTHAND}@(?<skillFilter>.+)$`),
  new RegExp(String.raw`${SHORTHAND}(?:\/(?<subpath>[^:]+))?$`),
];

/** Work out whether a source is a local path, a GitHub repository, a git URL or a catalog name. */
export function parseSource(source) {
  if (!source || typeof source !== 'string') return { type: 'catalog', name: source };

  const trimmed = source.trim();
  if (trimmed === '.' || isLocalPath(trimmed)) return { type: 'local', url: trimmed };

  for (const form of GITHUB_FORMS) {
    const match = trimmed.match(form);
    if (!match) continue;
    const { owner, repo, ref, subpath, skillFilter } = match.groups;
    return {
      type: 'github',
      url: `https://github.com/${owner}/${repo}`,
      owner,
      repo,
      ...(ref && { ref }),
      ...(subpath && { subpath: sanitizeSubpath(subpath) }),
      ...(skillFilter && { skillFilter }),
    };
  }

  if (isGitUrl(trimmed)) return { type: 'git', url: trimmed };
  return { type: 'catalog', name: trimmed };
}
