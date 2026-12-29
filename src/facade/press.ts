/** A person presses, or the app itself does something. One job: it is noted, and never stopped. */
import { actorOf, type ActorInput } from '../actor/index.ts';
import { attempt } from '../faults/index.ts';
import type { Core } from './core.ts';
import { go } from './go.ts';
import { judge } from './judge.ts';
import { start, type Wish } from './wish.ts';

/** A wrong word for who it is, such as the event of a click, says only that nobody knows. */
const UNKNOWN = actorOf('unknown');

/** The function runs in the same moment, and its answer or its error comes back. */
export function press(core: Core, wish: Omit<Wish, 'by'>, by: ActorInput): unknown {
  const own = { ...wish, by: attempt(() => actorOf(by), UNKNOWN, core.onFault) };
  if (own.by.kind === 'agent') throw new TypeError(`An agent asks for ${own.name}. Here it would not be checked.`);
  if (own.action.looks) return own.action.looks(own.input);
  if (!own.action.run) throw new TypeError(`${own.name} has nothing to run.`);
  core.before();
  const { no, looked } = judge(core, own, ['needs', 'check']);
  return go(core, own, start(core, own, looked, no?.why));
}
