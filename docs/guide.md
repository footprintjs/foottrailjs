# The guide

[The first page](../README.md) has two examples. This one has the rest.

## Naming an action

| Part      | What it is                                                                                                                                           |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `does`    | What it does, in a short sentence. It stands in each step                                                                                            |
| `run`     | Your own function: `(input, step) => answer`. Without it, the action is known and cannot be done now: a `press` throws                               |
| `tells`   | How it went, read from the answer. See below                                                                                                         |
| `reads`   | The names in the state that it uses: `customer`, and no place inside it such as `customer.name`. Without it, the record says that they are not known |
| `writes`  | The names that it means to change. With `reads`, it says what can stop an agent                                                                      |
| `needs`   | A rule: what has to come first                                                                                                                       |
| `check`   | A rule: what is wrong with this input                                                                                                                |
| `confirm` | A rule: what a person has to say yes to before an agent does it                                                                                      |
| `anyTime` | `true`: it is right whatever has happened since the agent looked                                                                                     |
| `takes`   | The shape of the input, for your model. FootTrail never looks into it                                                                                |
| `noted`   | `(input) => what of it may be written down`. Without it: all of it. It must not change the input                                                     |

In a plain object, a part with another name is refused, so a wrong letter in a rule does not go unnoticed. The name of an action holds no `#`, `/` or `~`.

**Put an action in once**, when its page or window opens, and take it out with `remove` when it closes. The newest one with a name speaks, and when it goes, the one before it speaks again. Each button keeps its own function. An agent gets only the very actions that it was offered. So for one that came later, also for one that was put in again, it has to look again.

**A rule only looks.** It gets `{ state, by, input }`, and answers at once: with a sentence, with a list of them, or with `false` when nothing stands in the way.

```ts
needs: ({ state }) => !state.order && 'Choose an order first',
check: ({ input }) => [typeof input !== 'number' && 'How much, as a number?', !(input > 0 && input <= 50) && 'More than 0 and at most 50 euros'],
```

- **Only `false`, or an empty list, says that all is well.** Any other answer lets no agent through, such as `undefined` when the `return` was forgotten, and `onFault` hears of it. A name that nobody has told yet is `undefined` too, so write `!!state.locked && 'It is locked'`.
- **The state is a copy, as plain data.** A date is a text in it, so `new Date() > state.until` is never true. Write `new Date() > new Date(state.until)`. And compare names, as an object in it is never the one in your app.
- **A model can send anything**, so let `check` look at the shape of the input first. And take over only the names that you need: what you tell as `changes` goes into the state, and your rules look there.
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
| `say`      | What an agent may hear of the answer. It hears nothing else of it                                                                                                                                                                  |

An empty `failed`, `noAnswer` or `refused` (`null`, `false`, `0`, `''`) says nothing, as many answers have an `error` that is empty. An empty list is a word, so write `refused: problems.length > 0 && problems`. And `failed: res.statusText` is a trap: over HTTP/2 that text is always empty. Write `` failed: !res.ok && `Status ${res.status}` ``.

**What you name has changed**, also when the value is the same again: a second mail is one more mail. (The way back of a value leads to whoever gave it first.) If your app hands over its whole state, tell only what differs, and also what is gone:

```ts
const names = Object.keys({ ...before, ...next }).filter((name) => next[name] !== before[name]);
return { changes: Object.fromEntries(names.map((name) => [name, next[name]])) };
```

Your function gets a `step`: its `id`, `by`, `approved`, the `state` as it was when it began, and `landed(changes)` for what has changed before it is through.

**The last end counts.** A payment that is taken back an hour later is `step.failed('The bank took it back', { paid: false })`, on the same step. Say what is no longer so, and what an earlier word has left out, as the row counts as complete then. Each word leaves an entry of its own, and none is ever changed. `landed` after the end adds changes, and leaves the end as it was. After opening a file nobody has the old steps any more. So begin a new one, and name the old one: `about: { step: 'pay#3' }`.

## An agent at work

`list.agent()` makes one. It remembers how far it has looked and what it was offered. So make one for each run, and look before each turn of your model: one that has never looked was offered nothing.

`look()` gives `{ offers, happened, state }`. An offer that cannot be done now says why: `{ action: 'send-voucher', does: 'Sends a voucher', reads: ['order'], writes: ['voucher'], refused: 'not now', why: ['This order has no refund'] }`.

`happened` holds each step that began or said something since the last look, its own too. The next look does not say it again, so keep what your model has to remember. The first one holds everything since the start. If that is too much, hand on `happened.slice(-20)`.

`ask` runs your function in the same moment, and gives a promise that never rejects. When it was done: `{ ended, step, changed, say, why }`, with one text as its `why`. When nothing was done: `{ refused, why, say, yes }`, with a list.

| `refused`        | `why`                                                                                                                                                                                                                |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `no such action` | Which there are                                                                                                                                                                                                      |
| `gone on`        | Always the same: that it has to look first. Something that it uses has changed since it looked, or is being changed. Or this action was not offered to it then: another one has the name now, or it has never looked |
| `not now`        | What `needs` has said, or there is nothing to run for it now                                                                                                                                                         |
| `does not fit`   | What `check` has said                                                                                                                                                                                                |
| `needs a yes`    | The question for a person                                                                                                                                                                                            |
| `cannot tell`    | A rule broke, or nobody can say what it has to know. Mostly the agent can do nothing about that                                                                                                                      |
| `by the app`     | What your own function has said                                                                                                                                                                                      |

