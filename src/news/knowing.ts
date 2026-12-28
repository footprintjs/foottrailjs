/** How far an agent knows the trail. One job: say what has happened since it looked, and what of it is news to it. */

/**
 * @param moves All that has happened, in its order: a step began, or said something.
 * @param isThere Whether there is such a step. One that the app itself refused never happened.
 */
export function createKnowing<Move extends { readonly step: string }>(
  moves: () => readonly Move[],
  isThere: (step: string) => boolean,
) {
  /** Up to here it has looked. */
  let looked = 0;
  /** What was offered to it when it looked last. */
  let offered: ReadonlySet<unknown> = new Set();
  /** Its own steps since then, and up to where it has heard of each. */
  let own = new Map<string, number>();
  const since = () => moves().slice(looked);
  return {
    /** The steps since it looked last. Its own are there too, as nobody knows what the app has handed on of them. */
    happened: () => [...new Set(since().map(({ step }) => step))].filter(isThere),
    /** What it has not seen, but for what it has heard of its own steps. So one of these is news until it has ended. */
    news: () => since().filter(({ step }, n) => looked + n >= (own.get(step) ?? 0) && isThere(step)),
    looks: (offers: Iterable<unknown>) =>
      void ((looked = moves().length), (offered = new Set(offers)), (own = new Map())),
    /** Whether this very thing was offered to it. Another one can stand under the same name now. */
    isOffered: (offer: unknown) => offered.has(offer),
    /** It asks, and hears how its step has gone, up to a place. Once it has looked again, it waits for that no more. */
    asks() {
      const mine = own;
      return (step: string, upTo: number) => void mine.set(step, upTo);
    },
  };
}
export type Knowing<Move extends { readonly step: string }> = ReturnType<typeof createKnowing<Move>>;
