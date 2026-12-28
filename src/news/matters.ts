/** Whether something that has happened matters for an action. One job: compare the names. */
export interface Uses {
  readonly anyTime?: boolean;
  readonly reads?: readonly string[];
  readonly writes?: readonly string[];
}

/**
 * A list that is missing could hold any name. So an action that does not say what it uses is stopped by everything that
 * may have changed something.
 *
 * @param looked The names that its rules have looked at.
 * @param touched The names that have changed. Missing: nobody knows.
 */
export function matters({ anyTime, reads, writes }: Uses, looked: readonly string[], touched?: readonly string[]) {
  const uses = anyTime ? [] : reads && writes && [...reads, ...writes, ...looked];
  if (uses && touched) return uses.some((name) => touched.includes(name));
  return uses?.length !== 0 && touched?.length !== 0;
}
