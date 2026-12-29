import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newCore } from '../testing/index.ts';
import { tellable, thrown } from './say.ts';

test('others hear a copy of what the app says, without what is hidden', () => {
  const said = { sum: 5, card: '4111' };
  const { core } = newCore({ redact: ['card'] });
  const heard = tellable(core, said) as typeof said;
  assert.equal(heard.sum, 5);
  assert.ok(!JSON.stringify(heard).includes('4111'));
  assert.equal(said.card, '4111');
});

test('what is no plain data, nobody hears, and the app is told', () => {
  const faults: unknown[] = [];
  const { core } = newCore({ onFault: (fault) => faults.push(fault) });
  assert.equal(tellable(core, { sum: 5n }), undefined);
  assert.equal(faults.length, 1);
});

test('of an error only its kind goes on, as soon as anything is hidden', () => {
  const error = new RangeError('card 4111 has no money');
  assert.equal(thrown(newCore().core, error), error);
  assert.equal(thrown(newCore({ redact: ['card'] }).core, error), 'RangeError');
});
