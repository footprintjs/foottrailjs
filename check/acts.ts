/**
 * Made-up acts on an action list against a second book.
 *
 * People press, two agents look, ask, sometimes for more in the same moment, and come back with a yes, in time or late.
 * Windows with the same buttons open over each other and close again, and nobody writes that down. Another library does
 * things with its own buttons, and says so at once, later, in the middle of something else, or not at all. Answers come
 * late. The book beside it says what has to come of each act: what runs and in which window, who is refused and why,
 * what each agent hears, and what is news to it.
 *
 * Usage: node check/acts.ts <seed> <sessions>
 */
import assert from 'node:assert/strict';
import { createActions, createTrail, type Action, type Heard, type Refusal, type Step } from '../src/index.ts';
import { createSecondBook, HIDDEN, ODD, type Names, type Reader, type Thing, type Window } from './book.ts';
import { createRandom } from './random.ts';

const [seed = 1, sessions = 1500] = process.argv.slice(2).map(Number);
const { upTo, pick, chance, seedNow } = createRandom(seed);
const soon = () => new Promise<void>((resolve) => setImmediate(resolve));

const NAMES = ['pay', 'save', 'print', 'locked', 'broken', 'closed'] as const;
type Name = (typeof NAMES)[number] | 'nowhere';
type Answer = { changes?: object; failed?: string; noAnswer?: string; refused?: unknown; say?: string };
/** What the app's own function does the next time it is called. */
interface Plan {
  readonly answer: Answer;
  readonly lands?: object;
  readonly breaks: boolean;
  readonly isSlow: boolean;
  /** The other library does something in the middle of it. */
  readonly isInside: boolean;
}
const total: Record<string, number> = {};
const count = (what: string) => (total[what] = (total[what] ?? 0) + 1);

