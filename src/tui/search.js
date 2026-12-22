import { findMatch } from '../../vendor/tui/index.js';

/** Up to this many letters, a word counts only where a word starts: `ui` is not in `build`. */
const SHORT_WORD = 3;

/** How much a word is worth by where it is. A better place always wins over a skill we like more. */
const WORTH = {
  nameWord: 100,
  nameStart: 80,
  tag: 40,
  author: 36,
  shelfWord: 34,
  tagStart: 32,
  // `motion` in `remotion` is often an accident.
  nameInside: 30,
  shelf: 14,
  textWord: 12,
  text: 10,
  why: 8,
  textInside: 4,
};

export const toWords = (query) => query.toLowerCase().split(/\s+/).filter(Boolean);

const isLetter = (letter) => letter !== undefined && /[\p{L}\p{N}]/u.test(letter);

/** Where `word` is found in `text`, at the start of a word unless `inside`. -1 when it is not. */
function findWord(text, word, inside = false) {
  let at = findMatch(text, word);
  while (!inside && at > 0 && isLetter(text[at - 1]) && isLetter(word[0])) at = findMatch(text, word, at + 1);
  return at;
}

const hasWord = (text, word) =>
  text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .includes(word);

/** The best place a word has in a skill, with the text it is in. Null when it is nowhere. */
function findPlace(skill, word) {
  const { name } = skill;
  if (hasWord(name, word)) return { kind: 'nameWord' };
  if (findWord(name, word) !== -1) return { kind: 'nameStart' };
  const tags = skill.tags || [];
  const tag = tags.find((value) => value.toLowerCase() === word);
  if (tag) return { kind: 'tag', text: `tag ${tag}` };
  const author = [skill.sourceTitle, skill.source].find((value) => value && findWord(value, word) !== -1);
  if (author) return { kind: 'author', text: `by ${author}` };
  const shelves = [`${skill.workAreaTitle} / ${skill.branchTitle}`, ...(skill.collections || [])];
  const shelf = shelves.find((value) => findWord(value, word) !== -1);
  const isInName = word.length > 1 && findWord(name, word, true) !== -1;
  if (shelf && !isInName && hasWord(shelf, word)) return { kind: 'shelfWord', text: `in ${shelf}` };
  const like = tags.find((value) => findWord(value, word) !== -1);
  if (like && !isInName) return { kind: 'tagStart', text: `tag ${like}` };
  if (isInName) return { kind: 'nameInside' };
  if (shelf) return { kind: 'shelf', text: `in ${shelf}` };
  const { description = '', whyHere = '' } = skill;
  if (hasWord(description, word)) return { kind: 'textWord', text: description };
  if (findWord(description, word) !== -1) return { kind: 'text', text: description };
  if (findWord(whyHere, word) !== -1) return { kind: 'why', text: whyHere };
  if (word.length <= SHORT_WORD || !skill.searchText.includes(word)) return null;
  return {
    kind: 'textInside',
    text: [description, whyHere].find((value) => findWord(value, word, true) !== -1),
  };
}

/** How well a skill matches, or null when a word is missing. */
function scoreOf(skill, words) {
  const places = words.map((word) => findPlace(skill, word));
  if (places.includes(null)) return null;
  const name = skill.name.toLowerCase();
  const whole = words.join('-');
  const bonus = name === whole ? 1000 : name.startsWith(whole) ? 20 : 0;
  return places.reduce((sum, { kind }) => sum + WORTH[kind], bonus) / words.length;
}

/**
 * The letters of `word` in `name`, in order, for a name typed with letters left out. They have to start where a
 * word does and stay close together, or almost every name would have them somewhere.
 */
function findLetters(name, word) {
  const lower = name.toLowerCase();
  for (let start = lower.indexOf(word[0]); start !== -1; start = lower.indexOf(word[0], start + 1)) {
    if (start > 0 && isLetter(lower[start - 1])) continue;
    const found = [start];
    for (const letter of word.slice(1)) found.push(lower.indexOf(letter, found.at(-1) + 1));
    if (!found.includes(-1) && found.at(-1) - start < word.length * 2) return found;
  }
  return null;
}

/** The letters of a skill's name that a search matched. `isLoose` is for a search that only `findLetters` answers. */
export function matchedLetters(name, query, isLoose = false) {
  const words = toWords(query);
  if (isLoose) return new Set(findLetters(name, words.join('')) || []);
  return new Set(
    words.flatMap((word) => {
      const at = findWord(name, word);
      const start = at === -1 && word.length > 1 ? findWord(name, word, true) : at;
      return start === -1 ? [] : Array.from(word, (_, offset) => start + offset);
    }),
  );
}

/** For a match outside the name: the words around it, and the one that matched. Null when the name has it all. */
export function explainMatch(skill, query) {
  for (const word of toWords(query)) {
    const place = findPlace(skill, word);
    if (place?.text) return { text: isProse(place) ? cutAround(place.text, word) : place.text, word };
  }
  return null;
}

const isProse = ({ kind }) => ['textWord', 'text', 'why', 'textInside'].includes(kind);

/** The text from a word or two before `word`. */
function cutAround(text, word) {
  const start = findWord(text, word);
  const at = start === -1 ? findWord(text, word, true) : start;
  if (at < 14) return text;
  const from = text.indexOf(' ', at - 12);
  return `…${text.slice(from !== -1 && from < at ? from + 1 : at)}`;
}

/** Whether no skill has the words themselves, only names with letters like them. */
export function isLooseSearch(skills, query) {
  const words = toWords(query);
  return words.length > 0 && !skills.some((skill) => scoreOf(skill, words) !== null);
}

/** Skills that have every word, best first. With none, skills whose name has the letters in order. */
export function searchSkills(skills, query) {
  const words = toWords(query);
  if (words.length === 0) return skills;

  const scored = skills.map((skill) => ({ skill, score: scoreOf(skill, words) }));
  const exact = scored.filter(({ score }) => score !== null);
  const found =
    exact.length > 0
      ? exact
      : scored
          .filter(({ skill }) => findLetters(skill.name, words.join('')))
          .map((entry) => ({ ...entry, score: 0 }));
  return found
    .sort(
      (left, right) =>
        right.score - left.score ||
        (right.skill.curationScore || 0) - (left.skill.curationScore || 0) ||
        left.skill.name.localeCompare(right.skill.name),
    )
    .map(({ skill }) => skill);
}
