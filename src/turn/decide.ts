/** A question for a person, in the middle of a turn. One job: ask it at once, and do what the person decides. */
import type { Asked, Confirm, Refusal } from '../actions/index.ts';
import { noOf } from '../checks/index.ts';
import type { OnFault } from '../faults/index.ts';
import { whileWaited } from './waited.ts';

/** What somebody says, or nothing as soon as nobody waits for it any more. */
const saidBefore = <Of>(until: AbortSignal | undefined, asks: () => Promise<Of>) =>
  new Promise<Of | void>((says, breaks) => void whileWaited(until, () => says(), asks).then(says, breaks));

/** When nobody could be asked, the app is told, and the model does not hear that somebody has said no. */
export async function decide(question: Refusal, confirm: Confirm, call: Asked, onFault: OnFault, until?: AbortSignal) {
  const notDone = (why: string) => noOf(question.refused, [why]);
  /** A no counts whenever it comes, as the app may have kept something for the yes. */
  const asks = async () => {
    const who = await confirm(question.why, until, call);
    if (who === false) question.no!();
    return who;
  };
  try {
    // Once it is over, a person would read a question that counts no more.
    const who = until?.aborted ? undefined : await saidBefore(until, asks);
    if (who === false) return notDone('A person has said no');
    return who && !until?.aborted ? question.yes!(who) : notDone('Nobody has said yes');
  } catch (fault) {
    onFault(fault);
    return notDone('Nobody could ask a person');
  }
}
