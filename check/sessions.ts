/**
 * Made-up sessions against a second book.
 *
 * Each session does random things to a trail: steps that overlap, say something more than once, break, say another end
 * later, or stay at work, and saving and opening. A plain book beside it writes down what is true, and knows nothing of
 * foottrace. In the end both have to say the same: every row, every state, the way back from every value, and no hidden
 * value anywhere.
 *
 * Usage: node check/sessions.ts <seed> <sessions>
 */
import assert from 'node:assert/strict';
import { flattenCausalDAG, keysReadFromMap, sliceForKey } from 'foottrace';
import reader from 'foottrace/package.json' with { type: 'json' };
import { createTrail, openTrail, type Step, type Trail } from '../src/index.ts';
import { createRandom } from './random.ts';

const [seed = 1, sessions = 300] = process.argv.slice(2).map(Number);
const { random, upTo, pick, chance, seedNow } = createRandom(seed);

type State = Record<string, unknown>;
/** Every object of JavaScript has a `toString`, so a state with such a name shows who asks for it carelessly. */
const KEYS = ['order', 'note', 'toString', 'cart', 'owner', 'card', 'owner.mail'] as const;
const SECRET = 'S3CRET';
/** It cannot be written down. */
const ODD = () => {};
/** Nobody can say the value of what somebody has hidden. */
const isCovered = (value: unknown) => JSON.stringify(value ?? null).includes('REDACTED');
let made = 0;

/** A new value, or one that was there before: putting an old value back is the hard case. */
function valueFor(key: string, state: State): unknown {
  if (chance(0.2)) return undefined;
  if (chance(0.05)) return ODD;
  if (chance(0.03)) return 'REDACTED';
  if (key === 'card' || key === 'owner.mail') return `${SECRET} ${upTo(3)}`;
  if (key === 'owner') return { name: pick(['Ann', 'Bo']), mail: `${SECRET} ${upTo(3)}`, cards: [{ card: SECRET, n: upTo(2) }] }; // prettier-ignore
  if (key === 'cart') {
    const cart = (own(state, 'cart') as unknown[] | undefined) ?? [];
    return chance(0.3) ? cart.slice(1) : [...cart, { id: ++made, card: SECRET }];
  }
  return pick(['', 'A', 'B', `new ${++made}`]);
}
/** The same rule as `redact: ['card', 'mail']`, written down a second time and in another way. */
const hidden = (key: string) => /(^|\.)(card|mail)$/.test(key);
function containsHiddenField(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  return Object.entries(value).some(([name, child]) => hidden(name) || containsHiddenField(child));
}

/** The written data keeps the scrubbed list. In a replay, Foottrace 5 hides a list with a mask inside it.
 * Check the field names. The word REDACTED by itself can also be ordinary data. */
const wholeLists = reader.version.startsWith('5.');
const asToldOf = (state: State, replay = false): State =>
  JSON.parse(
    JSON.stringify(state, (key, value) => {
      if (hidden(key)) return 'REDACTED';
      if (replay && wholeLists && Array.isArray(value) && containsHiddenField(value)) return 'REDACTED';
      return value;
    }),
  );
const own = <Value>(from: Record<string, Value>, key: string) => (Object.hasOwn(from, key) ? from[key] : undefined);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const sorted = (state: object) => Object.fromEntries(Object.entries(state).sort(([a], [b]) => (a < b ? -1 : 1)));

/** The second book: what is true after an entry, and which entry wrote each value. */
interface Page {
  readonly state: State;
  readonly writer: Record<string, string>;
}
/** What the book knows of a step. */
interface Mine {
  readonly step: Step;
  readonly before: Page;
  isKnown: boolean;
  readonly reads: Set<string>;
  readonly changed: Set<string>;
  readonly unseen: Set<string>;
  readonly entries: string[];
  ended: string;
  isUntold: boolean;
}
/**
 * A list that has only grown: foottrace writes down what was added, so whoever wrote the rest is behind it too. With
 * something hidden in it, the whole list is written.
 */
const growsFrom = (old: unknown, value: unknown) =>
  Array.isArray(old) && Array.isArray(value) && value.length > old.length && same(value.slice(0, old.length), old);

const total = { steps: 0, entries: 0, overlapped: 0, later: 0, opened: 0, ways: 0, hidden: 0 };

