/** One row for a step. One job: put together what was known when it began and what it has said since. */
import { anyOf, namesOf, onlyGiven } from '../data/index.ts';
import type { Head, StepRow, Word } from './types.ts';

export function rowOf({ knowsReads, unseen = [], ...head }: Head, words: readonly Word[]): StepRow {
  const end = words.filter(({ ended }) => ended).at(-1);
  // An end that names something has said all. `{}` says: nothing more. So what nobody has said before that is still missing.
  const lastOfChanges = words.filter(({ isUntold, ended, changed }) => isUntold || (ended && changed.length)).at(-1);
  return onlyGiven<StepRow>({
    ...head,
    ended: end?.ended ?? 'at work',
    why: end?.why,
    changed: namesOf(words.flatMap(({ changed }) => changed)),
    reads: namesOf(words.flatMap(({ reads }) => reads)),
    incomplete: anyOf([
      ...(lastOfChanges?.isUntold ? (['changed'] as const) : []),
      ...(knowsReads ? [] : (['reads'] as const)),
    ]),
    unseen: anyOf([...unseen, ...words.flatMap((word) => word.unseen ?? [])]),
    entries: namesOf(words.map(({ entry }) => entry)),
  });
}
