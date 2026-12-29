/** An agent wants to see something. One job: the app's own function answers. Nothing is done, so nothing is written down. */
import type { Heard } from '../actions/index.ts';
import { onlyGiven } from '../data/index.ts';
import { whyOf } from '../words/index.ts';
import type { Core } from './core.ts';
import { tellable, thrown, UNREAD } from './say.ts';
import type { Wish } from './wish.ts';

/** When it breaks there is no step that says so. So the app is told. */
export async function show(core: Core, { action, input }: Wish): Promise<Heard> {
  try {
    const answer: unknown = await action.looks!(input);
    const say = tellable(core, answer);
    if (say === undefined && answer !== undefined) return { ...UNREAD, changes: {} };
    return onlyGiven<Heard>({ ended: 'done', say, changes: {} });
  } catch (error) {
    core.onFault(error);
    return { ended: 'failed', why: whyOf(thrown(core, error), core.hiding.names.length > 0), changes: {} };
  }
}
