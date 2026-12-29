/** The app that the cases stand on. One job: do what a move says with its list of actions. */
import assert from 'node:assert/strict';
import { createActions, type Action, type Actions, type Agent, type Answer, type Heard } from '../src/index.ts';
import type { Refusal, Step, Trail } from '../src/index.ts';

/** One line of a case. What each word means is in `README.md`. */
export type Move = Record<string, any>;

const soon = () => new Promise((resolve) => setTimeout(resolve));
const each = (times: number, act: (n: number) => unknown) => {
  for (let n = 1; n <= times; n++) act(n);
};

/** What a function answers stands in the move that starts it. */
export function createApp() {
  const added = new Map<string, { name: string; action: Action; press: Function; remove(): void }>();
  const atWork = new Map<string, { answer(tells: object): void; heard?: Promise<Heard> }>();
  const agents = new Map<string, Agent>();
  const happened: Move[] = [];
  /** Steps of another library, by the name that the case gives them. */
  const others = new Map<string, Step>();
  const refusals: unknown[] = [];
  let list: Actions;
  let now: Move;
  let isKnown = true;
  /** The last thing that was at work, and the last question for a person. */
  let last: string;
  let yes: NonNullable<Refusal['yes']>;

  const run = (_: unknown, step: Step) => {
    const isThis = ({ ask }: Move) => ask === step.id.split('#')[0];
    const { lands, takesAway, throws, waits, tells = {} } = now.calls?.find(isThis) ?? now;
    if (lands) step.landed(lands);
    if (takesAway) step.landed(Object.fromEntries(takesAway.map((name: string) => [name, undefined])));
    if (throws) throw new Error(throws);
    if (!waits) return tells;
    return new Promise((answer) => atWork.set((last = step.id), { answer }));
  };
  const add = (as: string, name: string, action: Action) => added.set(as, { name, action, ...list.add(name, action) });

  /** Each `by` is one agent. After opening a file it is a new one. */
  function agentOf(by: any): Agent {
    const name = JSON.stringify(by);
    if (!agents.has(name)) agents.set(name, list.agent(by));
    return agents.get(name)!;
  }
  /** All that an agent hears. What only the app can use is taken out. */
  function plain(answer: Answer) {
    const { yes: question, no, ...all } = answer as Refusal;
    if (question) yes = question;
    return all;
  }
  async function hear(heard: Promise<Heard>, { waits, hears }: Move) {
    if (waits) return void (atWork.get(last)!.heard = heard);
    assert.deepEqual(plain(await heard), hears);
  }

  /** What was done without the list. */
  function look() {
    if (!isKnown) throw new Error('Nobody knows.');
    while (happened.length) {
      const { happens, later, as, changes, failed, noAnswer, ...options } = happened.shift()!;
      const step = later ? others.get(later)! : list.begin(happens, options as { by: 'user' });
      if (as) others.set(as, step);
      if (failed) step.failed(failed, changes);
      else if (noAnswer) step.noAnswer(noAnswer, changes);
      else step.done(changes);
    }
  }

  const does: Record<string, (move: Move) => unknown> = {
    add({ times, ...move }) {
      if (times) return each(times, (n) => does.add({ ...move, add: `${move.add}-${n}` }));
      const { add: name, as = name, does: words, takes, reads, writes, anyTime, needs, limit, question } = move;
      if (move.refused) return assert.throws(() => list.add(name, { does: words }));
      const rules: Pick<Action, 'needs' | 'check' | 'confirm'> = {
        ...(needs && {
          needs: ({ state }) => Object.entries(needs).map(([key, why]) => state[key] === undefined && why),
        }),
        ...(limit && { check: ({ state, input }) => (input as number) > state[limit] && 'too much' }),
        ...(question && { confirm: () => question }),
      };
      const uses = { does: words, takes, reads, writes, anyTime };
      add(as, name, { ...uses, ...rules, tells: (told) => told, ...(!move.nothingToRun && { run }) });
    },
    remove: ({ remove: as }) => added.get(as)!.remove(),
    press({ press: as, input, by, throws, refused, times = 1 }) {
      const act = () => added.get(as)!.press(input, by);
      return throws || refused ? assert.throws(act) : each(times, act);
    },
    look({ look: by, for: words, finds, state, sees, leavesOut }) {
      const seen = agentOf(by).look(words);
      const { happened, more = 0, earlier = 0 } = seen;
      const steps = happened.map(({ action, by, ended }) => [action, by, ended]);
      if (finds) assert.deepEqual(steps, finds);
      if (state) assert.deepEqual(seen.state, state);
      if (sees) assert.deepEqual(seen, sees);
      if (leavesOut) assert.deepEqual({ more, earlier }, leavesOut);
    },
    async ask(move) {
      const heard = agentOf(move.by).ask(move.ask, move.input, move.call);
      if (move.atOnce) await does.ask((now = move.atOnce)); // it does not wait for the answer
      await hear(heard, move);
    },
    async turn({ turn: by, calls, person, hears }) {
      const answers = await agentOf(by).turn(calls, person === undefined ? undefined : () => person);
      assert.deepEqual(answers.map(plain), hears);
    },
    yes: (move) => hear(yes(move.yes), move),
    async answers({ answers: step, tells = {}, hears }) {
      const { answer, heard } = atWork.get(step)!;
      answer(tells);
      await soon();
      if (heard) await hear(heard, { hears });
    },
    offers({ offers: by, hears }) {
      const words = list.offers(by).map(({ action, refused, why }) => [action, refused ?? 'fits', ...(why ?? [])]);
      assert.deepEqual(words, hears);
    },
    happens: (move) => void happened.push(move),
    later: (move) => void happened.push(move),
    nobodyKnows: () => void (isKnown = false),
    knowsAgain: () => void (isKnown = true),
  };

  return {
    refusals,
    /** The same actions, on a trail that was just begun or opened. */
    standOn(trail: Trail) {
      list = createActions(trail);
      agents.clear();
      list.listen(look);
      trail.subscribe((event) => {
        if (event.type === 'refused') refusals.push([event.action, event.by.kind, event.refused, ...event.why]);
      });
      for (const [as, { name, action }] of [...added]) add(as, name, action);
    },
    /** Whether the move was one of the list. */
    async doMove(move: Move) {
      const word = Object.keys(does).find((each) => each in move);
      if (word) await does[(now = move) && word](move);
      return word !== undefined;
    },
  };
}
