/** A question for a person. One job: a yes or a no counts once, and only for this text, as things were then. */
import type { Heard, NotAnAgent } from '../actions/index.ts';
import { actorOf, type Actor } from '../actor/index.ts';
import { noOf } from '../checks/index.ts';
import type { Knowing } from '../news/index.ts';

export interface Yes {
  readonly who: Actor;
  /** The question, and the input that it is about. */
  readonly to: string;
  /** What has happened since it was asked. */
  readonly since: Knowing;
}

export const textOf = (question: readonly unknown[], input: unknown): string => JSON.stringify([question, input]);

/** After a no, a yes gets the same answer as the agent. */
const SAID_NO = noOf('needs a yes', ['A person has said no']);

/** @param goOn Asks for the same again, with the yes. */
export function answersTo(
  question: Omit<Yes, 'who'>,
  goOn: (yes: Yes) => Promise<Heard>,
  declined: (who: Actor) => void,
) {
  let tell: ((heard: Heard | Promise<Heard>) => void) | undefined;
  const heard = new Promise<Heard>((tells) => (tell = tells));
  /** Only the first one counts, from the very moment in which it is said. What runs then can set off the same click, or
   * close a window that means no elsewhere. */
  const decide = (given: NotAnAgent, answer: (who: Actor) => Heard | Promise<Heard>) => {
    const who = actorOf(given);
    if (who.kind === 'agent') throw new TypeError('An agent cannot decide this.');
    const tells = tell;
    tell = undefined;
    tells?.(answer(who));
    return heard;
  };
  return {
    yes: (given: NotAnAgent = 'user') => decide(given, (who) => goOn({ ...question, who })),
    no: (given: NotAnAgent = 'user') => void decide(given, (who) => (declined(who), SAID_NO)),
  };
}
