/** A door of its own: the two tools as an MCP server. One job: hand the calls on. */
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import type { AgentTools } from './types.ts';

/**
 * One server is for one agent, and so for one client: an agent remembers what it has read. You connect it to a transport
 * yourself. An answer waits until the action has ended. There is no other limit than the one of the client: when that one
 * cancels, or waits no longer, an open question goes away, and the next look says what was done all the same. One that only
 * goes away need not say so. So close the server when you know of it.
 */
export function mcpServer({ system, tools, turn }: AgentTools, about: { name: string; version: string }): Server {
  const server = new Server(about, { capabilities: { tools: {} }, instructions: system });
  server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: [...tools] }));
  server.setRequestHandler(CallToolRequestSchema, async ({ params }, { requestId, signal }) => {
    const [answer] = await turn([{ name: params.name, input: params.arguments, id: `mcp-${requestId}` }], signal);
    return { content: [{ type: 'text', text: JSON.stringify(answer) }] };
  });
  return server;
}
