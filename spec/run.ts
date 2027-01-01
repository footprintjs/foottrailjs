/**
 * Runs the cases. A version in another language needs `cases.json` and files like this one and `app.ts`, nothing else.
 *
 * Usage: node spec/run.ts
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { flattenCausalDAG, keysReadFromMap, sliceForKey, stateAt } from 'foottrace';
import reader from 'foottrace/package.json' with { type: 'json' };
import { createTrail, openTrail, type SavedTrail, type Step, type Trail } from '../src/index.ts';
import { createApp, type Move } from './app.ts';

/** One case: moves, and what has to be true afterwards. What each word means is in `README.md`. */
interface Case {
  case: string;
  start: Record<string, unknown>;
  redact?: string[];
  /** No trail can begin like this, so nothing happens in it. */
  refused?: true;
  do: Move[];
  then: Then;
}
interface Then {
  steps: [id: string, by: string, ended: string][];
  entries?: string[];
  says?: Record<string, Record<string, unknown>>;
  states?: Record<string, unknown>;
  statesV5?: Record<string, unknown>;
  behind?: Record<string, string[]>;
  nowhere?: string[];
  refusals?: [action: string, by: string, refused: string, ...why: unknown[]][];
}

// Pick the expectation from the installed package even when an older-reader job replaces the locked version.
assert.match(reader.version, /^[2345]\./);
console.log('Checking saved trails with foottrace', reader.version);

/** A clock that stands still: the time of day can hold the digits of a secret. */
const now = () => 7;

/** Does the moves, and gives back the trail as it stands then: a file may have been saved and opened on the way. */
async function walk({ start, redact, do: moves }: Case): Promise<{ trail: Trail; refusals: unknown[] }> {
  let trail: Trail = createTrail({ start, redact, now, onFault: () => {} });
  const app = createApp();
  app.standOn(trail);
  const begun = new Map<string, Step>();
  const step = (id: string) => begun.get(id)!;
  const keep = (made: Step) => void begun.set(made.id, made);

  for (const move of moves) {
    if (await app.doMove(move)) continue;
    const each = (keys: string[] = [], value?: unknown) => Object.fromEntries(keys.map((key) => [key, value]));
    const isMore = move.takesAway || move.unreadable;
    const changes = isMore ? { ...move.changes, ...each(move.takesAway), ...each(move.unreadable, () => {}) } : move.changes; // prettier-ignore
    if (move.begin) {
      const begin = () => trail.begin(move.begin, move as never);
      if (move.refused) assert.throws(begin);
      else keep(begin());
    } else if (move.done) step(move.done).done(changes);
    else if (move.failed) step(move.failed).failed(new Error(move.why), changes);
    else if (move.noAnswer) step(move.noAnswer).noAnswer(move.why, changes);
    else if (move.landed) step(move.landed).landed(changes);
    else if (move.takes) {
      const { state } = step(move.from);
      assert.equal(move.takes in state, !move.findsNothing);
      assert.deepEqual(state[move.takes], move.finds);
    } else if (move.saveAndOpen) {
      const file = JSON.parse(JSON.stringify(trail.save()));
      const options = { redact: move.redact, now, onFault: () => {} };
      const open = () => openTrail({ ...file, ...move.changed } as SavedTrail, options);
      if (move.refused) assert.throws(open);
      else app.standOn((trail = open()));
    } else throw new Error(`What is ${JSON.stringify(move)}?`);
  }
  await new Promise((soon) => setTimeout(soon));
  return { trail, refusals: app.refusals };
}

/** Everything is asked of foottrace and not of the trail, but for the rows. */
function check({ trail, refusals }: Awaited<ReturnType<typeof walk>>, then: Then) {
  const rows = trail.steps();
  assert.deepEqual(
    rows.map(({ id, by, ended }) => [id, by.kind, ended]),
    then.steps,
  );
  const { commitLog, reads } = trail.record();
  const entries = commitLog.map(({ runtimeStageId }) => runtimeStageId);
  if (then.entries) assert.deepEqual(entries, then.entries);
  if (then.refusals) assert.deepEqual(refusals, then.refusals);
  for (const [id, says] of Object.entries(then.says ?? {})) {
    const row = rows.find((each) => each.id === id) as unknown as Record<string, unknown>;
    for (const [what, value] of Object.entries(says)) assert.deepEqual(row[what] ?? null, value, `${id} ${what}`);
  }
  const states = then.states ?? {};
  if (then.statesV5) assert.deepEqual(Object.keys(then.statesV5).sort(), Object.keys(states).sort());
  const expected = reader.version.startsWith('5.') && then.statesV5 ? then.statesV5 : states;
  for (const [id, state] of Object.entries(expected)) {
    const record = trail.record(id);
    assert.deepEqual(structuredClone(stateAt(record, record.commitLog.length - 1).state), state, id);
    assert.deepEqual(trail.state(id), state, id);
  }
  for (const [key, ids] of Object.entries(then.behind ?? {})) {
    const { root } = sliceForKey(commitLog, key, keysReadFromMap(reads));
    const way = flattenCausalDAG(root!).map(({ runtimeStageId }) => runtimeStageId);
    assert.deepEqual(way, ids, `behind ${key}`);
  }
  for (const secret of then.nowhere ?? [])
    assert.ok(!JSON.stringify([trail.save(), trail.steps(), commitLog]).includes(secret), secret);
}

const read = (file: string) => readFileSync(new URL(file, import.meta.url), 'utf8');
/** The words on each part of the page: for a case, for a move of a step, for one in an app, and for what is true then. */
const [ofCase, ofStep, ofApp, ofThen] = read('README.md')
  .split('\n## ')
  .map((part) => [...part.matchAll(/`[^`\n]+`/g)].flatMap(([each]) => each.match(/\w+/g) ?? []));
/** A word that the page does not know would mean nothing, and nobody would see that it is not true. */
function isWritten({ do: moves = [], then = {} as Then, ...rest }: Case) {
  const stands = (what: object, words: string[]) =>
    Object.keys(what).forEach((word) => assert.ok(words.includes(word), `What is ${word}?`));
  stands(rest, ofCase);
  stands(then, ofThen);
  moves.forEach((move) => stands(move, [...ofCase, ...ofStep, ...ofApp]));
}

const cases: Case[] = JSON.parse(process.argv[2] ? readFileSync(process.argv[2], 'utf8') : read('cases.json'));
let wrong = 0;
for (const each of cases) {
  try {
    isWritten(each);
    if (each.refused) assert.throws(() => createTrail(each));
    else check(await walk(each), each.then);
    console.log('good ', each.case);
  } catch (error) {
    wrong++;
    console.log('WRONG', each.case, '\n', (error as Error).message);
  }
}
console.log(`${cases.length} cases, ${wrong} wrong`);
process.exitCode = wrong ? 1 : 0;
