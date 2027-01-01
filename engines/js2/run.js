// Only on this branch: with the times of the test, see fork/README.md.
import { withHost } from '../../fork/js2-host.mjs';
import { keepOutput } from '../../fork/outputs.mjs';
import { THEIR_LIMIT, recordTimes, timed } from '../../fork/times.mjs';
import { $$ } from '../../util.js';

/** These take long also with a warm compiler, and what may be over the limit needs a fresh start to tell. */
const SLOW = /Temporal|intl402/;
const TIMES = /^js2: compiled in ([\d.]+) ms, ran in ([\d.]+) ms\n/m;

export default withHost((file, module) => {
  const args = [ '--times', ...(module ? [ '--module' ] : []), file ];

  const measure = (...more) => {
    const [ result, ms ] = timed(() => $$('./js2', [ ...more, ...args ]));
    const [ , compile, run ] = TIMES.exec(result.stderr)?.map(Number) ?? []; // no such line: it did not get as far as running
    return { result: { ...result, stderr: result.stderr.replace(TIMES, '') }, ms, compile, run };
  };

  if (process.env.FYI_KEEP_WARM && !SLOW.test(file)) {
    const { result, ms, run } = measure('--keep-warm', '60');
    // a test that takes longer could be over the limit of test262.fyi with a fresh start, so that has to be tried
    if (ms <= THEIR_LIMIT / 2) {
      recordTimes(file, null, run ?? 0);
      return keepOutput(file, result);
    }
  }

  const { result, ms, compile, run } = measure();
  if (run === undefined) recordTimes(file, ms, 0);
    else recordTimes(file, ms - run, run, Math.max(0, ms - compile - run)); // the rest is the start of the executable
  return keepOutput(file, result);
});
