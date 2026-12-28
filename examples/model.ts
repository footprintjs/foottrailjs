import { createActions, createTrail } from 'foottrailjs';

// Stands for a real model: it gets a text and tools, and answers with the calls that it wants to make.
// This one sends a name more than it was asked for.
const model = async (text: string, tools: { name: string }[]) =>
  text.includes('B-20') ? [] : [{ id: 'call-1', name: tools[0]!.name, input: { order: 'B-20', refund: 30 } }];

const trail = createTrail();
const list = createActions(trail);
list.add('open', {
  does: 'Opens an order',
  takes: { type: 'object', properties: { order: { type: 'string' } } },
  run: ({ order }: { order: string }) => ({ order }), // only what you need: this goes into the state
  tells: (changes) => ({ changes }),
});

const agent = list.agent({ kind: 'agent', run: 'run-1' });
const memory: object[] = []; // a model remembers nothing, so it gets all of it each time
for (;;) {
  const { offers, happened, state } = agent.look(); // once, before the model thinks
  memory.push(...happened); // the next look does not say it again
  const tools = offers.map(({ action, does, takes }) => ({ name: action, description: does, input_schema: takes }));
  const calls = await model(JSON.stringify({ offers, state, memory }), tools);
  if (!calls.length) break;
  for (const { id, name, input } of calls) {
    const answer = await agent.ask(name, input, id);
    memory.push(answer);
    if (answer.ended !== 'done') break; // the next call was meant for what this one should have done
  }
}
console.log(memory.length, memory[0]); // its answer, and then its step in the next look
console.log(trail.steps()[0]!.by);
console.log(trail.state()); // the name more is not in it
