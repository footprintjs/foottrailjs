/** All that a model wants at once. One job: do it in its order, and stop where the model has to read an answer first. */
import type { Answer, Call, Calls } from '../actions/index.ts';
import { noOf } from '../checks/index.ts';
import type { OnFault } from '../faults/index.ts';

/** It was planned before the model could read the answer before it. */
export const NOT_DONE = noOf('not done', ['Read the answer before this one first.']);
/** Nobody knows what it wants, so nothing was done. The app hears why, and all the others still get their answer. */
const NO_CALL = noOf('no such action', ['Nobody can read this call.']);

/**
 * It takes a call when its turn comes, and the rest too, since each of them gets an answer. When one cannot even be made,
 * that is the last answer. The model has to hear of what was done before it.
 */
export async function turn(calls: Calls, answerTo: (call: Call) => Promise<Answer>, onFault: OnFault, goesOn = true) {
  const answers: Answer[] = [];
  const unread = (fault: unknown): Answer => (onFault(fault), NO_CALL);
  try {
    for await (const call of calls) {
      const answer: Answer = goesOn ? await answerTo(call).catch(unread) : NOT_DONE;
      goesOn = 'ended' in answer && answer.ended === 'done' && !answer.now;
      answers.push(answer);
    }
  } catch (fault) {
    answers.push(unread(fault));
  }
  return answers;
}
