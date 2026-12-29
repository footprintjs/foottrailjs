import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStore, type Action, type Ended, type Heard, type Refusal } from '../actions/index.ts';
import { actorOf } from '../actor/index.ts';
import { createKnowing } from '../news/index.ts';
import type { Step, TrailOptions } from '../steps/index.ts';
import { action, breaks, newCore, soon } from '../testing/index.ts';
import { ask } from './ask.ts';

const by = actorOf('agent');
/** An agent that has seen all that was there when it began, and asks for one action. */
function agent(given: Partial<Action> = {}, options?: TrailOptions) {
  const own = newCore(options);
  const { begin, book } = own.core;
  const store = createStore();
  store.add('send', action(given));
  const knowing = createKnowing(book.moves, book.has);
  const asks = (input?: unknown, name = 'send', knows = knowing) =>
    ask(own.core, store, { name, input, by, knowing: knows, hears: knows.asks() });
  /** What it hears when it is refused. */
  const no = async (input?: unknown, name?: string) => (await asks(input, name)) as Refusal;
  /** A person changes something. */
  const person = (changes?: object) => begin('open', { by: 'user' }).done(changes);
  const looks = () => knowing.looks(store.names().map((name) => store.speaking(name)));
  looks();
  /** Another action that it has seen. */
  const offers = (name: string, given: Partial<Action> = {}) => (store.add(name, action(given)), looks());
  return { ...own, offers, begin, store, looks, asks, no, person };
}
const uses = { reads: ['order'], writes: ['sent'] };

test('it runs in the same moment, with its input, and the agent hears how it went', async () => {
  let ran: unknown;
  const { asks, rows } = agent({ run: (given) => (ran = given), tells: () => ({ changes: { sent: 1 }, say: 'Sent' }) });
  const heard = asks({ sum: 5 });
  assert.deepEqual(ran, { sum: 5 });
  assert.deepEqual(await heard, { ended: 'done', step: 'send#0', say: 'Sent', changes: { sent: 1 } });
  assert.deepEqual(rows()[0].by, by);
});

test('it is refused before anything runs, nothing is written, and the listeners hear why', async () => {
  const { no, offers, rows, refused } = agent({ run: assert.fail, check: ({ input }) => input > 3 && 'Too much' });
  offers('print', { run: undefined });
  offers('open', { run: assert.fail, needs: breaks() });
  const all = [
    ['sent', 'no such action', ['Nothing has this name. See what there is, or look for it with other words.']],
    ['print', 'not now', ['The app has nothing to run for it now.']],
    ['send', 'does not fit', ['Too much']],
    ['open', 'cannot tell', ['The rule `needs` broke.']],
  ] as const;
  for (const [name, refused, why] of all) assert.deepEqual(await no(7, name), { refused, why });
  await soon();
  assert.deepEqual([rows(), refused()], [[], all]);
});

test('when nobody can say what happened meanwhile, only that is said', async () => {
  const { core, no, looks } = agent({ run: assert.fail, check: () => 'Too much' });
  core.listen(breaks());
  core.before();
  looks();
  assert.deepEqual(await no(), { refused: 'cannot tell', why: ['Nobody could read what happened meanwhile.'] });
});

test('when something that it uses has changed since it looked, it has to look again', async () => {
  const { asks, no, person, looks } = agent({ ...uses, needs: ({ state }) => state.lock === 'on' && 'It is locked' });
  for (const changes of [{ order: 'B' }, { sent: false }, { lock: 'off' }, undefined]) {
    person(changes);
    const why = ['You have not seen how things are now. Look for this action by its name first.'];
    assert.deepEqual(await no(), { refused: 'gone on', why }, JSON.stringify(changes));
    looks();
  }
  person({ note: 'hello' });
  person({});
  assert.equal((await asks()).ended, 'done');
});

test('that goes before what stands in the way, which can come from the very thing', async () => {
  const { no, person, looks } = agent({ ...uses, needs: ({ state }) => state.order === 'B' && 'Not this one' });
  person({ order: 'B' });
  assert.equal((await no()).refused, 'gone on');
  looks();
  assert.equal((await no()).refused, 'not now');
});

test('while somebody is at something, that counts by what it means to change', async () => {
  const { no, asks, begin, looks } = agent(uses);
  const other = begin('calculate', { by: 'user', writes: ['sum'] });
  assert.equal((await asks()).ended, 'done');
  begin('pay', { by: 'user', writes: ['sent'] });
  assert.equal((await no()).refused, 'gone on');
  looks();
  other.done({ order: 'C' }); // it did more than it meant to
  assert.equal((await no()).refused, 'gone on');
});

