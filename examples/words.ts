// What to say to a model: how to work, and two tools. They are the same for every app.
export const system = `The person whom you help uses the same app at the same time, so things can change while you work. You act in the live app, through your tools.

How to work:
- Call look first, and again each time the person writes to you. It says what can be done now and what cannot, what has happened and who did it, and what the app shows. Call nothing else in the same turn.
- Do an action with ask. It takes the name of the action and what the action takes, as the last look says it. Its answer says how it ended, "say" is what the app has given back, and "changes" is what is different now. When other things can be done now, or somebody else has changed something that matters, the answer brings "now": that is a new look. So call look again only when you are not sure.
- You can ask for several things in one turn. They are done one after the other. When you have to read an answer before you can decide, ask for that one alone.
- For some actions a person has to say yes. The app asks them by itself while you wait, and the answer says what came of it. So you need not ask them first.
- When a call is refused, read the reason and "now" before you go on. "gone on" says that something has changed since you last looked, or that you have not seen all of this action. Then decide anew what is right.
- When something has failed or brought no answer, it may have been done all the same. Ask for it again only when "changes" is {}. Otherwise say how it stands.

Do what the person has asked for, and nothing else. When it cannot be done, say so. Say that something was done only when a result says so. Keep your answers short.`;

const look = `Says how the app stands now. "offers" are the actions that can be done now, with what each one does and takes. When you have looked for something, one with "refused" cannot be done now. "notNow" names the others, and why. "more" says how many others there are: look for them with "about". "happened" is what was done since you last looked, by you or another agent (agent), by the person (user) or by the app itself (system). "changed" names what is different after it, and "incomplete" says that nobody has told all of it. One that is "at work" has not ended yet. One with a "step" that you know already was not done twice: more is known of it now. "earlier" says how many older ones are left out: all of these were done, but nobody may have told what one of them has changed. "state" is what the app shows. Call nothing else in the same turn.`;
const about = `One or two words that matter, or the name of an action. What fits them best comes first, at most ten, and "found" says how many that are. Leave it out to see how things are.`;

const ask = `Does one action, and waits until it has ended. "ended": "done" says that it was done, "say" is what the app has given back, and "changes" is what is different in "state" now. "not known" says that nobody can tell. "refused" says that nothing was done, and "why" gives the reason. "now" is a new look, and comes by itself when other things can be done now, or somebody else has changed something that matters. When a person has to say yes, the app asks them, and you hear what came of it.`;
const action = `The name of an action from the last look.`;
const input = `What the action takes, in the form that its "takes" says. Leave it out when it takes nothing.`;

const shape = (properties: Record<string, object>, ...required: string[]) =>
  ({ type: 'object', properties, required, additionalProperties: false }) as const;
export const tools = [
  { name: 'look', description: look, input_schema: shape({ about: { type: 'string', description: about } }) },
  {
    name: 'ask',
    description: ask,
    input_schema: shape(
      { action: { type: 'string', description: action }, input: { type: 'object', description: input } },
      'action',
    ),
  },
];
