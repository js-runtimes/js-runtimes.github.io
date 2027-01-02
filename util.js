import child_process from 'node:child_process';
import { withoutRejections } from './fork/to-the-end.mjs';

export const $ = (str, env = {}) => child_process.execSync(str, {
  encoding: 'utf8',
  env: {
    ...process.env,
    NO_COLOR: 1,
    ...env
  }
});

export const $$ = (cmd, args, env = {}) => {
  const out = child_process.spawnSync(cmd, args, {
    encoding: 'utf8',
    env: {
      ...process.env,
      NO_COLOR: 1,
      ...env
    },
    timeout: +(process.env.FYI_TIME_LIMIT ?? 10000)
  });

  const result = {
    stdout: (out.stdout ?? '').toString('utf8'),
    stderr: (out.stderr ?? '').toString('utf8'),
    error: out.signal !== null || !!out.error || out.status !== 0
  };
  return out.signal || out.error ? result : withoutRejections(result); // only on this branch, see fork/README.md
};