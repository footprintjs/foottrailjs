/** A search. One job: find all that fit the words, the best ones first. The one with this very name stands before them. */
import type { Offer } from '../actions/index.ts';

const MOST = { letters: 300 };
const WORDS = /[\p{L}\p{N}]+/gu;

export function find(all: readonly Offer[], words: string): readonly Offer[] {
  const isNamed = ({ action }: Offer) => action === words;
  /** A very name is one word, whatever stands in it. */
  const asked = all.some(isNamed) ? [words] : (String(words).slice(0, MOST.letters).match(WORDS) ?? []);
  const wanted = asked.map((word) => word.toLowerCase());
  const has = ({ action, does }: Offer, word: string) => `${action} ${does}`.toLowerCase().includes(word);
  /** A word says more, the fewer of them have it. */
  const worth = new Map(wanted.map((word) => [word, 1 / all.filter((offer) => has(offer, word)).length]));
  const sumOf = (offer: Offer) => wanted.reduce((sum, word) => sum + (has(offer, word) ? worth.get(word)! : 0), 0);
  const fits = (offer: Offer) => (isNamed(offer) ? Infinity : sumOf(offer));
  /** What can be done now is what somebody looks for most of the time. */
  const isOff = ({ refused }: Offer) => Number(Boolean(refused));
  return all.filter(fits).sort((one, other) => fits(other) - fits(one) || isOff(one) - isOff(other));
}
