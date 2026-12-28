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
