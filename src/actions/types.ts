/** The shapes of the action list. */
import type { Actor, ActorInput, ActorKind } from '../actor/index.ts';
import type { No, Reasons } from '../checks/index.ts';
import type { BeginOptions, Changes, NameIn, Step, StepRow } from '../steps/index.ts';
import type { Told as AnyTold } from '../words/index.ts';

/** How it went, read from the app's own answer, and said at once. Without `failed`, `noAnswer` or `refused` it worked. */
export type Told<State extends object = any> = AnyTold<Changes<State>>;

/** What a rule of an action is asked with. */
export interface Question<State extends object = any, Input = unknown> {
  /** A copy of the state as it is now, as plain data: a date is a text in it. What the rule looks at counts as read. */
  readonly state: Readonly<Partial<State>>;
  readonly by: Actor;
  /** To look at, and not to change: it is the very one that the function gets. */
  readonly input: Input;
}

/** One thing that can be done: said once, for people and for agents. A person is never stopped by a rule. */
export interface Action<Input = any, Answer = any, State extends object = any> {
  /** What it does, in the words of the app. */
  readonly does: string;
  /** The shape of its input, for a model. The list never looks into it. */
  readonly takes?: unknown;
  /** The names in the state that it uses, and those that it means to change. An agent that asks for it is stopped when
   * one of them has changed since it looked. Without both of them, any change stops it. */
  readonly reads?: readonly NameIn<State>[];
  readonly writes?: readonly NameIn<State>[];
  /** It is right whatever has happened since the agent looked. */
  readonly anyTime?: boolean;
  /** What has to be so before it can be done at all. It stands in the offers too. */
  readonly needs?: (question: Omit<Question<State>, 'input'>) => Reasons;
  /** What is wrong with this input. */
  readonly check?: (question: Question<State, Input>) => Reasons;
  /** What a person has to say yes to, before an agent may do it. */
  readonly confirm?: (question: Question<State, Input>) => Reasons;
  /** What of the input may be written down. Without it: all of it. It must not change the input. */
  readonly noted?: (input: Input) => unknown;
  /** The app's own function. Without it, the action is known and cannot be done just now. */
  readonly run?: (input: Input, step: Step<State>) => Answer;
  /** Says how it went, from the answer. It only looks at it. */
  readonly tells?: (answer: Awaited<Answer>) => Told<State> | undefined;
}

export type NotAnAgent =
  Exclude<ActorInput, 'agent' | { readonly kind: 'agent' }> | { readonly kind: Exclude<ActorKind, 'agent'> };
/** What a press needs: its input, unless the function can do without. */
export type Given<Input> = undefined extends Input ? [input?: Input, by?: NotAnAgent] : [input: Input, by?: NotAnAgent];

export interface Added<Input = any, Answer = any> {
  /** For a person, or the app itself. It is noted and never stopped: the function runs in the same moment, and its answer or its error comes back. */
  press(...given: Given<Input>): Answer;
  /** Takes it out of the list. If it had covered an older one with the same name, that one speaks again. */
  remove(): void;
}

/** One thing that can be done. With `refused` it cannot be done now, and `why` says what stands in the way. */
export interface Offer extends Pick<Action, 'does' | 'takes'>, Partial<No> {
  readonly action: string;
}

/** It was done, and this is how it ended. */
export interface Ended {
  readonly ended: 'done' | 'failed' | 'no answer';
  readonly refused?: undefined;
  readonly yes?: undefined;
  readonly step: string;
  /** What the app lets it hear of the answer. */
  readonly say?: unknown;
  readonly why?: string;
  /** All that it has changed, by name, with the values as they are now. `null`: it is gone, or nobody can say it. When it
   * did not work, only `{}` makes it safe to ask again. */
  readonly changes: Changes | 'not known';
}
/** Nothing has happened. */
export interface Refusal extends No {
  readonly ended?: undefined;
  readonly say?: unknown;
  /**
   * Comes with `needs a yes`. Call it when a person has said yes to the question in `why`. It counts once, for this action
   * and this input, and only while nothing has changed that matters. Only you hear what comes of it, so hand it on.
   */
  readonly yes?: (who?: NotAnAgent) => Promise<Heard>;
}
/** All that an agent hears of what it has asked for. It is plain data, and `JSON` leaves out `yes`. */
export type Heard = Ended | Refusal;

