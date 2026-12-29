import { createActions, createTrail, type Call, type Confirm } from 'foottrailjs';
import { system, tools } from './words.ts';

const trail = createTrail();
const list = createActions(trail);
const orders = ['A-17', 'B-20'];
const takes = { type: 'object', properties: { order: { type: 'string' } }, required: ['order'] };
list.add('open-order', {
  does: 'Opens an order',
  takes,
  reads: [],
  writes: ['order'],
  check: ({ input }) => !orders.includes(input?.order) && `Which order? ${orders.join(' or ')}`, // a model can send anything
  run: ({ order }: { order: string }) => ({ order }), // only what you need: this goes into the state
  tells: (changes) => ({ changes }),
});
list.add('send-voucher', {
  does: 'Sends a voucher of 30 euros for the open order',
  takes,
  reads: ['order'],
  writes: ['voucher'],
  needs: ({ state }) => !state.order && 'Open an order first',
  check: ({ state, input }) => input?.order !== state.order && 'Another order is open', // it says which one it means
  confirm: ({ state }) => `Send 30 euros for ${state.order}?`,
  run: (_: { order: string }) => 'V-1',
  tells: (voucher) => ({ changes: { voucher }, say: `Voucher ${voucher} is sent` }),
});

// Stands for a real model: it gets the whole talk each time, and answers with the calls that it wants to make.
type ToolCall = { id: string; name: string; input: any };
const turns: ToolCall[][] = [
  [{ id: 'call-1', name: 'look', input: {} }],
  [
    // It wants two things at once, and sends a name more than it was asked for.
    { id: 'call-2', name: 'ask', input: { action: 'open-order', input: { order: 'B-20', refund: 30 } } },
    { id: 'call-3', name: 'ask', input: { action: 'send-voucher', input: { order: 'B-20' } } },
  ],
  [{ id: 'call-4', name: 'ask', input: { action: 'send-voucher', input: { order: 'B-20' } } }],
];
const model = async (_: { system: string; tools: object[]; talk: object[] }) => turns.shift() ?? [];

const callOf = ({ id, name, input }: ToolCall): Call =>
  name === 'look'
    ? { look: String(input.about ?? '') }
    : { ask: String(input.action), input: input.input, call: String(id) };
// Stands for a person, and says yes to everything! Show the question in your app here, and wait for the click.
const saysYes = async (question: readonly unknown[]) => (console.log(...question), true);
const confirm: Confirm = async (question) => (await saysYes(question)) && 'user';

const agent = list.agent({ kind: 'agent', run: 'run-1' });
const talk: object[] = [{ person: 'Please send a voucher for B-20' }]; // a model gets all of it each time
for (;;) {
  const calls = await model({ system, tools, talk });
  if (!calls.length) break;
  const answers = await agent.turn(calls.map(callOf), confirm);
  const texts = answers.map((answer) => JSON.stringify(answer)); // that leaves out what only the app may use
  talk.push({ calls }, { results: texts.map((text, n) => ({ id: calls[n]!.id, text })) });
  for (const text of texts) console.log(text.slice(0, 80)); // for this page only the beginning
}
for (const { id, by, approved, changed } of trail.steps()) console.log(id, by.call, approved?.kind, changed);
