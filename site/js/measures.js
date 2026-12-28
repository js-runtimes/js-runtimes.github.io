// What the overview compares and the filter can ask for, each as a function of an engine: undefined if it was not measured.
import { ranIn, sumOf } from './ui.js';
import { takesTypeScript } from './engines.js';
import { nodeShare } from './node.js';
import { shippedBy, speedOf } from './results.js';

/** Tests that belong to no edition of the language. */
export const inNoEdition = area => area === 'intl402' || area === 'staging';
/** An engine supports an edition if it passes this part of the tests that need it, and of those of every edition before. */
export const SUPPORTED = 0.9;
/** So many tests of an edition say something about it. Samples from before December 2026 hold fewer of some. */
const ENOUGH = 20;

/** `scope()` holds the counts of the tests that the page counts now. */
export const measuresOf = ({ summary, programs, packages, node }, project, scope) => {
  const { speed } = speedOf(programs);
  const editions = Object.entries(Object.groupBy(summary.parts.filter(({ area }) => !inNoEdition(area)), x => x.edition)).filter(([name]) => name !== 'ESNext')
    .map(([name, parts]) => ({ name, year: name === 'ES5' ? 2009 : +name.slice(2), ...sumOf(parts) })).sort((a, b) => a.year - b.year);
  /** The newest `edition` that an engine supports, and what ends it: `next` with its `share`, or `open`, of which too few tests were run to tell. */
  const supports = e => {
    if (!e.runsJavaScript || !e.ran) return undefined;
    const ran = x => ranIn(x, e) + x.moreRan[e.index];
    const shareOf = x => (x.pass[e.index] + x.morePass[e.index]) / ran(x), tooFew = x => ran(x) < Math.min(ENOUGH, x.total);
    const end = editions.findIndex(x => tooFew(x) || shareOf(x) < SUPPORTED), next = editions[end], edition = end < 0 ? editions.at(-1) : editions[end - 1];
    return next && tooFew(next) ? { edition, open: next } : { edition, next, share: next && shareOf(next) };
  };
  const results = e => packages?.engines[e.id]?.results;
  return {
    conformance: e => (e.runsJavaScript && e.ran && ranIn(scope(), e) ? scope().pass[e.index] / ranIn(scope(), e) : undefined),
    /** The year of the newest edition that it supports, 0 for none. */
    edition: e => { const known = supports(e); return known && (known.edition?.year ?? 0); },
    /** Of the packages that the page tries, the share that works. */
    packages: e => (e.runsJavaScript && results(e) ? packages.packages.filter(({ name }) => results(e)[name]?.[0] === 'works').length / packages.packages.length : undefined),
    /** Of the tests of Node.js that the page takes, the share that works. */
    node: e => (e.runsJavaScript ? nodeShare(node)(e) : undefined),
    /** The names of the features that work, see features.js. */
    features: e => (e.runsJavaScript && results(e) ? Object.keys(results(e)).filter(name => name.startsWith('feature-') && results(e)[name][0] === 'works').map(name => name.slice('feature-'.length)) : undefined),
    /** Of the programs made of the TypeScript compiler's tests, the share that runs right. Nothing for what takes only JavaScript. */
    typescript: e => {
      if (!takesTypeScript(e)) return e.groups.accepts?.includes('new') ? undefined : 0;
      const tried = Object.entries(results(e) ?? {}).filter(([name]) => name.startsWith('typescript-'));
      return tried.length ? tried.filter(([, [status]]) => status === 'works').length / tried.length : undefined;
    },
    speed: e => speed(e.id),
    size: shippedBy(programs),
    stars: e => project(e.id).stars,
    /** When the last commit was made, in ms. */
    commit: e => { const { commitAt } = project(e.id); return commitAt && Date.parse(commitAt); },
    supports,
  };
};
