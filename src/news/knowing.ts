/** How far an agent knows the trail. One job: say what has happened since it looked, and what of it is news to it. */

/** Something has happened. `touched` are the names that it changes. Missing: nobody knows. */
type Move = { readonly step: string; readonly touched?: readonly string[] };

/**
 * @param moves All that has happened, in its order: a step began, or said something.
 * @param isThere Whether there is such a step. One that the app itself refused never happened.
 * @param upTo Up to where of all that has happened it has read before. It has to look first all the same.
 */
export function createKnowing(moves: () => readonly Move[], isThere: (step: string) => boolean, upTo = 0) {
  /** What its last look has told. Until then nothing counts, whatever it has read before. */
  let told: ReadonlySet<unknown> = new Set();
  /** Its own steps since its last look, and up to where it has heard of each. */
  let own = new Map<string, number>();
  const since = () => moves().slice(upTo);
  return {
    upTo: () => upTo,
    /** The steps since it looked last. Its own are there too, as nobody knows what the app has handed on of them. */
    happened: () => [...new Set(since().map(({ step }) => step))].filter(isThere),
    /**
     * The names that have changed and it has not seen, but for what it has heard of its own steps. So one of these is news
     * until it has ended. Without an answer: nobody knows all of the names.
     */
    news() {
      const unseen = since().filter(({ step }, n) => upTo + n >= (own.get(step) ?? 0));
      return unseen.every(({ touched }) => touched) ? new Set(unseen.flatMap(({ touched }) => touched!)) : undefined;
    },
    /** It looks, and knows these now, and nothing older: another one can have come under the same name. */
    looks(offers: Iterable<unknown>) {
      upTo = moves().length;
      told = new Set(offers);
      own = new Map();
    },
    /**
     * Whether it knows this very thing, and may act on that. Another one can stand under the same name now, or stood there
     * when it looked.
     */
    isTold: (offer: unknown) => told.has(offer),
    /** It asks, and hears how its step has gone, up to a place. Once it has looked again, it waits for that no more. */
    asks() {
      const mine = own;
      return (step: string, upTo: number) => void mine.set(step, upTo);
    },
  };
}
export type Knowing = ReturnType<typeof createKnowing>;
