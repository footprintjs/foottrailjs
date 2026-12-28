/** One row for a step. One job: put together what was known when it began and what it has said since. */
import { anyOf, namesOf, onlyGiven } from '../data/index.ts';
import type { Head, StepRow, Word } from './types.ts';

export function rowOf({ knowsReads, unseen = [], ...head }: Head, words: readonly Word[]): StepRow {
  const ends = words.filter(({ ended }) => ended);
  const end = ends.at(-1);
  // `{}` says: nothing more. So when nobody has said what changed before that, nobody has said it now.
  const lastOfChanges = ends.filter(({ isUntold, changed }) => isUntold || changed.length).at(-1);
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
