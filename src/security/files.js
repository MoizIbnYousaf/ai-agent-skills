import fs from 'node:fs';
import path from 'node:path';

import { MAX_SKILL_SIZE } from '../paths.js';
import { warn } from '../ui/output.js';

export function sandboxOutputPath(target, allowedRoot) {
  const resolved = path.resolve(target);
  const root = path.resolve(allowedRoot);
  if (!resolved.startsWith(root + path.sep) && resolved !== root) {
    throw new Error(`Output path "${target}" escapes the allowed root "${allowedRoot}".`);
  }
  return resolved;
}

export function isSafePath(basePath, targetPath) {
  const normalizedBase = path.normalize(path.resolve(basePath));
  const normalizedTarget = path.normalize(path.resolve(targetPath));
  return normalizedTarget.startsWith(normalizedBase + path.sep) || normalizedTarget === normalizedBase;
}

const NEVER_COPIED = new Set(['.git', '.github', 'node_modules', '.DS_Store']);

/**
 * Copy a skill folder, replacing what is at `destination`.
 *
 * The copy is made beside the destination and then moved into place, so a failure leaves
 * the installed version as it was. Symlinks are left out: they could point anywhere.
 */
export function copyDir(source, destination) {
  const temporary = path.join(path.dirname(destination), `.${path.basename(destination)}.tmp-${process.pid}`);
  try {
    copyTree(source, temporary, { copiedBytes: 0 });
    fs.rmSync(destination, { recursive: true, force: true });
    fs.renameSync(temporary, destination);
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true });
  }
}

function copyTree(source, destination, progress) {
  fs.mkdirSync(destination, { recursive: true });

  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    if (NEVER_COPIED.has(entry.name)) continue;
    const from = path.join(source, entry.name);
    const to = path.join(destination, entry.name);

    if (entry.isSymbolicLink()) {
      warn(`Skipping symlink: ${entry.name}`);
    } else if (entry.isDirectory()) {
      copyTree(from, to, progress);
    } else if (entry.isFile()) {
      progress.copiedBytes += fs.statSync(from).size;
      if (progress.copiedBytes > MAX_SKILL_SIZE) {
        throw new Error(`Skill exceeds maximum size of ${MAX_SKILL_SIZE / 1024 / 1024}MB`);
      }
      fs.copyFileSync(from, to);
    }
  }
}

export function getDirectorySize(dir) {
  let size = 0;
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        size += getDirectorySize(fullPath);
      } else {
        size += fs.statSync(fullPath).size;
      }
    }
  } catch {}
  return size;
}
export function copySkillFiles(srcDir, destDir, sandboxRoot) {
  const skipList = ['.git', 'node_modules', '__pycache__', '__pypackages__', 'metadata.json'];

  if (sandboxRoot) sandboxOutputPath(destDir, sandboxRoot);
  if (fs.existsSync(destDir)) {
    fs.rmSync(destDir, { recursive: true });
  }
  fs.mkdirSync(destDir, { recursive: true });

  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    if (skipList.includes(entry.name)) continue;
    // Skip dotfiles (files/dirs starting with .)
    if (entry.name.startsWith('.')) continue;

    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);

    if (entry.isSymbolicLink()) continue;

    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}
