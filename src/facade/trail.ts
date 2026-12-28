/** The door for an app. One job: hand out what an app needs of a trail, and nothing else. */
import { deepFreeze } from 'foottrace/write';
import type { BeginOptions, SavedTrail, Trail, TrailOptions } from '../steps/index.ts';
import { createCore, type Core } from './core.ts';

/** The whole of a trail that was handed out, for the action list. */
const cores = new WeakMap<object, Core>();
export function coreOf(trail: object): Core {
  const core = cores.get(trail);
  if (!core) throw new TypeError('This is no trail of this copy of foottrailjs.');
  return core;
}

function publicPart<State extends object>(core: Core): Trail<State> {
  const { memory, book, before, begin, subscribe } = core;
  const trail = {
    begin: (action: string, options: BeginOptions) => (before(), begin(action, options)),
    steps: book.rows,
    state: memory.state,
    record: memory.record,
    save: () => (before(), memory.save()),
    subscribe,
  };
  cores.set(trail, core);
  return trail as unknown as Trail<State>;
}

export const createTrail = <State extends object = Record<string, unknown>>(
  options: TrailOptions<State> = {},
): Trail<State> => publicPart<State>(createCore(options as TrailOptions));

/**
 * Goes on with a saved one. The names of what is hidden come with the file. Say yours all the same: a file that does not
 * hide one of them is refused, as the value may stand there for everybody to read.
 */
export function openTrail<State extends object = Record<string, unknown>>(
  file: SavedTrail,
  { redact = [], ...options }: Pick<TrailOptions, 'redact' | 'onFault' | 'now'> = {},
): Trail<State> {
  if (file?.foottrail !== 1) throw new TypeError('This is no file of FootTrail, or one of another version.');
  const saved = deepFreeze(structuredClone(file)); // whoever changes the file later does not change the trail
  const open = redact.filter((name) => !saved.redact.includes(name));
  if (open.length) throw new TypeError(`This file does not hide ${open}. Begin a new trail with its state.`);
  return publicPart<State>(createCore({ ...options, start: saved.start, redact: saved.redact, saved }));
}
