import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Step } from '../steps/index.ts';
import type { Actions, Look, Refusal } from '../actions/index.ts';
import type { Actor } from '../actor/index.ts';
import { action, breaks, never, soon } from '../testing/index.ts';
import { createActions } from './list.ts';
import { createTrail } from './trail.ts';

interface Desk {
  order: string;
  sent: boolean;
}
function desk() {
  const trail = createTrail<Desk>({ now: () => 7, onFault: never });
  const list = createActions(trail);
  return { trail, list, agent: list.agent() };
}

test('a button is a press, and the newest with a name speaks for an agent', () => {
  const { trail, list } = desk();
  const page = list.add('save', { does: 'Saves the page', run: () => 'page' });
  const row = list.add('save', { does: 'Saves the row', run: () => 'row' });
  assert.deepEqual([page.press(), row.press()], ['page', 'row']);
  assert.equal(list.offers('user')[0].does, 'Saves the row');
  row.remove();
  assert.equal(list.offers('user')[0].does, 'Saves the page');
  assert.equal(row.press(), 'row'); // a click on what is just leaving the screen
  assert.deepEqual(
    trail.steps().map(({ by, does }) => [by.kind, does]),
    [
      ['user', 'Saves the page'],
      ['user', 'Saves the row'],
      ['user', 'Saves the row'],
    ],
  );
});

test('a page whose state has a type puts a rule of its own in front of what a library brings', () => {
  const { trail, list } = desk();
  const isGone = ({ state }: { readonly state: Readonly<Partial<Desk>> }) => !!state.sent && 'It has gone out';
  /** The library knows nothing of that type. */
  const forIt: Pick<Actions, 'add'> = {
    add: (name, { needs, ...rest }) => list.add(name, { ...rest, needs: (asked) => [needs!(asked), isGone(asked)].flat() }), // prettier-ignore
  };
  forIt.add('pick', action({ reads: ['row'], needs: () => 'No row' }));
  assert.deepEqual(list.offers('user')[0].why, ['No row']);
  trail.begin('send', { by: 'user' }).done({ sent: true });
  assert.deepEqual(list.offers('user')[0].why, ['No row', 'It has gone out']);
});

test('another library says what was done with its own buttons, before the trail goes on', () => {
  const { trail, list } = desk();
  const { press } = list.add('send', { does: 'Sends', run: () => {}, needs: ({ state }) => !state.order && 'None' });
  const happened = ['A', 'B'];
  const other = list.listen(() => {
    for (const order of happened.splice(0)) list.begin('open', { by: 'user' }).done({ order });
  });
  press();
  assert.deepEqual(
    trail.steps().map(({ id, against }) => [id, against]),
    [
      ['open#0', undefined],
      ['open#1', undefined],
      ['send#2', undefined],
    ],
  );
  happened.push('C');
  assert.equal(list.begin('look', { by: 'user' }).state.order, 'C');
  happened.push('D');
  other.heard();
  assert.equal(trail.state().order, 'D');
  happened.push('E');
  assert.equal(list.offers('user')[0].refused, undefined);
  assert.equal(trail.state().order, 'E');
  happened.push('F');
  other.stop();
  happened.push('G');
  press();
  assert.equal(trail.state().order, 'F');
});

test('what was done without the list is named as the list names it, or in its own words', () => {
  const { trail, list } = desk();
  list.add('open', { does: 'Opens an order' });
  list.begin('open', { by: 'user' });
  list.begin('open', { by: 'user', does: 'Opens it in the chart' });
  assert.deepEqual(
    trail.steps().map(({ does }) => does),
    ['Opens an order', 'Opens it in the chart'],
  );
});

test('it says the end when it knows it, and another one when it turns out so', async () => {
  const { trail, list, agent } = desk();
  let step!: Step<Desk>;
  const tells = () => ({ noAnswer: 'Sent off' });
  list.add('send', { does: 'Sends', run: (_, own) => void (step = own), tells });
  agent.look();
  assert.deepEqual(await agent.ask('send'), { ended: 'no answer', step: 'send#0', why: 'Sent off', changes: 'not known' }); // prettier-ignore
  step.done({ sent: true });
  assert.equal((await agent.ask('send')).refused, 'gone on');
  const [{ ended }] = agent.look().happened;
  step.failed('taken back', { sent: false });
  const [{ ended: last, why }] = agent.look().happened;
  assert.deepEqual([ended, last, why], ['done', 'failed', 'taken back']);
  assert.deepEqual(
    trail.steps().map(({ entries }) => entries),
    [['send#0', 'send#1', 'send#2']],
  );
});

