/** One entry in the form of foottrace. One job: change the live state, and give back what has changed in it. */
import type { CommitBundle } from 'foottrace';
import { EventLog, RecordFrame, type RecordEncoding, type SharedMemory, type WriteScrub } from 'foottrace/write';
import type { Values } from '../data/index.ts';

export interface Said {
  /** The name of the entry, and of the action behind it. */
  readonly id: string;
  readonly action: string;
  /** What has changed. `undefined` takes a name away. */
  readonly changes: Values;
  /** The names that were looked at, in order. */
  readonly reads: readonly string[];
  /** Whether these are all of them. */
  readonly knowsReads?: boolean;
}
export type ScrubOf = (name: string, value: unknown) => WriteScrub;

/** Of a list that has only grown, an entry holds the new part. */
const SHORT: RecordEncoding = { commitValues: 'delta', writeProvenance: 'reads-prefix' };

export function entryOf(live: SharedMemory, { id, action, changes, reads, knowsReads }: Said, scrubOf: ScrubOf) {
  const aside = new EventLog(undefined);
  const frame = new RecordFrame(live, aside);
  frame.useEncoding(SHORT);
  for (const name of reads) frame.noteRead([], name);
  for (const [name, value] of Object.entries(changes))
    frame.write(frame.at([], name), value, value === undefined ? 'delete' : 'set', scrubOf(name, value));
  frame.commit(() => ({
    stage: action,
    stageId: action,
    runtimeStageId: id,
    ...(!knowsReads && { untrackedSources: new Set(['silent' as const]) }),
  }));
  return aside.list()[0] as CommitBundle;
}
