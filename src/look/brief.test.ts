import assert from 'node:assert/strict';
import { test } from 'node:test';
import { briefText, briefValue } from './brief.ts';

test('a text stays as it is, unless it is too long: then only its beginning is said', () => {
  const fits = 'a'.repeat(300);
  assert.equal(briefText(fits), fits);
  assert.equal(briefText(`${fits}b`), `${'a'.repeat(299)}…`);
});

test('a sign that is made of two halves is not cut in the middle', () => {
  assert.equal(briefText('😀'.repeat(300)), '😀'.repeat(300));
  assert.equal(briefText('😀'.repeat(301)), `${'😀'.repeat(299)}…`);
});

test('half of a value would be a wrong one, so something else is said in its place', () => {
  const fits = { text: 'a'.repeat(989) };
  assert.equal(JSON.stringify(fits).length, 1000);
  assert.equal(briefValue(fits, 'Too long'), fits);
  assert.equal(briefValue({ text: `${fits.text}b` }, 'Too long'), 'Too long');
});

test('what JSON leaves out stays as it is, and so does nothing', () => {
  for (const value of [undefined, null, () => {}]) assert.equal(briefValue(value, 'Too long'), value);
});

test('what JSON cannot write any more would cost the whole answer, so something else is said in its place', () => {
  const holdsItself: { part?: object } = {};
  holdsItself.part = holdsItself;
  for (const value of [holdsItself, { most: 7n }]) assert.equal(briefValue(value, 'Look for it'), 'Look for it');
});
