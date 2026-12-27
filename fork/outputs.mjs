// What an engine said on each test, which the runner does not keep. Only failures.mjs asks for it, with FYI_KEEP_OUTPUTS.
import { appendFileSync } from 'node:fs';

export const OUTPUTS = 'outputs.jsonl';
const TESTS = 'test262/test/';

/** Answers the result of a run of a test, after it wrote down its beginning in one line. */
export const keepOutput = (path, result) => {
  if (process.env.FYI_KEEP_OUTPUTS) {
    const said = `${result.stderr}\n${result.stdout}`.trim().replaceAll(/\s+/g, ' ').slice(0, 400);
    appendFileSync(OUTPUTS, `${JSON.stringify([ path.slice(TESTS.length), `${result.error ? 'ended with an error' : 'ended normally'}: ${said}` ])}\n`);
  }
  return result;
};