test('a library that joins later says in one line what stands there', () => {
  const { trail, list } = desk();
  list.begin('joined', { by: 'unknown' }).done({ order: 'A' });
  assert.deepEqual([trail.steps()[0].id, trail.state()], ['joined#0', { order: 'A' }]);
  assert.throws(() => list.add('joined', { does: 'Joins the club' }), TypeError);
});

test('a rule can see what is at work, so nothing is done twice by mistake', async () => {
  const { trail, list, agent } = desk();
  const isAtWork = () => trail.steps().some(({ action, ended }) => action === 'pay' && ended === 'at work');
  let pay!: () => void;
  const run = () => new Promise<void>((resolve) => (pay = resolve));
  list.add('pay', { does: 'Pays', needs: () => isAtWork() && 'It is being paid', run });
  agent.look();
  const first = agent.ask('pay');
  assert.equal((await agent.ask('pay')).refused, 'gone on', 'it has not heard how that went');
  agent.look();
  assert.deepEqual(await agent.ask('pay'), { refused: 'not now', why: ['It is being paid'] });
  pay();
  assert.equal((await first).ended, 'done');
});

test('two lists can stand on one trail, and nothing else can carry a list', () => {
  const { trail, list } = desk();
  const other = createActions(trail);
  list.add('send', { does: 'Sends', run: () => {} }).press();
  assert.deepEqual([other.offers('agent'), trail.steps()[0].id], [[], 'send#0']);
  assert.throws(() => createActions({ ...trail } as never), TypeError);
});

test('the types know the names of the state, the input, and the answer', async () => {
  const { trail, list, agent } = desk();
  const open = list.add('open', {
    does: 'Opens',
    // @ts-expect-error There is no such name.
    reads: ['ordr'],
    check: ({ state, input }) => state.order === input && 'It is open',
    run: (order: string) => ({ order, lines: 3 }),
    tells: (answer) => ({ changes: { order: answer.order } }),
  });
  assert.equal(open.press('A').lines, 3);
  // @ts-expect-error It needs its input.
  open.press();
  // @ts-expect-error An agent does not press.
  assert.throws(() => open.press('A', 'agent'));
  // @ts-expect-error Only an agent asks.
  assert.throws(() => list.agent('user'));
  // @ts-expect-error The order is a text.
  trail.begin('open', { by: 'user' }).done({ order: 7 });
  // @ts-expect-error A rule that does not answer lets nobody pass, so it has to say `false`.
  list.add('send', { does: 'Sends', needs: ({ state }) => void state.order });
  // @ts-expect-error Nor does one in a list: nobody may have told `sent` yet.
  list.add('send', { does: 'Sends', needs: ({ state }) => [state.sent && 'It is sent'] });
  // @ts-expect-error Nobody has said what the input is.
  list.add('send', { does: 'Sends', check: ({ input }) => input.sum > 50 && 'Too much' });
  // @ts-expect-error Nobody would miss it.
  assert.throws(() => list.add('send', { does: 'Sends', chek: () => false }));

  agent.look();
  const heard = await agent.ask('open', 'B');
  const texts: string = heard.refused ? heard.why.join() : `${heard.ended} ${heard.step}`;
  assert.equal(texts, 'done open#3');
});

test('whoever listens hears of each word of a step, and of each no', async () => {
  const { trail, list, agent } = desk();
  const heard: unknown[] = [];
  trail.subscribe((event) => heard.push(event.type === 'step' ? event.step.ended : event.refused));
  list.add('send', { does: 'Sends', run: (_, { landed }) => landed({ sent: true }) }).press();
  void agent.ask('sent');
  await soon();
  assert.deepEqual(heard, ['at work', 'at work', 'done', 'no such action']);
});

