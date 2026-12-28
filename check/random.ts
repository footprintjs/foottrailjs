/** Random numbers that come again. One job: the same ones for the same seed (mulberry32). */
export function createRandom(seed: number) {
  let turn = seed;
  function random(): number {
    turn = (turn + 0x6d2b79f5) | 0;
    let t = Math.imul(turn ^ (turn >>> 15), 1 | turn);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const upTo = (n: number) => Math.floor(random() * n);
  return {
    random,
    upTo,
    pick: <Item>(list: readonly Item[]) => list[upTo(list.length)],
    chance: (n: number) => random() < n,
    /** The seed that goes on from here. */
    seedNow: () => turn,
  };
}
