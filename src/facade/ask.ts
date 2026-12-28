/** An agent asks. One job: say why not before anything runs, or do it and tell the agent how it went. */
import type { Heard, Store } from '../actions/index.ts';
import { noOf } from '../checks/index.ts';
import { createKnowing, matters, type Knowing } from '../news/index.ts';
import type { Move } from '../steps/index.ts';
import type { Core } from './core.ts';
import { go } from './go.ts';
import { judge } from './judge.ts';
import { refuse, start, type Wish } from './wish.ts';
import { yesTo, type Yes } from './yes.ts';

export interface Asking extends Pick<Wish, 'name' | 'by' | 'input'> {
  /** How far the agent knows the trail. */
  readonly knowing: Knowing<Move>;
  /** It hears how its step has gone. */
  readonly hears: ReturnType<Knowing<Move>['asks']>;
}

const GONE_ON = noOf('gone on', ['You have not seen how things are now. Look first.']);

/** It goes the same way as for a person. An error is thrown at nobody: the step says why, and the agent hears it. */
async function run(core: Core, wish: Wish, looked: readonly string[], hears?: Asking['hears']): Promise<Heard> {
  const step = start(core, wish, looked);
  let told!: { readonly heard: Heard; readonly upTo: number };
  const goes = async () => go(core, wish, step, (heard) => (told = { heard, upTo: core.book.moves().length }));
  await goes().catch(() => {});
  hears?.(step.id, told.upTo); // not before: until its answer goes out, the agent knows nothing of it
  return told.heard;
}

export async function ask(core: Core, store: Store, asking: Asking, yes?: Yes): Promise<Heard> {
  const { name, input, by, knowing, hears } = asking;
  core.before();
  const action = store.speaking(name);
  if (!action)
    return refuse(core, asking, noOf('no such action', [`There is: ${store.names().join(', ') || 'none'}.`]));
  const wish = { name, action, input, by, approved: yes?.who };
  const { no, looked, to } = judge(core, wish, ['needs', 'check', 'confirm']);
  // What stands in the way can come from what the agent has not seen, so that goes first.
  const { news, isOffered } = yes?.since ?? knowing;
  const isNew = !isOffered(action) || news().some(({ touched }) => matters(action, looked, touched));
  if (isNew) return refuse(core, wish, GONE_ON);
  // Only the app hears what comes of a yes. So to the agent that is news.
  if (!no || (to && to === yes?.to)) return run(core, wish, looked, yes ? undefined : hears);
  if (!to) return refuse(core, wish, no);
  const since = createKnowing(core.book.moves, core.book.has);
  since.looks([action]);
  return refuse(core, wish, { ...no, yes: yesTo({ to, since }, (given) => ask(core, store, asking, given)) });
}
