/** Somebody else's function. One job: call it, and hand on what breaks in it, now or later. So it stops nobody. */
export const safely =
  <Value>(call: (value: Value) => unknown, onFault: (fault: unknown) => unknown) =>
  async (value: Value): Promise<void> => {
    try {
      await call(value);
    } catch (fault) {
      onFault(fault);
    }
  };

const inTheConsole = (fault: unknown) => console.error('foottrail:', fault);
/** Tells the app what broke beside its work. When that breaks too, the console hears of it. */
export const faultsTo = (tell: (fault: unknown) => unknown = inTheConsole) => safely(tell, inTheConsole);
