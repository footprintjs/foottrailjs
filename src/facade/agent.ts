/** An agent at work. One job: remember what it has seen. `look` is all that it has to know, and `ask` its tool. */
import type { Agent, AgentInput, Answer, Call, Confirm, Store } from '../actions/index.ts';
import { actorOf } from '../actor/index.ts';
import { noOf } from '../checks/index.ts';
import { shortLook } from '../look/index.ts';
import { createKnowing, matters } from '../news/index.ts';
import { decide, turn } from '../turn/index.ts';
import { ask } from './ask.ts';
import type { Core } from './core.ts';
import { offers, type Offered } from './offers.ts';

/** With a new look beside it, nobody has to say: look first. */
const GONE_ON = noOf('gone on', ['Things are not as you have seen them. "now" says how they are.']);

export function createAgent(core: Core, store: Store, given: AgentInput): Agent {
  const by = actorOf(given);
  if (by.kind !== 'agent') throw new TypeError('Only an agent asks. Others press.');
  const knowing = createKnowing(core.book.moves, core.book.has);
  /** What could be done when it looked last. */
  let seen: ReadonlySet<unknown> = new Set();
  /** Whether a turn is at work. Only that one gets to do something. */
  let isAtWork = false;

  function look(words = '') {
    core.before();
    /** What can be done only now, or not any more. It goes first, as a look leaves out the end in a large app. */
    const isOther = ({ action, offer }: Offered) => Number(seen.has(action) === !!offer.refused);
    const all = offers(core, store, by).sort((one, other) => isOther(other) - isOther(one));
    const happened = knowing.happened().map((step) => core.book.row(step)!);
    const look = shortLook({ offers: all.map(({ offer }) => offer), happened, state: core.memory.state() }, words);
    /** The end of what was cut can hold a warning. So it knows that one only when it has read all of it before. */
    const isWhole = ({ action, offer }: Offered) => look.offers.includes(offer) || knowing.isTold(offer.action, action);
    knowing.looks(all.filter(isWhole).map(({ action, offer }) => [offer.action, action]));
    seen = new Set(all.filter(({ offer }) => !offer.refused).map(({ action }) => action));
    return look;
  }
  const askFor = (name: string, input?: unknown, call = by.call) =>
    ask(core, store, { name, input, by: actorOf({ ...by, call }), knowing, hears: knowing.asks() });

  /** Whether other things can be done than it has seen, or one of them would be refused as `gone on`. */
  function isBehind() {
    core.before();
    const now = offers(core, store, by).filter(({ offer }) => !offer.refused);
    const news = knowing.news();
    const isNew = ({ action, looked }: Offered) => !seen.has(action) || matters(action, looked, news);
    return now.length !== seen.size || now.some(isNew);
  }
  /** A new look comes with the answer when the agent would have to look before it goes on. */
  async function answerTo(call: Call, confirm?: Confirm): Promise<Answer> {
    if (call.ask === undefined) return look(call.look);
    const first = await askFor(call.ask, call.input, call.call);
    const heard = first.yes && confirm ? await decide(first, confirm, core.onFault) : first;
    if (heard.refused === 'gone on') return { ...GONE_ON, now: look(call.ask) };
    if (heard.refused === 'no such action') return { ...heard, now: look(call.ask) };
    return isBehind() ? { ...heard, now: look() } : heard;
  }
  return {
    look,
    ask: askFor,
    async turn(calls, confirm) {
      const isFree = !isAtWork;
      isAtWork = true;
      const answers = turn(calls, (call) => answerTo(call, confirm), core.onFault, isFree);
      return answers.finally(() => isFree && (isAtWork = false));
    },
  };
}
