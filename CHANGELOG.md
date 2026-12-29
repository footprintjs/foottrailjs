# Changelog

## 0.2.0

What an agent reads is short now, also in a large app, and a model can want several things at once.

- **`look()` is short.** `offers` tells what can be done now, and `notNow` names the rest, once for each reason. A step in `happened` says who did what, how it ended and what it has changed. There are limits, and `more` and `earlier` say how many are left out. What is new stands first. Only steps that were done are left out, and none that a person has said yes to.
- **`look('refund')` searches.** What fits these words best comes first, at most ten, and `found` says how many that are. The very name of an action gives all of it.
- **An answer says what the step has changed**, by name and with the values: `changes: { order: 'B-20' }`. So an agent need not look again after each step of its own.
- **`agent.turn(calls, confirm)`** does all that a model wants at once, one after the other. When one did not work, or things are not as the agent knows them, the rest is `not done`. It asks a person when that is needed, and a new look comes with the answer when the agent would have to look. It takes each call when its turn comes, also from an `async function*`. When a call cannot be read or made, all before it keep their answers.
- [The guide](docs/guide.md#a-model) has two tools, the words for a model, and the loop.
- For another library there are more types (`Added`, `AgentInput`, `BeginOptions`, `Calls`, `Changes` and `NotAnAgent`), and what it brings fits a list with a typed state.
- It is for Node from 22 on, as foottrace is. And it works with foottrace from 2.1, 3.1 and 4.0 on, so an app that has to stay with an older one gets no second copy.

What is not as before:

- In an answer, `changes` stands in the place of `changed`. `{}` was `no`, and `'not known'` is as it was. It brings the values, so `say` is not all any more that an agent hears of an answer. Hide with `redact` what it must not see.
- After a step of its own that does not say all that it has changed, an agent has to look again. So let `tells` name the `changes`, and say `{}` when there are none.
- An offer has no `reads` and `writes` any more. The offers of a look are those that can be done now, and those that the agent has looked for. `list.offers(by)` gives all of them.
- A step in `happened` has its name in `step`, as in an answer, and not in `id`. It has no `does`, no `reads`, no entries and no clock: `trail.steps()` has them. There `by` is only the kind, such as `user`, and so is `approvedBy`.
- `no such action` does not list the names any more.
- An agent can do only what a look has told it in full. So it has to look again for what it knows only by name, or what a look has left out or cut. In a turn that comes by itself.

## 0.1.0

The first version. It is experimental: names and answers can still change with each 0.x version.

- **What can be done** (`createActions`): each action has a name, for the button, the agent and the record. Rules stop an agent, and never a person.
- **What has happened** (`createTrail`): who did what, how it ended and what it changed, as a foottrace record with a way back.
- Values that are hidden by name, files, and a door for libraries with buttons of their own.
- [The cases](spec/README.md) as plain data, for a version in another language.
