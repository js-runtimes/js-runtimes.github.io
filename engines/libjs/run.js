import { timesRuns } from '../../fork/times.mjs';
import { $$ } from '../../util.js';

// only on this branch: timesRuns, see fork/README.md
export default timesRuns((file, module = false) => {
  const args = [ '--disable-ansi-colors', '--no-syntax-highlight', '--disable-source-location-hints', '--disable-debug-output', '--use-test262-global', '--raw-strings', file ];
  if (module) args.unshift('-m');

  return $$(`./libjs`, args);
});
