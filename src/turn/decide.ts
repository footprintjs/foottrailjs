/** A question for a person, in the middle of a turn. One job: ask it at once, and do what the person decides. */
import type { Confirm, Refusal } from '../actions/index.ts';
import { noOf } from '../checks/index.ts';
import type { OnFault } from '../faults/index.ts';

/** When nobody could be asked, the app is told, and the model does not hear that somebody has said no. */
export async function decide({ refused, why, yes }: Refusal, confirm: Confirm, onFault: OnFault) {
  try {
    const who = await confirm(why);
    return who ? yes!(who) : noOf(refused, [who === false ? 'A person has said no' : 'Nobody has said yes']);
  } catch (fault) {
    onFault(fault);
    return noOf(refused, ['Nobody could ask a person']);
  }
}
