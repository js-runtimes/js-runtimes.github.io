// The targets of a compiler as one entry, for the lists and the chart that show each compiler only once.
import { projectOf } from './engines.js';

/** One of the `entries` for each compiler, each { e, ... }: the one that `beats(a, b)` the others. The order stays. */
export const onePerCompiler = (entries, beats) => {
  const best = new Set([...Map.groupBy(entries, ({ e }) => projectOf(e.id)).values()].map(same => same.reduce((a, b) => (beats(b, a) ? b : a))));
  return entries.filter(entry => best.has(entry));
};
