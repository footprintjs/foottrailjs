/** What can be done now, and what stands in the way of the rest. One job: say it of each action. Nothing runs. */
import type { Offer, Store } from '../actions/index.ts';
import type { Actor } from '../actor/index.ts';
import { onlyGiven } from '../data/index.ts';
import type { Core } from './core.ts';
import { judge } from './judge.ts';

export const offers = (core: Core, store: Store, by: Actor): Offer[] =>
  store.names().map((name) => {
    const action = store.speaking(name)!;
    const { does, takes, reads, writes } = action;
    const { no } = judge(core, { name, action, by }, ['needs']);
    // A person goes on when nobody can tell. So their button stays as it is.
    const isSaid = by.kind === 'agent' || no?.refused === 'not now';
    return onlyGiven<Offer>({ action: name, does, takes, reads, writes, ...(isSaid && no) });
  });
