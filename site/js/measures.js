// What the overview compares and the filter can ask for, each as a function of an engine: undefined if it was not measured.
import { ranIn, sumOf } from './ui.js';
import { shippedBy, speedOf } from './results.js';

export const measuresOf = ({ summary, programs, packages }, stars) => {
  const scope = sumOf(summary.parts), { speed } = speedOf(programs);
  const results = e => packages?.engines[e.id]?.results;
  return {
    conformance: e => (e.runsJavaScript && e.ran ? scope.pass[e.index] / ranIn(scope, e) : undefined),
    /** Of the packages that the page tries, the share that works. */
    packages: e => (e.runsJavaScript && results(e) ? packages.packages.filter(({ name }) => results(e)[name]?.[0] === 'works').length / packages.packages.length : undefined),
    speed: e => speed(e.id),
    size: shippedBy(programs),
    stars: e => stars(e.id),
  };
};
