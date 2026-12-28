/**
 * Who acted, as plain data. One job: turn `'agent'`, or `{ kind: 'agent', run: 'r1', for: 'user' }`, into one frozen
 * shape that also says who says so.
 */
export const ACTOR_KINDS = ['user', 'agent', 'system', 'unknown'] as const;
export type ActorKind = (typeof ACTOR_KINDS)[number];

export interface Actor {
  /** Who did it. */
  readonly kind: ActorKind;
  readonly id?: string;
  /** The run of the agent, and the call in it that did this. */
  readonly run?: string;
  readonly call?: string;
  /** Who asked for it. Without it: the same one. When nobody knows who asked, say `unknown`. */
  readonly for?: Actor;
  /** Who says so: the browser (a real event), or the app's own word. */
  readonly saidBy: 'browser' | 'app';
}

/** What `by` takes: the kind alone, or more about the one who acts. */
export type ActorInput =
  ActorKind | (Omit<Actor, 'for' | 'saidBy'> & { readonly for?: ActorInput; readonly saidBy?: Actor['saidBy'] });

export function actorOf(given: ActorInput): Actor {
  const who = typeof given === 'string' ? { kind: given } : given;
  if (!ACTOR_KINDS.includes(who?.kind)) throw new TypeError(`Say who acts: ${ACTOR_KINDS.join(', ')}.`);
  const names = Object.entries({ id: who.id, run: who.run, call: who.call }).filter(([, name]) => name !== undefined);
  if (names.some(([, name]) => typeof name !== 'string')) throw new TypeError('The names of who acts are texts.');
  return Object.freeze({
    kind: who.kind,
    ...Object.fromEntries(names),
    ...(who.for !== undefined && { for: actorOf(who.for) }),
    saidBy: who.saidBy === 'browser' ? 'browser' : 'app',
  });
}
