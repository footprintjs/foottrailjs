/** What an agent has to know. One job: say it in few words, and say how much was left out. */
import type { Look, Offer, Seen } from '../actions/index.ts';
import { onlyGiven } from '../data/index.ts';
import type { StepRow } from '../steps/index.ts';
import { briefText, briefValue } from './brief.ts';
import { find } from './find.ts';

const MOST = { offers: 40, names: 40, steps: 20 };

/** Whoever looks for it by its very name gets to see all of it. What is told whole is the very offer that came in. */
function offerOf(offer: Offer, words: string): Offer {
  const { action, does, takes } = offer;
  const brief = { does: briefText(does), takes: briefValue(takes, `Look for ${action} to see it.`) };
  const isWhole = action === words || (brief.does === does && brief.takes === takes);
  return isWhole ? offer : onlyGiven({ ...offer, ...brief });
}

const stepOf = ({ id, action, by, approved, input, ended, why, changed, incomplete }: StepRow) =>
  onlyGiven<Seen>({
    step: id,
    action,
    by: by.kind,
    approvedBy: approved?.kind,
    input: briefValue(input, 'It is too long to say here.'),
    ended,
    why: why && briefText(why),
    changed,
    incomplete: incomplete?.includes('changed') ? ['changed'] : undefined,
  });

function byReason(offers: readonly Offer[]): Look['notNow'] {
  const reasons = new Map(offers.map(({ why }) => [JSON.stringify(why), why!]));
  const all = (reason: string) => offers.filter(({ why }) => JSON.stringify(why) === reason);
  return [...reasons].map(([reason, why]) => ({ why, actions: all(reason).map(({ action }) => action) }));
}

/** @param words What it looks for: that comes first, also when it cannot be done now. A very name is told in full. */
export function shortLook(all: Pick<Look, 'state'> & { offers: Offer[]; happened: StepRow[] }, words: string): Look {
  const found = find(all.offers, words);
  const others = all.offers.filter((offer) => !found.includes(offer));
  const told = [...found, ...others.filter(({ refused }) => !refused)].slice(0, MOST.offers);
  const named = others.filter(({ refused }) => refused).slice(0, MOST.names);
  /** What was not simply done may have been done all the same, and only the app heard what came of a yes. So these stay. */
  const isKept = ({ ended, approved }: StepRow) => ended !== 'done' || approved;
  const steps = all.happened.filter((step, n) => isKept(step) || n >= all.happened.length - MOST.steps);
  return onlyGiven<Look>({
    offers: told.map((offer) => offerOf(offer, words)),
    found: words ? found.length : undefined,
    notNow: byReason(named),
    more: all.offers.length - told.length - named.length || undefined,
    happened: steps.map(stepOf),
    earlier: all.happened.length - steps.length || undefined,
    state: all.state,
  });
}
