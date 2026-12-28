/**
 * No program that a check starts may eat the machine.
 *
 * One job: loaded first in a program (`--import`), it stops that program when it takes too much memory, or when whoever
 * started it is gone. `NODE_OPTIONS` hands it on, so each program that this one starts watches itself in the same way.
 *
 * It watches from a thread of its own, because a program that eats memory does not come to its own timers any more. It
 * asks for the memory of the whole program: `--max-old-space-size` limits only one part of it.
 */
import { writeSync } from 'node:fs';
import { isMainThread, Worker } from 'node:worker_threads';

/** Below 2 GB, so that a program is stopped before it gets there. */
const MOST = Number(process.env.FOOTTRAIL_MOST_MB ?? 1500) * 1e6;
const EVERY = 25; // milliseconds

if (isMainThread) new Worker(new URL(import.meta.url), { execArgv: [], env: process.env }).unref();
else {
  const startedBy = process.ppid;
  setInterval(() => {
    const isTooMuch = process.memoryUsage.rss() > MOST;
    if (isTooMuch) writeSync(2, 'STOPPED: TOO MUCH MEMORY\n');
    if (isTooMuch || process.ppid !== startedBy) process.kill(process.pid, 'SIGKILL');
  }, EVERY);
}
