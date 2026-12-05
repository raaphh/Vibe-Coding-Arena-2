export function compareSkills(skills: string[], requiredSkills: string[]) {
  const known = new Set(skills.map((skill) => skill.trim().toLowerCase()));
  const matched = requiredSkills.filter((skill) => known.has(skill.toLowerCase()));
  const missing = requiredSkills.filter((skill) => !known.has(skill.toLowerCase()));

  return {
    matched,
    missing,
    coverage: requiredSkills.length ? Math.round((100 * matched.length) / requiredSkills.length) : null,
  };
}