test('an action that does not say what it uses is stopped by any change, unless it fits at any time', async () => {
  const { no, person, offers } = agent({ reads: undefined });
  offers('print', { anyTime: true });
  person({ note: 'hello' });
  assert.equal((await no()).refused, 'gone on');
  assert.equal((await no(undefined, 'print')).refused, undefined);
});

test('that counts for a name that was never there before, and for a value that is the same again', async () => {
  const { no, begin, person, looks } = agent({ ...uses, needs: ({ state }) => !!state.locked && 'It is locked' });
  begin('lock', { by: 'user', writes: ['locked'] });
  assert.equal((await no()).refused, 'gone on', 'a rule looks at it');
  person({ sent: true });
  looks();
  person({ sent: true }); // a second mail
  assert.equal((await no()).refused, 'gone on');
});

test('it gets what was offered to it: another window can stand under the same name now', async () => {
  const { asks, no, store } = agent({ ...uses, does: 'Archives A-17' });
  const other = action({ ...uses, does: 'Archives B-20', run: assert.fail });
  store.add('send', other);
  assert.equal((await no()).refused, 'gone on');
  store.remove('send', other);
  assert.equal((await asks()).ended, 'done');
  store.add('print', action({ run: assert.fail }));
  assert.equal((await no(undefined, 'print')).refused, 'gone on', 'nor has it seen this one');
});

test('of one it knows only the name: it hears what stands in the way, but it can do nothing before it has seen it', async () => {
  const { asks, no, person, looks, core } = agent({ ...uses, needs: ({ state }) => !state.order && 'No order', confirm: ({ input }) => input && 'Send it?' }); // prettier-ignore
  const knowing = createKnowing(core.book.moves, core.book.has);
  const names = () => knowing.looks([]);
  const blind = async (input?: unknown) => {
    const { refused } = (await asks(input, 'send', knowing)) as Refusal;
    return refused;
  };
  names();
  assert.equal(await blind(), 'not now');
  person({ order: 'A' });
  names();
  assert.deepEqual([await blind(false), await blind('Ann')], ['gone on', 'gone on'], 'nor is a person asked');
  looks();
  assert.deepEqual([(await no('Ann')).refused, (await asks(false)).ended], ['needs a yes', 'done']);
});

test('what it has done itself is no news, until its step says something more', async () => {
  const { asks, no, offers } = agent({ ...uses, run: (_, step) => step, tells: () => ({ changes: { order: 'B' } }) });
  let step: Parameters<NonNullable<Action['run']>>[1];
  offers('open', { run: (_, own) => (step = own), tells: () => ({ changes: { order: 'C' } }) });
  await asks(undefined, 'open');
  assert.equal((await asks()).ended, 'done');
  step!.failed('taken back', { order: 'A' });
  assert.equal((await no()).refused, 'gone on');
});

test('nor is it known when it has looked meanwhile: how its own step ends changes what it has seen', async () => {
  const { asks, no, offers, looks } = agent(uses);
  let ends!: (value: void) => void;
  const run = () => new Promise<void>((resolve) => (ends = resolve));
  offers('open', { run, tells: () => ({ changes: { order: 'B' } }) });
  const opens = asks(undefined, 'open');
  looks();
  ends();
  assert.equal((await opens).ended, 'done');
  assert.equal((await no()).refused, 'gone on');
});

test('it asks for two things at once: the second waits for a look when the first may change what it uses', async () => {
  const { asks, offers } = agent(uses);
  offers('open', { reads: [], writes: ['order'], run: async () => {}, tells: () => ({ changes: { order: 'B' } }) });
  offers('print', { reads: ['page'], writes: [] });
  const [open, send, print] = await Promise.all([asks({}, 'open'), asks(), asks({}, 'print')]);
  assert.deepEqual([open.ended, send.refused, print.ended], ['done', 'gone on', 'done']);
  assert.equal((await asks()).ended, 'done', 'it has heard how the first one went');
});

test('so it is when the first is done in the same moment: until its answer goes out, the agent knows nothing of it', async () => {
  const { asks, offers } = agent(uses);
  offers('open', { writes: ['order'], tells: () => ({ changes: { order: 'B' } }) });
  const [open, send] = await Promise.all([asks({}, 'open'), asks()]);
  assert.deepEqual([open.ended, send.refused], ['done', 'gone on']);
  assert.equal((await asks()).ended, 'done');
});

