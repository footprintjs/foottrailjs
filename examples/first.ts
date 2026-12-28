import { createActions, createTrail } from 'foottrailjs';

const trail = createTrail();
const list = createActions(trail);

// Name what can be done once: for the button, for the agent, and for the record.
const open = list.add('open', {
  does: 'Opens an order',
  run: (order: string) => ({ order }), // your own function, as it is
  tells: (answer) => ({ changes: answer }), // what has changed, by name
});

open.press('A-17'); // a person clicks

const agent = list.agent();
console.log(agent.look().state); // the agent sees what the person has done
await agent.ask('open', 'B-20'); // and does something itself

for (const { id, by, changed } of trail.steps()) console.log(id, by.kind, changed);