**`changed`** is `yes`, `no` or `not known`. When it did not work, only `no` makes it safe to ask again. So say it when you know it: `{ failed: 'No line', changes: {} }`.

**When has it gone on?** Name both `reads` and `writes`. Then an agent is stopped only by changes to these names, and to those that the rules have looked at. Without both, any change stops it. What is still at work counts by its `writes`.

An agent knows what it has seen in its last look, and the answers to what it has asked since. Nothing else. So of two calls at once, the second hears `gone on` when it uses what the first one changes. And once it has looked, it knows what is at work, and goes on. If it should wait all the same, [write a rule](#recipes).

**The yes** is a function, for your app alone: call it when the person clicks, and never because a model says so. It counts once, for this very action, the same question and the same input, and only while nothing has changed that the action uses. `yes({ kind: 'user', id: 'ann' })` says who it was.

```ts
const answer = await agent.ask(name, input);
if (!answer.yes) return answer;
return (await showQuestion(answer.why)) ? answer.yes() : { ...answer, why: ['A person has said no'] };
```

Only your app hears what `yes()` answers. So hand it on, as no look speaks of a yes that came too late. What was done is news to the agent: it has to look before it asks for something that uses that.

If your app writes down that click too, let it say that nothing has changed: `done({})`. An action for the click itself needs `reads: []` and `writes: []`, and tells `changes: {}`.

## A model

```ts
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
```

It prints:

```text
2 { ended: 'done', step: 'open#0', changed: 'yes' }
{ kind: 'agent', run: 'run-1', call: 'call-1', saidBy: 'app' }
{ order: 'B-20' }
```

**Wait for each answer**, as the second of two calls at once can be refused. And stop after one that did not work, or a voucher could go to the order that was open before. What a step `say`s stands in its answer, and in no look. If your model wants an answer for each call, say of the others that they were not done.

For something that takes minutes, let the action only start it, with `changes: { report: 'being made' }`. When it is through, begin a step for that, `list.begin('report-is-made', { by: 'system', reads: [] }).done({ report })`, and give your model another turn.

**Let the input say what it is for**, such as `{ order, euros }`, and let `check` compare: `input.order !== state.order && 'Another order is open'`. You need that where the model comes on its own, such as over MCP, and has `look` as a tool too. It can ask for a look and for a voucher at once, and then it has not read yet what the look says. When `look` is a tool in a loop of your own, let it end the turn.

Hand it texts, and never the answer itself: `JSON` leaves out the `yes`. Many models take only letters, digits, `_` and `-` in the name of a tool. When yours are like `chart.pick`, give the model one tool that takes `{ action, input }`. The names of an action and of a call are texts, so write `String(action)`, and `String(id)` when yours are numbers.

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

`createTrail({ redact: ['card', 'mail'] })` hides each `card` and each `mail`, however deep it stands: in the rows, the record, the events, the file, and what an agent hears. `customer.card` as one name is hidden too. Your own functions and rules see the real values.

- A bare text or number as an `input` has no name, so it is not kept when anything is hidden. Use `{ card }`.
- Of an error only its kind is kept then, such as `RangeError`, and of anything else that was thrown just `Error`. **Your own sentences are kept as they are**, so never build one out of a hidden value. A text that you have caught, or that a server has sent, counts as yours: write `failed: new Error(text)`. What `onFault` hears is not covered either.
- **Give a secret a name of its own at the top of the state.** After opening a file, nobody has the hidden values, nor what they stood in: with `customer: { name, card }` the whole customer is gone. A rule that looks at such a name lets no agent through, until somebody tells the value again.
- That goes for each value that is just the text `REDACTED`, or holds one that is, as foottrace writes it: what another library has hidden, and your own. Anything else counts as a value, such as the `[REDACTED]` of footprintjs, or `REDACTED euros`.
- **A model sees the word `REDACTED` too, and can send it back.** So let `check` refuse an input that holds it, or take over only what may change.
- **Look once at `agent.look().state`**, to see that it is hidden. In plain JavaScript nobody tells you of a wrong letter, such as `redacts`.

## Files

`trail.save()` is plain data, and `openTrail(file)` goes on with it. Your app gets its own things back from `trail.state()`, with the word `REDACTED` where something is hidden, so load that again. The file keeps the names of what is hidden, and none of its values. What was at work when it was saved ends with `no answer`.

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
  add: (name, action) => {
    // Not `?? false`: a rule that forgot its `return` lets no agent through, and that has to stay so.
    const theirs = (asked) => (action.needs ? action.needs(asked) : false);
    const needs = (asked) => [theirs(asked), !!asked.state.popUp && 'A pop-up is open'].flat();
    return list.add(name, { ...action, needs });
  },
});
```

This is for plain objects. Of an object of a class, `{ ...action }` leaves behind the rules that stand in the class.

**One action that uses another** calls its plain function. A `press` in it would be written as the press of a person.

## TypeScript

Give the state a type (`createTrail<Desk>()`), and a wrong name in `reads` and `writes` is an error. Give the input of `run` a type, and the button, the rules and `tells` know it too. When `run` takes the `step`, write it before the rules, as TypeScript reads from top to bottom. Plain actions of a library need a type: `Record<string, Action>`. Without a type for the state, hand over a copy of what has an `interface`: `{ ...order }`. A rule can answer with objects of your own too, so `why` is a list of anything: `why.join(' ')` makes a text of sentences.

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
