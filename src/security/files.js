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

/** Whether `target` is `folder` or something in it, once every symlink is followed. */
export function isReallyInside(folder, target) {
  const relative = path.relative(fs.realpathSync(folder), fs.realpathSync(target));
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

const NEVER_COPIED = new Set(['.git', '.github', 'node_modules', '.DS_Store']);

/**
 * Copy a skill folder, replacing what is at `destination`.
 *
 * The copy is made beside the destination, given to `finish`, and then swapped into place, so
 * a failure at any point leaves the installed version as it was. Symlinks are left out: they
 * could point anywhere.
 */
export function copyDir(source, destination, finish = () => {}) {
  const parent = fs.realpathSync(path.dirname(destination));
  const target = path.join(parent, path.basename(destination));
  if (fs.existsSync(target) && isReallyInside(target, source)) {
    throw new Error(`${source} is inside ${destination}, the folder it would replace`);
  }

  const sibling = (label) => path.join(parent, `.${path.basename(target)}.${label}-${process.pid}`);
  const copy = sibling('new');
  const previous = sibling('old');
  try {
    // A project can hold the folder that its own skill is installed into.
    copyTree(fs.realpathSync(source), copy, { copiedBytes: 0, excludedDir: parent });
    finish(copy);
    swapFolder(copy, target, previous);
  } finally {
    fs.rmSync(copy, { recursive: true, force: true });
  }
}

function swapFolder(copy, target, previous) {
  const isReplacing = Boolean(fs.lstatSync(target, { throwIfNoEntry: false }));
  if (isReplacing) fs.renameSync(target, previous);
  try {
    fs.renameSync(copy, target);
  } catch (cause) {
    if (isReplacing) fs.renameSync(previous, target);
    throw cause;
  }

  try {
    fs.rmSync(previous, { recursive: true, force: true });
  } catch {
    warn(`Could not delete the previous version. It is still at ${previous}`);
  }
}

function copyTree(source, destination, progress) {
  fs.mkdirSync(destination, { recursive: true });

  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    if (NEVER_COPIED.has(entry.name) || from === progress.excludedDir) continue;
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

/** Whether two skill folders hold the same files, going by what an install would copy. */
export function haveSameFiles(left, right, { except }) {
  const read = (dir) => new Map(listSkillFiles(dir).filter(([name]) => name !== except));
  const [leftFiles, rightFiles] = [read(left), read(right)];
  return (
    leftFiles.size === rightFiles.size &&
    [...leftFiles].every(
      ([name, file]) =>
        rightFiles.has(name) && fs.readFileSync(file).equals(fs.readFileSync(rightFiles.get(name))),
    )
  );
}

function listSkillFiles(dir, prefix = '') {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (NEVER_COPIED.has(entry.name)) return [];
    const file = path.join(dir, entry.name);
    const name = `${prefix}${entry.name}`;
    if (entry.isDirectory()) return listSkillFiles(file, `${name}/`);
    return entry.isFile() ? [[name, file]] : [];
  });
}
