// "Local" as something the computer enforces, not something the code promises: on macOS each of our
// programs runs in a sandbox that kills it at once if it tries to reach any other computer, even to look a
// name up.
import { writeFileSync } from 'node:fs';
import path from 'node:path';

export const sandboxed = process.platform === 'darwin';
const profile = path.join(process.env['SYSTEM_WORK']!, 'local-only.sb');
if (sandboxed)
  writeFileSync(
    profile,
    `(version 1)
(allow default)
(deny network-outbound (with send-signal SIGKILL))
(allow network-outbound (remote ip "localhost:*"))
`,
  );

/** The command line that runs a program under the sandbox. */
export const local = (command: string, args: string[]): [string, string[]] =>
  sandboxed ? ['/usr/bin/sandbox-exec', ['-f', profile, command, ...args]] : [command, args];
