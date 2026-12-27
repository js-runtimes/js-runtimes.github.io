// Leaves only a part of test262 on disk, because the runner always runs every test that it finds.
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { $ } from '../util.js';

const tests = 'test262/test';

/**
 * Keeps every `every`-th test, and of those the ones of part `part` of `parts`, without every `except`-th test if that is
 * given. Returns how many are left.
 */
export default (every, part = 0, parts = 1, except = null) => {
  $('git -C test262 checkout -q -- test'); // what an earlier call removed
  const files = readdirSync(tests, { recursive: true })
    .filter(file => file.endsWith('.js') && !file.includes('_FIXTURE'))
    .sort();

  let kept = 0;
  files.forEach((file, i) => {
    if (i % every === 0 && (i / every) % parts === part && !(except && i % except === 0)) kept++;
      else rmSync(join(tests, file));
  });

  return kept;
};

/**
 * Puts back the tests that others on disk import: some do that without a file named _FIXTURE. Returns those that came
 * back, as paths below the tests. The runner runs them too, but their results belong to another part.
 */
export const restoreImported = () => {
  const restored = [], quoted = files => files.map(file => `'test/${file}'`).join(' ');
  let look = readdirSync(tests, { recursive: true }).filter(file => file.endsWith('.js'));
  while (look.length) {
    const missing = new Set(look.flatMap(file => [ ...readFileSync(join(tests, file), 'utf8').matchAll(/['"](\.\.?\/[\w./-]+\.js)['"]/g) ].map(([ , path ]) => join(dirname(file), path)))
      .filter(file => !existsSync(join(tests, file))));
    // a few are missing on purpose, so git tells which there are
    look = missing.size ? $(`git -C test262 ls-files -- ${quoted([ ...missing ])}`).split('\n').filter(Boolean).map(path => path.slice('test/'.length)) : [];
    if (look.length) $(`git -C test262 checkout -q -- ${quoted(look)}`);
    restored.push(...look);
  }
  return restored;
};
