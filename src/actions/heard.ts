/** What an agent hears of what it has done. One job: only how it ended, what the app says, and what it has changed. */
import { onlyGiven, type Values } from '../data/index.ts';
import type { StepRow } from '../steps/index.ts';
import type { Ended } from './types.ts';

/**
 * @param say What the app lets it hear, without what is hidden.
 * @param state How things are now, as an agent may see them.
 */
export function heardOf({ id, ended, why, changed, incomplete }: StepRow, say: unknown, state: Values): Ended {
  // JSON leaves out a name without a value, and then nobody would hear of it.
  const changes = Object.fromEntries(changed.map((name) => [name, Object.hasOwn(state, name) ? state[name] : null]));
  return onlyGiven<Ended>({
    ended: ended as Ended['ended'],
    step: id,
    say,
    why,
    changes: incomplete?.includes('changed') ? 'not known' : Object.freeze(changes),
  });
}
