/** What a model has called, as an agent takes it. One job: read it, and guess nothing. */
import type { Call } from '../actions/index.ts';
import type { ToolCall } from './types.ts';

const textOf = (part: unknown) => (typeof part === 'string' ? part : '');

/** A model can send anything, and each call needs an answer. One that names nothing is an ask for nothing, so it is refused. */
export function callOf(call: ToolCall): Call {
  const { name, input: given, id } = Object(call) as ToolCall;
  const { about, action, input } = Object(given) as { about?: unknown; action?: unknown; input?: unknown };
  if (name === 'look') return { look: textOf(about), ...(input !== undefined && { input }) };
  return { ask: name === 'ask' ? textOf(action) : '', input, ...(id !== undefined && { call: id }) };
}
