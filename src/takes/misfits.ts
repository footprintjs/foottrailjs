/**
 * An input, held against what an action `takes`, which is a JSON Schema. One job: say what does not fit. It never throws.
 *
 * It refuses nothing that a full check of the schema would let through, but for what is too large. No sentence has a value
 * of the input in it, as one can be a secret.
 */
import { attempt } from '../faults/index.ts';
import { kindOf, partsOf, rulesOf, type Rules } from './rules.ts';

/**
 * A few sentences are enough for the next try. The number of places ends the walk through an input that holds itself, and
 * only those count of which the schema says something.
 */
const MOST = { misfits: 5, places: 100_000, name: 60, words: 300 };

const UNREADABLE = '`input` is too large to be checked, or nobody can read it.';

/** A sign that is made of two halves stays whole. */
const brief = (text: string, most: number) =>
  [...text].length > most ? `${[...text].slice(0, most - 1).join('')}…` : text;
const said = (name: string) => `\`${brief(name, MOST.name)}\``;
const listed = (names: Iterable<string>) => brief([...names].map(said).join(', '), MOST.words);

/** One walk through an input. Each schema is read once in it, however long the list is that it speaks of. */
const newWalk = () => ({ left: MOST.places, read: new Map<unknown, Rules>() });

function* misfitsIn(schema: unknown, value: unknown, name: string, walk = newWalk()): Generator<string> {
  if (schema && !walk.left--) throw new RangeError('It holds itself, or it is very large.');
  const rules = walk.read.get(schema) ?? rulesOf(schema);
  walk.read.set(schema, rules);
  const { fits, words, required, parts, others, items } = rules;
  if (value === undefined || !fits(value))
    return yield `${said(name)} ${value === undefined ? 'is missing, and ' : ''}has to be ${brief(words(), MOST.words)}.`;
  if (items && Array.isArray(value))
    for (const [at, each] of value.entries()) yield* misfitsIn(items, each ?? null, `${name}[${at}]`, walk);
  if (kindOf(value) !== 'object') return;
  const given = partsOf(value);
  const unknown = [...given.keys()].filter((part) => others === false && !parts.has(part));
  if (unknown.length)
    yield `${said(name)} does not take ${listed(unknown)}. It takes ${listed(parts.keys()) || 'nothing'}.`;
  for (const part of new Set([...required, ...given.keys()]))
    yield* misfitsIn(parts.get(part) ?? others, given.get(part), `${name}.${part}`, walk);
}

/**
 * A `check` can answer with it as it is: an empty list says that nothing stands in the way.
 *
 * @param input Without one, it is as if it had no parts.
 */
export function misfitsOf(takes: unknown, input: unknown): string[] {
  const all = misfitsIn(takes, input === undefined ? {} : input, 'input');
  // When something breaks on the way, this is the last one. Nobody has seen the rest, so it cannot pass.
  const next = () => attempt(() => all.next().value as string | undefined, UNREADABLE);
  return Array.from({ length: MOST.misfits }, next).filter((misfit) => misfit !== undefined);
}
