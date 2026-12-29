import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Action, Question } from '../actions/index.ts';
import type { TrailOptions } from '../steps/index.ts';
import { action, breaks, newCore } from '../testing/index.ts';
import { judge } from './judge.ts';

const by = { kind: 'agent', saidBy: 'app' } as const;
const ALL = ['needs', 'check', 'confirm'] as const;
function judged(given: Partial<Action>, options: TrailOptions = {}, rules: readonly (typeof ALL)[number][] = ALL) {
  const own = newCore(options);
  const asks = (input: unknown = 'Ann') => judge(own.core, { name: 'send', action: action(given), by, input }, rules);
  return { ...own, asks, ...asks() };
}

test('each rule is asked with what there is to know, and what it looks at is noted', () => {
  const asked: object[] = [];
  const rule = ({ state, covered, ...rest }: Question) => (
    asked.push(rest),
    covered(state.order) === 'B' && 'Not this one'
  );
  const confirm: Action['confirm'] = ({ state }) => [state.sum < 5 && !state.locked && 'Sure?'];
  const needs = rule as Action['needs'];
  const { no, looked } = judged({ needs, check: rule, confirm }, { start: { order: 'A', sum: 3 } });
  assert.deepEqual([no, looked], [{ refused: 'needs a yes', why: ['Sure?'] }, ['order', 'sum', 'locked']]);
  assert.deepEqual(asked, [{ by }, { by, input: 'Ann' }]); // what has to be so first does not depend on the input
});

test('only those are asked that are wanted', () => {
  assert.equal(judged({ check: breaks(), confirm: breaks() }, {}, ['needs']).no, undefined);
});

test('a rule cannot change the state', () => {
  const { no, core, faults } = judged({ check: ({ state }) => state.list.push(2) }, { start: { list: [1] } });
  assert.deepEqual([no!.why, core.memory.state(), faults.length], [['The rule `check` broke.'], { list: [1] }, 1]);
});

test('without a function it cannot be done now', () => {
  const { no } = judged({ run: undefined, needs: breaks() });
  assert.deepEqual(no, { refused: 'not now', why: ['The app has nothing to run for it now.'] });
});

test('when something may be missing before it, nobody can tell, and no rule is asked', () => {
  const { core, asks } = judged({ needs: breaks() });
  core.listen(breaks());
  core.before();
  assert.deepEqual(asks().no, { refused: 'cannot tell', why: ['Nobody could read what happened meanwhile.'] });
});

test('nor when a rule needs a value that nobody can say: nothing is not less than 50', () => {
  const tooLittle: Action['check'] = ({ state }) => state.limit < 50 && 'Too little';
  assert.equal(judged({ check: tooLittle }, { start: { limit: 10 } }).no!.refused, 'does not fit');
  const looks: Action['check'][] = [
    tooLittle,
    ({ state }) => Object.hasOwn(state, 'limit') && 'There is a limit',
    ({ state }) => Object.keys(state).length > 1 && 'There is a limit',
    ({ state }) => ({ ...state }).limit < 50 && 'Too little',
  ];
  for (const limit of [new Map([['euros', 10]]), 'REDACTED', { euros: 'REDACTED' }]) {
    const no = (check: Action['check']) => {
      const { core, asks } = judged({ check }, { start: { order: 'A' } });
      core.begin('limit', { by }).done({ limit });
      return asks().no;
    };
    for (const look of looks)
      assert.deepEqual(no(look), { refused: 'cannot tell', why: ['Nobody can say what limit is now.'] }, String(look));
    assert.equal(no(({ state }) => !state.order && 'None'), undefined); // prettier-ignore
  }
});

test('what is hidden is hidden in a reason too, but not because of how the reason itself is called', () => {
  const { no } = judged({ check: () => [{ card: '4111', is: 'too old' }] }, { redact: ['card', 'why'] });
  assert.deepEqual(no!.why, [{ card: 'REDACTED', is: 'too old' }]);
});

test('a sentence can hold an input, without what is hidden in it', () => {
  const confirm: Action['confirm'] = ({ input, covered }) => `Pay with ${JSON.stringify(covered(input))}?`;
  const { asks } = judged({ confirm }, { redact: ['card'] });
  const { no, to } = asks({ card: '4111', euros: 5 });
  assert.deepEqual(no!.why, ['Pay with {"card":"REDACTED","euros":5}?']);
  assert.notEqual(asks({ card: '4222', euros: 5 }).to, to, 'it is another question all the same');
});

test('it is plain data without what is hidden, so no bare text is told when anything is. What `noted` leaves out is told', () => {
  const toldOf = (input: unknown, options: TrailOptions = {}) => {
    let told: unknown;
    const check: Action['check'] = ({ covered }) => ((told = covered(input)), false);
    judge(newCore(options).core, { name: 'send', action: action({ check, noted: () => 'nothing' }), by }, ['check']);
    return told;
  };
  class Order {
    card = '4111';
  }
  const order = { card: '4111' };
  const hidden = { card: 'REDACTED' };
  const given = [order, { toJSON: () => order }, '4111', new Order(), null, undefined];
  assert.deepEqual(given.map((each) => toldOf(each)), [order, order, '4111', 'REDACTED', null, undefined]); // prettier-ignore
  const inCard = given.map((each) => toldOf(each, { redact: ['card'] }));
  assert.deepEqual(inCard, [hidden, hidden, 'REDACTED', 'REDACTED', null, undefined]);
  assert.equal(toldOf(order, { redact: ['input'] }), 'REDACTED');
});

test('a question holds all that it is about, also what is hidden, and another one is another', () => {
  const confirm: Action['confirm'] = ({ input }) => [{ is: 'Pay?', card: input.card }];
  const { asks, no } = judged({ confirm }, { redact: ['card'] });
  assert.deepEqual(no!.why, [{ is: 'Pay?' }]);
  const { no: told, to } = asks({ card: '4111' });
  assert.deepEqual(told!.why, [{ is: 'Pay?', card: 'REDACTED' }]);
  assert.equal(asks({ card: '4111' }).to, to);
  assert.notEqual(asks({ card: '4222' }).to, to);
  assert.equal(judged({ check: () => 'Too much' }).to, undefined, 'only a question has a text');
});
