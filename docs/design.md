# The design

## Where it stands

```
HCIFootprint     VizFootprint     an app of your own
 (buttons)         (charts)
      └───────────────┼────────────────┘
                  FootTrail                footprintjs
          (writes: nobody planned it)   (writes: there is a plan)
                      └────────┬────────────┘
                           foottrace
              (the record, time travel, the way back)
```

An app that uses both HCIFootprint and VizFootprint had to name every action twice, and its agent got two sets of tools and two records that did not know of each other. FootTrail is the one language between them. (The connector of HCIFootprint is released, and the one of VizFootprint is being built.) It knows foottrace, and nothing of pages, charts or models.

## Small parts, and one folder that puts them together

Each folder is a small library with one door (`index.ts`). Each file has one job, and a test of its own beside it. Only the facade knows how they work together.

| Folder                      | One job                                                                                                             |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| [`faults`](../src/faults)   | What breaks beside the app goes to one place, and stops nobody                                                      |
| [`data`](../src/data)       | Frozen copies of plain data                                                                                         |
| [`actor`](../src/actor)     | Who acted, and who says so                                                                                          |
| [`hiding`](../src/hiding)   | Covers what must not be told, by name                                                                               |
| [`record`](../src/record)   | The entries, as foottrace reads them                                                                                |
| [`steps`](../src/steps)     | A step from its beginning to its last word, and the row that shows it                                               |
| [`words`](../src/words)     | How something went, read from what the app says                                                                     |
| [`news`](../src/news)       | What has happened since an agent looked, and whether it matters                                                     |
| [`checks`](../src/checks)   | What the rules of an action say                                                                                     |
| [`around`](../src/around)   | Who hears of the trail, and who knows of more than it                                                               |
| [`actions`](../src/actions) | What an app says of an action, and which one speaks                                                                 |
| [`look`](../src/look)       | What an agent has to know, in few words                                                                             |
| [`turn`](../src/turn)       | All that a model wants at once, and where it has to stop                                                            |
| [`facade`](../src/facade)   | **The business acts**: a person presses, an agent looks, asks, gets a yes                                           |
| [`tools`](../src/tools)     | An agent ready for a model, over MCP and in the page. Each has a door of its own, so an app loads only what it uses |
| [`takes`](../src/takes)     | What of an input does not fit. It has a door of its own too                                                         |

[One test](../src/architecture/motto.test.ts) holds this: each helper has a test of its own, and outside the facade it uses at most three others. Nobody goes past a door, no helper has more than 65 lines of code, nor a file of shapes more than 100. The core has no more than 1,400, `tools` 150 and `takes` 60, and nothing in the core loads one of these two.

## When a person presses, and when an agent asks

|     | A person ([`press`](../src/facade/press.ts))                 | An agent ([`ask`](../src/facade/ask.ts))                                                                                                          |
| --- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Whoever knows of something more is asked for it              | The same                                                                                                                                          |
| 2   | `needs` and `check` are asked. What they say is noted        | `needs`, `check` and `confirm` are asked. What they say stops it                                                                                  |
| 3   |                                                              | A change that matters and that it knows nothing of stops it before what the rules say. When they say nothing, an action that it has not seen does |
| 4   | The step begins, and has its name                            | The same                                                                                                                                          |
| 5   | The app's own function runs, in the same moment as the press | The same                                                                                                                                          |
| 6   | `tells` says how it went, and the step says it               | The same                                                                                                                                          |
| 7   | The answer or the error comes back                           | It hears how it ended, what has changed, and what the app lets it hear                                                                            |

Steps 4 to 6 are the same code for both ([`start`](../src/facade/wish.ts) and [`go`](../src/facade/go.ts)). A question that needs a [yes](../src/facade/yes.ts) comes back with a function, and that asks for the same again from step 1.

## What an agent reads

A model reads each answer again in every turn that follows, so each word is paid for many times. That is why [`look`](../src/look/look.ts) tells in full what can be done, and only names the rest. It leaves out what a model has no use for: the entries of a step, and its clock. And it has limits, so it stays short in a large app. What it leaves out has to do no harm. So it leaves out only steps that were done, and none that a person has said yes to. And an agent can do nothing that was not told to it in full.

[`turn`](../src/turn/turn.ts) holds the one rule that each app would have to write for itself: when a call did not work, or things are not as the model has seen them, what it had planned after that is not done. And [the answer](../src/actions/heard.ts) says what the model needs before it can go on: by name what its own step has changed, or a new look when that is not enough.

Whoever needs everything, such as your own page, has `list.offers('agent')` and `trail.steps()`.

## The rules of the record

1. **A step has its name before anything runs**, and no number is used twice.
2. **Each word of a step leaves one entry, and no entry is ever changed.** Together they give the state, also when steps overlap.
3. **Every entry is dated to the beginning of its step**, as the step used what was there then. So the way back never leads to something that came meanwhile. (The word that ends a step after its file was opened changes nothing, and has no date.)
4. **It is one line.** To go back is an action whose changes lead back.
5. **What is not known is said**: `incomplete` for what nobody told, `unseen` for what cannot be written down, `outside` for what nobody could read.
6. **What comes in is copied, and what goes out is frozen.** The app's own function gets the very input of a person, and a copy of what an agent sends. So what somebody has said yes to is what runs. A model gets the very `takes`.
7. **A listener stops nobody.** It hears a moment later, and what it throws goes to `onFault`.

## How it is checked

`npm run check` does all of it: the tests beside the helpers, [the cases](../spec/README.md), and made-up sessions, for the record ([`sessions.ts`](../check/sessions.ts)) and for the list ([`acts.ts`](../check/acts.ts)). They hold the library against a second, plain book that knows nothing of it.

GitHub does the same with each change, and tries the package in a new, empty app ([`packed.sh`](../check/packed.sh)). A release there sends that very file to npm.
