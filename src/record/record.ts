/**
 * The record that foottrace reads. One job: hold the entries in their order, and the state after each of them.
 *
 * It is one line, and nothing in it is ever changed. A step used what was there when it began. So its entry is dated to
 * that place, whenever it is written: whoever asks why is not sent to something that came meanwhile.
 */
import { stateAt, type CommitBundle } from 'foottrace';
import { EventLog, SharedMemory } from 'foottrace/write';
import type { Values } from '../data/index.ts';
import { entryOf, type Said, type ScrubOf } from './entry.ts';

export interface RecordOptions {
  /** The state at the start, as the app has it, and as others may see it. */
  readonly start: Values;
  readonly shown: Values;
  readonly scrubOf: ScrubOf;
  /** The entries of a file that is opened. */
  readonly entries?: readonly CommitBundle[];
}

export function createRecord({ start, shown, scrubOf, entries = [] }: RecordOptions) {
  const log = new EventLog(undefined);
  for (const entry of entries) log.record({ ...entry }); // the log writes into what it takes

  /** The entries up to this one, as foottrace takes them. `null` is the start. Without a name: all of them. */
  function until(entry?: string | null) {
    const all = log.list();
    const place = entry === undefined ? all.length : all.findIndex(({ runtimeStageId }) => runtimeStageId === entry);
    if (entry !== null && place < 0)
      throw new Error(`There is no entry "${entry}" in this trail. A step has its first one when it says something.`);
    return { initialState: shown as Record<string, unknown>, commitLog: all.slice(0, place + 1) };
  }
  /** The state after an entry, as others may see it. */
  function stateAfter(entry?: string | null): Values {
    const record = until(entry);
    return stateAt(record, record.commitLog.length - 1).state;
  }
  /** The state for foottrace, which looks there for what has really changed. */
  const live = new SharedMemory(undefined, entries.length ? stateAfter() : start);

  return {
    /** How many entries there are. Ask when a step begins, and give it to `write`. */
    length: () => log.length,
    until,
    stateAfter,
    /** An entry holds only the values that are not the same as before. */
    write(said: Said, beganAt: number) {
      const isDated = beganAt < log.length;
      log.record({ ...entryOf(live, said, scrubOf), idx: log.length, ...(isDated && { beganAt }) });
    },
  };
}