test('what a step says after its answer was made does not stand in it, so it is news, however early it comes', async () => {
  const { asks, no, offers } = agent(uses);
  const run: Action['run'] = (_, step) => queueMicrotask(() => step.failed('taken back', { order: 'A' }));
  offers('open', { run, tells: () => ({ changes: { order: 'B' } }) });
  assert.equal((await asks({}, 'open')).ended, 'done');
  assert.equal((await no()).refused, 'gone on');
});

test('it breaks: the agent hears why, and nobody is left with an error that nobody caught', async () => {
  for (const run of [breaks('cut'), async () => breaks('cut')()]) {
    const heard = await agent({ run }).asks();
    assert.deepEqual(heard, { ended: 'failed', step: 'send#0', why: 'cut', changes: 'not known' });
  }
});

test('an answer that breaks when somebody looks at it leaves nobody waiting', async () => {
  const { proxy, revoke } = Proxy.revocable({}, {});
  revoke();
  const { asks, rows } = agent({ run: () => proxy, tells: undefined });
  assert.deepEqual(await asks(), { ended: 'done', step: 'send#0', changes: 'not known' });
  assert.equal(rows()[0].ended, 'done');
});

test('it hears what has changed when the app says so, also when the value is the same again', async () => {
  const { asks } = agent({ tells: () => ({ failed: 'Not filed', changes: { sent: true } }) });
  const changes = async () => ((await asks()) as Ended).changes;
  assert.deepEqual(
    [await changes(), await changes()],
    [{ sent: true }, { sent: true }],
    'a second mail is one more mail',
  );
});

test('when nobody has said all that its step has changed, it does not know how things are, and looks first', async () => {
  const { asks, no, looks } = agent({ ...uses, tells: () => undefined });
  assert.deepEqual(await asks(), { ended: 'done', step: 'send#0', changes: 'not known' });
  assert.equal((await no()).refused, 'gone on');
  looks();
  assert.equal((await asks()).ended, 'done');
});

test('it hears the values as they are when the answer goes out, and nothing that is hidden', async () => {
  const run = (_: unknown, { landed }: Step) => (
    landed({ order: 'B', note: 'x', card: '4111' }),
    person({ order: 'C' })
  );
  const { asks, person } = agent(
    { ...uses, run, tells: () => ({ changes: { note: undefined } }) },
    { redact: ['card'] },
  );
  assert.deepEqual(((await asks()) as Ended).changes, { order: 'C', note: null, card: 'REDACTED' });
});

test('the app itself says no: nothing happened, and no step is left', async () => {
  const { no, asks, rows, offers } = agent({ tells: () => ({ refused: 'Locked', say: 'Try later' }) });
  offers('open', { reads: undefined });
  assert.deepEqual(await no(), { refused: 'by the app', why: ['Locked'], say: 'Try later' });
  assert.deepEqual(rows(), []);
  assert.equal((await asks(undefined, 'open')).ended, 'done', 'what never happened is no news');
});

/** An agent that needs a yes, and what it hears when it asks. */
async function question(given: Partial<Action> = {}, input?: unknown) {
  const own = agent({ ...uses, confirm: ({ input }) => input?.sum > 100 && `Send ${input.sum}?`, ...given });
  const { yes, no: declines, ...no } = await own.no(input ?? { sum: 200 });
  return { ...own, no, yes: yes!, declines: declines! };
}

test('what needs a yes waits for it. Then it runs with the same input, and the step says who said it', async () => {
  const input = { sum: 200 };
  let ran: unknown;
  const { no, yes, rows, asks, looks } = await question({ run: (given) => (ran = given) }, input);
  assert.deepEqual([no, rows()], [{ refused: 'needs a yes', why: ['Send 200?'] }, []]);
  const heard: Heard = await yes({ kind: 'user', id: 'Ann' });
  assert.deepEqual([ran, heard.ended, rows()[0].approved!.id, rows()[0].by], [input, 'done', 'Ann', by]);
  assert.equal(rows()[0].against, undefined);
  looks();
  assert.equal((await asks({ sum: 3 })).ended, 'done', 'and what is less needs none');
});

test('what comes of a yes only the app hears, so to the agent it is news, whether it has looked meanwhile or not', async () => {
  for (const hasLooked of [true, false]) {
    const { yes, looks, asks } = await question({ tells: () => ({ changes: { sent: 1 } }) });
    if (hasLooked) looks();
    assert.equal((await yes()).ended, 'done');
    assert.equal((await asks({ sum: 3 })).refused, 'gone on');
  }
});

test('a person says no, and what the app does then breaks, at once or later: the app hears it, and all goes on', async () => {
  for (const declined of [breaks('No line'), async () => breaks('No line')()]) {
    const { no, faults } = agent({ confirm: () => 'Send it?', declined, run: assert.fail });
    (await no()).no!();
    await soon();
    assert.deepEqual(faults, ['No line']);
  }
});

