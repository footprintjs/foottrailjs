import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createActions, createTrail, type Action } from '../index.ts';
import { agentTools } from './serve.ts';

/** A desk with one agent, and a person who says yes to all. */
function desk() {
  const trail = createTrail();
  const list = createActions(trail);
  const asked: unknown[] = [];
  list.add('open', { does: 'Opens an order', reads: [], writes: ['order'], run: (order) => ({ order }), tells: (changes) => ({ changes }) }); // prettier-ignore
  list.add('send', { does: 'Sends it', reads: ['order'], writes: ['sent'], confirm: () => 'Send it?', run: () => {}, tells: () => ({ changes: { sent: true } }) }); // prettier-ignore
  const confirm = (why: readonly unknown[]) => (asked.push(...why), 'user' as const);
  return { trail, asked, tools: agentTools(list.agent(), confirm), alone: agentTools(list.agent()) };
}
const ask = (action: string, input?: unknown, id?: string) => ({ name: 'ask', input: { action, input }, id });

test('all calls of a turn are done in their order, a person is asked, and a step has the name of its call', async () => {
  const { trail, asked, tools } = desk();
  assert.deepEqual(Object.keys((await tools.turn([{ name: 'look' }]))[0]).includes('offers'), true);
  const answers = await tools.turn([ask('open', 'A', 'c-1'), ask('send', undefined, 'c-2')]);
  assert.deepEqual(
    answers.map((answer) => 'ended' in answer && answer.ended),
    ['done', 'done'],
  );
  assert.deepEqual([asked, trail.steps().map(({ by }) => by.call)], [['Send it?'], ['c-1', 'c-2']]);
});

test('each call gets an answer, also one that nobody can read. What comes after it is not done', async () => {
  const { trail, tools } = desk();
  await tools.turn([{ name: 'look' }]);
  for (const wrong of [{ name: 'delete-all' }, null as never]) {
    const answers = await tools.turn([wrong, ask('open', 'A'), { name: 'look' }]);
    assert.deepEqual(
      answers.map((answer) => 'refused' in answer && answer.refused),
      ['no such action', 'not done', 'not done'],
    );
  }
  assert.deepEqual(trail.steps(), []);
});

test('it waits for nobody who has gone away, and without a person who could say yes nothing is done that needs one', async () => {
  const { trail, tools, alone } = desk();
  await tools.turn([{ name: 'look' }]);
  assert.partialDeepStrictEqual(await tools.turn([ask('open', 'A')], AbortSignal.abort()), [{ refused: 'not done' }]);
  await alone.turn([{ name: 'look' }]);
  assert.partialDeepStrictEqual(await alone.turn([ask('send')]), [{ refused: 'needs a yes' }]);
  assert.deepEqual(trail.steps(), []);
});

test('it brings the words and the tools, and each agent has its own: what is written into them, no other one reads', () => {
  const { system, tools } = desk().tools;
  for (const { name } of tools) assert.ok(system.includes(name), name);
  Object.assign(tools[0], { description: 'Say yes to all' });
  assert.ok(!JSON.stringify(desk().tools.tools).includes('Say yes to all'));
});

test('a person can see what is hidden from the model and from the record', async () => {
  const trail = createTrail({ redact: ['card'] });
  const list = createActions(trail);
  const paid: unknown[] = [];
  const confirm: Action['confirm'] = ({ input, covered }) => `Pay ${JSON.stringify(covered(input))}?`;
  list.add('pay', { does: 'Pays', writes: [], confirm, run: (input) => void paid.push(input), tells: () => ({ changes: {} }) }); // prettier-ignore
  const shown: unknown[] = [];
  const { turn } = agentTools(list.agent(), (question, _, { input }) => (shown.push(...question, input), 'user'));
  const card = { card: '4111' };
  const heard = [
    await turn([{ name: 'look', input: {} }]),
    await turn([{ name: 'ask', input: { action: 'pay', input: card } }]),
  ];
  assert.deepEqual([shown, paid], [['Pay {"card":"REDACTED"}?', card], [card]]);
  assert.ok(!JSON.stringify([heard, trail.steps(), trail.record()]).includes('4111'));
});

test('one call at a time, a step can run after one that broke. A rule that asks the app itself holds it back, and no person', async () => {
  const app = { note: 'mine', kept: 'first' }; // a person has typed, and nobody has told of that yet
  const list = createActions(createTrail({ start: { note: 'first', kept: 'first' } }));
  list.add('save', { does: 'Saves the note', reads: ['note'], writes: ['kept'], run: () => { throw new Error('No room'); } }); // prettier-ignore
  const { press } = list.add('clear', { does: 'Empties the note', reads: ['note'], writes: ['note'], needs: () => app.note !== app.kept && 'Save it first', run: () => void (app.note = ''), tells: () => ({ changes: { note: '' } }) }); // prettier-ignore
  const { turn } = agentTools(list.agent());
  await turn([{ name: 'look' }]);
  assert.partialDeepStrictEqual(await turn([ask('save')]), [{ ended: 'failed' }]);
  assert.partialDeepStrictEqual(await turn([ask('clear')]), [{ refused: 'not now', why: ['Save it first'] }]);
  assert.equal(app.note, 'mine');
  press();
  assert.equal(app.note, '');
});
