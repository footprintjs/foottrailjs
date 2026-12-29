/** Work that somebody waits for. One job: hear it when nobody does any more, and leave nothing behind at the end. */

/** @param gone Is called once `until` ends. The work itself goes on, and says how it went. */
export async function whileWaited<Of>(until: AbortSignal | undefined, gone: () => void, work: () => Promise<Of>) {
  until?.addEventListener('abort', gone);
  return work().finally(() => until?.removeEventListener('abort', gone));
}
