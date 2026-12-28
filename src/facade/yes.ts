/** A question for a person. One job: a yes counts once, and only for this text, as things were then. */
import type { Heard, NotAnAgent } from '../actions/index.ts';
import { actorOf, type Actor } from '../actor/index.ts';
import { plainCopy } from '../data/index.ts';
import type { Knowing } from '../news/index.ts';
import type { Move } from '../steps/index.ts';

export interface Yes {
  readonly who: Actor;
  /** The question, and the input that it is about. */
  readonly to: string;
  /** What has happened since it was asked. */
  readonly since: Knowing<Move>;
}

/** An input that is no plain data could become another one after the question, and nobody would notice. So it throws. */
export const textOf = (question: readonly unknown[], input: unknown): string =>
  JSON.stringify([question, plainCopy(input)]);

/** @param goOn Asks for the same again, with the yes. */
export function yesTo(question: Omit<Yes, 'who'>, goOn: (yes: Yes) => Promise<Heard>) {
  let heard: Promise<Heard> | undefined;
  return (given: NotAnAgent = 'user') => {
    const who = actorOf(given);
    if (who.kind === 'agent') throw new TypeError('An agent cannot say yes.');
    return (heard ??= goOn({ ...question, who }));
  };
}
