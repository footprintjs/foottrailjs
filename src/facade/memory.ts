/**
 * What the trail remembers. One job: keep the state, the record and the rows together, so that each word of a step is
 * one entry, and never tell what is hidden.
 */
import { plainCopy, watched, withChanges, type Values } from '../data/index.ts';
import { coveredIn, createHiding } from '../hiding/index.ts';
import { createRecord } from '../record/index.ts';
import { createBook, spokenOf } from '../steps/index.ts';
import type { Head, SavedTrail, TrailRecord, Word } from '../steps/index.ts';

export interface MemoryOptions {
  readonly start: object;
  readonly redact: readonly string[];
  readonly saved?: Pick<SavedTrail, 'steps' | 'entries' | 'next' | 'lost'>;
}
/** Where a step stands in the record, and what it has looked at so far. */
export interface Began {
  readonly at: number;
  readonly reads: Set<string>;
}

const nothingAt = (names: readonly string[]): Values => Object.fromEntries(names.map((name) => [name, undefined]));

export function createMemory({ start, redact, saved }: MemoryOptions) {
  const first = plainCopy(start) as Values;
  const hiding = createHiding(redact);
  const { good: shown, unseen } = hiding.mayBeTold(first);
  const record = createRecord({ start: first, shown, scrubOf: hiding.scrubOf, entries: saved?.entries });
  const book = createBook(saved);
  /** The state as the app has it. Each word makes the next one, so a step keeps the one with which it began. */
  let now = saved ? record.stateAfter() : first;
  /** They have a value, and nobody can say it: somebody has hidden it, or it is no plain data. So they are not there. */
  const lost = new Set([...(saved?.lost ?? []), ...unseen, ...coveredIn(now)]);
  now = withChanges(now, nothingAt([...lost]));
  /** Every name that has ever been in the state. */
  const names = new Set([...Object.keys(first), ...lost, ...book.rows().flatMap(({ changed }) => changed)]);

  return {
    hiding,
    book,
    began: (reads: readonly string[]): Began => ({ at: record.length(), reads: new Set(reads) }),
    /** The state as the app has it, to look at. */
    look: (noted: (name: string) => void) => watched(now, names, noted),
    /** Any other name could be a private value with which somebody looks something up, so it stands nowhere. */
    hasHad: (name: string) => names.has(name),
    /** Whoever looks at it sees nothing there, and must not take that for an answer. */
    isLost: (name: string) => lost.has(name),
    /** One word of a step. Its entry is dated to the beginning of the step. */
    say(head: Head, { at, reads }: Began, how: Pick<Word, 'ended' | 'why'>, given?: unknown) {
      const { changes, unseen, word } = spokenOf(how, given, reads);
      const id = book.hasSaid(head.id) ? book.nextName(head.action) : head.id;
      record.write({ id, action: head.action, changes, reads: word.reads, knowsReads: head.knowsReads }, at);
      book.say(head, { entry: id, ...word });
      const nobodyCanSay = [...unseen, ...coveredIn(changes)];
      now = withChanges(now, { ...changes, ...nothingAt(nobodyCanSay) });
      for (const name of word.changed) (names.add(name), lost.delete(name));
      for (const name of nobodyCanSay) lost.add(name);
    },
    /** The state after an entry, as others may see it. */
    state: record.stateAfter,
    record: (entry?: string | null): TrailRecord => ({ ...record.until(entry), reads: book.reads() }),
    save(): SavedTrail {
      const { initialState, commitLog } = record.until();
      const kept = { redact: hiding.names, start: initialState, lost: [...lost], next: book.next() };
      return { foottrail: 1, ...kept, steps: book.pages(), entries: commitLog };
    },
  };
}
