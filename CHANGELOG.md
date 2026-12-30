# Changelog

## 0.3.2

- **`mcpServer` and `putInPage` take the tools of [another library](docs/guide.md#the-tools-of-another-library) too**: whatever has `system`, `tools` and `turn`, by the new type `ServedTools`. Over MCP, `isError` says that a call broke, and a tool with an `outputSchema` gives its answer as data too. Of a tool, a client hears only the parts that the type `Tool` names, each of them whole. With `agentTools` nothing changes.
- The guide has [a whole small server over HTTP](docs/guide.md#over-mcp), tested with real clients.
- It also says which rules of MCP `mcpServer` speaks, and which form of WebMCP `putInPage` does, that a server looks at the `Origin` too, when `createMcpExpressApp()` lets in a foreign name, and that a function looks once more only for an agent.

## 0.3.1

- **The guide says what is yours to set [over MCP](docs/guide.md#over-mcp) and HTTP**: which computer and which page may reach the server, whose token it is, how large a request may be, and how long a list in it. Before, it sounded as if a new version of the MCP package were enough.
- **That package has to be 1.32 or newer now.** The older ones have known holes. npm stops an app that is fixed to an older one, also when it never opens `foottrailjs/mcp`. When the app's own range allows a newer one, npm takes that.
- The guide says that a step can run after one that did not work, and how a rule holds it back.
- By now a real model has worked with the ready words of `agentTools`. [What that was](docs/decisions.md#open), and what is still open.

## 0.3.0

An agent is ready for any model, and no app has to write the tools and the words for it.

- **`agentTools(agent, confirm)`** from `foottrailjs/tools` has what to say to a model, two tools, `look` and `ask`, and `turn(calls)` with an answer for each call. Before, [the guide](docs/guide.md#a-model) had all of this to copy.
- **The same over MCP**: `mcpServer` from `foottrailjs/mcp`. It needs `@modelcontextprotocol/sdk` from 1.11 on, which only those install who use it. **And in the page**, for an agent that the browser brings: `putInPage` from `foottrailjs/page`.
- **`looks`** in the place of `run` is for an action that only looks something up. It leaves no step, and nobody is asked.
- **`misfitsOf(takes, input)`** from `foottrailjs/takes` says what of an input does not fit, for a `check`.
- **A no is heard**: `no()` stands beside `yes()`, and the `declined` of an action hears of it, also when the turn was stopped by then.
- **`covered(input)`** in a rule gives an input without what is hidden, for a sentence that names it. Your `confirm` gets the call
  itself as its third input, so the person can still see all of it.
- **`turn(calls, confirm, until)`**: when the signal ends, nothing more is begun, and an open question goes away. The agent has read none of these answers then. So it has read no more than before that turn, has to look before it goes on, and has to be told of each action once more.

What is not as before:

- A search does not tell the whole list again: beside what it has found stands only what is new or has changed since the last look. The look that comes with an answer, `now`, does the same, and names what is not there any more. `more` counts what a look has left out of that, and what fits the words beyond the first ten. Of those that fit as well, the ones that can be done now come first. `look()` without words tells everything, as before.
- **Whoever has copied the words for a model from the guide** takes `agentTools` now. The old words say that `now` is a whole look, and it is not any more.
- The very name of an action brings that one first, and in full, as before. Now those that have all of this name in theirs, or in what they do, are found too.
- What an agent sends comes to the rules and to your function as a copy, as plain data. So what a person has said yes to is what runs, whatever happens to the input meanwhile. An input that is no plain data is refused. So is an action, when JSON cannot write what it `takes`.
- Three small faults are gone: a very long text in the place of a name made a very large page stand still, `changes` in an answer could be changed by whoever got it, and a yes counted again when its own function set off the same click.
- npm stops an app that is fixed to an MCP package older than 1.11, also when it never opens `foottrailjs/mcp`. When the app's own range allows a newer one, npm takes that.
- **In TypeScript** some code has to say more. `step` in an answer can be missing, as what only looks something up has none. A call that is a look has no `call`. The question that a rule gets has `covered`, so whoever makes one, such as in a test, needs it too. And whoever calls a `Confirm` hands over the question, the signal and the call.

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
- A step in `happened` has its name in `step`, as in an answer, and not in `id`. It has no `does`, `reads`, `about`, `against` and `unseen`, no entries and no clock: `trail.steps()` has them. There `by` is only the kind, such as `user`, and so is `approvedBy`.
- `no such action` does not list the names any more.
- An agent can do only what a look has told it in full. So it has to look again for what it knows only by name, or what a look has left out or cut. In a turn that comes by itself.

## 0.1.0

The first version. It is experimental: names and answers can still change with each 0.x version.

- **What can be done** (`createActions`): each action has a name, for the button, the agent and the record. Rules stop an agent, and never a person.
- **What has happened** (`createTrail`): who did what, how it ended and what it changed, as a foottrace record with a way back.
- Values that are hidden by name, files, and a door for libraries with buttons of their own.
- [The cases](spec/README.md) as plain data, for a version in another language.