test('a yes counts once', async () => {
  const { yes, rows } = await question();
  await Promise.all([yes(), yes()]);
  assert.equal(rows().length, 1);
});

test('a yes is for what was there when it was asked: when that has changed, it is worth nothing', async () => {
  const { yes, person, rows } = await question({ run: assert.fail });
  person({ order: 'B' });
  assert.equal((await yes()).refused, 'gone on');
  assert.equal(rows().length, 1);
});

test('nor is it when the agent itself has changed it meanwhile', async () => {
  const { yes, offers, asks } = await question();
  offers('open', { tells: () => ({ changes: { order: 'B' } }) });
  await asks(undefined, 'open');
  assert.equal((await yes()).refused, 'gone on');
});

test('what does not matter for it leaves the yes as it is, such as a note of the click', async () => {
  const { yes, person } = await question();
  person({ note: 'hello' });
  person({});
  assert.equal((await yes()).ended, 'done');
});

test('a yes is for the very window that has asked: when another one stands there, it is worth nothing', async () => {
  const { yes, store, rows } = await question();
  const other = action({ ...uses, does: 'Sends another one', run: assert.fail });
  store.add('send', other);
  assert.equal((await yes()).refused, 'gone on');
  const { yes: later, store: windows } = await question();
  windows.add('send', other);
  windows.remove('send', other);
  assert.equal((await later()).ended, 'done', 'it is there again');
  assert.deepEqual(rows(), []);
});

test('nor when that one has closed, and what was under it speaks again', async () => {
  const { store, looks, no } = agent({ ...uses, run: assert.fail });
  const dialog = action({ ...uses, confirm: () => 'Delete it?' });
  store.add('send', dialog);
  looks();
  const { yes } = await no();
  store.remove('send', dialog);
  assert.equal((await yes!()).refused, 'gone on');
});

test('a yes to one question is none to another', async () => {
  let to = 'Ann';
  const { yes, rows } = await question({ confirm: () => `Send it to ${to}?` });
  to = 'Bob';
  const again = (await yes()) as Refusal;
  assert.deepEqual([again.refused, again.why, rows()], ['needs a yes', ['Send it to Bob?'], []]);
  assert.equal((await again.yes!()).ended, 'done');
});

test('what a person says yes to is what runs, whatever becomes of the first input meanwhile', async () => {
  const input = { sum: 200, lines: ['a'] };
  let ran: unknown;
  const run = (given: typeof input) => (given.lines.push('b'), (ran = given)); // it may change its own copy
  const { yes, rows } = await question({ run }, input);
  input.sum = 900;
  assert.equal((await yes()).ended, 'done');
  assert.deepEqual(
    [ran, rows()[0].input],
    [
      { sum: 200, lines: ['a', 'b'] },
      { sum: 200, lines: ['a'] },
    ],
  );
  assert.deepEqual(input.lines, ['a']);
});

test('an object of a program comes as what its `toJSON` gives, for a rule, for the person and for the function', async () => {
  const held = { call: () => {}, toJSON: () => ({ held: 'a1' }) };
  const got: unknown[] = [];
  const confirm = ({ input }: { input: unknown }) => got.push(input) > 0 && `Let ${JSON.stringify(input)} go on?`;
  const { yes, no, rows } = await question({ confirm, run: (input: unknown) => void got.push(input) }, held);
  assert.deepEqual(no.why, ['Let {"held":"a1"} go on?']);
  assert.equal((await yes()).ended, 'done');
  assert.deepEqual([...new Set(got.map((each) => JSON.stringify(each)))], ['{"held":"a1"}']);
  assert.deepEqual(rows()[0].input, { held: 'a1' });
});

test('an agent sends plain data, as a model does. Of anything else nobody could tell a person what it is', async () => {
  class Order {
    sum = 5;
  }
  const { no, rows, faults } = agent({ run: assert.fail, confirm: () => assert.fail() });
  const why = ['An input is plain data: texts, numbers, lists, and objects of these.'];
  const others = [new Map(), { to: 'Ann', picture: new Map() }, new Order(), () => {}];
  for (const other of others) assert.deepEqual(await no(other), { refused: 'does not fit', why });
  assert.deepEqual([rows(), faults.length], [[], others.length]);
});

test('a yes stands in for no other rule', async () => {
  let limit = 1000;
  const { yes, rows } = await question({ check: () => limit < 200 && 'Too much' });
  limit = 0;
  assert.deepEqual(await yes(), { refused: 'does not fit', why: ['Too much'] });
  assert.deepEqual(rows(), []);
});