async function session() {
  const start = { order: 'A', limit: 100 };
  const trail = createTrail<any>({ start, onFault: () => {} });
  const list = createActions(trail);
  const book = createSecondBook(start);
  const { state, lost } = book;
  const refusals: unknown[] = [];
  const told: unknown[] = [];
  trail.subscribe((event) => event.type === 'refused' && told.push([event.action, event.id, event.refused, ...event.why])); // prettier-ignore

  // Another library. All that it does is written down twice: for the list, which asks for it, and for the book.
  let isWell = true;
  let wasRead = true;
  const forList: (() => void)[] = [];
  const forBook: (() => void)[] = [];
  /** `by`: the agent that has asked for it, and has not heard yet how it went. */
  const others: { step?: Step; thing?: Thing; by?: Reader }[] = [];
  const other = list.listen(() => {
    if (!isWell) throw new Error('Nobody knows.');
    for (const each of forList.splice(0)) each();
  });
  /** What the other library has done comes before all that the trail says. */
  function catchUp() {
    if (isWell) for (const each of forBook.splice(0)) each();
    if (isWell !== wasRead) (count('marks'), book.word(book.begin('outside'), 'no answer', undefined));
    wasRead = isWell;
  }
  const someChanges = () =>
    pick([
      undefined,
      {},
      { order: pick(['A', 'B', undefined, HIDDEN]) },
      { note: upTo(3) },
      { limit: pick([10, 100, undefined, ODD, HIDDEN]) },
      { hold: pick([true, false, ODD]) },
    ]);

  function elsewhere() {
    const older = chance(0.5) ? pick(others) : undefined;
    const own = older ?? {};
    const how = pick(['done', 'failed', 'landed', 'begins'] as const);
    const changes = someChanges();
    const writes = pick([undefined, [], ['order'], ['note', 'paid'], ['hold']]);
    const sayIt = () => (how === 'failed' ? own.step!.failed('taken back', changes) : how === 'done' ? own.step!.done(changes) : how === 'landed' && own.step!.landed(changes as object)); // prettier-ignore
    const noteIt = () => how !== 'begins' && book.word(own.thing!, how === 'landed' ? undefined : how, changes);
    if (own.step && how !== 'begins' && chance(0.3)) return (count('told at once'), catchUp(), noteIt(), void sayIt());
    if (!older) others.push(own);
    forList.push(() => ((own.step ??= list.begin('pick', { by: 'user', reads: [], writes })), sayIt()));
    forBook.push(() => ((own.thing ??= book.begin('pick', writes)), noteIt()));
    count(older ? 'later' : 'elsewhere');
    if (chance(0.5)) (other.heard(), catchUp());
  }

  // The app.
  let ran = 0;
  let ranIn: Window | undefined;
  let plan: Plan;
  let settle: { good(answer: Answer): void; bad(error: Error): void };
  /** What is at work, and who has asked for it. */
  let now: { thing: Thing; by?: Reader; step?: Step };
  /** It stands beside the trail, so nobody hears when it changes. */
  let rate = 1;
  const run = (_: unknown, step: Step) => {
    ran++;
    const { answer, lands, breaks, isSlow, isInside } = plan;
    const { thing } = now;
    others.push(Object.assign(now, { step })); // it can say something more, now or later
    if (isInside) elsewhere();
    if (lands) (step.landed(lands), catchUp(), book.word(thing, undefined, lands));
    if (isSlow) return new Promise<Answer>((good, bad) => (settle = { good, bad }));
    if (breaks) throw new Error('cut');
    return answer;
  };
  const tells = (answer: Answer) => answer;
  const uses = { reads: [], writes: [] };
  const actions = {
    pay: {
      does: 'Pays',
      reads: ['order'],
      writes: ['paid'],
      needs: ({ state }) => [!state.order && 'Choose an order', !!state.hold && 'It is on hold'],
      check: ({ state, input }) => (input as number) > state.limit && ['Too much'],
      confirm: ({ input }) => [(input as number) >= 50 && `Pay ${input} at ${rate}?`],
    },
    save: { does: 'Saves', reads: ['note'] },
    print: { does: 'Prints', anyTime: true },
    locked: { does: 'Is locked', ...uses },
    broken: { does: 'Breaks', ...uses, needs: () => assert.fail('no') },
    closed: { does: 'Is closed', ...uses, run: undefined },
  } satisfies Record<string, Action<any>>;
  /** Each has a button of its own for each of its actions, also when another one covers it. */
  const windows: (Window & { press(input: unknown): unknown; remove(): void })[] = [];
  function opens(name: Exclude<Name, 'nowhere'>) {
    const inIt = (input: unknown, step: Step) => ((ranIn = window), run(input, step));
    const handle = list.add(name, { run: inIt, tells, ...actions[name] } as Action<any>);
    const window = { action: name, ...handle };
    windows.push(window);
    book.opens(window);
  }
  NAMES.forEach(opens);
  const closed = new Set<Window>();
  function opensOrCloses(name: Exclude<Name, 'nowhere'>) {
    const window = pick(windows.filter((window) => window.action === name && !closed.has(window)));
    if (!window || chance(0.5)) return opens(name);
    window.remove();
    closed.add(window);
    book.closes(window);
  }

  /** The same rules, in the words of the book: what stands in the way, and which names count for it. */
  function ruleOf(name: Name, input?: number): { no?: [string, ...string[]]; names: Names } {
    if (!book.speaking(name)) return { names: [], no: ['no such action', `There is: ${book.actions().join(', ') || 'none'}.`] }; // prettier-ignore
    const names = name === 'pay' ? ['order', 'paid'] : [];
    if (!wasRead) return { names: name === 'save' ? 'any' : names, no: ['cannot tell', 'Nobody could read what happened meanwhile.'] }; // prettier-ignore
    if (name === 'closed') return { names, no: ['not now', 'The app has nothing to run for it now.'] };
    if (name === 'broken') return { names, no: ['cannot tell', 'The rule `needs` broke.'] };
    if (name !== 'pay') return { names: name === 'save' ? 'any' : names };
    /** What a rule finds there. */
    const seen = (name: string) => (looked.push(name), lost.has(name) ? undefined : (state.get(name) as number));
    const looked: string[] = [];
    let no: [string, ...string[]] | undefined;
    const [order, hold] = [seen('order'), seen('hold')];
    if (!order || hold) no = ['not now', ...(order ? [] : ['Choose an order']), ...(hold ? ['It is on hold'] : [])];
    else if (input !== undefined) {
      if (input > seen('limit')!) no = ['does not fit', 'Too much'];
      else if (input >= 50) no = ['needs a yes', `Pay ${input} at ${rate}?`];
    } // else somebody only wants to know whether it can be done
    const unknown = looked.filter((name) => lost.has(name)).map((name) => `Nobody can say what ${name} is now.`);
    if (unknown.length) no = ['cannot tell', ...unknown];
    return { names: [...names, ...looked], no };
  }

  /** The answers of this moment. Until they have gone out, no agent knows anything of them. */
  const goesOut: (() => void)[] = [];
  /** It ends, and this is what an agent hears of it. */
  function ends(own: typeof now, { answer, breaks }: Plan): object {
    const { thing, by } = own;
    own.by = undefined;
    const { changes, failed, noAnswer, refused, say } = breaks ? { failed: 'cut' } : (answer as Answer);
    const hasChanged = !!thing.entries.length || !!Object.keys(changes ?? {}).length;
    if (refused && !hasChanged) {
      thing.isGone = true;
      if (by) goesOut.push(book.hears(by, thing));
      const why = [refused].flat();
      refusals.push([thing.id.split('#')[0], thing.id, 'by the app', ...why]);
      return { refused: 'by the app', why, ...(say && { say }) };
    }
    const why = refused ? [refused].flat().join(' ') : (failed ?? noAnswer);
    const ended = refused || failed ? 'failed' : noAnswer ? 'no answer' : 'done';
    catchUp();
    book.word(thing, ended, changes);
    if (by) goesOut.push(book.hears(by, thing));
    const changed = thing.changed.size || thing.isOdd ? 'yes' : thing.isUntold ? 'not known' : 'no';
    return { ended, step: thing.id, changed, ...(why && { why }), ...(say && { say }) };
  }

  const open: { own: typeof now; plan: Plan; settle: typeof settle; heard?: Promise<Heard> }[] = [];
  const answers: [Promise<Heard>, object][] = [];
  const questions: { yes: NonNullable<Refusal['yes']>; to: string; name: Name; input: number; by: Reader; since: Reader; heard?: Promise<Heard> }[] = []; // prettier-ignore

  /** Somebody does it. `by`: the agent that waits for it, and will hear how it went. */
  function does(name: Name, window: Window, by: Reader | undefined, act: () => unknown, approved?: string) {
    now = { thing: book.begin(name, name === 'save' || name === 'print' ? 'any' : name === 'pay' ? ['paid'] : [], approved), by }; // prettier-ignore
    const own = now;
    const before = ran;
    const heard = act() as Promise<Heard> | undefined;
    assert.equal(ran, before + 1, 'it runs in the same moment');
    assert.equal(ranIn, window, 'and in the window that somebody means');
    count(heard ? 'done by an agent' : 'pressed');
    if (plan.isSlow) open.push({ own, plan, settle, heard });
    else if (heard) answers.push([heard, ends(own, plan)]);
    else ends(own, plan);
    return heard;
  }
  function press(name: Name) {
    const window = pick(windows.filter(({ action }) => action === name)); // also one that is covered, or closed
    catchUp();
    does(name, window, undefined, () => {
      const isBroken = !plan.isSlow && plan.breaks;
      const answer = () => window.press(upTo(200));
      if (isBroken) assert.throws(answer, /cut/, 'a person gets the error');
      else {
        const given = answer();
        if (plan.isSlow) (given as Promise<unknown>).catch(() => {});
        else assert.equal(given, plan.answer, 'a person gets the answer');
      }
    });
  }

  /** An agent asks, or comes back with a yes. */
  function ask(name: Name, input: number, by: Reader, act: () => Promise<Heard>, given?: (typeof questions)[number]) {
    catchUp();
    const { no, names } = ruleOf(name, input);
    const window = book.speaking(name);
    const { offered } = given?.since ?? by;
    const isAnother = window && !offered.has(window);
    const isNew = isAnother || (window && book.hasMoved(given?.since ?? by, names));
    const why = isNew ? ['gone on', 'You have not seen how things are now. Look first.'] : no;
    const isYes = why?.[0] === 'needs a yes' && given?.to === why[1];
    if (isAnother) count(given ? 'a yes for another window' : 'another window');
    // Only the app hears what comes of a yes. So the agent does not know it.
    if (!why || isYes) return does(name, window!, given ? undefined : by, act, given && 'Ann')!;
    const before = ran;
    const heard = act();
    assert.equal(ran, before, 'what is refused never runs');
    const [refused, ...because] = why;
    refusals.push([name, undefined, ...why]);
    count(refused);
    answers.push([heard, { refused, why: because }]);
    if (refused === 'needs a yes') {
      const question = { to: because[0], name, input, by, since: book.witness(window!) };
      void heard.then(({ refused, yes }: any) => refused && questions.push({ ...question, yes }));
    }
    return heard;
  }

  const agents = [list.agent(), list.agent({ kind: 'agent', id: 'two' })];
  const readers = agents.map(() => book.newcomer());
  function look(who: number) {
    catchUp();
    const { offers, happened, state: seen } = agents[who].look();
    const all = book.sinceLook(readers[who]);
    const found = happened.map(({ id }) => id);
    /** Where one stands that came back after the app had said no is not said anywhere. */
    const back = all.filter(({ isBack }) => isBack).map(({ id }) => id);
    assert.deepEqual([...found].sort(), all.map(({ id }) => id).sort(), 'what has happened');
    assert.deepEqual(found.filter((id) => !back.includes(id)), all.filter(({ isBack }) => !isBack).map(({ id }) => id)); // prettier-ignore
    book.looks(readers[who]);
    for (const own of others) if (own.by === readers[who]) own.by = undefined; // it waits for none of them any more
    assert.deepEqual({ ...seen }, Object.fromEntries(state), 'the state');
    const said = offers.map(({ action, refused, why }) => [action, ...(refused ? [refused, ...why!] : [])]);
    assert.deepEqual(said, book.actions().map((name) => [name, ...(ruleOf(name as Name).no ?? [])])); // prettier-ignore
    count('looked');
  }
  function newPlan(name: Name): Plan {
    const no = { refused: pick(['Locked', ['Locked', 'Ask Ann']]), ...(chance(0.3) && { changes: someChanges() }) };
    const end = pick([{}, {}, {}, { failed: 'cut' }, { noAnswer: 'gone' }]);
    const answer: Answer = { ...(name === 'locked' ? no : { ...end, changes: someChanges() }), ...(chance(0.2) && { say: 'Hm' }) }; // prettier-ignore
    if (answer.changes === undefined) delete answer.changes;
    return { answer, lands: chance(0.15) ? (someChanges() ?? {}) : undefined, breaks: chance(0.1), isSlow: chance(0.3), isInside: chance(0.1) }; // prettier-ignore
  }

  const long = 10 + upTo(30);
  for (let n = 0; n < long; n++) {
    const who = upTo(2);
    const what = pick(['press', 'ask', 'ask', 'ask', 'look', 'look', 'elsewhere', 'answers', 'yes', 'yes', 'breaks', 'windows'] as const); // prettier-ignore
    if (what === 'press') {
      const name = pick(['pay', 'save', 'print', 'locked', 'broken'] as const);
      plan = newPlan(name);
      press(name);
    }
    for (let more = what === 'ask'; more; more = chance(0.3)) {
      if (chance(0.7)) look(who);
      const name = pick([...NAMES, 'pay', 'pay', 'pay', 'pay', 'save', 'nowhere'] as const);
      const input = pick([1, 60, 60, 200]);
      plan = newPlan(name);
      if (goesOut.length) count('asked for more in the same moment');
      ask(name, input, readers[who], () => agents[who].ask(name, input));
    }
    if (what === 'look') look(who);
    if (what === 'elsewhere') elsewhere();
    if (what === 'yes' && questions.length) {
      const question = pick(chance(0.7) ? questions.slice(-1) : questions);
      const { name, input, by, yes, heard } = question;
      if (chance(0.3)) opensOrCloses('pay');
      plan = newPlan(name);
      const before = ran;
      if (heard) assert.equal(yes('user'), heard, 'a yes counts once');
      else question.heard = ask(name, input, by, () => yes({ kind: 'user', id: 'Ann' }), question);
      count(heard ? 'yes again' : ran > before ? 'yes, and done' : 'yes, and refused');
    }
    if (what === 'answers' && open.length) {
      const { own, plan, settle, heard } = open.splice(upTo(open.length), 1)[0];
      if (plan.breaks) settle.bad(new Error('cut'));
      else settle.good(plan.answer);
      await soon();
      const hears = ends(own, plan);
      if (heard) assert.deepEqual(await heard, hears);
      count('waited for');
    }
    if (what === 'breaks') isWell = chance(0.7);
    if (what === 'windows') opensOrCloses(chance(0.3) ? pick(NAMES) : 'pay');
    if (chance(0.15)) rate++;
    await soon();
    for (const heard of goesOut.splice(0)) heard();
    for (const [heard, all] of answers.splice(0)) {
      const { yes, ...plain } = (await heard) as Refusal;
      assert.equal(typeof yes, plain.refused === 'needs a yes' ? 'function' : 'undefined');
      assert.deepEqual(plain, all, 'what an agent hears');
    }
    assert.deepEqual(trail.record().commitLog.map(({ runtimeStageId }) => runtimeStageId), book.entries, 'the entries'); // prettier-ignore
  }
  assert.deepEqual(told, refusals, 'what the listeners hear');
  assert.deepEqual(
    trail.steps().map(({ id, ended, changed, entries, approved }) => [id, ended, [...changed].sort(), entries, approved?.id]), // prettier-ignore
    book.things().map(({ id, ended, changed, entries, approved }) => [id, ended, [...changed].sort(), entries, approved]), // prettier-ignore
    'the rows',
  );
}

let wrong = 0;
for (let n = 0; n < sessions; n++) {
  const from = seedNow();
  try {
    await session();
  } catch (error) {
    if (++wrong <= 3) console.log(`WRONG session ${n}, seed ${from}:`, (error as Error).stack!.slice(0, 1500));
  }
}
console.log(`seed ${seed}, ${sessions} sessions:`, JSON.stringify(total), `${wrong} wrong`);
process.exitCode = wrong ? 1 : 0;
