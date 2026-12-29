/** How it went. One job: read it from what the app says of its own answer. */
import { isPlainObject } from '../data/index.ts';
import { atOnce } from '../faults/index.ts';

export interface Told<Changes = Readonly<Record<string, unknown>>> {
  /** What has changed. Without it nobody said, and the record says so. `{}` says: nothing. `undefined` takes a name away. */
  readonly changes?: Changes;
  /** It broke, with this error, or in your own words. */
  readonly failed?: unknown;
  /** Nobody knows how it ended. In your own words. */
  readonly noAnswer?: unknown;
  /** The app itself said no, and nothing happened. In your own words, or as plain data. */
  readonly refused?: unknown;
  /** What an agent may hear of the answer. It also hears `changes` with their values, and as its `why` your words in
   * `failed`, `noAnswer` or `refused`, or the text of an error. */
  readonly say?: unknown;
}

export interface How {
  readonly ended: 'done' | 'failed' | 'no answer' | 'refused';
  readonly why?: unknown;
  readonly changes?: unknown;
  readonly say?: unknown;
}

/**
 * An empty word (`null`, `false`, `0`, `''`) says nothing, as many answers have an `error` that is empty. A no that comes
 * with changes did happen, so it is something that failed.
 *
 * @param hasLanded Whether the step has changed something already.
 */
export function howOf(told: Told | undefined, hasLanded: boolean): How {
  const { changes, failed, noAnswer, refused, say } = atOnce(told) ?? {};
  // Changes that nobody can read, such as a promise, are changes all the same.
  const isNothing = !hasLanded && isPlainObject(changes ?? {}) && !Object.keys(changes ?? {}).length;
  if (refused) return { ended: isNothing ? 'refused' : 'failed', why: refused, changes, say };
  if (failed) return { ended: 'failed', why: failed, changes, say };
  if (noAnswer) return { ended: 'no answer', why: noAnswer, changes, say };
  return { ended: 'done', changes, say };
}
