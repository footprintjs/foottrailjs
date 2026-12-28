/**
 * The trail. One job: a step begins, says how it stands, and everybody hears of it, in the order in which things happened.
 *
 * This is the whole of it, for the action list. `trail.ts` hands out the public part.
 */
import { createListeners, createOutside } from '../around/index.ts';
import { namesOf } from '../data/index.ts';
import { attempt, faultsTo } from '../faults/index.ts';
import { headOf, type Beginning } from '../steps/index.ts';
import type { Head, SavedTrail, Step, TrailEvent, TrailOptions, Word } from '../steps/index.ts';
import { whyOf } from '../words/index.ts';
import { createMemory, type Began } from './memory.ts';

const NOBODY_KNOWS = 'Nobody could read what happened here.';
const KNOWN_AGAIN = 'What happens can be read again. What happened before that may be missing.';
const CLOSED = { ended: 'no answer', why: 'The trail was closed while this was at work.' } as const;

export function createCore(options: TrailOptions & { readonly saved?: SavedTrail }) {
  const { start = {}, redact = [], now = Date.now, saved } = options;
  const onFault = faultsTo(options.onFault);
  const clock = () => attempt(now, Date.now(), onFault);
  const memory = createMemory({ start, redact, saved });
  const { hiding, book, hasHad } = memory;
  const { subscribe, tell } = createListeners<TrailEvent>(onFault);
  const { listen, before, isRead } = createOutside(onFault, (isWell) => outside(isWell ? KNOWN_AGAIN : NOBODY_KNOWS));
  const tellOf = (step: string) => tell({ type: 'step', step: book.row(step)! });

  function say(head: Head, began: Began, how: Pick<Word, 'ended' | 'why'>, changes?: unknown) {
    before();
    memory.say(head, began, how, changes);
    tellOf(head.id);
  }

  /** `looked` are the names that the rules of an action have looked at, before the step began. */
  function begin(action: string, given: Beginning & { readonly looked?: readonly string[] }): Step {
    const { looked = [], reads = [], writes } = given;
    const began = memory.began([...looked.filter(hasHad), ...namesOf(reads)]);
    const head = book.open(headOf(action, given, hiding, clock), writes && namesOf(writes));
    const whyNot = (error: unknown) => whyOf(error, hiding.names.length > 0);
    tellOf(head.id);
    return {
      id: head.id,
      by: head.by,
      approved: head.approved,
      state: memory.look((name) => hasHad(name) && began.reads.add(name)),
      // Something has changed, also when nobody says what.
      landed: (changes) => say(head, began, {}, changes ?? null),
      done: (changes) => say(head, began, { ended: 'done' }, changes),
      failed: (error, changes) => say(head, began, { ended: 'failed', why: whyNot(error) }, changes),
      noAnswer: (why, changes) => say(head, began, { ended: 'no answer', why: whyNot(why) }, changes),
    };
  }

  /** Something happened, and nobody can say what. Whoever looks at the trail sees that something is missing. */
  const outside = (why: string) => begin('outside', { by: 'unknown' }).noAnswer(why);

  /** Nobody will ever hear from what was at work when the file was made, nor what it had looked at. */
  for (const { head } of saved?.steps ?? [])
    if (book.row(head.id)!.ended === 'at work') say({ ...head, knowsReads: undefined }, memory.began([]), CLOSED);

  return { memory, book, hiding, onFault, before, isRead, listen, subscribe, tell, begin };
}
export type Core = ReturnType<typeof createCore>;
