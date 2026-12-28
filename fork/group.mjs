import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Holds back programs that use up the machine, which would take all results with it: a compiler that needs too much memory,
// or a compiled program that starts `process.execPath`, which is itself, again and again. So each command gets a control
// group of Linux below this folder, which group.sh makes. Without the folder nothing holds them back.
const GROUPS = process.env.FYI_CGROUP;
let made = 0;

/** `limits` are files of a control group with their contents, beside those that all groups share. */
export const makeGroup = (limits = {}) => {
  if (!GROUPS) return { command: [], end: () => false };
  const group = join(GROUPS, `${process.pid}-${made++}`), write = (file, value) => writeFileSync(join(group, file), String(value));
  mkdirSync(group);
  for (const [ file, value ] of Object.entries(limits)) write(file, value);
  return {
    command: [ 'sh', '-c', 'echo $$ > "$0/cgroup.procs" && exec "$@"', group ],
    /** Ends all that still runs in it, and says whether something was ended for want of memory. */
    end: () => {
      write('cgroup.kill', 1);
      return /^oom_kill [1-9]/m.test(readFileSync(join(group, 'memory.events'), 'utf8'));
    },
  };
};