function session() {
  const hides = chance(0.5);
  const told = (state: State, replay = false) => (hides ? asToldOf(state, replay) : state);
  const start: State = chance(0.5) ? { order: 'A', cart: [] } : {};
  let trail: Trail = createTrail({ start, redact: hides ? ['card', 'mail'] : [] });
  const pages: [string | null, Page][] = [[null, { state: start, writer: {} }]];
  /** What each entry has used, and what it stood on when its step began. */
  const used = new Map<string, Pick<Mine, 'before' | 'isKnown'> & { reads: string[]; grown: Record<string, string> }>();
  const all: Mine[] = [];
  const nowOf = () => pages.at(-1)![1];
  const newest = () => trail.record().commitLog.at(-1)?.runtimeStageId ?? null;
  /** Names that have ever been there. A look at another one is none. */
  const names = new Set(Object.keys(start));
  /** Hidden when the file was made, or not to be written down, and not told again since. */
  const lost = new Set<string>();

  function begin() {
    const isKnown = chance(0.7);
    const reads = isKnown ? KEYS.filter(() => chance(0.3)) : undefined;
    const step = trail.begin(pick(['open', 'send', 'write']), { by: pick(['user', 'agent'] as const), reads });
    const mine: Mine = { step, before: nowOf(), isKnown, reads: new Set(reads), changed: new Set(), unseen: new Set(), entries: [], ended: 'at work', isUntold: false }; // prettier-ignore
    if (chance(0.4)) {
      const key = pick(KEYS);
      const value = own(mine.before.state, key);
      assert.deepEqual(step.state[key], lost.has(key) ? undefined : value, 'what the step sees');
      if (names.has(key)) mine.reads.add(key);
    }
    if (all.some(({ ended }) => ended === 'at work')) total.overlapped++;
    all.push(mine);
    total.steps++;
  }

  function say(mine: Mine) {
    const { step } = mine;
    const changes = chance(0.15) ? undefined : Object.fromEntries(KEYS.filter(() => chance(0.3)).map((key) => [key, valueFor(key, nowOf().state)])); // prettier-ignore
    if (changes && chance(0.03)) changes.prototype = 'v2'; // no record can have such a name
    if (mine.ended !== 'at work') total.later++;
    const how = random();
    if (how < 0.35) step.landed(changes!);
    else if (how < 0.5) (step.failed(new Error(SECRET), changes), (mine.ended = 'failed'));
    else if (how < 0.6) (step.noAnswer('nobody knows', changes), (mine.ended = 'no answer'));
    else (step.done(changes), (mine.ended = 'done'));
    // `{}` says: nothing more. So it does not say what nobody has said before.
    if (!changes) mine.isUntold = true;
    if (how >= 0.35 && Object.keys(changes ?? {}).length) mine.isUntold = false;
    if (how < 0.35 && !changes) mine.unseen.add('changes'); // something has landed, and nobody says what
    write(mine, changes ?? {});
  }

  function write(mine: Mine, changes: State) {
    const { state, writer } = nowOf();
    const id = newest()!;
    const next = { state: { ...state }, writer: { ...writer } };
    const grown: Record<string, string> = {};
    for (const [key, given] of Object.entries(changes)) {
      const isOdd = given === ODD || key === 'prototype';
      const value = isOdd ? undefined : given;
      // What is named has changed, also when the value is the same again. Then the record goes back to who wrote it first.
      for (const found of [mine.changed, names]) found.add(key);
      if (isOdd) mine.unseen.add(key);
      if (isOdd || isCovered(value)) lost.add(key);
      else lost.delete(key);
      if (same(own(state, key), value)) continue;
      next.writer[key] = id;
      const wrote = own(writer, key);
      if (!hides && growsFrom(own(state, key), value) && wrote) grown[key] = wrote;
      if (value === undefined) delete next.state[key];
      else next.state[key] = value;
    }
    mine.entries.push(id);
    pages.push([id, next]);
    used.set(id, { before: mine.before, isKnown: mine.isKnown, reads: [...mine.reads], grown });
    total.entries++;
  }

  function saveAndOpen() {
    trail = openTrail(JSON.parse(JSON.stringify(trail.save())));
    /** The real values that were hidden are gone for the trail: it has only the word that covers them. */
    if (hides) for (const page of pages) page[1] = { ...page[1], state: told(page[1].state) };
    const closed = all.filter(({ ended }) => ended === 'at work');
    const { commitLog } = trail.record();
    closed.forEach((mine, n) => {
      const id = commitLog[commitLog.length - closed.length + n].runtimeStageId;
      mine.entries.push(id);
      pages.push([id, nowOf()]);
      used.set(id, { before: mine.before, isKnown: false, reads: [], grown: {} });
      Object.assign(mine, { ended: 'no answer', isUntold: true, isKnown: false });
    });
    all.forEach((mine) => Object.assign(mine, { step: undefined })); // nobody has them any more
    for (const [key, value] of Object.entries(nowOf().state)) if (isCovered(value)) lost.add(key);
    total.opened++;
  }

  const long = 15 + upTo(50);
  for (let n = 0; n < long; n++) {
    const what = random();
    const atWork = all.filter(({ step, ended }) => step && ended === 'at work');
    const over = all.filter(({ step, ended }) => step && ended !== 'at work');
    if (what < 0.4 && atWork.length < 3) begin();
    else if (what < 0.88 && atWork.length) say(pick(atWork));
    else if (what < 0.95 && over.length) say(pick(over));
    else if (what > 0.97) saveAndOpen();
  }
  if (chance(0.5)) saveAndOpen();

  const rows = trail.steps().map(({ id, ended, entries, changed, reads, unseen = [], incomplete = [] }) => ({ id, ended, entries, changed: [...changed].sort(), reads: [...reads].sort(), unseen: [...unseen].sort(), incomplete })); // prettier-ignore
  const mine = all.map(({ isKnown, isUntold, ...own }, n) => ({
    id: rows[n].id,
    ended: own.ended,
    entries: own.entries,
    changed: [...own.changed].sort(),
    reads: own.entries.length ? [...used.get(own.entries.at(-1)!)!.reads, ...own.entries.flatMap((id) => used.get(id)!.reads)].filter((name, at, names) => names.indexOf(name) === at).sort() : [], // prettier-ignore
    unseen: [...own.unseen].sort(),
    incomplete: [...(isUntold ? ['changed'] : []), ...(isKnown ? [] : ['reads'])],
  }));
  assert.deepEqual(rows, mine, 'the rows');
  assert.equal(newest(), pages.at(-1)![0]);

  for (const [id, { state, writer }] of pages) {
    assert.deepEqual(sorted(trail.state(id)), sorted(told(state, true)), `the state after ${id}`);
    const { commitLog, reads } = trail.record(id);
    const keysRead = keysReadFromMap(reads);
    for (const key of Object.keys(writer)) {
      const { root } = sliceForKey(commitLog, key, keysRead);
      const back = wayBack(writer[key], key);
      if (!root || !back) continue;
      const found = new Set(flattenCausalDAG(root).map(({ runtimeStageId }) => runtimeStageId));
      assert.deepEqual([...found].sort(), [...back].sort(), `the way back from ${key} at ${id}`);
      total.ways++;
    }
  }
  if (hides) {
    assert.ok(!JSON.stringify([trail.save(), trail.steps(), trail.record().commitLog]).includes(SECRET), 'hidden');
    total.hidden++;
  }

  /**
   * From a value that an entry wrote to the entries behind it: those that wrote what it used, as it stood when its step
   * began. `undefined` when somebody's reads are not known.
   */
  function wayBack(id: string, key: string, found = new Set<string>(), gone = new Set<string>()) {
    if (gone.has(`${id} ${key}`)) return found;
    gone.add(`${id} ${key}`);
    found.add(id);
    const { before, reads, isKnown, grown } = used.get(id)!;
    if (!isKnown) return undefined;
    const rest = own(grown, key);
    if (rest && !wayBack(rest, key, found, gone)) return undefined;
    for (const read of reads) {
      const from = own(before.writer, read);
      if (from !== undefined && !wayBack(from, read, found, gone)) return undefined;
    }
    return found;
  }
}

let wrong = 0;
for (let n = 0; n < sessions; n++) {
  const from = seedNow();
  try {
    session();
  } catch (error) {
    if (++wrong <= 3) console.log(`WRONG session ${n}, seed ${from}:`, (error as Error).message.slice(0, 900));
  }
}
console.log(`seed ${seed}, ${sessions} sessions:`, JSON.stringify(total), `${wrong} wrong`);
process.exitCode = wrong ? 1 : 0;
