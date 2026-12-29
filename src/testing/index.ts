/** For the tests alone. */
import assert from 'node:assert/strict';
import type { Action } from '../actions/index.ts';
import { createCore } from '../facade/core.ts';
import type { TrailEvent, TrailOptions } from '../steps/index.ts';

/** When every promise that is there has gone on. */
export const soon = () => new Promise<void>((resolve) => setTimeout(resolve));

/** For what must not break. */
export const never = (fault: unknown) => assert.fail(`This broke: ${String(fault)}`);

/** For what breaks. */
export const breaks =
  (error: unknown = 'broken') =>
  () => {
    throw error;
  };

/** A trail with a clock that stands still, all that its listeners heard, and what went wrong beside the app. */
export function newCore(options: TrailOptions = {}) {
  const faults: unknown[] = [];
  const events: TrailEvent[] = [];
  const core = createCore({ now: () => 7, onFault: (fault) => faults.push(fault), ...options });
  core.subscribe((event) => events.push(event));
  const refused = () => events.flatMap((event) => (event.type === 'refused' ? [[event.action, event.refused, event.why]] : [])); // prettier-ignore
  return { core, faults, events, refused, rows: core.book.rows };
}

/** It reads nothing, changes nothing and says so, unless you say something else. */
export const action = (given: Partial<Action> = {}): Action => ({
  does: 'Sends',
  reads: [],
  writes: [],
  run: () => {},
  tells: () => ({ changes: {} }),
  ...given,
});
