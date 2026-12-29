import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answersTo, textOf, type Yes } from './yes.ts';

const heard = { refused: 'gone on', why: [] } as const;
/** A question, and what it was asked again with. */
function question() {
  const again: Yes[] = [];
  const since = {} as Yes['since'];
  const goOn = async (given: Yes) => (again.push(given), heard);
  const nos: string[] = [];
  const { yes, no } = answersTo({ to: 'Sure?', since }, goOn, (who) => nos.push(who.kind));
  return { yes, no, again, nos, since };
}

test('whoever says yes says it to this question, and the agent hears what came of it', async () => {
  const { yes, again, since } = question();
  assert.equal(await yes(), heard);
  assert.deepEqual(again, [{ to: 'Sure?', since, who: { kind: 'user', saidBy: 'app' } }]);
  const { yes: other, again: others } = question();
  await other({ kind: 'user', id: 'Ann' });
  assert.equal(others[0].who.id, 'Ann');
});

test('it counts once: whoever clicks twice hears the same', () => {
  const { yes, again } = question();
  assert.equal(yes(), yes());
  assert.equal(again.length, 1);
});

test('a no counts once too, and after it a yes does nothing. After a yes, a no comes too late', async () => {
  const { yes, no, again, nos } = question();
  (no(), no());
  assert.deepEqual(await yes(), { refused: 'needs a yes', why: ['A person has said no'] });
  assert.deepEqual([again, nos], [[], ['user']]);
  const other = question();
  void other.yes();
  other.no();
  assert.deepEqual([other.again.length, other.nos], [1, []]);
});

test('in the middle of its own yes nothing else counts: such as a window that closes, which means no elsewhere', async () => {
  const said: unknown[] = [];
  const goOn = async () => (said.push('begins', no(), yes()), heard);
  const { yes, no } = answersTo({ to: 'Sure?', since: {} as Yes['since'] }, goOn, () => said.push('declined'));
  const first = yes();
  assert.deepEqual(said, ['begins', undefined, first]);
  assert.equal(await first, heard);
});

test('an agent cannot say it, nor the event of a click, and the question stays open', () => {
  const { yes, no, again } = question();
  for (const wrong of ['agent', { kind: 'agent' }, { type: 'click' }])
    for (const decide of [yes, no]) assert.throws(() => decide(wrong as never), TypeError);
  assert.equal(again.length, 0);
  void yes('user');
  assert.equal(again.length, 1);
});

test('the text is another one when the question or the input is', () => {
  const text = textOf(['Sure?'], { to: 'Ann', lines: [1] });
  assert.equal(textOf(['Sure?'], { to: 'Ann', lines: [1] }), text);
  for (const other of [textOf(['Sure?'], { to: 'Bob', lines: [1] }), textOf(['Sure?'], { to: 'Ann', lines: [2] })])
    assert.notEqual(other, text);
  assert.notEqual(textOf(['Really?'], { to: 'Ann', lines: [1] }), text);
  assert.notEqual(textOf(['Sure?'], 'Ann'), textOf(['Sure?'], 'Bob'));
});
