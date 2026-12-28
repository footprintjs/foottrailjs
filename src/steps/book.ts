/** The steps of a trail. One job: number them, hold what each has said, and tell in which order it all happened. */
import { rowOf } from './row.ts';
import type { Head, Move, SavedTrail, StepRow, Word } from './types.ts';

/** A row is made when something is said, so it costs next to nothing to look at all of them. A file gets these very pages. */
const pageOf = (head: Head, words: readonly Word[]) => ({
  head: Object.freeze(head),
  words: Object.freeze(words.map((word) => Object.freeze(word))),
  row: rowOf(head, words),
});

export function createBook(saved?: Pick<SavedTrail, 'steps' | 'next'>) {
  const pages = new Map((saved?.steps ?? []).map(({ head, words }) => [head.id, pageOf(head, words)]));
  /** Of the steps in a file nobody looks up any more what they have changed: it could be anything. */
  const moves: Move[] = [...pages.keys()].map((step) => ({ step }));
  let next = saved?.next ?? 0;

  /** A number is never used twice. */
  const nextName = (action: string) => `${action}#${next++}`;
  const row = (step: string): StepRow | undefined => pages.get(step)?.row;
  return {
    nextName,
    /** A step begins, and gets its name. While it is at work, it may change what it means to change. */
    open(known: Omit<Head, 'id'>, writes?: readonly string[]): Head {
      const step = nextName(known.action);
      const head: Head = { id: step, ...known };
      pages.set(step, pageOf(head, []));
      moves.push({
        step,
        get touched() {
          return row(step)?.ended === 'at work' ? writes : [];
        },
      });
      return head;
    },
    say(head: Head, word: Word) {
      pages.set(head.id, pageOf(head, [...(pages.get(head.id)?.words ?? []), word]));
      moves.push({ step: head.id, touched: word.isUntold ? undefined : word.changed });
    },
    /** It never happened. When it says something all the same, it did. */
    drop: (step: string) => void pages.delete(step),
    has: (step: string) => pages.has(step),
    hasSaid: (step: string) => !!pages.get(step)?.words.length,
    row,
    rows: (): StepRow[] => [...pages.values()].map((page) => page.row),
    /** All that has happened, in its order. */
    moves: (): readonly Move[] => moves,
    /** What each entry has looked at. */
    reads: () =>
      new Map([...pages.values()].flatMap(({ words }) => words.map(({ entry, reads }) => [entry, reads] as const))),
    /** For a file. */
    pages: () => [...pages.values()].map(({ head, words }) => ({ head, words })),
    next: () => next,
  };
}
