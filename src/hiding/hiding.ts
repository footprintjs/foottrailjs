/** What must not be told. One job: say it for each value, in the words of whoever asks: the app, or foottrace. */
import type { WriteScrub } from 'foottrace/write';
import { canBeAName, namesOf, taken, type Taken, type Values } from '../data/index.ts';
import { covered, type Way } from './covered.ts';
import { hiddenNames } from './names.ts';

/** foottrace takes a place inside a value as one text with dots, so a key with a dot cannot be said to it. */
const canBeSaid = (key: string) => !key.includes('.') && canBeAName(key);

export function createHiding(names: unknown) {
  const hidden = hiddenNames(names);
  const cover = (name: string, value: unknown) => (hidden.size ? covered(name, value, hidden) : value);
  return {
    names: namesOf(hidden),
    /** One value as others may see it. */
    cover,
    /** What the app says, as others may hear it. */
    mayBeTold(values: Values): Taken {
      const { good, unseen } = taken(values);
      return { good: Object.freeze(cover('', good)) as Values, unseen };
    },
    /** The same as an order for foottrace. When a place cannot be said to it, all of the value is covered. */
    scrubOf(name: string, value: unknown): WriteScrub {
      const ways: Way[] = [];
      if (hidden.size) covered(name, value, hidden, (way) => ways.push(way));
      if (ways.some((way) => !way.length || !way.every(canBeSaid))) return { whole: true };
      return { fields: ways.map((way) => way.join('.')) };
    },
  };
}
export type Hiding = ReturnType<typeof createHiding>;
