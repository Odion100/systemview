// WHICH SKILLS AN AGENT CARRIES — `def.skills` is an INCLUSION list whose EMPTY/ABSENT state means
// CARRIES ALL. That default is what every existing agent relies on, so the list is really an
// opt-OUT: a name present carries it, no list carries everything. These two functions are the whole
// rule, pure and in ONE place so the agent profile and the template studio read the same definition
// — the collapse back to "all" is subtle enough that a second copy would drift, and skill-carry is
// exactly the kind of invariant a drifted copy breaks silently.

const asList = (v) => (Array.isArray(v) ? v : []);

/** Does an agent whose `def.skills` is `defSkills` carry the skill named `name`? Empty list = all. */
export function carriesSkill(defSkills, name) {
  const list = asList(defSkills);
  return !list.length || list.includes(name);
}

/**
 * The next `def.skills` after toggling `name`, given `allNames` (every available skill name).
 *
 * Returns a list, or `undefined` to mean "carries all" — the field is dropped, so the def
 * round-trips to its default and skills added later are carried automatically. `allNames` is
 * required because the first EXCLUSION has to materialize the full list minus one, and re-including
 * the last carried skill collapses back to all.
 */
export function nextSkills(defSkills, allNames, name) {
  const list = asList(defSkills);
  const every = asList(allNames);
  let next;
  if (!list.length) next = every.filter((n) => n !== name); // carries-all → everything minus this
  else if (list.includes(name)) next = list.filter((n) => n !== name);
  else next = [...list, name];
  // empty, or everything, collapses to "carries all"
  const everySet = new Set(every);
  if (!next.length || [...everySet].every((n) => next.includes(n))) return undefined;
  return next;
}

const skillCarry = { carriesSkill, nextSkills };
export default skillCarry;
