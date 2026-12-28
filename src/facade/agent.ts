/** An agent at work. One job: remember what it has seen. `look` is all that it has to know, and `ask` its tool. */
import type { Agent, AgentInput, Store } from '../actions/index.ts';
import { actorOf } from '../actor/index.ts';
import { createKnowing } from '../news/index.ts';
import { ask } from './ask.ts';
import type { Core } from './core.ts';
import { offers } from './offers.ts';

export function createAgent(core: Core, store: Store, given: AgentInput): Agent {
  const by = actorOf(given);
  if (by.kind !== 'agent') throw new TypeError('Only an agent asks. Others press.');
  const { moves, has, row } = core.book;
  const knowing = createKnowing(moves, has);
  return {
    look() {
      core.before();
      const happened = knowing.happened().map((step) => row(step)!);
      knowing.looks(store.names().map(store.speaking));
      return { offers: offers(core, store, by), happened, state: core.memory.state() };
    },
    ask: (name, input, call = by.call) =>
      ask(core, store, { name, input, by: actorOf({ ...by, call }), knowing, hears: knowing.asks() }),
  };
}
