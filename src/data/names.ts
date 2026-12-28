/** A list of names. One job: each of them once, in the order in which they came, and nobody can change it. */
export function namesOf<Name extends string>(names: Iterable<Name>): readonly Name[] {
  // It would become a list of its letters, and nobody would notice.
  if (typeof names === 'string') throw new TypeError(`This is no list of names: ${names}.`);
  return Object.freeze([...new Set(names)]);
}

/** Nothing at all when there is none: an empty list would say that somebody has looked. */
export const anyOf = <Name extends string>(names: readonly Name[]) => (names.length ? namesOf(names) : undefined);
