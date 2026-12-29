# The decisions

## Made small on 27 December 2026

The version before this one had 2,472 lines of code and more than 12,000 words about them. Its readers found it right in more than 800,000 made-up sessions, and nobody could read it in an hour. **Each guard for a rare case had to earn its place again.** This version has less than half.

| Gone                                                       | Why                                                                       | Instead                                                                        |
| ---------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Branches: go back, and try another way in the trail itself | The record is easier to read as one line, and an app has its own way back | [Going back is an action](guide.md#recipes). Nothing is lost                   |
| Hiding one exact place (`owner.mail`)                      | It took 370 lines, and a part without its owner could get out             | A name is hidden wherever it stands. That hides more, never less               |
| One end only, and marks for what comes later               | A payment can be taken back a day later                                   | A step can say another end, and the last one counts                            |
| `giveUp`, `drop`, `atWork`, `given`                        | Nobody used them                                                          | `trail.steps()` shows what is at work                                          |
| `Map`, `Set`, errors and classes in the state              | Each kind needed rules of its own, and a file could not hold them         | Plain data. What is none is named in `unseen`                                  |
| Looking through a file for what no trail writes            | An app opens its own files                                                | Only the version is looked at. [The guide](guide.md#what-it-cannot-do) says so |
| Watching what a check does                                 | A check that presses is a mistake that its author sees at once            | The guide says that a rule only looks                                          |
| A name for each trail (`trail.id`)                         | Nobody used it                                                            | Give your file a name                                                          |

## An agent looks and asks, since 27 December 2026

A helper that had never seen FootTrail, an AI too, connected an agent to it in two ways. **21 of 67 lines, and 28 of 58, only held the agent and the list together**, and they were wrong in five ways. In the worst one, a person said yes to a voucher for order A-17, and it was sent for B-20. So the library remembers now, and the app need not.

| Gone                                             | Instead                                                                               |
| ------------------------------------------------ | ------------------------------------------------------------------------------------- |
| `trail.here()`, `trail.steps(since)`, and `seen` | `list.agent()` remembers how far it has looked. `look()` says what has happened since |
| `approved`, which an app handed to `ask`         | A question comes back with its own `yes`. It counts once, and only for what was asked |
| One check for all, with `isOffer`                | Three rules that say what they are for: `needs`, `check`, `confirm`                   |
| Any click at all stopped an agent                | Only a change to something that the action uses                                       |
| `missing`, `known`, `unsure`, `ok`, two answers  | One answer, with `refused` and `why`, or with `ended`                                 |
| `more`, which kept anything with an action       | A library keeps that in a map of its own                                              |

## Short looks, since 28 December 2026

One real model (Claude Haiku 5.5) worked in one small app, with version 0.1. It did nearly all of its tasks. But most of what it read was of no use to it, and it often had to look again only because its own step had changed the page. A small program around the library changed both, and the same tasks took fewer turns and cost less. Now that is part of the library.

| Gone                                                          | Instead                                                                            | Why                                                             |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| All actions in full, in each look                             | `offers` tells what can be done now. `notNow` names the rest, once for each reason | Most of the letters were about what could not be done           |
| Whole rows in `happened`                                      | Its name, who did what, with which input, how it ended, and what it has changed    | The model took the two entries of one step for two prints       |
| A look that grows with the app                                | Limits, `more` and `earlier` that say what is left out, and `look(words)`          | Each action of the app made each look longer                    |
| `reads` and `writes` in an offer                              | Nothing. The library itself goes by them                                           | A model does nothing with them                                  |
| All names in the answer when nothing has the name             | `look(words)`                                                                      | That list grows with the app too                                |
| In each app: a loop that stops after a call that did not work | `turn`                                                                             | It is the same everywhere, and an app that forgets it does harm |
| A look by itself after each change                            | `now`, a new look with the answer                                                  | Many looks were only for that                                   |
| `changed: 'yes'` in an answer                                 | `changes`: all that the step has changed, by name, with the values                 | A made-up model of a reader sent a parcel to the old address    |

## What its readers found, and what still holds

Twenty-three readers have looked at it so far, and a security review at one of its versions. They were AI agents with a fresh view, and no person. Each of these rules came from a real mistake, and each has a test.

| The rule                                                                                            | What went wrong without it                                                                                                                                                                               |
| --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `step.landed` with something that nobody can read, or with nothing, says that something has changed | A forgotten `await`: the agent heard that nothing changed, and paid again                                                                                                                                |
| A value that cannot be written is taken out, and named                                              | The old one stayed there, and looked true                                                                                                                                                                |
| A rule that needs a value which nobody can say lets no agent through                                | `sum > state.limit` was false for a hidden limit, and for one in a `Map`. An agent with 99 euros passed a limit of 5                                                                                     |
| That goes for `'limit' in state` and `Object.keys(state)` too                                       | A rule that asked in this way got no answer, and took it for a yes                                                                                                                                       |
| Only `false` says that nothing stands in the way                                                    | A rule without its `return` let everybody pass                                                                                                                                                           |
| A yes is for one question, one input, and as things were then                                       | A person had said yes to something else                                                                                                                                                                  |
| A file that does not hide what is hidden now is refused                                             | The value stood in its older entries, for everybody to read                                                                                                                                              |
| Not even an `onFault` that breaks stops a person                                                    | The click did nothing                                                                                                                                                                                    |
| When nobody can say what happened meanwhile, agents are refused, and the record says so             | An agent went on as if nothing had happened                                                                                                                                                              |
| When the app says no to a person, the listeners hear of it                                          | A page would show for ever that it is at work                                                                                                                                                            |
| `tells` that answers later, or breaks, is no success                                                | A failure stood there as done                                                                                                                                                                            |
| An agent knows what its own step has changed only when it was told all of it                        | Its next step used the old values, and nothing stopped it                                                                                                                                                |
| Whoever knows of something is asked before each entry                                               | What happened before an answer stood after it                                                                                                                                                            |
| An agent knows what it has seen in its last look, and the answers to what it has asked since        | It passed over what others did meanwhile. And of two calls at once, the second sent a voucher for the order before                                                                                       |
| What comes of a yes is news to it, as only the app hears that                                       | The app did not hand it on. So the agent paid the rent with money that was gone                                                                                                                          |
| Something that begins only when somebody waits for it is waited for once                            | A question to a database was asked twice                                                                                                                                                                 |
| A bare input is not kept when anything is hidden, and of what was thrown only its kind              | A card number stood in the text of an error                                                                                                                                                              |
| A name that the trail never had is not noted when somebody looks at it                              | `state[input.card]` wrote the hidden value down as a name                                                                                                                                                |
| An agent gets the very action that it has seen, and a yes is for the one that has asked             | Two windows with the same button: a person said yes to delete order A-17, and B-20 was deleted                                                                                                           |
| So it has to look before it asks for the first time                                                 | One that had never looked took whatever stood there, and deleted an order that it had not seen                                                                                                           |
| What the app names has changed, also when the value is the same again                               | A second mail was no news to an agent                                                                                                                                                                    |
| A value that somebody else has hidden is not known                                                  | After going back, a limit of 5 was the text `REDACTED`, and an agent passed it with 99 euros                                                                                                             |
| A name that no record can hold is named too, and has no value from the start                        | A change of `prototype` got lost without a word, and the old value stood there                                                                                                                           |
| What goes out is frozen, also in a file, and after opening one                                      | A page that sorted a list changed the record. And whoever tidied up a file changed the trail behind it                                                                                                   |
| A `look` that answers later counts as broken                                                        | Nobody waited for it, and an agent went on                                                                                                                                                               |
| A look holds the agent's own steps too                                                              | A yes came late, and only the app heard of it. So the agent asked again, and six vouchers went out for one                                                                                               |
| What the function of the app writes into its `step` changes nothing                                 | It wrote a number of its own into `step.id`, and the agent got no answer                                                                                                                                 |
| An input that is no plain data gets no yes                                                          | It could become another one between the question and the click                                                                                                                                           |
| A look leaves out only steps that were done, and none that a person has said yes to                 | Twenty clicks came after a payment. It was still at work, or had brought no answer. The look left it out, and an agent paid again                                                                        |
| An agent can do only what a look has told it in full                                                | It knew one only by name, as that could not be done yet. Then another window had this name, and it paid for an order that it had never seen. Of another one the end was cut, and there it said: for ever |
| What an agent has read counts until a look finds another action under this name                     | It had read of a button that deletes an album. A photo with the same button opened and closed again, and the look had only named that one. The agent asked for it, and the whole album was deleted       |
| What can be done only now stands first in a look                                                    | In a large app the new look left out the very window that had just opened                                                                                                                                |
| Only `false` is the no of a person                                                                  | A window was closed without an answer, and the model heard that a person had said no                                                                                                                     |
| Each call of a turn gets an answer                                                                  | Nobody could read the second call, or the app could not make it. So nobody heard that the payment before it was done                                                                                     |

## Known, and left as it is

Each of these would need more code than it is worth.

- A function that writes into `step.id` makes its own agent look once more.
- A yes counts again when its own function sets off the same click in the very moment in which it begins.
- An object that breaks when somebody asks for its names, such as an odd `Proxy`, makes `ask` reject and `press` throw. In a turn, the agent hears `no such action` then, though it may have been done.
- When a model gives an object as the name of an action, what you hand to `trail.subscribe` hears it as it came, with nothing hidden in it. So the guide says to write `String(action)`.

## Open

- **One model, one small app, and tasks of our own** are no proof for yours. No model has tried yet: searching, `changes` in an answer, a look that leaves something out, and a text that is cut.
- **The connector of VizFootprint is not released.**
