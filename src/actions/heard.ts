/** What an agent hears of what it has done. One job: only what the app says, how it ended, and if it is safe to ask again. */
import { onlyGiven } from '../data/index.ts';
import type { StepRow } from '../steps/index.ts';
import type { Ended } from './types.ts';

/** @param say What the app lets it hear, without what is hidden. */
export function heardOf({ id, ended, why, changed, incomplete, unseen }: StepRow, say: unknown): Ended {
  /** Something has changed, and nobody can read what. */
  const isUnread = unseen?.includes('changes');
  const safe = incomplete?.includes('changed') ? 'not known' : 'no';
  return onlyGiven<Ended>({
    ended: ended as Ended['ended'],
    step: id,
    say,
    why,
    changed: isUnread || changed.length ? 'yes' : safe,
  });
}
