// Leaves only a part of test262 on disk, because the runner always runs every test that it finds.
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { $ } from '../util.js';
import testEdition, { PROPOSAL } from './test-editions.mjs';

const tests = 'test262/test';

/** All tests, in order. Puts back what an earlier call removed. */
const allTests = () => {
  $('git -C test262 checkout -q -- test');
  return readdirSync(tests, { recursive: true })
    .filter(file => file.endsWith('.js') && !file.includes('_FIXTURE'))
    .sort();
};

/** Keeps the tests that `wanted` says, of all. Returns how many are left. */
export const keep = wanted => {
  const files = allTests();
  const others = files.filter((file, i) => !wanted(file, i));
  for (const file of others) rmSync(join(tests, file));
  return files.length - others.length;
};

/**
 * Keeps every `every`-th test, and of those the ones of part `part` of `parts`, without every `except`-th test if that is
 * given. Returns how many are left.
 */
export default (every, part = 0, parts = 1, except = null) =>
  keep((_, i) => i % every === 0 && (i / every) % parts === part && !(except && i % except === 0));

/** The edition of a test's file, null for one of Intl, a proposal or staging, which belong to no edition. */
const editionOf = file => {
  if (/^(intl402|staging)\//.test(file)) return null;
  const edition = testEdition(readFileSync(join(tests, file), 'utf8'));
  return edition === PROPOSAL ? null : edition;
};

/** All tests in three groups, for engines that take days for all of them. What people ask for first comes first. */
export const GROUPS = {
  new: edition => edition > 6, // ES2016 and later
  old: edition => edition !== null && edition <= 6,
  rest: edition => edition === null
};

/** Keeps part `part` of `parts` of a group. Returns how many tests are left. */
export const sampleGroup = (group, part = 0, parts = 1) => {
  const ours = new Set(allTests().filter(file => GROUPS[group](editionOf(file))).filter((_, i) => i % parts === part));
  return keep(file => ours.has(file));
};

/**
 * Keeps part `part` of `parts` of the tests that a sample of every `every`-th test needs besides, to hold `atLeast` tests
 * of each edition of the language, or all if it has fewer. Returns how many are left.
 */
export const sampleEditions = (every, atLeast, part = 0, parts = 1) => {
  const left = {}, held = {};
  allTests().forEach((file, i) => {
    const edition = editionOf(file);
    if (edition === null) return;
    if (i % every === 0) held[edition] = (held[edition] ?? 0) + 1;
      else (left[edition] ??= []).push(file);
  });

  const picked = Object.entries(left).flatMap(([ edition, files ]) => {
    const count = Math.min(files.length, Math.max(0, atLeast - (held[edition] ?? 0)));
    return Array.from({ length: count }, (_, i) => files[Math.floor(i * files.length / count)]);
  });
  const ours = new Set(picked.filter((_, i) => i % parts === part));
  return keep(file => ours.has(file));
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
