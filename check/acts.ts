/**
 * Made-up acts on an action list against a second book.
 *
 * People press, two agents look, ask, sometimes for more in the same moment, and come back with a yes, in time or late.
 * Or they take a turn, and a person is asked in the middle of it. Some apps are so large that a look leaves things out,
 * and in some a text is so long that a look cuts it. Some look for words that many actions have, or for the name of one
 * that others have too.
 * Windows with the same buttons open over each other and close again, and nobody writes that down. Another library does
 * things with its own buttons, and says so at once, later, in the middle of something else, or not at all. Answers come
 * late. The book beside it says what has to come of each act: what runs and in which window, who is refused and why,
 * what each agent hears and gets to see, and what is news to it.
 *
 * Usage: node check/acts.ts <seed> <sessions>
 */
import assert from 'node:assert/strict';
import { createActions, createTrail, type Action, type Answer as Answered, type Heard } from '../src/index.ts';
import type { Look, Refusal, Step } from '../src/index.ts';
import { createSecondBook, HIDDEN, ODD, type Names, type Read, type Reader, type Thing, type Window } from './book.ts';
import { createRandom } from './random.ts';

const [seed = 1, sessions = 1500] = process.argv.slice(2).map(Number);
const { upTo, pick, chance, seedNow } = createRandom(seed);
const soon = () => new Promise<void>((resolve) => setImmediate(resolve));

