/** How well a skill matches a search: its name counts most, then its title, then its tags. */
function matchScore(skill, needle) {
  const name = skill.name.toLowerCase();
  const title = skill.title.toLowerCase();
  const tags = (skill.tags || []).map((tag) => tag.toLowerCase());
  let score = skill.curationScore || 0;

  if (name === needle) score += 5000;
  else if (name.startsWith(needle)) score += 3200;
  else if (name.includes(needle)) score += 1800;

  if (title.startsWith(needle)) score += 1400;
  else if (title.includes(needle)) score += 800;

  if (tags.includes(needle)) score += 900;
  else if (tags.some((tag) => tag.includes(needle))) score += 300;

  return score;
}

const toWords = (query) => query.toLowerCase().split(/\s+/).filter(Boolean);

/** Where the letters of `word` appear in `name`, in order. Null when one is missing. */
function findLetters(name, word) {
  const start = name.indexOf(word);
  if (start !== -1) return Array.from(word, (_, offset) => start + offset);

  const positions = [];
  let from = 0;
  for (const letter of word) {
    const at = name.indexOf(letter, from);
    if (at === -1) return null;
    positions.push(at);
    from = at + 1;
  }
  return positions;
}

/** The letters of a skill's name to highlight for a search. */
export function matchedLetters(name, query) {
  const lower = name.toLowerCase();
  const words = toWords(query);
  const whole = words.filter((word) => lower.includes(word));
  const shown = whole.length > 0 ? whole : [words.join('')];
  return new Set(shown.flatMap((word) => findLetters(lower, word) || []));
}

/** Skills that contain every word, best first. With none, skills whose name has the letters in order. */
export function searchSkills(skills, query) {
  const words = toWords(query);
  if (words.length === 0) return skills;

  const needle = words.join(' ');
  const exact = skills.filter((skill) => words.every((word) => skill.searchText.includes(word)));
  const found =
    exact.length > 0
      ? exact
      : skills.filter((skill) => findLetters(skill.name.toLowerCase(), words.join('')));

  return found
    .map((skill) => ({ skill, score: matchScore(skill, needle) }))
    .sort((left, right) => right.score - left.score || left.skill.title.localeCompare(right.skill.title))
    .map(({ skill }) => skill);
}
