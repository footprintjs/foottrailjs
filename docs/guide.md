# The guide

[The first page](../README.md) has two examples. This one has the rest.

## Naming an action

| Part       | What it is                                                                                                                                                    |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `does`     | What it does, in a short sentence. It stands in each step                                                                                                     |
| `run`      | Your own function: `(input, step) => answer`. Without it, the action is known and cannot be done now: a `press` throws                                        |
| `tells`    | How it went, read from the answer. See below                                                                                                                  |
| `reads`    | The names in the state that it uses: `customer`, and no place inside it such as `customer.name`. Without it, the record says that they are not known          |
| `writes`   | The names that it means to change. With `reads`, it says what can stop an agent                                                                               |
| `needs`    | A rule: what has to come first                                                                                                                                |
| `check`    | A rule: what is wrong with this input                                                                                                                         |
| `confirm`  | A rule: what a person has to say yes to before an agent does it                                                                                               |
| `declined` | A person has said no: `(input, who)`. Let go here what `confirm` has kept for the yes. When [nobody says either](#a-turn), it hears nothing                   |
| `anyTime`  | `true`: it is right whatever has happened since the agent looked                                                                                              |
| `takes`    | The shape of the input, for your model, as JSON Schema. What JSON cannot write is refused. Only `misfitsOf` [looks into it](#a-model), when your `check` asks |
| `looks`    | In the place of `run`, for what [only looks something up](#an-agent-at-work): `(input) => answer`                                                             |
| `noted`    | `(input) => what of it may be written down`. Without it: all of it. It must not change the input                                                              |

In a plain object, a part with another name is refused, so a wrong letter in a rule does not go unnoticed. The name of an action holds no `#`, `/` or `~`.

**Put an action in once**, when its page or window opens, and take it out with `remove` when it closes. The newest one with a name speaks, and when it goes, the one before it speaks again. Each button keeps its own function. An agent gets only the very actions that it has seen in a look. So for one that came later, also for one that was put in again, it has to look again.

**A rule only looks.** It gets `{ state, by, input, covered }`, and answers at once: with a sentence, with a list of them, or with `false` when nothing stands in the way.

```ts
needs: ({ state }) => !state.order && 'Choose an order first',
check: ({ input }) => [typeof input?.euros !== 'number' && 'How much, as a number?', !(input?.euros > 0 && input.euros <= 50) && 'More than 0 and at most 50 euros'],
```

- **Only `false`, or an empty list, says that all is well.** Any other answer lets no agent through, such as `undefined` when the `return` was forgotten, and `onFault` hears of it. A name that nobody has told yet is `undefined` too, so write `!!state.locked && 'It is locked'`.
- **The state is a copy, as plain data.** A date is a text in it, so `new Date() > state.until` is never true. Write `new Date() > new Date(state.until)`. And compare names, as an object in it is never the one in your app.
- **A model can send anything**, so let `check` look at the shape of the input first. And take over only the names that you need: what you tell as `changes` goes into the state, and your rules look there.
- **What an agent sends comes as a copy, as plain data.** Your rules and your function all get this one, so what a person has said yes to is what runs. An object with a `toJSON` comes as what that gives. A press hands over the very input.
- **In a sentence nothing can be hidden any more**, as the names are gone. So write `covered(input)` into it, and not `input`. That is the input as plain data, without [what you hide](#what-must-not-be-told). Give it the whole input, or a part with its name: `covered({ card: input.card })`. **A part alone has lost its name**, so an object goes out as it is. What `noted` leaves out stands in it all the same.
- It must not press, ask, wait, or ask for the offers.

`needs` is asked for each offer too, so it gets no input. What a rule looks at in `state` counts as read, so the way back shows why something was allowed.

For a person, `needs` and `check` are asked too. What the first of them says is noted beside the step, as `against`, and the function runs all the same. `confirm` is not asked: the click is the yes.

## How it went

`tells` looks at the answer of your function, and says at once:

| Word       | What it means                                                                                                                                                                                                                      |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `changes`  | What has changed, by name. `{}` says: nothing. A name with `undefined` is taken away. Without `changes`, nobody said                                                                                                               |
| `failed`   | It broke: an error, or a text of your own                                                                                                                                                                                          |
| `noAnswer` | Nobody knows how it ended                                                                                                                                                                                                          |
| `refused`  | Your app itself said no, and nothing happened. No step is written. With something in `changes` it did happen, and is written as `failed`. For something slow say `failed` with `changes: {}`, as an agent may have seen it at work |
| `say`      | What an agent may hear of the answer. It also hears `changes` with their values, and as its `why` your words in `failed`, `noAnswer` or `refused`, or the text of an error                                                         |

An empty `failed`, `noAnswer` or `refused` (`null`, `false`, `0`, `''`) says nothing, as many answers have an `error` that is empty. An empty list is a word, so write `refused: problems.length > 0 && problems`. And `failed: res.statusText` is a trap: over HTTP/2 that text is always empty. Write `` failed: !res.ok && `Status ${res.status}` ``.

**What you name has changed**, also when the value is the same again: a second mail is one more mail. (The way back of a value leads to whoever gave it first.) If your app hands over its whole state, tell only what differs, and also what is gone:

```ts
const names = Object.keys({ ...before, ...next }).filter((name) => next[name] !== before[name]);
return { changes: Object.fromEntries(names.map((name) => [name, next[name]])) };
```

Your function gets a `step`: its `id`, `by`, `approved`, the `state` as it was when it began, and `landed(changes)` for what has changed before it is through.

**The last end counts.** A payment that is taken back an hour later is `step.failed('The bank took it back', { paid: false })`, on the same step. Say what is no longer so, and what an earlier word has left out, as the row counts as complete then. Each word leaves an entry of its own, and none is ever changed. `landed` after the end adds changes, and leaves the end as it was. After opening a file nobody has the old steps any more. So begin a new one, and name the old one: `about: { step: 'pay#3' }`.

## An agent at work

`list.agent()` makes one. It remembers how far it has looked, and which actions it was told of. So make one for each run, and let it look first: one that has never looked was told of nothing. `list.agent({ kind: 'agent', run: 'run-1' })` gives the run a name, which stands in each of its steps then.

**What it sees.** `look()` gives plain data:

| Part       | What it holds                                                                                                                                                                      |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `offers`   | What can be done now, with what each one `does` and `takes`                                                                                                                        |
| `notNow`   | The names of the rest, once for each reason: `{ why: ['This order has no refund'], actions: ['send-voucher'] }`                                                                    |
| `happened` | Each step that began or said something since the last look, its own too: its name (`step`), what was done, by whom, with which input, how it ended, and which names it has changed |
| `state`    | How things are now, all of it                                                                                                                                                      |

The next look does not say again what has happened, so keep what your model has to remember. A step that says something more stands there again, under the same name, unless it was done by then and 20 others came after it. What a step `say`s stands in its answer, and in no look.

**It stays short in a large app.** It holds at most 40 offers, the names of 40 others, and the last 20 steps. `more` and `earlier` say how many it has left out. What can be done only now, or not any more, stands before the rest, so an agent sees what has just opened.

- **Only steps that were done are left out.** One that is still at work, that failed or that brought no answer always stays, as it may have been done all the same. So does one that a person has said yes to, as only your app has heard how that went. When one that is left out was `incomplete`, the look does not say so. So let each step name its `changes`. (A first look has all of these since the trail began. After hundreds of them it is long.)
- **What is long is cut.** What an action does, and why a step broke, ends with `…` after 300 letters. Of a `takes` or an input with more than 1,000 it says only that it is too long. The end can hold a warning. So an agent cannot do an action of which something was cut, before it has looked for it by its name. In a turn that look comes by itself, and costs your model one more call. Once is enough, until a look speaks of another action under this name, or a [turn](#a-turn) is stopped. So keep both short.
- **The rest goes out whole each time:** the state, what your rules say, and the names of all that a step has changed. So let a rule say it in one sentence, and keep out of the state what no agent needs.

**It can search.** `look('refund voucher')` begins with the actions that have at least one of these words, in their name or in what they do. The best come first: a word counts more, the fewer actions have it. Of those that fit as well, the ones that can be done now come first. It tells at most 10 of them, also such as cannot be done now, and those say why. `found` says how many it tells, and `0` that nothing has any of these words. When more of them fit, `more` counts the rest. `look('send-voucher')`, with the very name, begins with this one, and tells all of it, however long it is. A very name counts as one word, so behind it come those that have all of it in their own name, or in what they do. Behind what it has found stands only what is new or has changed since its last look. `look()` without words tells everything again.

**It can look something up.** An action with `looks` in the place of `run` changes nothing. It only gives an answer, such as the lines of an order:

```ts
list.add('order-lines', {
  does: 'Reads the lines of an order',
  takes,
  reads: [],
  looks: ({ order }: { order: string }) => linesOf(order),
});
```

Nobody has to say yes to it, and it leaves no step. An agent asks for it like for any other, and in a turn a look with its name and its input does the same: `{ look: 'order-lines', input: { order: 'B-20' } }`. So take it for what is too long for the state, as that goes out whole with each look. When it breaks, `onFault` hears of it too, as no step says so.

**Each look counts as read by your model.** For your own page or log, take `trail.state()` and `trail.steps()`.

**What it does.** `ask` runs your function in the same moment, and gives a promise that never rejects. (The name of a call, its third part, has to be a text, or it throws.) When it was done: `{ ended, step, changes, say, why }`, with one text as its `why`. When nothing was done: `{ refused, why, say, yes }`, with a list.

| `refused`        | `why`                                                                                                                                                                                                                                                                            |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `no such action` | Nothing has this name                                                                                                                                                                                                                                                            |
| `gone on`        | Always the same: look for this action first, by its name. What it uses has changed since the agent looked, or is being changed. Or the agent has not seen all of it: it could not be done just then, was left out or cut, another one has or had the name, or a turn was stopped |
| `not now`        | What `needs` has said, or there is nothing to run for it now                                                                                                                                                                                                                     |
| `does not fit`   | What `check` has said                                                                                                                                                                                                                                                            |
| `needs a yes`    | The question for a person                                                                                                                                                                                                                                                        |
| `cannot tell`    | A rule broke, or nobody can say what it has to know. Mostly the agent can do nothing about that                                                                                                                                                                                  |
| `by the app`     | What your own function has said                                                                                                                                                                                                                                                  |
| `not done`       | Only in a turn: the answer before this one has to be read first                                                                                                                                                                                                                  |

**`changes`** is all that its step has changed, by name, with the values as they are when it ends: `{ order: 'B-20' }`. A `null` says that the name is gone, or that nobody can say its value. And `'not known'` says that nobody has told all of it. When it did not work, only `{}` makes it safe to ask again. So say it when you know that nothing was done, outside of your app too: `{ failed: 'No line', changes: {} }`. When a mail may have gone out all the same, leave `changes` away.

**When has it gone on?** Name both `reads` and `writes`. Then an agent is stopped only by changes to these names, and to those that the rules have looked at. Without both, any change stops it. What is still at work counts by its `writes`.

Of an action in `notNow`, an agent knows only the name. It can ask for it, and hears what stands in the way. Once nothing does, it has to look before it can do it, unless an earlier look has told it all of this very action.

An agent knows what it has seen in its last look, and the `changes` in the answers to what it has asked since. Nothing else. So of two calls at once, the second hears `gone on` when it uses what the first one changes. And after a step of its own that says `'not known'`, it has to look again. So let `tells` name the `changes` each time, and say `{}` when it was done and there are none. Once it has looked, it knows what is at work, and goes on. If it should wait all the same, [write a rule](#recipes).

**Let the input say what it is for**, such as `{ order, euros }`, and let `check` compare: `input?.order !== state.order && 'Another order is open'`. When things have gone on, an agent is stopped until it has looked again. In a turn that look comes by itself. But nobody can tell whether your model has read it. When it only asks for the same again, it gets it, for the order that is open now.

**The yes** is a function, for your app alone. In a turn you need not touch it. Otherwise call it when the person clicks, and never because a model says so. It counts once, for this very action, the same question and the same input, and only while nothing has changed that the action uses. With `anyTime` nobody looks at that last point. But a yes never counts for another question. So let the question name what it is about, such as `` `Delete ${state.order}?` `` or `` `Send it to the ${rows} people in the list?` ``: when that is another one meanwhile, nothing is done, and the agent hears why. When it asks once more, the person gets the new question. An agent can read the question too, so name nothing there that you hide: `` `Pay with ${JSON.stringify(covered(input))}?` ``. `yes({ kind: 'user', id: 'ann' })` says who it was.

`no()` stands beside it, for a person who has said no. Then no `yes` counts any more, and the `declined` of the action hears of it.

Only your app hears what `yes()` answers. So hand it on, as no look speaks of a yes that came too late. What was done is news to the agent: it has to look before it asks for something that uses that.

If your app writes down that click too, let it say that nothing has changed: `done({})`. An action for the click itself needs `reads: []` and `writes: []`, and tells `changes: {}`. **Agents are offered this action too.** So let a rule stop them: `needs: ({ by }) => by.kind === 'agent' && 'Only a person can say yes'`.

## A turn

A model often wants several things at once, and it has planned all of them before it could read the first answer. So hand them to `turn`:

```ts
const confirm: Confirm = async (question) => (await showQuestion(question)) && 'user';
const answers = await agent.turn(
  [
    { ask: 'open-order', input: { order: 'B-20' }, call: 'call-2' }, // the name that your model gave to its call
    { ask: 'send-voucher', input: { order: 'B-20', euros: 30 }, call: 'call-3' },
  ],
  confirm,
);
```

It does one after the other, and gives an answer for each. It goes on only when one is `done`, and things are as the agent knows them. The rest is `not done`: when the model still wants it after it has read the answers, it asks again. A look is a call too: `{ look: 'refund' }`. It has to be read, so what comes after it is `not done`. Only after one that looks something up it goes on.

- **What an answer `say`s does not stop it.** So a model that has to read something before it can decide, such as a price, has to ask for that alone.
- **`now` is a new look.** It comes with the answer when the agent would have to look before it goes on: after `gone on` and `no such action`, when other things can be done than it knows of, or when something that these use has changed and it has not heard how. It tells only what is new or has changed: what can be done only now, what cannot any more, for which other reason, and what is not there any more. All the rest is as the agent has read it. So keep the earlier looks in the talk with your model. What its own step has changed stands in `changes`. So a model seldom has to look by itself. (A name that only a `check` or a `confirm` looks at brings no new look. The next call for that action is `gone on`, and then it comes.)
- **`confirm` asks a person**, and the turn waits as long as that takes. Its third input is the call: `(question, until, { input }) => …`. In the question your app has covered what it hides, and nobody should say yes to something that they cannot see. So show them the input too, and nobody else. It is the very one that would run. It gives back who has said yes, such as `'user'` or `{ kind: 'user', id: 'ann' }`, `false` for a no, and nothing when nobody has answered. When it breaks, the agent hears that nobody could ask, and `onFault` hears why. Without a `confirm` you get the question with its `yes` and `no`, as from `ask`. Take that when nobody should wait: tell your model that a person is being asked, and give it another turn after the click. Its next look says what was done. Of a no, and of a yes that came too late, no look speaks. So say that to your model yourself, as it would ask for the same again.
- **When nobody waits any more**, let a signal end: `turn(calls, confirm, until)`. Then nothing more is begun, and what is at work goes on. Your `confirm` gets the signal as its second input, and has to take the question away then. A yes does not count any more. But a no does, however late it comes: `declined` hears of it. When nobody says either, it hears nothing. So if your app has kept something for the yes, let `confirm` give back `false` when the signal ends.
- **Give your model none of the answers of such a turn.** To the agent, nobody has read them. When your model needs one for each call, say in your own words that it was stopped and has to look again. The agent has read no more than before that turn, and has to look before it goes on. That look says what was done all the same. And of each action a look has to tell it once more, before it can do that one: your model may have read of another one under the same name meanwhile.
- **After a yes the rest is mostly not done.** A person may have taken a long time, so what came of it counts as news, and a new look comes with it.
- **One turn at a time.** While one is at work, each call of another is `not done`. And do not call `look` beside it: that counts as read at once, also for what your model had planned before.
- **A call is taken when its turn comes.** So `turn` also takes an `async function*`, which can make an input late, such as one that has to be looked up first. When that breaks, it is the last answer: `no such action`. What your model had wanted after that was not done and has no answer, so say that to it yourself.
- **Each call gets an answer**, also one that nobody can read, such as `null`, or one whose `call` is a number: that is `no such action`, and no `now` comes with it. `onFault` hears why.

## A model

`foottrailjs/tools` makes an agent ready for any model. It brings two tools that stay the same for every app, `look` and `ask`, and what to say to a model about them:

```ts
import { createActions, createTrail } from 'foottrailjs';
import { misfitsOf } from 'foottrailjs/takes';
import { agentTools, type Tool, type ToolCall } from 'foottrailjs/tools';

const trail = createTrail();
const list = createActions(trail);
const takes = { type: 'object', properties: { order: { enum: ['A-17', 'B-20'] } }, required: ['order'] };
list.add('open-order', {
  does: 'Opens an order',
  takes,
  reads: [],
  writes: ['order'],
  check: ({ input }) => misfitsOf(takes, input), // a model can send anything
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
const turns: ToolCall[][] = [
  [{ id: 'call-1', name: 'look', input: {} }],
  [
    // It wants two things at once, and sends a name more than it was asked for.
    { id: 'call-2', name: 'ask', input: { action: 'open-order', input: { order: 'B-20', refund: 30 } } },
    { id: 'call-3', name: 'ask', input: { action: 'send-voucher', input: { order: 'B-20' } } },
  ],
  [{ id: 'call-4', name: 'ask', input: { action: 'send-voucher', input: { order: 'B-20' } } }],
];
const model = async (_: { system: string; tools: readonly Tool[]; talk: object[] }) => turns.shift() ?? [];

// Stands for a person, and says yes to everything! Show the question in your app here, and wait for the click.
const saysYes = async (question: readonly unknown[]) => (console.log(...question), true);

const agent = list.agent({ kind: 'agent', run: 'run-1' });
const { system, tools, turn } = agentTools(agent, async (question) => (await saysYes(question)) && 'user');
const talk: object[] = [{ person: 'Please send a voucher for B-20' }]; // a model gets all of it each time
for (;;) {
  const calls = await model({ system, tools, talk });
  if (!calls.length) break;
  const texts = (await turn(calls)).map((answer) => JSON.stringify(answer)); // that leaves out what only the app may use
  talk.push({ calls }, { results: texts.map((text, n) => ({ id: calls[n]!.id, text })) });
  for (const text of texts) console.log(text.slice(0, 80)); // for this page only the beginning
}
for (const { id, by, approved, changed } of trail.steps()) console.log(id, by.call, approved?.kind, changed);
```

It prints:

```text
{"offers":[{"action":"open-order","does":"Opens an order","takes":{"type":"objec
{"ended":"done","step":"open-order#0","changes":{"order":"B-20"},"now":{"offers"
{"refused":"not done","why":["Read the answer before this one first."]}
Send 30 euros for B-20?
{"ended":"done","step":"send-voucher#1","say":"Voucher V-1 is sent","changes":{"
open-order#0 call-2 undefined [ 'order' ]
send-voucher#1 call-4 user [ 'voucher' ]
```

- **`turn` takes the calls as the model makes them**, each with `name`, `input` and `id`, and gives an answer for each, in the same order. Hand all of them back to the model as text, but none of a turn that was [stopped](#a-turn).
- **Put your own words behind `system`**: what the app is for, and how it talks. Leave its own words as they are, as the tools and the answers go by them.
- **Some models have another name for `inputSchema`**: `tools.map(({ name, description, inputSchema }) => ({ name, description, input_schema: inputSchema }))`.
- **The input of an action is an object** here, such as `{ order }`, and no bare text or number.
- **`misfitsOf(takes, input)`** (`foottrailjs/takes`) says what of an input does not fit its `takes`, for your `check`. It knows types, fixed values, and which parts there have to be or may be. What it does not know, it lets through. What is too large to be looked at as a whole does not fit. No value of the input stands in what it says, as that can be a secret. But it names the parts that nobody takes.

One real model, Claude Haiku 5.5, has worked with these very words, in three small apps of our own. That [is no proof for yours](decisions.md#open). So try them with your model and your app before you rely on them.

For something that takes minutes, let the action only start it, with `changes: { report: 'being made' }`. When it is through, begin a step for that, `list.begin('report-is-made', { by: 'system', reads: [] }).done({ report })`, and give your model another turn.

**One tool for each action** can be made from `offers` too. But that list changes with each look, it holds only 40, and many models take only letters, digits, `_` and `-` in the name of a tool.

### Over MCP

For an agent that is no part of your app:

```ts
import { mcpServer } from 'foottrailjs/mcp';

const server = mcpServer(agentTools(list.agent(), confirm), { name: 'orders', version: '1.0.0' });
await server.connect(transport); // yours: stdio, or HTTP
```

It needs `@modelcontextprotocol/sdk` from 1.32 on, which you install yourself. The older ones have known holes. That package speaks the rules of MCP up to those of 2025-11-25. A client that takes only the newer ones, of 2026-07-28, does not get in. Make one server for each client and keep it, as an agent remembers what it has read. An answer waits until the action has ended, and for a person as long as they take. Without a `confirm`, nobody can say yes here, nor in the page.

**Over HTTP the version alone is not enough**, as whoever reaches the server acts as the agent of your user. This is yours:

- **Which computer may reach it.** Without a sign-in, open the port to the computer of your user alone: `app.listen(3000, '127.0.0.1')`. Without this address, everybody in the same network can get in, and a look at the `Host` (the next point) does not stop them.
- **Which page may reach it.** [A web page that your user has open](https://github.com/advisories/GHSA-w48q-cv73-mx4w) can reach that computer too, under a name of its own. So look at the `Host` of each request, such as with `hostHeaderValidation()` of that package. By the rules of MCP you look at the `Origin` too, where a browser says which page it is: one that you do not know gets a 403. If you use `cors()`, name your own page in it: `cors()` alone lets in each page.
- **Whose token it is.** Where your sign-in service makes tokens for other services too, [check that a token was made for yours](https://github.com/advisories/GHSA-rvq5-wwqv-78pq).
- **How large a request may be.** A single one can [use up the memory of your server](https://github.com/advisories/GHSA-46jr-4wx8-v453), and the transport lets in up to 4 MiB. Set its `maxRequestBodySize` to what your actions need. Where your app reads the request itself, that option does nothing, and the limit there counts. The option `maxToolInputElements` of that notice does not exist for this server.
- **How long a list may be.** When your `check` uses Zod, take 4.6.6 or newer, and give each list a limit, such as `.max(100)`. Only both together stop [one long list](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) from using up the memory.

**A whole small server**, for one computer and without a sign-in. The list lives in the same program: this server cannot reach one that lives in [a web page](#in-the-page).

```ts
/** A whole small server over HTTP, for an agent that is no part of the app. */
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createActions, createTrail } from 'foottrailjs';
import { mcpServer } from 'foottrailjs/mcp';
import { misfitsOf } from 'foottrailjs/takes';
import { agentTools } from 'foottrailjs/tools';

const list = createActions(createTrail());
const takes = { type: 'object', properties: { order: { type: 'string' } }, required: ['order'] };
list.add('open-order', {
  does: 'Opens an order',
  takes,
  reads: [],
  writes: ['order'],
  check: ({ input }) => misfitsOf(takes, input), // an agent can send anything
  run: ({ order }: { order: string }) => ({ order }),
  tells: (changes) => ({ changes }),
});

const port = Number(process.env.PORT ?? 3000);
const names = [`localhost:${port}`, `127.0.0.1:${port}`];
const clients = new Map<string, StreamableHTTPServerTransport>();

/** Each client has an agent of its own and keeps it, as an agent remembers what it has read. */
async function welcome() {
  const client = new StreamableHTTPServerTransport({
    maxRequestBodySize: 100_000,
    sessionIdGenerator: randomUUID,
    onsessioninitialized: (id) => void clients.set(id, client),
    onsessionclosed: (id) => void clients.delete(id),
  });
  await mcpServer(agentTools(list.agent()), { name: 'orders', version: '1.0.0' }).connect(client);
  return client;
}

const server = createServer(async (request, response) => {
  // This is for programs. A web page can reach this computer too, even under a name of its own, so none gets in.
  const { host = '', origin } = request.headers;
  if (origin || !names.includes(host)) return void response.writeHead(403).end();
  const session = request.headers['mcp-session-id'];
  const client = session ? clients.get(String(session)) : await welcome();
  // It is over: by the rules of MCP this client has to begin anew.
  if (!client) return void response.writeHead(404).end();
  await client.handleRequest(request, response);
});
// Without the address, everybody in the same network could get in.
server.listen(port, '127.0.0.1', () => console.log(`An agent can connect to http://localhost:${port}/mcp`));
```

**`createMcpExpressApp()` of that package** refuses a request under a foreign name by itself, as long as you give it no other `host`, and takes 100 kB at most. But it does not look at the `Origin`, and it opens no port: the address in `listen` stays yours.

**The calls of a client come one by one**, and nobody can tell whether the model has read the answer before. So here it matters most that [the input says what it is for](#an-agent-at-work). And a step can run after one that did not work. So let a rule say what has to be true before a step, and let it ask your app itself: `needs: () => note.unsaved() && 'Save it first'`. In `state` it would see only what was told last. A function that waits has to look once more, right before it changes something, but only for an agent (`step.by.kind === 'agent'`). Then let `tells` say `{ failed: 'Save it first', changes: {} }`. Two at the same time need [a rule for that](#recipes) ("Not twice by mistake").

When the client cancels, or waits no longer, the signal that your `confirm` gets ends, and the next look says what was done all the same. **A client that only goes away does not say so over HTTP**: the question stays, and a yes still counts. So call `server.close()` when you know that it has gone: that ends the signal too. The small server above does not know it, and keeps such a client for as long as it runs.

### In the page

For an agent that the browser brings (WebMCP, which is a draft, and few browsers have it):

```ts
import { putInPage, type PageTools } from 'foottrailjs/page';

// Up to Chrome 151 it stands in `navigator`. TypeScript does not know it yet.
const page = (document as unknown as { modelContext: PageTools }).modelContext;
const { stop } = await putInPage(agentTools(list.agent(), confirm), page);
```

`putInPage` speaks the form that ran in Chrome 149 and 159. The draft has a new one since December 2026 (`window.toolManager`), which it does not speak yet.

The page has one agent then, whoever calls. So it is for one assistant at a time: a second one could do what only the first has read. Its calls come one by one too, so what stands [above](#over-mcp) about a step after one that did not work holds here as well. After `stop()` it takes no call any more. When nobody waits for a call any more, its open question goes away, as in a [turn](#a-turn). Chrome says so from 153 on. The browser also hears that an answer can hold the words of others, such as a mail that your app shows: nobody here can tell where.

### The tools of another library

`mcpServer` and `putInPage` only hand on. So they take the tools of another library too, such as one for charts:

```ts
import { misfitsOf } from 'foottrailjs/takes';
import type { ServedTools, ToolCall } from 'foottrailjs/tools';

const rides = new Map(Object.entries({ Oslo: 12, Bergen: 7 }));
const inputSchema = { type: 'object', properties: { city: { type: 'string' } }, required: ['city'] } as const;

/** Your own function: it may wait for a server, and it may break. */
async function count(city: string) {
  if (!rides.has(city)) throw new Error(`no ${city} in the table rides_2026`);
  return { rides: rides.get(city) };
}

async function answer({ name, input }: ToolCall) {
  const why = name === 'rides' ? misfitsOf(inputSchema, input) : ['There is no such tool'];
  if (why.length) return { refused: why };
  try {
    return await count((input as { city: string }).city);
  } catch {
    return { broke: 'The rides cannot be counted now' }; // in words of your own, as a client reads them
  }
}

const charts: ServedTools = {
  system: 'You can count the rides of a city.',
  tools: [
    { name: 'rides', description: 'Counts the rides of a city', inputSchema, annotations: { readOnlyHint: true } },
  ],
  turn: (calls) => Promise.all(calls.map(answer)), // without `Promise.all`, each answer would arrive as `{}`
  isError: (said) => Object.hasOwn(said as object, 'broke'),
};

for (const city of ['Oslo', 5, 'Rome']) console.log(await charts.turn([{ name: 'rides', input: { city } }]));
```

```text
[ { rides: 12 } ]
[ { refused: [ '`input.city` has to be string.' ] } ]
[ { broke: 'The rides cannot be counted now' } ]
```

Serve them with `mcpServer(charts, { name: 'charts', version: '1.0.0' })`, or put them into the page with `putInPage(charts, page)`.

- **Nobody looks at a call before `turn` does**: neither at the name of the tool nor at the input.
- **Of a tool, both doors tell only the parts that the type `Tool` names, each of them whole.** Whatever else your library keeps beside them stays with it.
- **`turn` gives one answer for each call**, which JSON can write, and never rejects: a client would read the words of the error. So catch what breaks, as above, and answer in words of your own.
- **Two calls can come at the same time**, each as a `turn` of its own. And its second input, a signal, can end while your function waits for something: so look at it once more before you change anything.
- **Over MCP**, `isError(answer)` says that a call broke. A tool with an `outputSchema` gives its answer as data too, beside the text. Each answer of it has to fit then, also a no. The door sends one that does not fit all the same, but the official client, once it has read the tools, throws it away, unless `isError` names it.
- **`putInPage` hands on neither `system` nor `isError` nor an `outputSchema`.** So say in the `description` of each tool what an agent has to know.

**What an agent may do and read there is up to that library.** That it has to look first, and that only a person says yes, comes from `agentTools`, and not from the door. And what your trail hides is hidden only in what comes from the trail.

## What happens without the list

Does another library tell of each click in the same moment? Then one line is enough:

```ts
chart.on('click', ({ region }) => list.begin('pick-region', { by: 'user', reads: [] }).done({ region }));
```

If it tells later, or only when somebody asks, an agent could go on before the trail has heard of the click. So let the list ask:

```ts
import { createActions, createTrail } from 'foottrailjs';

// A chart with bars to click on. It knows nothing of FootTrail.
const clicked: string[] = [];
let tell = () => {};
const chart = {
  click: (region: string) => (clicked.push(region), tell()),
  news: () => clicked.splice(0),
  onNews: (hear: () => void) => (tell = hear),
};

// The app joins the two.
const trail = createTrail({ start: { region: 'all' } });
const list = createActions(trail);
const { heard } = list.listen(() => {
  for (const region of chart.news()) list.begin('pick-region', { by: 'user', reads: [] }).done({ region });
});
chart.onNews(heard);

chart.click('North');
for (const { id, by, changed } of trail.steps()) console.log(id, by.kind, changed);
console.log(trail.state());
```

It prints:

```text
pick-region#0 user [ 'region' ]
{ region: 'North' }
```

What you hand to `listen` is called before the trail goes on, so that everything stands in its order. It answers at once: an `async` one counts as broken. Say only what was **not** done through the list, or it stands there twice.

`heard()` calls it now. `trail.steps()`, `trail.state()` and `trail.record()` do not. So let the chart call `heard` when it has news, or call it yourself before you show them. `stop()` calls it a last time and ends it: do that before the chart goes away, and then say what is gone with it, such as `done({ region: undefined })`.

When it breaks, a line `outside` says that nobody could read what happened, and agents are refused until it works again. A second line says that. People go on.

A library that comes later than the app began says in one line what stands there: `list.begin('joined', { by: 'unknown' }).done(state)`. No action may be called `joined` or `outside`.

**A library that hands out actions** need not import FootTrail. They are plain objects, and so is what `tells` gives back.

## What must not be told

`createTrail({ redact: ['card', 'mail'] })` hides each `card` and each `mail`, however deep it stands: in the rows, the record, the events, the file, and what an agent hears. `customer.card` as one name is hidden too. Your own functions and rules see the real values. **Say a value under the name that it belongs to.** In `{ field: 'card', value: '4111' }` the name is only a text, and nothing is hidden. In `{ card: '4111' }` it is.

- A bare text or number as an `input` has no name, so it is not kept when anything is hidden. Use `{ card }`.
- Of an error only its kind is kept then, such as `RangeError`, and of anything else that was thrown just `Error`. **Your own sentences are kept as they are**, so never build one out of a hidden value. A rule can write `covered(input)` into its sentence, and your `confirm` gets the input as it is, for the person. A text that you have caught, or that a server has sent, counts as yours: write `failed: new Error(text)`. What `onFault` hears is not covered either: it gets each error as it was thrown. Without an `onFault`, all of that stands in the console.
- **Give a secret a name of its own at the top of the state.** After opening a file, nobody has the hidden values, nor what they stood in: with `customer: { name, card }` the whole customer is gone. A rule that looks at such a name lets no agent through, until somebody tells the value again.
- That goes for each value that is just the text `REDACTED`, or holds one that is, as foottrace writes it: what another library has hidden, and your own. Anything else counts as a value, such as the `[REDACTED]` of footprintjs, or `REDACTED euros`.
- **A model sees the word `REDACTED` too, and can send it back.** So let `check` refuse an input that holds it, or take over only what may change.
- What you write in `does` and `takes` goes out as it is. So put no value of a person there.
- **Look once at `agent.look().state`**, to see that it is hidden. In plain JavaScript nobody tells you of a wrong letter, such as `redacts`.

## Files

`trail.save()` is plain data, and `openTrail(file)` goes on with it. Your app gets its own things back from `trail.state()`, with the word `REDACTED` where something is hidden, so load that again. The file keeps the names of what is hidden, and none of its values. But it shows whether such a value was another one after a step, or the same again. What was at work when it was saved ends with `no answer`.

To hide more than before, begin a new trail: `createTrail({ start: trail.state(), redact: [...] })`. A file that does not hide what you name in `openTrail(file, { redact })` is refused, as the value may stand there for everybody.

**A trail grows with all that it is told**, and each look takes a little longer. So begin a new one now and then. And give each thing in a long list a name of its own, such as `order A-17`: a list that changes in its middle, or holds something hidden, is written whole each time.

## Recipes

**Go back.** That is an action too, so nothing is lost:

```ts
import { createActions, createTrail } from 'foottrailjs';

let state: Record<string, unknown> = { order: 'A-17' };
const trail = createTrail({ start: state });
const list = createActions(trail);
const app = { set: (changes: object) => (state = { ...state, ...changes }) };

// To go back is an action like any other: its changes lead to how things stood after an older entry.
const goBack = list.add('go-back', {
  does: 'Goes back to how it was',
  reads: [],
  run(entry: string | null) {
    const now: Record<string, unknown> = trail.state();
    const then: Record<string, unknown> = trail.state(entry);
    const isOther = (name: string) => JSON.stringify(now[name]) !== JSON.stringify(then[name]);
    const names = Object.keys({ ...now, ...then }).filter(isOther); // name only what changes
    return Object.fromEntries(names.map((name) => [name, then[name]])); // `undefined` takes a name away
  },
  tells: (changes) => (app.set(changes), { changes }),
});

trail.begin('write', { by: 'user', reads: ['order'] }).done({ note: 'Call Ann' });
goBack.press(null);
console.log(trail.state());
for (const { id, changed } of trail.steps()) console.log(id, changed);
console.log(trail.state('write#0'));
```

It prints:

```text
{ order: 'A-17' }
write#0 [ 'note' ]
go-back#1 [ 'note' ]
{ order: 'A-17', note: 'Call Ann' }
```

**What is hidden does not go back.** It never looks different in `trail.state`. So your app keeps the value that it has now, and nobody hears of that: back at Ann, it would pay with the card of Bob. With `customer: { name, card }` it gets the word `REDACTED` for the card. So load such a value again, or let `run` give back `card: undefined` too, which takes it away.

**A button that cannot be used now.** `list.offers('user')` says `not now` for it, and why. It speaks of the newest action with a name. So when two windows have the same button, each asks its own rule.

**Not twice by mistake.** `trail.steps()` shows what is at work, and a rule can look there:

```ts
const isPaying = () => trail.steps().some(({ action, ended }) => action === 'pay' && ended === 'at work');
list.add('pay', { does: 'Pays', needs: () => isPaying() && 'It is being paid', run: pay });
```

**A rule of your page for all that a library brings.** Hand it an `add` that puts your own rule in front:

```ts
joinChart({
  add: (name: string, action: Action) => {
    // Not `?? false`: a rule that forgot its `return` lets no agent through, and that has to stay so.
    const theirs: Action['needs'] = (asked) => (action.needs ? action.needs(asked) : false);
    const needs: Action['needs'] = (asked) => [theirs(asked), !!asked.state.popUp && 'A pop-up is open'].flat();
    return list.add(name, { ...action, needs });
  },
});
```

(`Action` is a type of FootTrail.) This is for plain objects. Of an object of a class, `{ ...action }` leaves behind the rules that stand in the class. A `confirm` of your own goes in front in the same way, but not where the action has a `looks`: nothing is done there, so nobody can be asked, and `add` refuses it.

**"Do not ask me again."** That is a setting of your app, and its rule reads it:

```ts
confirm: ({ state, by }) => !settings.mayAlways('send-voucher', by.for?.id) && `Send 30 euros for ${state.order}?`,
```

`by.for` is the person for whom the agent works, when you make it with `list.agent({ kind: 'agent', for: { kind: 'user', id: 'ann' } })`. So your app says where such a yes is kept, for whom and how long, and shows how to take it back. The step says who did it, and names nobody in `approved`, as nobody was asked.

**One action that uses another** calls its plain function. A `press` in it would be written as the press of a person.

## TypeScript

The types are for TypeScript from 5.4 on. Give the state a type (`createTrail<Desk>()`), and a wrong name in `reads` and `writes` is an error. Give the input of `run` a type, and the button, the rules and `tells` know it too. When `run` takes the `step`, write it before the rules, as TypeScript reads from top to bottom. Plain actions of a library need a type: `Record<string, Action>`. An answer of `turn` can be a look too, so ask `'ended' in answer` before you read how it ended. Without a type for the state, hand over a copy of what has an `interface`: `{ ...order }`. A rule can answer with objects of your own too, so `why` is a list of anything: `why.join(' ')` makes a text of sentences.

## Small words

| Word                        | What it is                                                                                                                                                                                                                                  |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `by`                        | `user`, `agent`, `system` (the app itself) or `unknown`, or more: `{ kind: 'agent', run: 'run-1', for: 'user' }`                                                                                                                            |
| `saidBy`                    | Who says so. `app`, unless you say `browser`, as a real event was behind it                                                                                                                                                                 |
| `press(input, by)`          | Who it was, when that is not simply a person                                                                                                                                                                                                |
| `about`, `at`               | What else belongs to a step, such as its name in another record, and when it was                                                                                                                                                            |
| `incomplete`, `unseen`      | In a row: what nobody has told of `changed` and `reads`, and the names whose value cannot be written down. As long as a step is at work, its `changed` and `reads` can still grow                                                           |
| `list.begin`, `trail.begin` | Begin a step for what happened without the list. `list.begin` knows what the newest action with that name `does`. So say it yourself when two windows have the same name, and always with `trail.begin`, which is for an app without a list |
| `createTrail({ start })`    | The state before the first step. It need not name everything. `trail.state(null)` gives it back                                                                                                                                             |
| `createTrail({ onFault })`  | Hears of what breaks beside the work of the app, such as a rule. Without it: the console                                                                                                                                                    |

## What it cannot do

- **It believes the app**: what changed, who acted, who said yes. A mail that was sent leaves an entry with who and when. Nothing proves that it arrived.
- **Hiding goes by name, letter by letter.** A secret inside a text, under another name, or used as a name (`{ [card]: 1 }`) is not found. The names in `by` and `approved` are never hidden, so put no mail address there.
- **It holds plain data**: what JSON can hold. The names `prototype`, `constructor` and `__proto__` cannot be written down, not in `start` either, so take others. A date is kept as its text. A `Map`, a function or an object of a class takes the whole value with it, however deep it stands. The name stands in `unseen` then, and a rule that needs it lets no agent through. In `start` it throws. Nor can a person say yes to an input with one.
- **A file is not signed, and only its version is looked at.** Open only what your app has saved.
- **`press` hands back a new promise of the same answer**, so one with a `cancel` of its own loses it. And when it is rejected, catch the new one too.
- **What is never ended stays `at work`.** There is no timer that would end it.
- **One trail is one screen.** Two computers on one trail are not in it.
