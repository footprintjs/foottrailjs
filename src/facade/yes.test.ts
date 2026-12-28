import assert from 'node:assert/strict';
import { test } from 'node:test';
import { textOf, yesTo, type Yes } from './yes.ts';

const heard = { refused: 'gone on', why: [] } as const;
/** A question, and what it was asked again with. */
function question() {
  const again: Yes[] = [];
  const since = {} as Yes['since'];
  const yes = yesTo({ to: 'Sure?', since }, async (given) => (again.push(given), heard));
  return { yes, again, since };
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

test('an agent cannot say it, nor the event of a click, and the question stays open', () => {
  const { yes, again } = question();
  for (const wrong of ['agent', { kind: 'agent' }, { type: 'click' }])
    assert.throws(() => yes(wrong as never), TypeError);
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

test('an input that is no plain data has no text, as nobody would notice that it is another one now', () => {
  class Order {
    sum = 5;
  }
  for (const input of [new Map(), { to: 'Ann', picture: new Map() }, new Order(), () => {}])
    assert.throws(() => textOf(['Sure?'], input), TypeError);
  assert.equal(textOf(['Sure?'], undefined), textOf(['Sure?'], undefined));
});
