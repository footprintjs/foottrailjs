/** The whole small server of the guide, with real clients of MCP, and with some who must stay outside. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer, request, type OutgoingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';
import { networkInterfaces } from 'node:os';
import { test } from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

async function freePort() {
  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  await new Promise((closed) => server.close(closed));
  return port;
}

test('the guide shows this very server', () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
  assert.ok(read('../docs/guide.md').includes(`\`\`\`ts\n${read('serve.ts')}\`\`\``), 'the guide has another one');
});

test('it lets in the clients of this computer, each with a memory of its own, and nobody else', async (t) => {
  const port = await freePort();
  const file = new URL('serve.ts', import.meta.url).pathname;
  const server = spawn(process.execPath, ['--no-warnings', file], { env: { ...process.env, PORT: String(port) } });
  t.after(() => server.kill());
  const [said] = await once(server.stdout, 'data');
  assert.equal(String(said), `An agent can connect to http://localhost:${port}/mcp\n`);

  const come = async () => {
    const client = new Client({ name: 'outside', version: '1.0.0' });
    const line = new StreamableHTTPClientTransport(new URL(`http://localhost:${port}/mcp`));
    await client.connect(line);
    t.after(() => client.close());
    const ask = async (name: string, input = {}) => {
      const { content } = await client.callTool({ name, arguments: input });
      return JSON.parse((content as { text: string }[])[0].text);
    };
    return { ask, leave: () => line.terminateSession(), session: line.sessionId };
  };
  const [first, second] = [await come(), await come()];
  await first.ask('look');
  assert.equal((await first.ask('ask', { action: 'open-order', input: { order: 'A-17' } })).ended, 'done');
  assert.equal(
    (await second.ask('ask', { action: 'open-order', input: { order: 'B-20' } })).refused,
    'gone on',
    'this one has not looked yet',
  );
  assert.equal((await second.ask('look')).state.order, 'A-17');
  assert.equal((await second.ask('ask', { action: 'open-order', input: { order: 20 } })).refused, 'does not fit');

  const status = (host: string, headers: OutgoingHttpHeaders = {}, body = '{}') =>
    new Promise((done) => {
      const accept = 'application/json, text/event-stream';
      const all = { accept, 'content-type': 'application/json', host: `localhost:${port}`, ...headers };
      const asked = request({ host, port, method: 'POST', headers: all }, ({ statusCode }) => done(statusCode));
      asked.on('error', ({ code }: NodeJS.ErrnoException) => done(code)).end(body);
    });
  assert.equal(
    await status('127.0.0.1', { host: `localhost.evil.example:${port}` }),
    403,
    'a web page that has a name for this computer',
  );
  assert.equal(await status('127.0.0.1', { origin: 'https://evil.example' }), 403, 'a web page says who it is');
  assert.equal(
    await status('127.0.0.1', { 'content-type': 'text/plain' }),
    415,
    'all that a web page may send unasked',
  );
  assert.equal(await status('127.0.0.1', {}, JSON.stringify({ long: 'x'.repeat(200_000) })), 413);
  const inNetwork = Object.values(networkInterfaces()).flat().find((at) => at?.family === 'IPv4' && !at.internal); // prettier-ignore
  if (inNetwork) assert.equal(await status(inNetwork.address), 'ECONNREFUSED');
  await first.leave();
  assert.equal(await status('127.0.0.1', { 'mcp-session-id': first.session }), 404);
  assert.equal((await second.ask('look')).state.order, 'A-17', 'the other one stays');
});
