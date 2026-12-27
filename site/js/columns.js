// What the runtimes are compared by: the columns of the overview, which the lists of the best and the charts use, too.
import { compact, el, limitOf, ofV8, percent, size, starred } from './ui.js';
import { originOf, startOf } from './about.js';
import { isPorted, speedOf } from './results.js';

export const columnsBy = (state, { programs, packages }) => {
  const { ran, parts } = speedOf(programs), { measures } = state;
  const hello = programs?.programs.find(x => x.program === 'hello')?.engines ?? {};
  const partial = e => [ran(e.id) < parts(e.id) && `${ran(e.id)} of ${parts(e.id)} parts`, ran(e.id) && isPorted(e.id) && 'ported programs'].filter(Boolean).join(', ');
  const start = e => startOf(e.id, state.project(e.id).firstCommitAt);
  /** What the table compares: name, value (undefined if not known), text, what the title says, whether more is better,
   *  whether an engine was tried, a `note` below it, a `limit` behind an asterisk, and what makes a part of a whole out of the value, which gets a colour. Other values get a bar.
   *  `scale` is how a chart shows it: the `ticks` it may have, whether it is a `log`, and the values at the `edges` of the triangle, where further out is better. `fair` is the value where it is only good to show if it can be compared. */
  const columns = {
    conformance: { name: 'Conformance', ofJavaScript: true, value: measures.conformance, tried: e => e.index !== undefined, text: x => percent(x, 1), title: 'Tests of test262 that pass', more: true, scale: { ticks: [0, .1, .2, .3, .4, .5, .6, .7, .8, .9, 1], label: x => `${Math.round(100 * x)}%`, edges: [0, 1] }, part: x => x, limit: e => limitOf(e, state.scope()) },
    edition: { name: 'ECMAScript', ofJavaScript: true, value: measures.edition, tried: e => e.index !== undefined, text: (x, e) => { const { edition, open } = measures.supports(e); return edition ? `${edition.name}${open ? ' or newer' : ''}` : open ? 'not known' : 'below ES5'; }, title: 'The newest edition that it supports: it passes at least 90% of the tests for this edition, and of those for every edition before', more: true, plain: true,
      note: e => { const { next, share } = measures.supports(e) ?? {}; return next && `${next.name}: ${percent(share, 1)}`; },
      about: e => { const { open } = measures.supports(e); return open && `Too few tests of ${open.name} were run to tell`; } },
    ...(packages && { packages: { name: 'npm packages', ofJavaScript: true, value: measures.packages, tried: e => packages.engines[e.id], text: x => `${Math.round(x * packages.packages.length)} of ${packages.packages.length}`, title: 'Of the most downloaded npm packages, those that work', more: true, scale: { ticks: [0, .2, .4, .6, .8, 1], label: x => `${Math.round(x * packages.packages.length)}` }, part: x => x } }),
    ...(packages && { frees: { name: 'Frees memory', ofJavaScript: true, value: e => { const x = measures.features(e); return x && x.includes('collection') + x.includes('cycles'); }, tried: e => packages.engines[e.id], text: x => ['no', 'not cycles', 'yes'][x], title: 'Whether it frees the memory of objects that are no longer used, tried with a program that makes many', more: true, part: x => x / 2 } }),
    ...(programs && {
      ...(parts('v8') && { speed: { name: 'Speed', value: measures.speed, tried: e => ran(e.id) !== undefined, text: ofV8, title: `Time for the benchmark Octane, compared with V8 on the same machine: the geometric mean of ${parts('v8')} parts. For derivatives of TypeScript, programs of Are We Fast Yet that were ported to them`, part: x => Math.min(1, 1 / x), note: partial,
        fair: e => (isPorted(e.id) || ran(e.id) < parts(e.id) ? undefined : measures.speed(e)), scale: { log: true, ticks: [.5, 1, 2, 5, 10, 20, 50, 100, 200, 500], label: ofV8, edges: [100, 1] } } }),
      size: { name: 'Size', value: measures.size, tried: e => hello[e.id], text: size, title: 'A program of one line with the runtime it needs, for WebAssembly without the host', scale: { log: true, ticks: [1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9], label: size, edges: [1e8, 1e5] } },
    }),
    stars: { name: 'GitHub stars', value: measures.stars, tried: () => true, text: starred, title: 'Stars of the whole project', more: true, scale: { log: true, ticks: [1, 10, 100, 1e3, 1e4, 1e5, 1e6], label: compact } },
    started: { name: 'Started', value: e => start(e).at, tried: () => true, text: (_, e) => start(e).text, title: 'When the project was started or became public, the oldest first', plain: true, note: () => undefined, about: e => originOf(e.id, state.project(e.id).firstCommitAt).join('. ') },
    commit: { name: 'Last commit', value: measures.commit, tried: () => true, title: 'The newest commit on the main branch', more: true, show: e => state.signal(e.id) },
  };
  return columns;
};

/** The value of a runtime that can be compared with others, undefined without one. */
export const fairValue = (column, e) => (column.ofJavaScript && !e.runsJavaScript ? undefined : (column.fair ?? column.value)(e));

/** The figures of a runtime as [ name, text ]. */
export const figuresOf = (columns, e) => Object.values(columns).filter(x => !x.show && (!x.ofJavaScript || e.runsJavaScript)).flatMap(({ name, value, text }) => {
  const x = value(e);
  if (x === undefined) return [];
  const shown = text(x, e);
  return [[name, shown.textContent ?? shown]];
});
