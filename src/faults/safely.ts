/** Somebody else's function. One job: call it, and hand on what breaks in it, now or later. So it stops nobody. */
import type { OnFault } from './attempt.ts';

export const safely =
  <Value>(call: (value: Value) => unknown, onFault: OnFault) =>
  (value: Value) =>
    (async () => call(value))().catch(onFault);

const inTheConsole = (fault: unknown) => console.error('foottrail:', fault);
/** Tells the app what broke beside its work. When that breaks too, the console hears of it. */
export const faultsTo = (tell: OnFault = inTheConsole) => safely(tell, inTheConsole);
