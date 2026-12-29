# FootTrail

Your app goes on as it is. FootTrail stands beside it and does two things:

- **It knows what can be done.** You name each thing once, and the button, the agent and the record all use that.
- **It writes down what happened.** Each thing that a person or an agent does leaves an entry in a [foottrace](https://github.com/footprintjs/foottrace) record. So you can ask of any value why it is there.

It is for an app where a person or an agent picks the next step. Where your code picks it, there is a plan, and [footprintjs](https://github.com/footprintjs/footPrint) writes the same kind of record.

> **Status: 0.3, experimental.** Its names and answers can still change with each 0.x version. It has been tried with made-up people and agents. One real model has worked with it [in one small app](docs/decisions.md#short-looks-since-28-december-2026): that was version 0.1, with a small program around it.

```sh
npm install foottrailjs foottrace
```

foottrace is what reads the record. Both are for browsers and for Node, from 22 on, and FootTrail comes as ES modules only. From 22.18 on, Node runs the TypeScript below as it is. So in a new, empty folder, run `npm init -y && npm pkg set type=module` first.

## The smallest one

```ts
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
```

It prints:

```text
{ order: 'A-17' }
open#0 user [ 'order' ]
open#1 agent [ 'order' ]
```

## An agent at work

`look()` is **what it has to know**, in few words: `offers`, what can be done now. `notNow`, the names of the rest, and why. `happened`, each step since it looked last. And the `state`.

`ask()` is **its tool**. It has to look first, and can do only what a look has told it in full. Three rules can stand in its way. Each answers with a sentence, or with `false` when all is well:

|           | Says                            | The agent hears |
| --------- | ------------------------------- | --------------- |
| `needs`   | What has to come first          | `not now`       |
| `check`   | What is wrong with this input   | `does not fit`  |
| `confirm` | What a person has to say yes to | `needs a yes`   |

```ts
import { formatSlice, keysReadFromMap, sliceForKey } from 'foottrace';
import { createActions, createTrail } from 'foottrailjs';

const refunds = new Map(Object.entries({ 'A-17': 0, 'B-20': 30 }));
const isFine = (euros: unknown) => typeof euros === 'number' && euros > 0 && euros <= 50;
const trail = createTrail();
const list = createActions(trail);

const open = list.add('open-order', {
  does: 'Opens an order',
  reads: [], // the names in the state that it uses
  writes: ['order', 'refund'], // and those that it means to change
  run: ({ order }: { order: string }) => ({ order, refund: refunds.get(order) }),
  tells: (answer) => ({ changes: answer }),
});
list.add('send-voucher', {
  does: 'Sends a voucher for the open order',
  reads: ['order'],
  writes: ['voucher'],
  needs: ({ state }) => !state.refund && 'This order has no refund',
  check: ({ input }) => !isFine(input?.euros) && 'More than 0 and at most 50 euros',
  confirm: ({ state, input }) => `Send ${input.euros} euros for ${state.order}?`,
  run: async ({ euros }: { euros: number }) => ({ euros, number: 'V-1' }),
  tells: (voucher) => ({ changes: { voucher }, say: `Voucher ${voucher.number} is sent` }),
});
const agent = list.agent();

open.press({ order: 'A-17' });
agent.look();
console.log(await agent.ask('send-voucher', { euros: 30 }));

open.press({ order: 'B-20' });
agent.look();
const answer = await agent.ask('send-voucher', { euros: 30 });
if (answer.yes) {
  console.log(answer.why); // show this to a person, with a button
  console.log(await answer.yes()); // they have clicked on it
}

// Why is the voucher there? foottrace finds the way back.
const { commitLog, reads } = trail.record();
console.log(formatSlice(sliceForKey(commitLog, 'voucher', keysReadFromMap(reads))));
```

It prints:

```text
{ refused: 'not now', why: [ 'This order has no refund' ] }
[ 'Send 30 euros for B-20?' ]
{
  ended: 'done',
  step: 'send-voucher#2',
  say: 'Voucher V-1 is sent',
  changes: { voucher: { euros: 30, number: 'V-1' } }
}
SLICE for 'voucher' — reads via: map
send-voucher (send-voucher#2) [wrote: voucher]
  open-order (open-order#1) ← via refund [wrote: order, refund]
```

The yes counts once, and only for what was asked. If the person opens another order before they click on it, no voucher is sent: `yes()` says `gone on`, and the agent has to look again.

FootTrail calls no model. Your app does. `foottrailjs/tools` brings two tools and the words for a model, which stay the same for every app, and [the guide](docs/guide.md#a-model) shows the loop. `turn` does all that a model wants at once, one after the other. It stops when one did not work, or when things are not as the model has seen them.

## What it promises

1. **A person is never stopped.** `press` runs your function in the same moment, and its answer or its error comes back. What stood in the way is noted beside the step.
2. **An agent is refused before anything runs**, and it hears why. That goes too when it has not seen how things are now: something that the action uses has changed since it looked, or another action stands under the same name.
3. **The record claims no more than it was told.** What nobody said is marked as not known.
4. **Nothing that stands there is changed.** A step can say another end later, and the last one counts.
5. **What is hidden is hidden by name**, wherever it stands: `createTrail({ redact: ['card'] })`. Only your own texts go out as you wrote them, such as `does` and `takes`.

There is no timer in it. A step ends when somebody says so.

## The parts

|                                   |                                                                                                                                              |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `list.add(name, action)`          | Names a thing that can be done. Gives back `{ press, remove }`                                                                               |
| `list.agent()`                    | An agent at work: `{ look, ask, turn }`                                                                                                      |
| `agentTools(agent, confirm)`      | From `foottrailjs/tools`: the agent ready for a model, `{ system, tools, turn }`. The same [over MCP and in the page](docs/guide.md#a-model) |
| `list.offers('user')`             | What a person can do now, so that a button can be grey                                                                                       |
| `list.listen(look)`, `list.begin` | For another library, with buttons of its own                                                                                                 |
| `trail.steps()`                   | One row for each step: who, what, how it ended, what it has changed and looked at                                                            |
| `trail.state(entry)`              | How things stood after an entry, or now                                                                                                      |
| `trail.record(entry)`             | For foottrace: time travel, the way back, slices                                                                                             |
| `trail.save()`, `openTrail(file)` | Everything as plain data, and back                                                                                                           |
| `trail.subscribe(listener)`       | Hears of each step, and of each refusal, but for `not done`, the no of a person, and a call that nobody can read                             |

## More

- [The guide](docs/guide.md): each part, recipes, and what it cannot do.
- [The design](docs/design.md): the folders, and what happens when somebody presses or asks.
- [The decisions](docs/decisions.md): what was left out, and what its readers found.
- [The cases](spec/README.md): what a trail has to do, as plain data, for a version in another language.

MIT licence.
