import assert from 'node:assert/strict';
import { test } from 'node:test';
import { putInPage, type PageTools } from './page.ts';
import { TOOLS } from './tools.ts';

type Shown = Parameters<PageTools['registerTool']>[0];
/** Stands for the browser: a tool is there until its signal ends. `breaksAt` refuses that one. */
function browser(breaksAt?: string) {
  const there = new Map<string, Shown>();
  const kept: Shown[] = []; // a browser may keep an old tool
  const registerTool: PageTools['registerTool'] = async (tool, { signal }) => {
    if (tool.name === breaksAt) throw new Error('The browser says no');
    kept.push(tool);
    there.set(tool.name, tool);
    signal.addEventListener('abort', () => there.delete(tool.name));
  };
  return { there, kept, page: { registerTool } };
}
const calls: unknown[][] = [];
const served = {
  system: '',
  tools: TOOLS,
  turn: async (...given: unknown[]) => (calls.push(given), [{ refused: 'x', why: [], yes() {} }]),
};

test('both tools are there, and a call goes to the agent. What only the app may use stays here', async () => {
  const { there, page } = browser();
  await putInPage(served, page);
  assert.deepEqual([...there.keys()], ['look', 'ask']);
  assert.deepEqual(await there.get('ask')!.execute({ action: 'open' }), { refused: 'x', why: [] });
  assert.deepEqual(
    calls.splice(0).map(([asked]) => asked),
    [[{ name: 'ask', input: { action: 'open' } }]],
  );
});

test('after the stop both are gone, and one that the browser has kept does nothing', async () => {
  const { there, kept, page } = browser();
  const { stop } = await putInPage(served, page);
  await kept[1].execute({ action: 'send' });
  const [[, until]] = calls.splice(0) as [[unknown, AbortSignal]];
  assert.equal(until.aborted, false);
  (stop(), stop());
  assert.deepEqual([there.size, until.aborted], [0, true], 'what is still open hears of it');
  await assert.rejects(kept[1].execute({ action: 'open' }), { name: 'AbortError' });
  assert.deepEqual(calls, []);
});

test('when nobody waits for a call any more, only that one hears of it, and the tools stay', async () => {
  const { there, page } = browser();
  const { stop } = await putInPage(served, page);
  const caller = new AbortController();
  await there.get('ask')!.execute({ action: 'send' }, { signal: caller.signal });
  await there.get('ask')!.execute({ action: 'open' }, {});
  const [first, second] = calls.splice(0).map(([, until]) => until as AbortSignal);
  caller.abort();
  assert.deepEqual([first.aborted, second.aborted, there.size], [true, false, 2]);
  stop();
  assert.equal(second.aborted, true);
});

test('both or none: when the browser refuses one, the other goes away', async () => {
  const { there, page } = browser('ask');
  await assert.rejects(putInPage(served, page), /The browser says no/);
  assert.equal(there.size, 0);
});

test('the page can end it from outside, before and after', async () => {
  const { there, page } = browser();
  await assert.rejects(putInPage(served, page, AbortSignal.abort()), { name: 'AbortError' });
  const screen = new AbortController();
  await putInPage(served, page, screen.signal);
  assert.equal(there.size, 2);
  screen.abort();
  assert.equal(there.size, 0);
});

test('the browser hears that the words of others can stand in an answer, and what only looks', async () => {
  const { there, page } = browser();
  await putInPage(served, page);
  assert.deepEqual(
    [...there.values()].map(({ annotations }) => annotations),
    [
      { readOnlyHint: true, untrustedContentHint: true },
      { readOnlyHint: false, untrustedContentHint: true },
    ],
  );
});

test('nobody can change the tools of others through what the browser gets', async () => {
  const { there, page } = browser();
  await putInPage(served, page);
  (there.get('ask')!.inputSchema as unknown as { required: string[] }).required.push('more');
  assert.deepEqual(TOOLS[1].inputSchema.required, ['action']);
});

test('the tools of another library go into the page too, and answer as they like', async () => {
  class Rides {
    readonly system = '';
    readonly tools = [{ ...TOOLS[0], name: 'count' }];
    readonly #rows = 3;
    async turn() {
      return [{ rows: this.#rows }];
    }
  }
  const { there, page } = browser();
  await putInPage(new Rides(), page);
  assert.deepEqual(await there.get('count')!.execute({}), { rows: 3 });
});
