/** What this folder hands out. Only shapes, no code. */
import type { Answer } from '../actions/index.ts';

/** One tool, as models and MCP know it. `inputSchema` is JSON Schema. */
export interface Tool {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: { readonly type: 'object'; readonly [more: string]: unknown };
  /** What a host may let a model do without asking. `look` changes nothing, whatever a model sends. */
  readonly annotations: { readonly readOnlyHint: boolean };
}

/** A call as a model makes it. `id` is its name in the run. */
export interface ToolCall {
  readonly name: string;
  readonly input?: unknown;
  readonly id?: string;
}

/** One agent, ready for a model: how to work, its tools, and an answer for each call. */
export interface AgentTools {
  readonly system: string;
  readonly tools: readonly Tool[];
  /** All that the model wants at once, and an answer for each. They are done in this order, and when the model has to read
   * one first, the rest is `not done`. `until` ends when nobody waits any more: then give the model none of
   * these. The promise never rejects. */
  turn(calls: readonly ToolCall[], until?: AbortSignal): Promise<Answer[]>;
}
