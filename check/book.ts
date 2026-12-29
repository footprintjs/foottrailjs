/**
 * The second book. One job: write down in a plain way what is true of the app in `acts.ts`: what has happened, what the
 * state is then, and who has not seen it yet. It knows nothing of the library.
 */

/** It cannot be written down. */
export const ODD = () => {};
/** Somebody else has hidden it. */
export const HIDDEN = 'REDACTED';

/** Some names in the state. `any`: nobody knows which. */
export type Names = readonly string[] | 'any';

/** Something that somebody does. */
export interface Thing {
  readonly id: string;
  readonly approved?: string;
  /** What it means to change, as long as it is at work. */
  readonly means: Names;
  readonly entries: string[];
  readonly changed: Set<string>;
  ended: string;
  /** Nobody has said all that it has changed. */
  isUntold: boolean;
  /** The app itself said no, so it never happened. When it says something all the same, it did: from then on. */
  isGone: boolean;
  isBack: boolean;
}

/** One thing that somebody has not seen: it has begun, or it has said something and changed these names. */
interface News {
  readonly thing: Thing;
  readonly changed?: Names;
}
export interface Reader extends Read {
  /** What it does not know. */
  unseen: News[];
  /** Under each name the window that spoke there, if it was ever told all of it. */
  readonly told: Map<string, Window>;
  /** It has not read all that it was told since. So it has to look before it does anything. */
  hasToLook: boolean;
}
/** What somebody has read, as of its last look. */
export interface Read {
  /** How much had happened then. */
  looked: number;
  /** How each one stood: the window, and what stood in the way. Without it, it has never looked. */
  stood?: ReadonlyMap<string, readonly [Window, why: string]>;
}
/** One that names an action. More than one can name the same, and then the newest speaks. */
export interface Window {
  readonly action: string;
}

export function createSecondBook(start: object) {
  const state = new Map<string, unknown>(Object.entries(start));
  /** They have a value, and nobody can say it. */
  const lost = new Set<string>();
  const things: Thing[] = [];
  const entries: string[] = [];
  const history: News[] = [];
  const readers: Reader[] = [];
  /** By action, in the order in which the actions came. */
  const windows = new Map<string, Window[]>();
  let next = 0;

  function tell(news: News) {
    history.push(news);
    for (const reader of readers) reader.unseen.push(news);
  }
  function reader(unseen: News[], ...told: Window[]): Reader {
    readers.push({ looked: 0, unseen, told: new Map(told.map((window) => [window.action, window])), hasToLook: false });
    return readers.at(-1)!;
  }
  const speaking = (action: string) => windows.get(action)?.at(-1);

  return {
    state,
    lost,
    entries,
    things: () => things.filter(({ isGone }) => !isGone),
    /** Somebody who has seen nothing yet, and was told of nothing. */
    newcomer: () => reader([...history]),
    /** Somebody who knows all that there is, and was told of this one. */
    witness: (window: Window) => reader([], window),
    /** What this one has read by now. */
    readBy: ({ looked, stood }: Reader): Read => ({ looked, stood }),
    /** Somebody who has read this and nothing more. Of each window it has to be told once more. */
    goesOnFrom: (read: Read) => Object.assign(reader(history.slice(read.looked)), read, { hasToLook: true }),
    /** It has seen everything now, and is told of these actions in full. Some of all that there are can be done. */
    looks(reader: Reader, told: readonly string[], stands: readonly (readonly [action: string, why: string])[]) {
      const stood = new Map(stands.map(([action, why]) => [action, [speaking(action), why]]));
      Object.assign(reader, { looked: history.length, unseen: [], stood, hasToLook: false });
      // Another window speaks there now. So what was said of the one before counts no more.
      for (const [name, window] of reader.told) if (speaking(name) !== window) reader.told.delete(name);
      for (const name of told) reader.told.set(name, speaking(name)!);
    },

    opens: (window: Window) => void windows.set(window.action, [...(windows.get(window.action) ?? []), window]),
    closes(window: Window) {
      const rest = windows.get(window.action)!.filter((each) => each !== window);
      if (rest.length) windows.set(window.action, rest);
      else windows.delete(window.action);
    },
    speaking,
    actions: () => [...windows.keys()],
    nameNow: (action: string) => `${action}#${next}`,

    begin(action: string, means: Names = 'any', approved?: string): Thing {
      const thing: Thing = { id: `${action}#${next++}`, approved, means, entries: [], changed: new Set(), ended: 'at work', isUntold: false, isGone: false, isBack: false }; // prettier-ignore
      things.push(thing);
      tell({ thing });
      return thing;
    },

    /** Without `ended` it only has changed something. Without `changes` nobody has said what. */
    word(thing: Thing, ended: string | undefined, changes: object | undefined) {
      const id = thing.entries.length ? `${thing.id.split('#')[0]}#${next++}` : thing.id;
      thing.entries.push(id);
      entries.push(id);
      // What is named has changed, also when the value is the same again.
      const changed = Object.keys(changes ?? {});
      for (const [name, value] of Object.entries(changes ?? {})) {
        thing.changed.add(name);
        if (value === ODD || value === HIDDEN) lost.add(name);
        else lost.delete(name);
        if (value === ODD || value === undefined) state.delete(name);
        else state.set(name, value);
      }
      if (thing.isGone) {
        things.push(...things.splice(things.indexOf(thing), 1));
        Object.assign(thing, { isGone: false, isBack: true });
      }
      if (ended) thing.ended = ended;
      // `{}` says: nothing more. So it does not say what nobody has said before.
      if (!changes) thing.isUntold = true;
      else if (ended && changed.length) thing.isUntold = false;
      tell({ thing, changed: changes ? changed : 'any' });
    },

    /** Somebody will hear how it went: all that was said until now. Call what comes back when the answer has gone out. */
    hears(reader: Reader, thing: Thing) {
      const heard = new Set(reader.unseen.filter((news) => news.thing === thing));
      return () => void (reader.unseen = reader.unseen.filter((news) => !heard.has(news)));
    },

    /** What has happened since somebody looked, each thing once, whoever did it. */
    sinceLook: ({ looked }: Reader) => [...new Set(history.slice(looked).map(({ thing }) => thing))].filter(({ isGone }) => !isGone), // prettier-ignore

    /** Whether something that somebody has not seen may have changed one of these names. */
    hasMoved: ({ unseen }: Reader, names: Names) =>
      unseen.some(({ thing, changed = thing.ended === 'at work' ? thing.means : [] }) => {
        if (thing.isGone || !changed.length || !names.length) return false;
        if (changed === 'any' || names === 'any') return true;
        return changed.some((name) => names.includes(name));
      }),
  };
}
