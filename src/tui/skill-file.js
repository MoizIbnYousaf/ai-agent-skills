import { sanitizeSkillContent } from '../security/content.js';
import { parseSource } from '../sources/parse.js';

const TIMEOUT_MS = 10_000;
const MAX_LENGTH = 200_000;

// Terminal escape codes and characters that reverse the reading direction can hide text or fake it.
const UNSAFE_CHARACTERS = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g;
const FRONT_MATTER = /^---\r?\n[\s\S]*?\r?\n---\r?\n/;

/** The address of an upstream skill's SKILL.md, or null when it is not on GitHub. */
export function getSkillFileUrl(skill) {
  const source = parseSource(skill.installSource || skill.source || '');
  if (source.type !== 'github') return null;
  const path = [source.owner, source.repo, source.ref || 'HEAD', source.subpath, 'SKILL.md'];
  return `https://raw.githubusercontent.com/${path.filter(Boolean).join('/')}`;
}

/** SKILL.md ready to draw. `suspicious` is true when a line looks like prompt injection. */
export function prepareSkillFile(markdown) {
  const text = markdown.slice(0, MAX_LENGTH);
  return {
    markdown: text.replace(UNSAFE_CHARACTERS, '').replace(FRONT_MATTER, '').trim(),
    suspicious: sanitizeSkillContent(text).sanitized,
  };
}

/** Read a skill's SKILL.md: from this library when it has a copy, otherwise from the author's repository. */
export async function loadSkillFile(skill) {
  if (skill.markdown) return prepareSkillFile(skill.markdown);

  const url = getSkillFileUrl(skill);
  if (!url) throw new Error('This skill has no SKILL.md on GitHub.');
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`GitHub answered ${response.status}.`);
  return prepareSkillFile(await response.text());
}