test('what only looks something up: the agent gets it after a look, a person too, and no line is written', async () => {
  const trail = createTrail<{ order: string }>({ start: { order: '' } });
  const list = createActions(trail);
  const looks = (about: string) => [`${about} 1`, `${about} 2`];
  const rows = list.add('rows', {
    does: 'Shows rows',
    takes: 'a name',
    check: ({ input }) => !input && 'Of what?',
    looks,
  });
  const open = list.add('open', { does: 'Opens', run: () => 1, tells: () => ({ changes: { order: 'B' } }) });
  const agent = list.agent();
  assert.equal((await agent.ask('rows', 'order')).refused, 'gone on', 'nobody has told it what it takes');
  agent.look();
  open.press(undefined);
  assert.deepEqual(await agent.ask('rows', 'order'), { ended: 'done', say: ['order 1', 'order 2'], changes: {} });
  assert.equal((await agent.ask('rows', '')).refused, 'does not fit');
  assert.deepEqual(rows.press('item'), ['item 1', 'item 2']);
  assert.deepEqual(
    trail.steps().map(({ action }) => action),
    ['open'],
  );
});

test('when a person says no, the action hears once from whom, with its input, and a yes comes too late', async () => {
  const list = createActions(createTrail());
  const input = { sum: 5 };
  const nos: unknown[] = [];
  let ran = 0;
  const declined = (given: unknown, who: Actor) => void nos.push([given, who.id]);
  list.add('send', { does: 'Sends', confirm: () => 'Send it?', declined, run: () => (ran += 1) });
  const agent = list.agent();
  agent.look();
  const [answer] = await agent.turn([{ ask: 'send', input }], () => false);
  assert.deepEqual([answer, nos], [{ refused: 'needs a yes', why: ['A person has said no'] }, [[input, undefined]]]);
  const { yes, no } = await agent.ask('send', input);
  (no!({ kind: 'user', id: 'ann' }), no!());
  assert.deepEqual([(await yes!()).why, nos.slice(1), ran], [['A person has said no'], [[input, 'ann']], 0]);
});

test('when the action breaks as it hears of the no, the agent hears the same, and the app is told', async () => {
  const faults: unknown[] = [];
  const list = createActions(createTrail({ onFault: (fault) => faults.push(fault) }));
  list.add('send', { does: 'Sends', confirm: () => 'Send it?', declined: breaks('closed'), run: () => {} });
  const agent = list.agent();
  agent.look();
  const answers = await agent.turn([{ ask: 'send' }], () => false);
  assert.deepEqual([answers, faults], [[{ refused: 'needs a yes', why: ['A person has said no'] }], ['closed']]);
});

test('a look gives the answer of what only looks something up, and never does anything else', async () => {
  const trail = createTrail();
  const list = createActions(trail);
  let ran = 0;
  list.add('rows', { does: 'Shows rows', looks: ({ from = 1 }: { from?: number }) => [from, from + 1] });
  list.add('send', { does: 'Sends', run: () => (ran += 1) });
  const agent = list.agent();
  const [look] = await agent.turn([{}]);
  assert.deepEqual(
    (look as Look).offers.map(({ action, looks }) => [action, looks]),
    [
      ['rows', true],
      ['send', undefined],
    ],
  );
  const answers = await agent.turn([
    { look: 'rows', input: { from: 5 } },
    { look: 'rows', input: {} },
  ]);
  assert.deepEqual(
    answers,
    [
      [5, 6],
      [1, 2],
    ].map((say) => ({ ended: 'done', say, changes: {} })),
  );
  // Without an input it only hears about it, and what does something is never done by a look.
  for (const [call, found] of [
    [{ look: 'rows' }, 1],
    [{ look: 'send', input: {} }, 1],
    [{ look: 'nothing', input: {} }, 0],
  ] as const) {
    const [answer] = await agent.turn([call]);
    assert.equal((answer as Look).found, found);
  }
  assert.deepEqual([ran, trail.steps()], [0, []]);
});

test('a look for what it knows only by name brings a new look that tells all of it. News does not stand in the way', async () => {
  const trail = createTrail();
  const list = createActions(trail);
  list.add('rows', { does: 'Shows rows', takes: 'How many. '.repeat(200), looks: (given) => given });
  const agent = list.agent();
  agent.look();
  const [refused] = (await agent.turn([{ look: 'rows', input: 2 }])) as [Refusal & { now: Look }];
  assert.deepEqual([refused.refused, refused.now.offers[0].takes], ['gone on', 'How many. '.repeat(200)]);
  trail.begin('scroll', { by: 'user' }).done({ place: 7 });
  trail.begin('leave', { by: 'user' }).noAnswer('cut'); // nobody knows what that one has changed
  assert.deepEqual(await agent.turn([{ look: 'rows', input: 2 }]), [{ ended: 'done', say: 2, changes: {} }]);
});
