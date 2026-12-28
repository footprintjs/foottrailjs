/**
 * The action list: each thing that can be done in an app is named once, for people and for agents. One job: hand out
 * what can be done with it. There is no clock in here: a step ends when the function is through.
 */
import { actionOf, createStore, type Action, type Actions } from '../actions/index.ts';
import { actorOf, type ActorInput } from '../actor/index.ts';
import type { Trail } from '../steps/index.ts';
import { createAgent } from './agent.ts';
import { offers } from './offers.ts';
import { press } from './press.ts';
import { coreOf } from './trail.ts';

export function createActions<State extends object = Record<string, unknown>>(trail: Trail<State>): Actions<State> {
  const core = coreOf(trail);
  const store = createStore();
  const list: Actions = {
    add(name, given) {
      const action = actionOf(name, given as Action);
      store.add(name, action);
      return {
        press: (input?: unknown, by: ActorInput = 'user') => press(core, { name, action, input }, by) as never,
        remove: () => store.remove(name, action),
      };
    },
    offers: (by) => (core.before(), offers(core, store, actorOf(by))),
    agent: (by = 'agent') => createAgent(core, store, by),
    begin: (name, options) => (core.before(), core.begin(name, { does: store.speaking(name)?.does, ...options })),
    listen: core.listen,
  };
  return list;
}
