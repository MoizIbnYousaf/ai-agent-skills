export function normalizeRequires(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map((name) => String(name || '').trim()).filter(Boolean))];
}

function findCycleErrors(requiresMap) {
  const errors = [];
  const visited = new Set();

  function walk(skillName, trail) {
    if (trail.includes(skillName)) {
      const cycle = [...trail.slice(trail.indexOf(skillName)), skillName];
      errors.push(`Dependency cycle detected: ${cycle.join(' -> ')}`);
      return;
    }
    if (visited.has(skillName)) return;

    for (const dependency of requiresMap.get(skillName) || []) {
      walk(dependency, [...trail, skillName]);
    }
    visited.add(skillName);
  }

  for (const skillName of requiresMap.keys()) walk(skillName, []);
  return errors;
}

/** Who needs whom, in both directions, and what is wrong with it. */
export function buildDependencyGraph({ skills }) {
  const requiresMap = new Map(skills.map((skill) => [skill.name, skill.requires]));
  const requiredByMap = new Map(skills.map((skill) => [skill.name, []]));
  const errors = [];

  for (const { name, requires } of skills) {
    for (const dependency of requires) {
      if (!requiresMap.has(dependency)) {
        errors.push(`Skill "${name}" requires unknown skill "${dependency}"`);
      }
      if (dependency === name) {
        errors.push(`Skill "${name}" cannot require itself`);
      }
    }
  }

  for (const [name, requires] of requiresMap) {
    for (const dependency of requires) requiredByMap.get(dependency)?.push(name);
  }
  for (const dependents of requiredByMap.values()) dependents.sort();

  return { requiresMap, requiredByMap, errors: [...errors, ...findCycleErrors(requiresMap)] };
}

/** The requested skills and everything they need, dependencies first. */
export function resolveInstallOrder(data, requestedSkillNames) {
  const { requiresMap, errors } = buildDependencyGraph(data);
  if (errors.length > 0) {
    throw new Error(errors.join('; '));
  }

  const order = new Set();

  function visit(skillName) {
    if (order.has(skillName)) return;
    if (!requiresMap.has(skillName)) {
      throw new Error(`Unknown skill "${skillName}"`);
    }
    requiresMap.get(skillName).forEach(visit);
    order.add(skillName);
  }

  requestedSkillNames.filter(Boolean).forEach(visit);
  return [...order];
}
