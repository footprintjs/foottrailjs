/** One agent, ready for a model. One job: put the words, the tools and the calls together. */
import type { Agent, Confirm } from '../actions/index.ts';
import { callOf } from './call.ts';
import { TOOLS } from './tools.ts';
import type { AgentTools, ToolCall } from './types.ts';
import { SYSTEM } from './words.ts';

function* read(calls: Iterable<ToolCall>) {
  for (const call of calls) yield callOf(call);
}

/** `confirm` asks a person of the app. The model has no way to say yes itself. */
export const agentTools = (agent: Pick<Agent, 'turn'>, confirm?: Confirm): AgentTools => ({
  system: SYSTEM,
  tools: structuredClone(TOOLS),
  turn: (calls, until) => agent.turn(read(calls), confirm, until),
});
