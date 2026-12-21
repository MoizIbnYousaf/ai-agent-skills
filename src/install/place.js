import fs from 'node:fs';
import path from 'node:path';

import { copyDir } from '../security/files.js';
import { readInstalledMeta, writeInstalledMeta } from './metadata.js';

/** The folder for one skill inside `folder`. Refuses names that would lead anywhere else. */
export function resolveSkillFolder(folder, name) {
  const destination = path.resolve(folder, name);
  if (path.dirname(destination) !== path.resolve(folder)) {
    throw new Error(`Invalid skill name: "${name}" contains path characters`);
  }
  return destination;
}

/** Whether something is at `destination` that this CLI has no record of installing. */
export function isForeignFolder(destination) {
  return Boolean(fs.lstatSync(destination, { throwIfNoEntry: false })) && !readInstalledMeta(destination);
}

/**
 * Copy a skill to `destination` together with the record of where it came from.
 * A folder that somebody else put there is only replaced with `force`.
 */
export function placeSkill(sourceDir, destination, meta, { force = false } = {}) {
  if (!force && isForeignFolder(destination)) {
    throw new Error(
      `${destination} was not installed by ai-agent-skills, so it was left alone. Install with --force to replace it.`,
    );
  }
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  copyDir(sourceDir, destination, (copy) => writeInstalledMeta(copy, meta));
}
