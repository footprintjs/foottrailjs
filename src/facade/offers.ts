/**
 * What can be done now, and what stands in the way of the rest. One job: say it of each action, beside the action itself and
 * the names that its rules have looked at. Nothing runs.
 */
import type { Offer, Store } from '../actions/index.ts';
import type { Actor } from '../actor/index.ts';
import { onlyGiven } from '../data/index.ts';
import type { Core } from './core.ts';
import { judge } from './judge.ts';

export type Offered = ReturnType<typeof offers>[number];
export const offers = (core: Core, store: Store, by: Actor) =>
  store.names().map((name) => {
    const action = store.speaking(name)!;
    const { does, takes, looks } = action;
    const { no, looked } = judge(core, { name, action, by }, ['needs']);
    // A person goes on when nobody can tell. So their button stays as it is.
    const isSaid = by.kind === 'agent' || no?.refused === 'not now';
    const offer = onlyGiven<Offer>({ action: name, does, takes, looks: looks && true, ...(isSaid && no) });
    return { action, looked, offer };
  });
