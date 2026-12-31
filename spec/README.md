# The cases

`cases.json` says what a trail has to do, as plain data. A version in another language needs this file and a runner like `run.ts` and `app.ts` (about 270 lines together). The cases say nothing about the names in the JavaScript version. Run them with a clock that stands still: the time can hold the digits of a secret.

```
npm run spec
```

Each `case` has the state at the `start`, the names of what is hidden (`redact`), what happens (`do`), and what has to be true afterwards (`then`). `refused` means: this must not work.

The name of a step is `action#number`. The number goes up by one with each beginning, and with each entry after the first one of a step.

## What happens to a step

| Move                                                                    | What it means                                                                                                                                              |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `begin: action`, `by`, `approved`, `reads`, `writes`, `input`, `about`  | A step begins                                                                                                                                              |
| `landed: step`, `changes`                                               | It has changed this. How it ended is not said with that. Names in `unreadable` have a value that nobody can write down                                     |
| `done: step`, `changes`, `takesAway`                                    | It worked. The names in `takesAway` are not in the state any more                                                                                          |
| `failed: step`, `why`, `changes` and `noAnswer: step`, `why`, `changes` | It broke with this error, or nobody knows how it ended                                                                                                     |
| `takes: name`, `from: step`, `finds` or `findsNothing`                  | The step looks at a name in the state as it was when it began. It counts as read, if the trail ever had such a name                                        |
| `saveAndOpen`, `changed`, `redact`                                      | The trail goes through JSON and is opened again. With `changed`, a part of the file is another one before that. `redact` names what has to be hidden in it |

## What happens in an app with actions

What the app's own function answers stands in the move that starts it.

| Move                                                                      | What it means                                                                                                                                                                                          |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `add: action`, `does`, `takes`, `reads`, `writes`, `anyTime`              | The app names an action. With `as`, this one button has a name of its own in the case. With `times`: so many actions, each with a number behind its name                                               |
| … `needs: { name: reason }`                                               | What has to come first: these names have to be in the state                                                                                                                                            |
| … `limit: name`                                                           | What is wrong with an input: it is a number, and larger than this one in the state                                                                                                                     |
| … `question: text`                                                        | What a person has to say yes to                                                                                                                                                                        |
| … `nothingToRun`                                                          | It is known, and cannot be done now                                                                                                                                                                    |
| `remove: button`                                                          | It is gone                                                                                                                                                                                             |
| `press: button`, `by`, `input`, `times`                                   | A person, or the app itself, once or so many times                                                                                                                                                     |
| `look: agent`, `for`                                                      | An agent looks, also for some words, or for the name of an action                                                                                                                                      |
| … `finds`, `state`                                                        | The steps since it looked last: name, who acted, how it ended. And the state as it may see it                                                                                                          |
| … `sees`                                                                  | The whole look, word for word                                                                                                                                                                          |
| … `leavesOut`                                                             | How many actions (`more`) and how many steps (`earlier`) it leaves out                                                                                                                                 |
| `ask: action`, `by`, `input`, `hears`                                     | An agent asks, and all that it hears. With `atOnce`: it asks for this too, in the same moment                                                                                                          |
| `turn: agent`, `calls`, `hears`                                           | An agent wants all of this at once: to `ask` for something with an `input`, or to `look`. It hears an answer to each. What the function does stands in the call. `null` is a call that nobody can read |
| … `person`                                                                | Who says yes when a person is asked in the middle of it. `false`: they say no. `null`: nobody answers                                                                                                  |
| `yes: who`, `hears`                                                       | A person says yes to the last question. The app hears how it went                                                                                                                                      |
| … `lands: changes`, `takesAway: names`, then `tells`, `throws` or `waits` | The function changes this first, and takes these names away. Then it answers, breaks with this error, or does not answer yet                                                                           |
| `answers: step`, `tells`, `hears`                                         | One that was waiting answers now                                                                                                                                                                       |
| `offers: who`, `hears`                                                    | For each action: its name, `fits` or the word of the refusal, and why                                                                                                                                  |
| `happens: action`, `by`, `at`, `changes`, `failed`, …                     | Something was done without the list. The trail hears of it when it goes on                                                                                                                             |
| `later: name`, `failed`, `changes`                                        | The thing that `happens` with this name (`as`) went another way after all                                                                                                                              |
| `nobodyKnows`, `knowsAgain`                                               | From now on nobody can say what was done without the list, or somebody can again                                                                                                                       |

`tells` holds `changes`, `failed`, `noAnswer`, `refused` or `say`. [The guide](../docs/guide.md) says what each word means, and what an agent hears.

## What has to be true

| Word       | What it means                                                                |
| ---------- | ---------------------------------------------------------------------------- |
| `steps`    | All of them, in the order in which they began: name, who acted, how it ended |
| `entries`  | The names of the entries, in their order                                     |
| `says`     | Single words in the row of a step. `null`: nothing is said of it             |
| `states`   | The state after an entry, **as foottrace folds it** from the record          |
| `statesV5` | On foottrace 5, the same entries with whole lists hidden by a mask           |
| `behind`   | The way back from a value, **as foottrace finds it**, nearest first          |
| `refusals` | What the listeners heard: the action, who, which refusal, and why            |
| `nowhere`  | Texts that stand nowhere: not in the rows, the record or the file            |
