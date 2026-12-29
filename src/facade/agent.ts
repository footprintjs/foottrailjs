/** An agent at work. One job: give each of its calls an answer. `look` is all that it has to know, and `ask` its tool. */
import type { Agent, AgentInput, Answer, Asked, Call, Confirm, Store } from '../actions/index.ts';
import { actorOf } from '../actor/index.ts';
import { noOf } from '../checks/index.ts';
import { plainCopy } from '../data/index.ts';
import { decide, turn, whileWaited } from '../turn/index.ts';
import { ask } from './ask.ts';
import type { Core } from './core.ts';
import { createSight } from './sight.ts';

/** Nobody waits for the answers any more, so nothing more is begun. */
const STOPPED = noOf('not done', ['It was stopped before this one.']);
/** With a new look beside it, nobody has to say: look first. */
const GONE_ON = noOf('gone on', ['Things are not as you have seen them. "now" says how they are.']);

export function createAgent(core: Core, store: Store, given: AgentInput): Agent {
  const by = actorOf(given);
  if (by.kind !== 'agent') throw new TypeError('Only an agent asks. Others press.');
  /** What it has read. */
  let sight = createSight(core, store, by);
  /** The turn that is at work, as what the agent had read before it. Only that turn gets to do something. */
  let atWork: object | undefined;

  const askFor = (name: string, input?: unknown, call = by.call, isLook = false) => {
    const { knowing } = sight;
    return ask(core, store, { name, input, by: actorOf({ ...by, call }), knowing, hears: knowing.asks(), isLook });
  };

  /** A new look comes with the answer when the agent would have to look before it goes on, and somebody waits for it. It
   * tells only what is news, as the agent has read the rest. */
  async function answerTo(sent: Call, confirm?: Confirm, until?: AbortSignal): Promise<Answer> {
    if (until?.aborted) return STOPPED;
    // What a person reads is what runs. So both are one copy, and nobody can change that.
    const call = { ...sent, input: plainCopy(sent.input) } as Call;
    // With an input, a look gives the answer of what only looks something up. A look never does anything else.
    const isLook = call.ask == null;
    const looksUp = call.input !== undefined && store.speaking(call.look ?? '')?.looks;
    if (isLook && !looksUp) return sight.look(call.look);
    const name = call.ask ?? call.look!;
    const first = await askFor(name, call.input, call.call, isLook);
    const heard = first.yes && confirm ? await decide(first, confirm, call as Asked, core.onFault, until) : first;
    if (until?.aborted) return heard;
    if (heard.refused === 'gone on') return { ...GONE_ON, now: sight.look(name, false) };
    if (heard.refused === 'no such action') return { ...heard, now: sight.look(name, false) };
    return sight.isBehind() ? { ...heard, now: sight.look('', false) } : heard;
  }
  return {
    look: (words) => sight.look(words),
    ask: askFor,
    async turn(calls, confirm, until) {
      const answers = (isFree: boolean) => turn(calls, (call) => answerTo(call, confirm, until), core.onFault, isFree);
      if (atWork) return answers(false);
      const before = (atWork = sight.soFar());
      const ends = () => atWork === before && (atWork = undefined);
      /** Nobody reads the answers any more, nor those that are there by now. So it has read no more than before the turn.
       * And its model may have read of another action under the same name since. So each one has to be told once more. */
      const gone = () => (ends(), (sight = createSight(core, store, by, ...before)));
      return whileWaited(until, gone, () => answers(true)).finally(ends);
    },
  };
}
