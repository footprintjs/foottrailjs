/** The shapes of a trail. All of it is plain data, and frozen where it is handed out. */
import type { CommitBundle } from 'foottrace';
import type { Actor, ActorInput } from '../actor/index.ts';

/** The names in a state. Without a type for the state: any. */
export type NameIn<State extends object> = unknown extends State ? any : Extract<keyof State, string>;
/** What has changed, by name. `undefined` takes a name away. */
export type Changes<State extends object = any> = { readonly [Name in keyof State]?: State[Name] | undefined };

export type Ending = 'done' | 'failed' | 'no answer';

export interface BeginOptions<State extends object = any> {
  /** Who acts. */
  readonly by: ActorInput;
  /** Who said yes to it, if anybody has. */
  readonly approved?: ActorInput;
  /** What it does, in the words of the app. */
  readonly does?: string;
  /** The names in the state that it uses. Without it, the record says that they are not known. */
  readonly reads?: readonly NameIn<State>[];
  /** Those that it means to change. While it is at work, that stops an agent which uses one of them and has not seen it. */
  readonly writes?: readonly NameIn<State>[];
  /** What it was given. */
  readonly input?: unknown;
  /** What else belongs to it, such as its name in the record of another library. */
  readonly about?: unknown;
  /** When it was, in milliseconds since 1970. Without it: now. */
  readonly at?: number;
}

/**
 * Something that somebody does. `landed` says what it has changed already, and the others how it ended. It can say
 * another end later, when it turns out that it went another way: the last one counts. Each word leaves one entry in the
 * record. None of them throws.
 */
export interface Step<State extends object = any> {
  /** Its name. It is there before anything runs. */
  readonly id: string;
  readonly by: Actor;
  readonly approved?: Actor;
  /** The state as it was when the step began. What you look at counts as read. */
  readonly state: Readonly<Partial<State>>;
  /** It has changed this. How it ended is not said with that, also not when it has ended already. */
  landed(changes: Changes<State>): void;
  /** It worked. Without `changes`, the record says that nobody told what changed. `{}` says: nothing more. */
  done(changes?: Changes<State>): void;
  failed(error: unknown, changes?: Changes<State>): void;
  /** Nobody knows how it ended. */
  noAnswer(why: string, changes?: Changes<State>): void;
}

/** One thing that somebody did: who, what, and how it stands by now. */
export interface StepRow {
  readonly id: string;
  readonly action: string;
  readonly does?: string;
  readonly by: Actor;
  readonly approved?: Actor;
  readonly at: number;
  readonly input?: unknown;
  readonly about?: unknown;
  /** What stood in the way when a person did it all the same. */
  readonly against?: readonly unknown[];
  readonly ended: Ending | 'at work';
  readonly why?: string;
  /** The names that it has changed, as the app says, and those that it has looked at. */
  readonly changed: readonly string[];
  readonly reads: readonly string[];
  /** Which of these two lists may lack something, as nobody said all of it. */
  readonly incomplete?: readonly ('changed' | 'reads')[];
  /** What cannot be written down, as it is no plain data or may not be told. */
  readonly unseen?: readonly string[];
  /** The names of its entries in the record. */
  readonly entries: readonly string[];
}

/** For foottrace: `stateAt`, `timeTravel`, `sliceForKey(commitLog, name, keysReadFromMap(reads))`. */
export interface TrailRecord {
  readonly initialState: Record<string, unknown>;
  readonly commitLog: CommitBundle[];
  readonly reads: ReadonlyMap<string, readonly string[]>;
}

export type TrailEvent =
  /** A step has begun, or has said how it stands. */
  | { readonly type: 'step'; readonly step: StepRow }
  /** Somebody wanted something, and it did not happen: an agent was refused, or the app itself said no. */
  | {
      readonly type: 'refused';
      readonly action: string;
      readonly by: Actor;
      readonly refused: string;
      readonly why: readonly unknown[];
      /** The step that had begun when the app said no. It never happened, so it is not there any more. */
      readonly id?: string;
    };

export interface TrailOptions<State extends object = Record<string, unknown>> {
  /** The state before the first step. It need not name everything. */
  readonly start?: NoInfer<Partial<State>>;
  /** The names of what must not be told, such as `['card', 'mail']`. Each is hidden wherever it stands, but not in what
   * you write yourself, such as `does` and `takes`. */
  readonly redact?: readonly string[];
  /** Hears of what goes wrong beside the work of the app: a rule, a `look` or a listener that broke. Without it: the console. */
  readonly onFault?: (fault: unknown) => void;
  /** The clock. */
  readonly now?: () => number;
}

export interface Trail<State extends object = any> {
  begin(action: string, options: BeginOptions<State>): Step<State>;
  /** One row for each thing that was done or is at work, in the order in which they began. */
  steps(): StepRow[];
  /**
   * The state after an entry, as others may see it. `null` is the start. Without a name: now. When there is no entry with
   * this name, it throws.
   */
  state(entry?: string | null): Partial<State>;
  /** The entries up to this one, for foottrace. */
  record(entry?: string | null): TrailRecord;
  /** Everything as plain data. */
  save(): SavedTrail;
  /** Listeners hear a moment later. Returns the way out. */
  subscribe(listener: (event: TrailEvent) => unknown): () => void;
}

/** Something has happened: a step has begun, or has said something. */
export interface Move {
  readonly step: string;
  /** The names that it changes. Missing: nobody knows. */
  readonly touched?: readonly string[];
}

/** What a step has said once. */
export interface Word {
  readonly entry: string;
  /** Without it, the word says only what has changed. */
  readonly ended?: Ending;
  readonly why?: string;
  readonly changed: readonly string[];
  /** Nobody has said what has changed, or nobody could read it. */
  readonly isUntold?: true;
  readonly reads: readonly string[];
  readonly unseen?: readonly string[];
}
/** What is known of a step when it begins. */
export type Head = Omit<StepRow, 'ended' | 'why' | 'changed' | 'reads' | 'incomplete' | 'entries'> & {
  /** The app has said what it reads. */
  readonly knowsReads?: true;
};

export interface SavedTrail {
  /** The form of the file. */
  readonly foottrail: 1;
  readonly redact: readonly string[];
  readonly start: Record<string, unknown>;
  /** The names that have a value which nobody can say: it is hidden, or no plain data. */
  readonly lost: readonly string[];
  readonly next: number;
  readonly steps: readonly { readonly head: Head; readonly words: readonly Word[] }[];
  readonly entries: readonly CommitBundle[];
}
