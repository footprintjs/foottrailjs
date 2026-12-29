/** What an agent sees. One job: remember it, so that a look can tell what is news, and whether the last one still holds. */
import type { Look, Store } from '../actions/index.ts';
import type { Actor } from '../actor/index.ts';
import { shortLook } from '../look/index.ts';
import { createKnowing, createSeen, matters, type Last } from '../news/index.ts';
import type { Core } from './core.ts';
import { offers, type Offered } from './offers.ts';

/**
 * @param upTo How far it has read before, of all that has happened.
 * @param last And of what can be done. It has to look first all the same: only what a look tells it from now on it may do.
 */
export function createSight(core: Core, store: Store, by: Actor, upTo?: number, last?: Last) {
  const knowing = createKnowing(core.book.moves, core.book.has, upTo);
  const seen = createSeen(last);
  return {
    knowing,
    /** What it has read so far. */
    soFar: () => [knowing.upTo(), seen.last()] as const,
    /** @param isAll Without it, a look tells only what is news. */
    look(words = '', isAll = !words): Look {
      core.before();
      const all = offers(core, store, by);
      const news = all.filter(seen.isNews);
      const said = {
        /** What is news stands first, as a large app cuts the end. */
        offers: [...new Set([...news, ...all])].map(({ offer }) => offer),
        upTo: isAll ? all.length : news.length,
        gone: isAll ? [] : seen.gone(all),
        happened: knowing.happened().map((step) => core.book.row(step)!),
        state: core.memory.state(),
      };
      const look = shortLook(said, words);
      /** The end of what was cut can hold a warning. So it knows that one only when it has read all of it before. */
      const isWhole = ({ action, offer }: Offered) => look.offers.includes(offer) || knowing.isTold(action);
      knowing.looks(all.filter(isWhole).map(({ action }) => action));
      seen.looks(all);
      return look;
    },
    /** Whether other things can be done than it has seen, or one of them would be refused as `gone on`. */
    isBehind(): boolean {
      core.before();
      const now = offers(core, store, by).filter(({ offer }) => !offer.refused);
      const news = knowing.news();
      const could = seen.could();
      const isNew = ({ action, looked }: Offered) => !could.has(action) || matters(action, looked, news);
      return now.length !== could.size || now.some(isNew);
    },
  };
}
