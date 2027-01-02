// 74 tests reject a promise that they never handle, which test262 says nothing about. Whether that fails the test would
// hang on what each runtime does then: V8's shell, Node.js and Bun exit with an error, QuickJS and JavaScriptCore don't.
// So for every runtime such a test only has to run to its end. rejecting-tests.txt lists the ones that V8 passes with
// `--ignore-unhandled-promises` and not without it; they are the same for Node.js with `--unhandled-rejections=none`.
// 22 of them use `import source`, which V8 knows only with `--js-source-phase-imports`.
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const END = 'fyi: the end';
const rejecting = readFileSync(join(import.meta.dirname, 'rejecting-tests.txt'), 'utf8').split('\n').filter(Boolean);

/** Whether a test, as a path below the tests, is one of them. */
export const isRejecting = test => rejecting.includes(test);

/** Lets those in the folder `tests` say when they ran to their end. Each file gets that once: the caller puts the files back before. */
export const sayEnds = tests => {
  for (const path of rejecting.map(test => join(tests, test)).filter(existsSync)) appendFileSync(path, `\nprint(${JSON.stringify(END)});\n`);
};

/** What the runner gets to see of a run that exited by itself: nothing after the end counts but what an async test says. */
export const withoutRejections = result => {
  if (!result.stdout.includes(END)) return result;
  return { stdout: result.stdout.split('\n').filter(line => line.includes('Test262:')).join('\n'), stderr: '', error: false };
};
