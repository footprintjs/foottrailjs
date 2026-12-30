/** What this folder hands out. Only shapes, no code. */
import type { Answer } from '../actions/index.ts';

/** JSON Schema of an object. */
interface Shape {
  readonly type: 'object';
  readonly [more: string]: unknown;
}

/** One tool, as models and MCP know it. */
export interface Tool {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: Shape;
  /** What each answer of it looks like, also a no. Then a client of MCP gets the answer as data too, beside the text. */
  readonly outputSchema?: Shape;
  /** What a host may let a model do without asking. `look` changes nothing, whatever a model sends. */
  readonly annotations: { readonly readOnlyHint: boolean };
}

/** A call as a model makes it. `id` is its name in the run. */
export interface ToolCall {
  readonly name: string;
  readonly input?: unknown;
  readonly id?: string;
}

/** What the doors to MCP and to the page hand on, also for another library: how to work, tools, and an answer for each call. */
export interface ServedTools {
  readonly system: string;
  readonly tools: readonly Tool[];
  /** One answer for each call, which JSON can write. Nobody has looked at the call before, and two turns can be at work at
   * the same time. `until` ends when nobody waits any more. The promise never rejects. */
  turn(calls: readonly ToolCall[], until?: AbortSignal): Promise<readonly unknown[]>;
  /** Whether a call broke, so that a client of MCP hears of an error. A plain no is none, if it fits the `outputSchema`. */
  isError?(answer: unknown): boolean;
}

/** One agent of a list, ready for a model. */
export interface AgentTools extends ServedTools {
  /** All that the model wants at once, and an answer for each. They are done in this order, and when the model has to read
   * one first, the rest is `not done`. `until` ends when nobody waits any more: then give the model none of
   * these. The promise never rejects. */
  turn(calls: readonly ToolCall[], until?: AbortSignal): Promise<Answer[]>;
}
