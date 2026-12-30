import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { ResultSchema } from '@modelcontextprotocol/sdk/types.js';
import { soon } from '../testing/index.ts';
import { mcpServer } from './mcp.ts';
import { TOOLS } from './tools.ts';
import type { ServedTools, ToolCall } from './types.ts';

/** A real client of MCP, on the other side of the line. */
async function clientOf(served: ServedTools) {
  const server = mcpServer(served, { name: 'desk', version: '1.0.0' });
  const client = new Client({ name: 'outside', version: '1.0.0' });
  const [here, there] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(here), client.connect(there)]);
  return client;
}
const own = (turn: ServedTools['turn']) => clientOf({ system: 'How to work', tools: TOOLS, turn });

test('a client from outside gets how to work, and the two tools', async () => {
  const client = await own(async () => [{}]);
  assert.equal(client.getInstructions(), 'How to work');
  const { tools } = await client.listTools();
  assert.deepEqual(
    tools.map(({ name, inputSchema }) => ({ name, inputSchema })),
    TOOLS.map(({ name, inputSchema }) => ({ name, inputSchema })),
  );
  await client.close();
});

test('its call goes on with a name of its own, and it gets the answer as text, without what only the app may use', async () => {
  const calls: unknown[][] = [];
  const client = await own(async (...given) => (calls.push(given), [{ refused: 'ask', why: ['Send it?'], yes() {} }]));
  const result = await client.callTool({ name: 'ask', arguments: { action: 'send' } });
  assert.deepEqual(result.content, [{ type: 'text', text: '{"refused":"ask","why":["Send it?"]}' }]);
  await client.callTool({ name: 'ask', arguments: { action: 'send' } });
  const [[[first]], [[second]]] = calls as [[ToolCall[]], [ToolCall[]]];
  const ids = [first.id, second.id];
  assert.ok(ids.every((id) => /^mcp-\d+$/.test(String(id))) && ids[0] !== ids[1], String(ids));
  assert.deepEqual([first.name, first.input], ['ask', { action: 'send' }]);
  await client.close();
});

test('when the client gives up, the one who works on its call hears that nobody waits any more', async () => {
  let until!: AbortSignal;
  const client = await own((_, given) => ((until = given!), new Promise(() => {})));
  const stop = new AbortController();
  const asked = client.callTool({ name: 'ask', arguments: { action: 'send' } }, undefined, { signal: stop.signal });
  await soon();
  assert.equal(until.aborted, false);
  stop.abort();
  await assert.rejects(asked);
  await soon();
  assert.equal(until.aborted, true);
  await client.close();
});

/** Another library: its tools are its own, and so is what it answers. */
class Rides implements ServedTools {
  readonly system = 'How to read the rides';
  readonly #tool = { description: '', inputSchema: { type: 'object' }, annotations: { readOnlyHint: true } } as const;
  readonly #shape = { type: 'object', properties: { rows: { type: 'number' } }, required: ['rows'] } as const;
  readonly tools = [
    { ...this.#tool, name: 'count', outputSchema: this.#shape, table: 'only this library needs to know it' },
    { ...this.#tool, name: 'title' },
  ];
  readonly #answers: Record<string, object> = { count: { rows: 3, show() {} }, title: { title: 'Rides' } };
  async turn([{ name }]: readonly ToolCall[]) {
    return [this.#answers[name] ?? { broke: this.system }];
  }
  isError(answer: object) {
    return this.#answers.count !== answer && this.#answers.title !== answer;
  }
}

test('a client hears no more of a tool than it has to know, whatever its library keeps there', async () => {
  const client = await clientOf(new Rides());
  // `listTools` would drop what it does not know, and so hide what has come.
  const { tools } = (await client.request({ method: 'tools/list' }, ResultSchema)) as unknown as { tools: object[] };
  assert.deepEqual(Object.keys(tools[0]), ['name', 'description', 'inputSchema', 'outputSchema', 'annotations']);
  await client.close();
});

test('it serves the tools of another library too: what has a shape comes as data as well, and a broken call as an error', async () => {
  const client = await clientOf(new Rides());
  await client.listTools(); // now this client holds each answer against its shape
  const [count, title, gone] = ['count', 'title', 'gone'].map((name) => client.callTool({ name }));
  const text = (text: string) => [{ type: 'text', text }];
  assert.deepEqual(await count, { content: text('{"rows":3}'), structuredContent: { rows: 3 } });
  assert.deepEqual(await title, { content: text('{"title":"Rides"}') });
  assert.deepEqual(await gone, { content: text('{"broke":"How to read the rides"}'), isError: true });
  await client.close();
});
