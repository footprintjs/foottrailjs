/** One word of a step. One job: take what the app says has changed, and make it ready to be written. */
import { anyOf, isPlainObject, namesOf, onlyGiven, taken, type Values } from '../data/index.ts';
import type { Word } from './types.ts';

export interface Spoken {
  /** For the record. What nobody can write down is `undefined` in it, and stands in `unseen`. */
  readonly changes: Values;
  readonly unseen: readonly string[];
  readonly word: Omit<Word, 'entry'>;
}

/**
 * What the app names has changed, also when the value is the same as before: a second mail is one more mail.
 *
 * @param reads What the step has looked at until now.
 */
export function spokenOf(how: Pick<Word, 'ended' | 'why'>, changes: unknown, reads: Iterable<string>): Spoken {
  /** Something has changed, and nobody can read what: it is a promise, say, or a bare text. */
  const isUnread = changes !== undefined && !isPlainObject(changes);
  const { good, unseen } = taken(isPlainObject(changes) ? changes : {});
  const word = onlyGiven({
    ...how,
    changed: namesOf([...Object.keys(good), ...unseen]),
    isUntold: changes === undefined || isUnread || undefined,
    reads: namesOf(reads),
    unseen: anyOf(isUnread ? ['changes'] : unseen),
  });
  return { changes: good, unseen, word };
}
