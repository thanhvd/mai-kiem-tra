/*
 * The process that t07-independent.test.ts kills with SIGKILL. It plays through the real session and
 * SQLite store, and prints one line per acknowledged command. Argument: PlayerOptions as JSON.
 */
import { writeSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { setImmediate } from 'node:timers/promises';
import type { ProfileCommand } from '@mkt/core';
import { createSqliteStore } from '@mkt/platform';
import { adapterFor, commandIdOf, nextCommand, sessionOn } from './t07-play.ts';
import type { Acknowledged, PlayerOptions } from './t07-play.ts';

const { path, seed, choices, journalMode, kill } = JSON.parse(process.argv[2] ?? '') as PlayerOptions;

/** Nothing of this process runs afterwards: no finally, no exit handler, no closing of the file. */
function dieNow(): never {
  process.kill(process.pid, 'SIGKILL');
  for (;;) {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0);
  }
}

const database = new DatabaseSync(path);
database.exec(`PRAGMA journal_mode = ${journalMode};`);
if (kill?.moment === 'in_transaction') {
  // Too small for one save, so SQLite writes pages to the file before the commit.
  database.exec('PRAGMA cache_size = 1;');
}
const adapter = adapterFor(database);
let armed = false;

const session = sessionOn(
  createSqliteStore(() =>
    Promise.resolve({
      ...adapter,
      run: async (sql, values) => {
        if (armed && kill?.moment === 'before_write') {
          dieNow();
        }
        if (armed && kill?.moment === 'in_transaction') {
          database.exec('BEGIN IMMEDIATE;');
          await adapter.run(sql, values);
          dieNow();
        }
        const done = await adapter.run(sql, values);
        if (armed && kill?.moment === 'before_answer') {
          dieNow();
        }
        return done;
      },
    }),
  ),
);

const opened = await session.open();
if (!opened.ok || opened.value.recovered || opened.value.runProblem) {
  throw new Error(`Cannot open: ${JSON.stringify(opened)}`);
}

async function send(command: ProfileCommand): Promise<void> {
  const result = await session.dispatch(command);
  if (!result.ok) {
    throw new Error(`${commandIdOf(command)}: ${result.error.code}`);
  }
  const { revision, coins } = result.value.profile;
  const line: Acknowledged = { revision, commandId: commandIdOf(command), coins };
  writeSync(1, `${JSON.stringify(line)}\n`);
}

let last: ProfileCommand | null = null;
for (;;) {
  const profile = session.getProfile();
  const command = profile && nextCommand(profile, seed, choices);
  if (!profile || !command) {
    break;
  }
  armed = profile.revision + 1 === kill?.revision;
  await send(command);
  last = command;
  if (armed && kill?.moment === 'idle') {
    break;
  }
}

if (kill) {
  // Waits for the parent. A player who keeps tapping sends the last command again and again.
  setInterval(() => undefined, 1000);
  while (kill.moment === 'playing' && last) {
    await send(last);
    await setImmediate();
  }
} else {
  database.close();
}
