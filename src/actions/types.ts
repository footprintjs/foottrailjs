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
export interface Offer extends Pick<Action, 'does' | 'takes' | 'reads' | 'writes'>, Partial<No> {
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
  /** Whether it has changed something. When it did not work, only `no` makes it safe to ask again. */
  readonly changed: 'yes' | 'no' | 'not known';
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

export type AgentInput = 'agent' | (Exclude<ActorInput, string> & { readonly kind: 'agent' });
/** An agent at work. It remembers what it has seen, so make one for each run, and let it look first. */
export interface Agent<State extends object = any> {
  /** What it has to know: what can be done now, what has happened since it looked last, and the state. */
  look(): { readonly offers: Offer[]; readonly happened: StepRow[]; readonly state: Partial<State> };
  /** Does it, unless something stands in the way. The promise never rejects. `call` is the name of the call in the run. */
  ask(name: string, input?: unknown, call?: string): Promise<Heard>;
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
