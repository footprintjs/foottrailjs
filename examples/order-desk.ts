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
