/** An agent asks. One job: say why not before anything runs, or do it and tell the agent how it went. */
import type { Heard, Store } from '../actions/index.ts';
import type { Actor } from '../actor/index.ts';
import { noOf } from '../checks/index.ts';
import { plainCopy } from '../data/index.ts';
import { attempt, safely } from '../faults/index.ts';
import { createKnowing, matters, type Knowing } from '../news/index.ts';
import type { Core } from './core.ts';
import { go } from './go.ts';
import { judge } from './judge.ts';
import { show } from './show.ts';
import { refuse, start, type Wish } from './wish.ts';
import { answersTo, type Yes } from './yes.ts';

export interface Asking extends Pick<Wish, 'name' | 'by' | 'input'> {
  /** How far the agent knows the trail. */
  readonly knowing: Knowing;
  /** It hears how its step has gone. */
  readonly hears: ReturnType<Knowing['asks']>;
  /** It was only a look. So it gets nothing that does something, also when that has the name by now. */
  readonly isLook?: boolean;
}

const GONE_ON = noOf('gone on', ['You have not seen how things are now. Look for this action by its name first.']);
const NO_SUCH = noOf('no such action', ['Nothing has this name. See what there is, or look for it with other words.']);
const NOT_PLAIN = noOf('does not fit', ['An input is plain data: texts, numbers, lists, and objects of these.']);

/** It goes the same way as for a person. An error is thrown at nobody: the step says why, and the agent hears it. */
async function run(core: Core, wish: Wish, looked: readonly string[], hears?: Asking['hears']): Promise<Heard> {
  const step = start(core, wish, looked);
  let told!: { readonly heard: Heard; readonly upTo: number };
  const goes = async () => go(core, wish, step, (heard) => (told = { heard, upTo: core.book.moves().length }));
  await goes().catch(() => {});
  // Not before: until its answer goes out, the agent knows nothing of it. And one that does not say all tells it nothing.
  if (told.heard.refused || told.heard.changes !== 'not known') hears?.(step.id, told.upTo);
  return told.heard;
}

export async function ask(core: Core, store: Store, asking: Asking, yes?: Yes): Promise<Heard> {
  const { name, by, knowing, hears } = asking;
  core.before();
  const action = store.speaking(name);
  if (!action || (asking.isLook && !action.looks)) return refuse(core, asking, NO_SUCH);
  // A copy of its own. So what a person says yes to is what runs, whatever becomes of the first one meanwhile.
  const copy = attempt(() => ({ input: structuredClone(plainCopy(asking.input)) }), undefined, core.onFault);
  if (!copy) return refuse(core, asking, NOT_PLAIN);
  const { input } = copy;
  const wish = { name, action, input, by, approved: yes?.who };
  const { no, looked, to } = judge(core, wish, ['needs', 'check', 'confirm']);
  const { news, isTold } = yes?.since ?? knowing;
  // What a rule says can come from what the agent has not seen, so that goes first. And it may know no more than the name.
  const isBlind = matters(action, looked, news()) || ((!no || to) && !isTold(action));
  if (isBlind) return refuse(core, wish, GONE_ON);
  // Only the app hears what comes of a yes. So to the agent that is news.
  if (!no && action.looks) return show(core, wish);
  if (!no || (to && to === yes?.to)) return run(core, wish, looked, yes ? undefined : hears);
  if (!to) return refuse(core, wish, no);
  const since = createKnowing(core.book.moves, core.book.has);
  since.looks([action]);
  const declined = safely((who: Actor) => action.declined?.(input, who), core.onFault);
  return refuse(core, wish, {
    ...no,
    ...answersTo({ to, since }, (given) => ask(core, store, { ...asking, input }, given), declined),
  });
}
