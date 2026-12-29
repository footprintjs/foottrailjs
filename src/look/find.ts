/** A search. One job: find the action with this very name, or else those that fit the words best. */
import type { Offer } from '../actions/index.ts';

const MOST = 10;

export function find(all: readonly Offer[], words: string): readonly Offer[] {
  const named = all.filter(({ action }) => action === words);
  if (named.length) return named;
  const has = ({ action, does }: Offer, word: string) => `${action} ${does}`.toLowerCase().includes(word);
  const wanted = String(words).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean); // prettier-ignore
  /** A word says more, the fewer of them have it. */
  const worth = new Map(wanted.map((word) => [word, 1 / all.filter((offer) => has(offer, word)).length]));
  const fits = (offer: Offer) => wanted.reduce((sum, word) => sum + (has(offer, word) ? worth.get(word)! : 0), 0);
  return all.filter(fits).sort((one, other) => fits(other) - fits(one)).slice(0, MOST); // prettier-ignore
}
