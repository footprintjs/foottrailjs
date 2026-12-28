/** What a rule of the app has answered. One job: read it as a list of reasons, and refuse what is no answer. */
import { isPlainObject, plainCopy } from '../data/index.ts';
import { atOnce } from '../faults/index.ts';

/** A reason is a sentence, or plain data for an app that wants to say more. */
export function reasonsOf(answer: unknown): unknown[] {
  const reasons = [atOnce(answer)].flat().filter((reason) => reason !== false);
  if (!reasons.every((reason) => (typeof reason === 'string' ? reason : isPlainObject(reason))))
    throw new TypeError('A rule answers with a sentence, with a list of them, or with false.');
  return reasons.map((reason) => plainCopy(reason));
}
