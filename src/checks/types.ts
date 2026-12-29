/** The shapes of what stands in the way. */

/**
 * What a rule of an action answers: a sentence, or a list of them. Only `false` says that nothing stands in the way, or a
 * list without a sentence. So a rule that forgets to answer lets no agent pass.
 */
export type Reasons = string | false | readonly (string | false | object)[];

/**
 * Why something was not done. Nothing has happened, and no step is left.
 *
 * - `no such action`: nothing has this name.
 * - `gone on`: the agent has not seen how things are now, so it has to look first.
 * - `not now`: something else has to come first, or the app has nothing to run for it at the moment.
 * - `does not fit`: it needs another input.
 * - `needs a yes`: `why` is the question for a person.
 * - `cannot tell`: a rule broke, or nobody can say what it has to know. The agent can do nothing about that.
 * - `by the app`: the app's own function has said no.
 * - `not done`: in the same turn, an answer came before it that the agent has to read first.
 */
export type Refused =
  'no such action' | 'gone on' | 'not now' | 'does not fit' | 'needs a yes' | 'cannot tell' | 'by the app' | 'not done';

export interface No {
  readonly refused: Refused;
  readonly why: readonly unknown[];
}
