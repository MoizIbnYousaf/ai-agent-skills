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

export function searchSkills(skills, query) {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];

  return skills
    .filter((skill) => skill.searchText.includes(needle))
    .map((skill) => ({ skill, score: matchScore(skill, needle) }))
    .sort((left, right) => right.score - left.score || left.skill.title.localeCompare(right.skill.title))
    .map(({ skill }) => skill);
}