/** A step, as an agent gets to see it. `incomplete`: nobody has said all that it has changed. */
export interface Seen extends Pick<StepRow, 'action' | 'input' | 'ended' | 'why' | 'changed' | 'incomplete'> {
  /** Its name. It is there again under this name when it has said something more. */
  readonly step: string;
  readonly by: ActorKind;
  readonly approvedBy?: ActorKind;
}
/** What an agent has to know. It is plain data, and stays short in a large app. */
export interface Look<State extends object = any> {
  /** What can be done now. What it has looked for comes first, also when that cannot be done now. Then what is new. */
  readonly offers: readonly Offer[];
  /** The names of what cannot be done now, once for each reason. */
  readonly notNow: readonly { readonly why: readonly unknown[]; readonly actions: readonly string[] }[];
  /** How many it has found with its words: at most ten, and for a very name only this one. They come first in `offers`. */
  readonly found?: number;
  /** How many there are beside all these. */
  readonly more?: number;
  /** The last steps, in the order in which each began or first said something since it looked last, its own too. Only those
   * that were done are left out, and none that a person has said yes to. */
  readonly happened: readonly Seen[];
  /** How many steps were left out. */
  readonly earlier?: number;
  readonly state: Partial<State>;
}

/** One call of a model: it asks for something, or looks. `call` is its name in the run. */
export type Call =
  | { readonly ask: string; readonly input?: unknown; readonly call?: string }
  | { readonly look?: string; readonly ask?: undefined };
/** All that a model wants at once. An `async function*` can make each call when its turn comes. */
export type Calls = Iterable<Call> | AsyncIterable<Call>;
/** What a model gets for a call. `now` is a new look, and comes when it would have to look before it goes on. */
export type Answer<State extends object = any> = (Heard & { readonly now?: Look<State> }) | Look<State>;
/** Asks a person, and says who has said yes. */
export type Confirm = (question: readonly unknown[]) => Decided | Promise<Decided>;
type Decided = NotAnAgent | false | null | undefined | void;

export type AgentInput = 'agent' | (Exclude<ActorInput, string> & { readonly kind: 'agent' });
/** An agent at work. It remembers what it has seen, so make one for each run, and let it look first. */
export interface Agent<State extends object = any> {
  /** What it has to know. With words, what has them comes first. With the very name of an action, that one is told in full. */
  look(words?: string): Look<State>;
  /** Does it, unless something stands in the way. The promise never rejects. `call` is the name of the call in the run. */
  ask(name: string, input?: unknown, call?: string): Promise<Heard>;
  /** All that a model wants at once, one after the other, with an answer for each. Where it has to read an answer before it
   * goes on, the rest is `not done`. The promise never rejects. When `calls` itself breaks, that is the last answer. */
  turn(calls: Calls, confirm?: Confirm): Promise<Answer<State>[]>;
}

export interface Actions<State extends object = any> {
  /** Names an action. The newest one with a name speaks. An agent that was offered another one has to look again. */
  add<Input = unknown, Answer = any>(name: string, action: Action<Input, Answer, State>): Added<Input, Answer>;
  /** What can be done now, and what stands in the way of the rest. Nothing runs. */
  offers(by: ActorInput): Offer[];
  agent(by?: AgentInput): Agent<State>;
  /** For something that was not done through the list, such as with a button of another library. */
  begin(name: string, options: BeginOptions<State>): Step<State>;
  /** `look` is called before the trail goes on, and says at once what it knows of, with `begin`. `heard` calls it now. */
  listen(look: () => void): { heard(): void; stop(): void };
}
