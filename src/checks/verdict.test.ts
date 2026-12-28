import assert from 'node:assert/strict';
import { test } from 'node:test';
import { verdictOf, type Rule } from './verdict.ts';

const ALL = ['needs', 'check', 'confirm'] as const;
const never = (fault: unknown) => assert.fail(String(fault));

/** What comes out when the rules answer so, and which of them were asked. */
function verdict(answers: Partial<Record<Rule, unknown>>, rules: readonly Rule[] = ALL) {
  const asked: Rule[] = [];
  const found = verdictOf(rules, (rule) => (asked.push(rule), answers[rule] ?? false), never);
  return { ...found, asked };
}

test('when no rule says anything, nothing stands in the way', () => {
  assert.deepEqual(verdict({}), { asked: [...ALL] });
});

test('each rule has its own word, and those after it are not asked', () => {
  assert.deepEqual(verdict({ needs: 'Open one', check: 'Too much' }), {
    refused: 'not now',
    why: ['Open one'],
    asked: ['needs'],
  });
  assert.equal(verdict({ check: 'Too much', confirm: 'Sure?' }).refused, 'does not fit');
  assert.equal(verdict({ confirm: 'Sure?' }).refused, 'needs a yes');
});

test('only those that were wanted are asked', () => {
  assert.deepEqual(verdict({ confirm: 'Sure?' }, ['needs']), { asked: ['needs'] });
});

test('one that breaks, or does not answer, lets nobody pass', () => {
  const breaks = () => {
    throw 'no';
  };
  for (const ask of [breaks, () => undefined, () => Promise.resolve(false)]) {
    const faults: unknown[] = [];
    const found = verdictOf(['check'], ask, (fault) => faults.push(fault));
    assert.deepEqual(found, { refused: 'cannot tell', why: ['The rule `check` broke.'] });
    assert.equal(faults.length, 1);
  }
});
