/** The answer of the app's own function. One job: hear how it ends, and hand it on. */
import { isPromise } from '../faults/index.ts';

export interface Ends<Answer> {
  finished(answer: Awaited<Answer>): void;
  broke(error: unknown): void;
}

/**
 * Runs it now. Its answer or its error comes back. For something that has to be waited for, a promise of the same
 * comes back, and it is waited for once: a question to a database would be asked twice otherwise.
 */
export function follow<Answer>(run: () => Answer, { finished, broke }: Ends<Answer>): Answer {
  const good = (answer: any) => (finished(answer), answer);
  const bad = (error: unknown): never => {
    broke(error);
    throw error;
  };
  let answer: Answer;
  try {
    answer = run();
  } catch (error) {
    return bad(error);
  }
  return isPromise(answer) ? (Promise.resolve(answer).then(good, bad) as Answer) : good(answer);
}