const NAMES = ['pay', 'save', 'print', 'locked', 'broken', 'closed'] as const;
type Button = (typeof NAMES)[number];
/** Some ask for what is not there, and some for nothing at all. */
type Name = Button | 'nowhere' | 'row-44' | '';
/** A look leaves out what is more than this. */
const MOST = { found: 10, actions: 40, steps: 20 };
/** Who has these words in their name, or in what they say of themselves. Two of them are the very name of one, too. */
const HAS: Record<string, RegExp> = { a: /^(row-.*|pay|save|print|broken)$/, pay: /^(pay|print)$/, 'row-4': /^row-4/ };
const NOT_DONE = { refused: 'not done', why: ['Read the answer before this one first.'] };
const SAID_NO = 'A person has said no';
const NOBODY = 'Nobody has said yes';
const GONE = 'It is not there any more.';
const STOPPED = { refused: 'not done', why: ['It was stopped before this one.'] };
const NO_CALL = { refused: 'no such action', why: ['Nobody can read this call.'] };
/** What `gone on` says in a turn, where a new look comes with it. */
const WITH_NOW = 'Things are not as you have seen them. "now" says how they are.';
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
/** Why each action cannot be done, as somebody has read it, and how many it was not told of. */
type Belief = { readonly actions: Map<string, string>; leftOut: number };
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
  /** The inputs that a person has said no to: as the action has heard it, and as it has to be. */
  const nos: number[] = [];
  const declined: number[] = [];
  let ranIn: Window | undefined;
  let plan: Plan;
  let settle: { good(answer: Answer): void; bad(error: Error): void };
  /** What is at work, and who has asked for it. */
  let now: { thing: Thing; by?: Reader; step?: Step };
  /** It stands beside the trail, so nobody hears when it changes. */
  let rate = 1;
  /** The app clicks on the question once more, in the middle of what its yes has begun. That counts no more. */
  let clicksAgain: (() => void) | undefined;
  const run = (_: unknown, step: Step) => {
    ran++;
    if (clicksAgain && chance(0.5)) (count('clicked again in the middle'), clicksAgain());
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
      declined: (input) => void nos.push(input as number),
    },
    save: { does: 'Saves', reads: ['note'] },
    print: { does: 'Prints what to pay', anyTime: true },
    locked: { does: 'Is locked', reads: [], writes: ['order'] }, // the app says no each time, so nothing has changed
    broken: { does: 'Breaks', ...uses, needs: () => assert.fail('no') },
    closed: { does: 'Is closed', ...uses, run: undefined },
  } satisfies Record<string, Action<any>>;
  /** A look cuts something of these windows. So nobody has seen all of one who did not look for it by its name. */
  const long = new Set<Window>();
  const canBeLong = chance(0.4) ? pick(['pay', 'save', 'print', 'locked'] as const) : undefined;
  /** Each has a button of its own for each of its actions, also when another one covers it. */
  const windows: (Window & { press(input: unknown): unknown; remove(): void })[] = [];
  const isLarge = chance(0.15);
  for (const action of isLarge ? Array.from({ length: 45 }, (_, n) => `row-${n}`) : []) {
    const window = { action };
    list.add(action, { does: 'Opens a row', ...uses, run: (_, step) => ((ranIn = window), run(_, step)), tells });
    book.opens(window);
  }
  function opens(name: Button) {
    const inIt = (input: unknown, step: Step) => ((ranIn = window), run(input, step));
    const more =
      name === canBeLong &&
      chance(0.6) &&
      pick([{ does: `${actions[name].does}. ${'Hm. '.repeat(76)}` }, { takes: 'a'.repeat(999) }]);
    const handle = list.add(name, { run: inIt, tells, ...actions[name], ...more } as Action<any>);
    const window = { action: name, ...handle };
    if (more) long.add(window);
    windows.push(window);
    book.opens(window);
  }
  NAMES.forEach(opens);
  const closed = new Set<Window>();
  function closes(window: (typeof windows)[number]) {
    window.remove();
    closed.add(window);
    book.closes(window);
  }
  function opensOrCloses(name: Button) {
    const window = pick(windows.filter((window) => window.action === name && !closed.has(window)));
    if (!window || chance(0.5)) opens(name);
    else closes(window);
  }

  /** The same rules, in the words of the book: what stands in the way, and which names count for it. */
  function ruleOf(name: Name, input?: number): { no?: [string, ...string[]]; names: Names } {
    if (!book.speaking(name)) return { names: [], no: ['no such action', 'Nothing has this name. See what there is, or look for it with other words.'] }; // prettier-ignore
    const names = name === 'pay' ? ['order', 'paid'] : name === 'locked' ? ['order'] : [];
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
    if (thing.isUntold) count('nobody has said all');
    else if (by) goesOut.push(book.hears(by, thing)); // whoever is not told all does not know how things are
    const values = () => Object.fromEntries([...thing.changed].map((name) => [name, state.get(name) ?? null]));
    return { ended, step: thing.id, changes: thing.isUntold ? 'not known' : values(), ...(why && { why }), ...(say && { say }) }; // prettier-ignore
  }

  /** An agent takes a turn: it asks for something, and may want to look for `words` after that. */
  interface Turn {
    readonly who: number;
    readonly name: Name;
    readonly words?: string;
    /** What a person says who is asked in the middle of it. Without it, nobody is. */
    readonly person?: 'yes' | 'no' | 'silent' | 'breaks' | 'waits';
    /** Ends when nobody waits for the answers any more. */
    readonly gone: AbortController;
    /** The one who takes a while answers at last. */
    says?: (who: { kind: 'user'; id: string } | false) => void;
    /** The app could not make one more call. */
    readonly isBroken: boolean;
    /** What the agent had read, and what it believed, before all of this. */
    readonly before: { readonly read: Read; readonly belief: Belief };
    all?: Promise<Answered[]>;
  }
  const open: { own: typeof now; plan: Plan; settle: typeof settle; heard?: Promise<Heard>; turn?: Turn }[] = [];
  const answers: { heard: Promise<Heard>; hears: object; turn?: Turn }[] = [];
  /** What runs a moment later: a turn takes its calls one at a time, and may ask a person first. */
  const later: (() => void)[] = [];
  const questions: { yes: NonNullable<Refusal['yes']>; no: NonNullable<Refusal['no']>; to: string; name: Name; input: number; by: Reader; since: Reader; heard?: Promise<Heard> }[] = []; // prettier-ignore

  /** The turns with a question that a person has not answered yet. */
  const waiting: (Omit<(typeof questions)[number], 'yes' | 'no' | 'heard'> & { turn: Turn; first: Promise<Heard> })[] =
    [];

  /** What each means to change while it is at work. */
  const MEANS: Partial<Record<Name, Names>> = { pay: ['paid'], locked: ['order'], save: 'any', print: 'any' };
  /** Somebody does it. `by`: the agent that waits for it, and will hear how it went. */
  function does(
    name: Name,
    window: Window,
    by: Reader | undefined,
    act: () => unknown,
    approved?: string,
    turn?: Turn,
  ) {
    // prettier-ignore
    now = { thing: book.begin(name, MEANS[name] ?? [], approved), by };
    const own = now;
    const its = plan;
    const before = ran;
    const means = by && models[readers.indexOf(by)].get(name);
    const heard = act() as Promise<Heard> | undefined;
    function hasRun() {
      assert.equal(ran, before + 1, 'it runs in the same moment');
      assert.equal(ranIn, window, 'and in the window that somebody means');
      if (by) assert.equal(ranIn, means, 'and its model has read of no other one since');
      count(heard ? 'done by an agent' : 'pressed');
      if (its.isSlow) open.push({ own, plan: its, settle, heard, turn });
      else if (heard) answers.push({ heard, hears: ends(own, its), turn });
      else ends(own, its);
    }
    if (turn) later.push(hasRun);
    else hasRun();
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
  function ask(
    name: Name,
    input: number,
    by: Reader,
    act: () => Promise<Heard>,
    given?: (typeof questions)[number],
    turn?: Turn,
  ) {
    // prettier-ignore
    catchUp();
    const { no, names } = ruleOf(name, input);
    const window = book.speaking(name);
    const { told, hasToLook } = given?.since ?? by;
    /** It knows no more than a name, and nothing else stands in the way that it could hear of. */
    const isBlind = window && (hasToLook || told.get(name) !== window) && (!no || no[0] === 'needs a yes');
    const isNew = isBlind || (window && book.hasMoved(given?.since ?? by, names));
    const why = isNew
      ? ['gone on', 'You have not seen how things are now. Look for this action by its name first.']
      : no;
    const isYes = why?.[0] === 'needs a yes' && given?.to === why[1];
    if (isBlind) count(given ? 'a yes for another window' : 'not told of this one');
    // Only the app hears what comes of a yes. So the agent does not know it.
    if (!why || isYes) return does(name, window!, given ? undefined : by, act, given && 'Ann', turn)!;
    const before = ran;
    const heard = act();
    assert.equal(ran, before, 'what is refused never runs');
    const [refused, ...because] = why;
    refusals.push([name, undefined, ...why]);
    count(refused);
    const isAsked = refused === 'needs a yes' && !given && turn?.person;
    if (isAsked === 'waits') {
      waiting.push({ to: because[0], name, input, by, since: book.witness(window!), turn: turn!, first: heard });
      return heard;
    }
    if (isAsked === 'yes') {
      count('yes in a turn');
      return does(name, window!, undefined, () => heard, 'Ann', turn)!; // nothing has changed since the question
    }
    if (isAsked === 'no') declined.push(input);
    if (isAsked) because.splice(0, 1, { no: SAID_NO, silent: NOBODY, breaks: 'Nobody could ask a person' }[isAsked]); // prettier-ignore
    answers.push({ heard, hears: { refused, why: because }, turn });
    if (refused === 'needs a yes' && !isAsked) {
      const question = { to: because[0], name, input, by, since: book.witness(window!) };
      void heard.then(({ refused, yes, no }: any) => refused && questions.push({ ...question, yes, no }));
    }
    return heard;
  }

  /** A person can still answer it. */
  const isQuestion = ({ refused, why }: { refused?: string; why?: unknown }) =>
    refused === 'needs a yes' && /^Pay /.test(String(why));
  const agents = [list.agent(), list.agent({ kind: 'agent', id: 'two' })];
  const readers = agents.map(() => book.newcomer());
  /** Of which window a model has read last, under each name. It reads all that the app hands to it, also what does not count:
   * the answers of a turn that nobody waits for any more, and a look beside it. */
  const models = agents.map(() => new Map<string, Window>());
  /** What somebody would believe who has read each look and nothing else: the last word on an action counts. */
  const beliefs = agents.map((): Belief => ({ actions: new Map(), leftOut: 0 }));
  /** Looks at what an agent gets to see, and writes down that it has seen it. */
  function sees(who: number, look: Look, words = '', isAll = !words) {
    const reader = readers[who];
    const inOrder = book.actions().map((action) => ({ action, no: ruleOf(action as Name).no ?? [] }));
    /** Another window than when the agent looked last, or something else stands in the way. That stands before the rest. */
    const isNews = ({ action, no }: (typeof inOrder)[number]) => {
      const [window, why] = reader.stood?.get(action) ?? [];
      return window !== book.speaking(action) || why !== String(no);
    };
    const news = inOrder.filter(isNews);
    const gone = isAll ? [] : [...(reader.stood?.keys() ?? [])].filter((action) => !book.speaking(action));
    if (gone.length) count('something is there no more');
    const all = [...news, ...inOrder.filter((each) => !isNews(each))];
    const isNamed = ({ action }: { action: string }) => action === words;
    const isFound = (each: { action: string }) => isNamed(each) || !!HAS[words]?.test(each.action);
    const canBeDone = ({ no }: { no: readonly string[] }) => !no.length;
    const fits = all.filter(isFound);
    /** Its very name comes first. Then those that can be done now. And ten of them are said. */
    const rank = (each: (typeof all)[number]) => (isNamed(each) ? 0 : canBeDone(each) ? 1 : 2);
    const found = [0, 1, 2].flatMap((n) => fits.filter((each) => rank(each) === n)).slice(0, MOST.found);
    if (fits.length > 1 && fits.some(isNamed)) count('a very name that others have too');
    /** Who looks for something gets that, and what is news. And only news comes with an answer. The rest is counted. */
    const rest = (isAll ? all : news).filter((each) => !found.includes(each));
    const unsaid = fits.filter((each) => !found.includes(each) && !rest.includes(each));
    const told = [...found, ...rest.filter(canBeDone)].slice(0, MOST.actions);
    const cannot = [...gone.map((action) => ({ action, no: ['gone', GONE] })), ...rest.filter(({ no }) => no.length)];
    const named = cannot.slice(0, MOST.actions);
    if (!isAll && rest.length < all.length - 1) count(words ? 'a search that repeats nothing' : 'only the news');
    const offers = look.offers.map(({ action, refused, why }) => ({ action, no: refused ? [refused, ...why!] : [] }));
    assert.deepEqual(offers, told, 'what can be done, and what it has looked for');
    const names = look.notNow.flatMap(({ why, actions }) => actions.map((action) => [action, ...why]));
    assert.deepEqual(names.sort(), named.map(({ action, no: [, ...why] }) => [action, ...why]).sort(), 'and the rest');
    const firsts = look.notNow.map(({ actions }) => named.findIndex(({ action }) => action === actions[0]));
    assert.deepEqual(
      firsts,
      [...firsts].sort((one, other) => one - other),
      'with what is news first',
    );
    assert.equal(new Set(look.notNow.map(({ why }) => JSON.stringify(why))).size, look.notNow.length, 'once for each reason'); // prettier-ignore
    assert.equal(
      look.more ?? 0,
      found.length + rest.length + gone.length + unsaid.length - told.length - named.length,
      'how many are left out',
    );
    if (look.more) count('left out');
    if (unsaid.length) count('found, and left out');
    assert.equal(look.found, words ? found.length : undefined, 'how many it has found');

    const since = book.sinceLook(reader);
    /** What was not simply done may have been done all the same, and only the app has heard what came of a yes. */
    const isKept = ({ ended, approved }: Thing) => ended !== 'done' || !!approved;
    const last = new Set(since.slice(-MOST.steps));
    const stays = since.filter((thing) => last.has(thing) || isKept(thing));
    const steps = stays.map(({ id, approved, ended, changed, isUntold }) => [id, id.split('#')[0], approved && 'user', ended, isUntold, ...[...changed].sort()]); // prettier-ignore
    const heard = look.happened.map(({ step, action, approvedBy, ended, changed, incomplete }) => [step, action, approvedBy, ended, !!incomplete, ...[...changed].sort()]); // prettier-ignore
    assert.equal(look.earlier ?? 0, since.length - stays.length, 'how many steps are left out');
    if (look.earlier) count('steps left out');
    if (stays.length > MOST.steps) count('older steps that stay');
    // Where one stands that came back after the app had said no is not said anywhere.
    if (!since.some(({ isBack }) => isBack)) assert.deepEqual(heard, steps, 'what has happened');
    else if (!look.earlier) assert.deepEqual(heard.sort(), steps.sort(), 'what has happened, in some order');

    const belief = isAll ? (beliefs[who] = { actions: new Map(), leftOut: 0 }) : beliefs[who];
    for (const { action, why } of look.offers) belief.actions.set(action, String(why));
    for (const { why, actions } of look.notNow) for (const action of actions) belief.actions.set(action, String(why));
    for (const [action, why] of belief.actions) if (why === GONE) belief.actions.delete(action);
    belief.leftOut += look.more ?? 0;
    if (!belief.leftOut) {
      const isSo = inOrder.map(({ action, no: [, ...why] }) => [action, String(why.length ? why : undefined)]);
      assert.deepEqual(
        [...belief.actions].sort(),
        isSo.sort(),
        'whoever has read all looks knows what can be done, and why not',
      );
      count(isAll ? 'knows it by one look' : 'knows it by the news');
    }

    assert.deepEqual({ ...look.state }, Object.fromEntries(state), 'the state');
    const namesOf = (rows: typeof all) => rows.map(({ action }) => action);
    const isWhole = (action: string) => !long.has(book.speaking(action)!) || action === words;
    if (!namesOf(told).every(isWhole)) count('something was cut');
    book.looks(reader, namesOf(told).filter(isWhole), inOrder.map(({ action, no }) => [action, String(no)])); // prettier-ignore
    for (const { action } of look.offers) models[who].set(action, book.speaking(action)!);
    for (const own of others) if (own.by === reader) own.by = undefined; // it waits for none of them any more
  }
  const anyWords = () => (isLarge ? pick(['', 'pay', 'pay', 'save', 'row-44', 'row-4', 'a']) : pick(['', '', '', 'pay', 'nowhere', 'a'])); // prettier-ignore
  function look(who: number, words = anyWords()) {
    catchUp();
    sees(who, agents[who].look(words), words);
    if (atWork.has(who)) lookedBeside.add(who);
    count('looked');
  }

  /** The agents whose turn has not ended, and those of them that somebody has looked for meanwhile. */
  const atWork = new Set<number>();
  const lookedBeside = new Set<number>();
  /** What an agent had read, and what it believed, before a turn. */
  function asItWas(who: number): Turn['before'] {
    const { actions, leftOut } = beliefs[who];
    return { read: book.readBy(readers[who]), belief: { actions: new Map(actions), leftOut } };
  }
  /** Nobody waits for its turn any more, so it has read no more than before. But its model may have read a look from there.
   * Then it can believe something that nobody takes back, until it looks for all. */
  function goesBack(who: number, { read, belief }: Turn['before'], hasRead: boolean) {
    readers[who] = book.goesOnFrom(read);
    beliefs[who] = { ...belief, leftOut: belief.leftOut + Number(hasRead) };
  }
  /** It looks in a turn. While its model writes the next call, nobody waits any more. The app hands on the look all the same. */
  async function looksInVain(who: number) {
    catchUp();
    const words = pick(['', 'pay', 'a']);
    const gone = new AbortController();
    async function* calls() {
      yield { look: words };
      await soon();
      gone.abort();
    }
    const before = asItWas(who);
    const [look] = await agents[who].turn(calls(), undefined, gone.signal);
    sees(who, look as Look, words);
    goesBack(who, before, true);
    count('looked in a turn that was left');
  }
  async function takesTurn(who: number, name: Name, input: number) {
    const words = chance(0.5) ? pick(['', 'pay', 'a']) : undefined;
    const person = pick(['yes', 'yes', 'no', 'silent', 'breaks', 'waits', 'waits', 'waits', undefined] as const);
    /** Some models fill in each field, and write `null` for none. A look is a look all the same. */
    const half = chance(0.3) ? { ask: null as never } : {};
    const all = [{ ask: name, input }, ...(words === undefined ? [] : [{ look: words, ...half }])];
    const isBroken = chance(0.1);
    async function* late() {
      for (const call of all) yield soon().then(() => call);
      if (isBroken) throw new Error('503');
    }
    const calls = () => (isBroken || chance(0.5) ? late() : all);
    if (atWork.has(who)) {
      count('too early for a turn');
      const before = ran;
      assert.deepEqual(await agents[who].turn(calls()), [...all.map(() => NOT_DONE), ...(isBroken ? [NO_CALL] : [])]); // prettier-ignore
      return assert.equal(ran, before);
    }
    atWork.add(who);
    count('took a turn');
    lookedBeside.delete(who);
    const turn: Turn = { who, name, words, person, isBroken, gone: new AbortController(), before: asItWas(who) };
    const waits = new Promise<{ kind: 'user'; id: string } | false>((resolve) => (turn.says = resolve));
    const says = (_: unknown, until?: AbortSignal) => {
      assert.equal(until, turn.gone.signal);
      return { yes: { kind: 'user', id: 'Ann' } as const, no: false as const, silent: undefined, breaks: undefined, waits }[person!]; // prettier-ignore
    };
    const breaks = () => assert.fail('closed');
    const act = () => (turn.all = agents[who].turn(calls(), person && (person === 'breaks' ? breaks : says), turn.gone.signal)).then(([first]) => first as Heard); // prettier-ignore
    ask(name, input, readers[who], act, undefined, turn);
  }
  /** A turn has ended. A new look has come with the answer when the agent would have to look before it goes on. */
  async function endsTurn({ who, name, words, isBroken, all, gone }: Turn, hears: { refused?: string; why?: unknown }) {
    const [{ yes, no, now, ...first }, ...others] = (await all) as any[];
    if (isBroken) (count('a call could not be made'), assert.deepEqual(others.pop(), NO_CALL));
    assert.equal(others.length, words === undefined ? 0 : 1, 'each call has its answer');
    // Nobody gets it, so the agent has not looked, and nothing more was begun. By now it can be at the next turn.
    if (gone.signal.aborted) {
      const none = first.ended === 'done' ? STOPPED : NOT_DONE;
      return assert.deepEqual([first, now, others], [hears, undefined, others.map(() => none)], 'nobody waits for it');
    }
    const [rest] = others;
    catchUp();
    const reader = readers[who];
    /** The new look is about what it has asked for. */
    const isLost = hears.refused === 'gone on' || hears.refused === 'no such action';
    const can = book.actions().filter((action) => !ruleOf(action as Name).no);
    const could = new Map([...(reader.stood ?? [])].filter(([, [, why]]) => !why));
    const isNew = (action: string) => could.get(action)?.[0] !== book.speaking(action) || book.hasMoved(reader, ruleOf(action as Name).names); // prettier-ignore
    const isBehind = can.length !== could.size || can.some(isNew);
    const goesOn = first.ended === 'done' && !now;
    for (const own of [yes, no]) assert.equal(typeof own, isQuestion(hears) ? 'function' : 'undefined');
    assert.deepEqual(first, hears.refused === 'gone on' ? { ...hears, why: [WITH_NOW] } : hears, 'what an agent hears in a turn'); // prettier-ignore
    assert.equal(!!now, isLost || isBehind, 'whether a new look comes with it');
    if (now) (count('a look came by itself'), sees(who, now, isLost ? name : '', false));
    if (words !== undefined && goesOn) (count('went on in a turn'), sees(who, rest, words));
    else if (words !== undefined) assert.deepEqual(rest, NOT_DONE);
    atWork.delete(who);
  }
  function newPlan(name: Name): Plan {
    const no = { refused: pick(['Locked', ['Locked', 'Ask Ann']]), ...(chance(0.3) && { changes: someChanges() }) };
    const end = pick([{}, {}, {}, { failed: 'cut' }, { noAnswer: 'gone' }]);
    const answer: Answer = { ...(name === 'locked' ? no : { ...end, changes: someChanges() }), ...(chance(0.2) && { say: 'Hm' }) }; // prettier-ignore
    if (answer.changes === undefined) delete answer.changes;
    return { answer, lands: chance(0.15) ? (someChanges() ?? {}) : undefined, breaks: chance(0.1), isSlow: chance(0.3), isInside: chance(0.1) }; // prettier-ignore
  }

  for (let n = 10 + upTo(30); n > 0; n--) {
    const who = upTo(2);
    const what = pick(['press', 'ask', 'ask', 'ask', 'turn', 'turn', 'turn', 'look', 'look', 'elsewhere', 'answers', 'yes', 'yes', 'breaks', 'windows', 'covers', 'says', 'says', 'leaves', 'leaves', 'in vain'] as const); // prettier-ignore
    for (let more = what === 'press'; more; more = isLarge && chance(0.9)) {
      const name = pick(['pay', 'save', 'print', 'locked', 'broken'] as const);
      plan = newPlan(name);
      press(name);
    }
    const anyName = () => pick([...NAMES, 'pay', 'pay', 'pay', 'pay', 'save', 'nowhere', '', isLarge ? 'row-44' : 'save'] as const); // prettier-ignore
    for (let more = what === 'ask'; more; more = chance(0.3)) {
      if (chance(0.7)) look(who);
      const name = anyName();
      const input = pick([1, 60, 60, 200]);
      plan = newPlan(name);
      if (goesOut.length) count('asked for more in the same moment');
      ask(name, input, readers[who], () => agents[who].ask(name, input));
    }
    if (what === 'turn') {
      if (chance(0.8)) look(who);
      const name = anyName();
      plan = newPlan(name);
      await takesTurn(who, name, pick([1, 60, 60, 200]));
    }
    if (what === 'look') look(who);
    if (what === 'in vain' && !atWork.has(who)) await looksInVain(who);
    if (what === 'elsewhere') elsewhere();
    if (what === 'yes' && questions.length) {
      const question = pick(chance(0.7) ? questions.slice(-1) : questions);
      const { name, input, by, yes, no, heard } = question;
      if (chance(0.25)) {
        // Too late after a yes. Before it, the action hears of it once, and a yes counts no more.
        if (!heard) declined.push(input);
        (no('user'), no({ kind: 'user', id: 'Ann' }));
        count(heard ? 'a no after the yes' : 'a no');
        if (!heard)
          answers.push({ heard: (question.heard = yes('user')), hears: { refused: 'needs a yes', why: [SAID_NO] } });
      } else {
        if (chance(0.3)) opensOrCloses('pay');
        plan = newPlan(name);
        const before = ran;
        clicksAgain = () => (no('user'), void yes('user'));
        if (heard) assert.equal(yes('user'), heard, 'a yes counts once');
        else question.heard = ask(name, input, by, () => yes({ kind: 'user', id: 'Ann' }), question);
        clicksAgain = undefined;
        count(heard ? 'yes again' : ran > before ? 'yes, and done' : 'yes, and refused');
      }
    }
    if (what === 'answers' && open.length) {
      const { own, plan, settle, heard, turn } = open.splice(upTo(open.length), 1)[0];
      if (plan.breaks) settle.bad(new Error('cut'));
      else settle.good(plan.answer);
      await soon();
      const hears = ends(own, plan);
      if (heard) answers.push({ heard, hears, turn });
      count('waited for');
    }
    if (what === 'says' && waiting.length) {
      // Much can have happened since the question.
      const { turn, first, ...question } = waiting.splice(upTo(waiting.length), 1)[0];
      const { name, input, by } = question;
      if (chance(0.3)) opensOrCloses('pay');
      plan = newPlan(name);
      const isYes = chance(0.7);
      const act = () => (turn.says!({ kind: 'user', id: 'Ann' }), first);
      if (isYes) ask(name, input, by, act, question as (typeof questions)[number], turn);
      else {
        declined.push(input);
        turn.says!(false);
        answers.push({ heard: first, hears: { refused: 'needs a yes', why: [SAID_NO] }, turn });
      }
      count(isYes ? 'a yes after a while' : 'a no after a while');
    }
    if (what === 'leaves') {
      const all = [...waiting, ...open].flatMap(({ turn }) => (turn && !turn.gone.signal.aborted ? turn : []));
      if (all.length) {
        const turn = pick(all);
        turn.gone.abort();
        atWork.delete(turn.who);
        goesBack(turn.who, turn.before, lookedBeside.has(turn.who));
        if (lookedBeside.has(turn.who)) count('looked beside a turn that was left');
        for (const each of open) if (each.turn === turn) each.own.by = undefined; // what is at work goes on, and it will not hear of it
        const n = waiting.findIndex((each) => each.turn === turn);
        for (const { first, input } of n < 0 ? [] : waiting.splice(n, 1)) {
          // A yes comes too late now. The action hears of a no all the same.
          const isNo = chance(0.5);
          if (isNo) declined.push(input);
          turn.says!(!isNo && { kind: 'user', id: 'Ann' });
          answers.push({ heard: first, hears: { refused: 'needs a yes', why: [NOBODY] }, turn });
        }
        count(n < 0 ? 'left while it was at work' : 'left with a question');
      }
    }
    if (what === 'breaks') isWell = chance(0.7);
    if (what === 'windows') opensOrCloses(chance(0.3) ? pick(NAMES) : 'pay');
    if (what === 'covers') {
      // A window opens over another one and closes again. An agent looks meanwhile, or only its model reads of it.
      const name = canBeLong ?? pick(NAMES);
      opens(name);
      if (atWork.has(who) || chance(0.4)) look(who);
      else await looksInVain(who);
      closes(windows.at(-1)!);
      if (chance(0.5)) {
        // It looks for something else. To the agent that window is no news, so nobody tells its model of the older one.
        look(who, 'nowhere');
        plan = newPlan(name);
        ask(name, 1, readers[who], () => agents[who].ask(name, 1));
      }
    }
    await soon();
    for (const hasRun of later.splice(0)) hasRun();
    for (const heard of goesOut.splice(0)) heard();
    for (const { heard, hears, turn } of answers.splice(0)) {
      if (turn) {
        await endsTurn(turn, hears);
        continue;
      }
      const { yes, no, ...plain } = (await heard) as Refusal;
      for (const own of [yes, no]) assert.equal(typeof own, isQuestion(plain) ? 'function' : 'undefined');
      assert.deepEqual(plain, hears, 'what an agent hears');
    }
    assert.deepEqual(nos, declined, 'the action hears of each no, once');
    if (chance(0.15)) rate++;
    assert.deepEqual(trail.record().commitLog.map(({ runtimeStageId }) => runtimeStageId), book.entries, 'the entries'); // prettier-ignore
  }
  assert.deepEqual(told, refusals, 'what the listeners hear');
  assert.deepEqual(
    trail.steps().map(({ id, ended, changed, entries, approved, incomplete }) => [id, ended, [...changed].sort(), entries, approved?.id, !!incomplete?.includes('changed')]), // prettier-ignore
    book.things().map(({ id, ended, changed, entries, approved, isUntold }) => [id, ended, [...changed].sort(), entries, approved, isUntold]), // prettier-ignore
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
