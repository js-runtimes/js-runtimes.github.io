// What the runtimes are compared by: the columns of the overview, which the lists of the best and the charts use, too.
import { compact, duration, el, limitOf, percent, REFERENCE, shareOfV8, size, starred } from './ui.js';
import { originOf, startOf } from './about.js';
import { abilities, usedIn } from './adoption.js';
import { comparesPorted, countsHost, countsRuntime, isInLanguages, KINDS_OF_CODE, sizedPrograms, speedPrograms, timingName, timingTitle, withPrograms } from './benchmarks.js';
import { isWasm } from './engines.js';
import { HOSTS } from './hosts.js';
import { sampleOf } from './node.js';
import { wasiShare } from './wasi.js';
import { isPorted, sizedBy, speedOf, stepOf } from './results.js';

/** What stands for TypeScript at one without a number. */
const typeScriptOf = ({ groups: { accepts } }) => (accepts?.includes('new') ? 'new language' : 'not measured');

export const columnsBy = (state, { programs, packages, node, wasi }) => {
  const { ran, parts, time, shares } = speedOf(programs), { measures } = state;
  /** Whether a program does not exist in the language of an engine that we measure. */
  const isNotFor = e => program => isPorted(e.id) && state.isMeasured(e) && !isInLanguages(program);
  const hasNoneOf = programsFor => e => programsFor(isPorted(e.id)).ids.every(isNotFor(e));
  const sized = sizedBy(programs), lacksSize = e => sized(e).ran.length < sized(e).are;
  /** Whether only the source is left of a program, as its engine does not count. */
  const isSource = e => !countsRuntime(e) && sized(e).ran.some(({ compile }) => !compile);
  const sizeNote = e => {
    const { ran: right, are, tried } = sized(e);
    if (!right.length) return tried ? 'fails' : undefined;
    return [lacksSize(e) && `${right.length} of ${are} programs`, isSource(e) ? 'its source' : !isWasm(e) && !countsRuntime(e) ? 'runtime inside' : isWasm(e) && countsRuntime(e) && `with ${HOSTS[state.host()]}`].filter(Boolean).join(', ') || undefined;
  };
  const partial = e => [ran(e.id) && duration(time(e.id)), ran(e.id) < parts(e.id) && (parts(e.id) === 1 ? 'no timing' : `${ran(e.id)} of ${parts(e.id)} programs`), ran(e.id) && isPorted(e.id) && 'ported programs'].filter(Boolean).join(', ');
  const start = e => startOf(e.id, state.project(e.id).firstCommitAt);
  const notOnNpm = e => ({ v8: 'inside Node.js' })[e.id] ?? 'not on npm';
  /** What the table compares: name, value (undefined if not known), text, what the title says, whether more is better,
   *  whether an engine was tried, what stands there if there is `none`, a `note` below it, what the title of a cell says `about` it, a `limit` behind an asterisk, and what makes a part of a whole out of the value, which gets a colour, and which share of its programs is `done`. Other values get a bar.
   *  `runs` says which programs the number comes from, and stands with the name; `results` is where they are shown one by one. `logo` stands above the name. `scale` is how a chart shows it: from the smallest to the largest value that is there, up to a `limit`, or the `whole` from 0 to 1. With `log` it has steps of ten where the reader did not choose linear axes, and these `ticks`. `edges` are the values in the middle and at the corner of the triangle. `fair` is the value where it is only good to show if it can be compared. */
  const columns = {
    typescript: { name: 'TypeScript', logo: 'typescript', value: measures.typescript, tried: () => true, none: typeScriptOf, text: x => percent(x, 1), title: 'Programs made of the TypeScript compiler’s own tests that run right as they are. This is our own method, there is no official one. “New language” is one that comes from TypeScript and can’t run its programs', more: true, scale: { whole: true, ticks: [0, .2, .4, .6, .8, 1], label: x => `${Math.round(100 * x)}%` }, part: x => x || undefined, note: e => e.groups.accepts?.includes('ts-subset') && 'subset' },
    conformance: { name: 'ECMAScript', runs: 'test262', results: '#conformance', logo: 'javascript', ofJavaScript: true, value: measures.conformance, tried: e => e.index !== undefined, text: x => percent(x, 1), title: 'Tests of test262 that pass, and below it the newest edition that it supports: it passes at least 90% of the tests for this edition, and of those for every edition before', more: true, scale: { limit: 1, label: x => `${+(100 * x).toFixed(2)}%`, edges: [0, 1] }, part: x => x, limit: e => limitOf(e, state.scope()),
      note: e => { const { edition, open } = measures.supports(e) ?? {}; return e.index === undefined ? undefined : edition ? `${edition.name}${open ? ' or newer' : ''}` : open ? 'not known' : 'below ES5'; },
      about: e => { const { open, next, share } = measures.supports(e) ?? {}; return open ? `Too few tests of ${open.name} were run to tell` : next && `${next.name}: ${percent(share, 1)} of its tests`; } },
    ...(node && { node: { name: 'Node compatibility', runs: 'Node.js unit tests', results: '#node', ofJavaScript: true, value: measures.node, tried: e => node.engines[e.id], text: x => percent(x, 1), title: `The tests of Node.js ${node.node.slice(1)} itself that Node.js passes without options: how many of them work. Many runtimes do not aim at the modules of Node.js`, more: true, scale: { whole: true, ticks: [0, .2, .4, .6, .8, 1], label: x => `${Math.round(100 * x)}%` }, part: x => x, note: e => (e.id === 'node' ? 'its own tests' : sampleOf(node, e) && `sample of ${sampleOf(node, e)}`) } }),
    ...(wasi && { wasi: { name: 'WASI', runs: `${wasi.programs.length} programs`, results: '#wasi', value: wasiShare(wasi, state.host), tried: () => true, text: x => `${Math.round(x * wasi.programs.length)} of ${wasi.programs.length}`, title: 'Of our programs that ask something of the system through WASI, such as files and clocks, those that work. Only for WebAssembly', more: true, scale: { whole: true, ticks: [0, .2, .4, .6, .8, 1], label: x => `${Math.round(100 * x)}%` }, part: x => x } }),
    ...(packages && { packages: { name: 'npm packages', ofJavaScript: true, value: measures.packages, tried: e => packages.engines[e.id], text: x => `${Math.round(x * packages.packages.length)} of ${packages.packages.length}`, title: 'Of the most downloaded npm packages, those that work', more: true, scale: { whole: true, ticks: [0, .2, .4, .6, .8, 1], label: x => `${Math.round(x * packages.packages.length)}` }, part: x => x } }),
    ...(packages && { frees: { name: 'Frees memory', ofJavaScript: true, value: e => { const x = measures.features(e); return x && x.includes('collection') + x.includes('cycles'); }, tried: e => packages.engines[e.id], text: x => ['no', 'not cycles', 'yes'][x], title: 'Whether it frees the memory of objects that are no longer used, tried with a program that makes many', more: true, part: x => x / 2 } }),
    ...(programs && {
      ...(parts('v8') && { speed: {
        name: 'Speed', results: '#programs', value: measures.speed, shares: e => shares(e.id), parts: e => parts(e.id), done: e => shares(e.id).length / parts(e.id), text: shareOfV8, more: true, part: x => Math.min(1, x), note: partial,
        get runs() { const { name, one } = speedPrograms(); return `${timingName()}, ${one ? name : `${name}, ${parts('v8')} programs`}`; },
        get title() { return `Speed at ${speedPrograms().name} as a share of V8's on the same machine, so 200% is twice as fast as V8 and 50% half as fast${speedPrograms().one ? '' : `: the median of ${parts('v8')} programs`}. Derivatives of TypeScript run ported programs, and only those of Are We Fast Yet`; },
        tried: e => ran(e.id) !== undefined, none: e => (hasNoneOf(speedPrograms)(e) ? 'not ported' : undefined),
        fair: e => ((isPorted(e.id) && !comparesPorted()) || ran(e.id) < parts(e.id) ? undefined : measures.speed(e)), scale: { log: true, ticks: [.0001, .001, .003, .01, .03, .1, .3, 1, 3, 10], label: x => `${+(100 * x).toFixed(2)}%`, edges: [.01, 1] } } }),
      size: {
        name: 'Size', value: measures.size, done: e => sized(e).ran.length / sized(e).are, text: size, note: sizeNote,
        get runs() { const { name, one } = sizedPrograms(); return `${one ? name : `${name}, ${sized(state.engine(REFERENCE)).are} programs`}${countsHost() ? ', with the host' : countsRuntime(state.engine(REFERENCE)) ? '' : ', without the runtime'}`; },
        get title() { const { name, one } = sizedPrograms(); return `${one ? `The size of: ${name}` : `The median of the sizes of ${sized(state.engine(REFERENCE)).are} programs, ${name}`}, ${countsRuntime(state.engine(REFERENCE)) ? `with the runtime that each needs, for WebAssembly ${countsHost() ? 'with' : 'without'} the host` : 'without the runtime beside it. Where the runtime is inside the program, it can’t be left out'}`; },
        tried: e => sized(e).tried || hasNoneOf(sizedPrograms)(e), none: e => (hasNoneOf(sizedPrograms)(e) ? 'not ported' : undefined),
        fair: e => (isSource(e) || lacksSize(e) || (isPorted(e.id) && !sizedPrograms().one && !comparesPorted()) ? undefined : measures.size(e)), scale: { log: true, ticks: [1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9], label: size, edges: [1e8, 1e5] } },
    }),
    stars: { name: 'GitHub stars', value: measures.stars, tried: () => true, text: starred, title: 'Stars of the whole project', more: true, scale: { log: true, ticks: [1, 10, 100, 1e3, 1e4, 1e5, 1e6], label: compact } },
    downloads: { name: 'npm downloads', value: e => state.project(e.id).downloads, tried: () => true, none: notOnNpm, text: x => compact(x), title: 'Downloads from npm in the last week, of the whole project', more: true, scale: { log: true, ticks: [1, 10, 100, 1e3, 1e4, 1e5, 1e6, 1e7], label: compact } },
    dependents: { name: 'Used by', value: e => state.project(e.id).dependentPackages, tried: () => true, none: notOnNpm, text: x => `${compact(x)} packages`, title: 'Packages on npm that need it, and public projects that do, as counted by ecosyste.ms', more: true, plain: true, about: () => undefined,
      note: e => { const { dependentProjects } = state.project(e.id); return dependentProjects && `${compact(dependentProjects)} projects`; } },
    used: { name: 'Used in', inWindow: false, value: e => usedIn(e.id) && 1, tried: () => true, none: () => '', text: (_, e) => el('a', { href: usedIn(e.id)[1], text: usedIn(e.id)[0] }), title: 'A known product that runs it, with the source', more: true, plain: true, note: () => undefined, about: () => undefined },
    ...Object.fromEntries(Object.entries({ threads: ['Threads', 'Whether a program can run on several cores at the same time'], simd: ['SIMD', 'Whether it can calculate several numbers with one instruction, because the compiler decides so or the program asks for it'] }).map(([id, [name, title]]) =>
      [id, { name, title, more: true, plain: true, value: e => { const known = abilities[id](e.id); return known && +known[0]; }, tried: () => true, none: () => 'unknown', text: x => (x ? 'yes' : 'no'), note: () => undefined, about: e => abilities[id](e.id)[1] }])),
    started: { name: 'Started', value: e => start(e).at, tried: () => true, text: (_, e) => start(e).text, title: 'When the project was started or became public, the oldest first', plain: true, note: () => undefined, about: e => originOf(e.id, state.project(e.id).firstCommitAt).join('. ') },
    commit: { name: 'Last commit', value: measures.commit, tried: () => true, title: 'The newest commit on the main branch', more: true, show: e => state.signal(e.id) },
  };
  return columns;
};

const deviation = values => { const mean = values.reduce((a, b) => a + b) / values.length; return Math.sqrt(values.reduce((sum, x) => sum + (x - mean) ** 2, 0) / (values.length - 1)); };
const asShare = x => `${100 * x < 9.95 ? +(100 * x).toPrecision(2) : Math.round(100 * x)}%`;
/** The speed at all programs of a `kind` of code. Below it stands how much the programs differ, and `tip` says it in words. */
const speedAtKind = (speed, kind, name, timing) => {
  const { all } = KINDS_OF_CODE[kind], within = f => withPrograms(all, f, '', timing), asked = f => (...args) => within(() => f(...args));
  const spread = asked(e => { const known = speed.shares(e); return known.length > 2 ? deviation(known) : 0; });
  return { ...within(() => ({ ...speed })), name, ...Object.fromEntries(['value', 'fair', 'tried', 'none', 'done'].map(name => [name, asked(speed[name])])),
    get runs() { return within(() => `${timing ? 'speed vs V8' : timingName()}, median of ${speed.parts({ id: REFERENCE })} programs`); },
    get title() { return within(() => `${timing ? `${timingTitle()} ` : ''}${speed.title}`); },
    note: asked(e => { const known = speed.shares(e).length, all = speed.parts(e); return [known >= all / 2 && spread(e) > 0 && `± ${asShare(spread(e))}`, known < all && speed.tried(e) && `${known} of ${all} programs`].filter(Boolean).join(', ') || undefined; }),
    tip: asked(e => {
      const known = speed.shares(e), all = speed.parts(e);
      return known.length ? [`Slowest ${asShare(Math.min(...known))}, fastest ${asShare(Math.max(...known))} of V8’s speed`, `${all} programs${known.length < all ? `, ${all - known.length} without a comparable time` : ''}`, ...(speed.note(e)?.includes('ported') ? ['Its own versions of the programs'] : [])] : undefined;
    }) };
};
/** The columns with one for the speed at each kind of code, in place of the chosen programs. */
export const columnsByKind = ({ speed, ...columns }) => (speed ? { ...Object.fromEntries(Object.entries(KINDS_OF_CODE).map(([kind, { title }]) => [`speed_${kind}`, speedAtKind(speed, kind, `Speed, ${title.toLowerCase()}`)])), ...columns } : columns);

/** What happens before a program does its work, one after the other: its name, what it is, and where it takes no time of its own. */
const STEPS = {
  compile: ['Compile time', 'How long building the finished program takes. Engines that read the source compile while they run'],
  start: ['Startup', 'From starting the process to the first line of the program', [1000, 1]],
  load: ['Init', 'How long the program takes to load its packages, before it does its work. The clock counts whole milliseconds'],
};
const stepColumn = (programs, step) => {
  const [name, title, edges] = STEPS[step], of = e => withPrograms(KINDS_OF_CODE.real.all, () => stepOf(programs, step)(e.id));
  return { name, runs: 'median, real-world code', results: '#programs', title: `${title}. The median of the programs of real-world code, on GitHub’s machines, which differ a little`, value: e => of(e).middle, fair: e => { const { ran, are, middle } = of(e); return ran < are ? undefined : middle; },
    text: x => (x < 1 && step === 'load' ? '< 1 ms' : duration(x)), tried: e => programs.programs.some(({ engines }) => engines[e.id]), done: e => of(e).ran / of(e).are, scale: { log: true, edges },
    note: e => { const { ran, are } = of(e); return ran && ran < are ? `${ran} of ${are} programs` : undefined; },
    tip: e => { const { ran, least, most } = of(e); return ran > 1 ? [`From ${duration(least)} to ${duration(most)}`] : undefined; } };
};
/** The columns of the table: in place of the speed at the chosen programs what building, starting and running takes, one after the other. */
export const tableColumns = ({ speed, ...columns }, programs) => {
  if (!speed) return columns;
  const runs = kind => [['cold', 'Cold'], ['warm', 'Warm']].map(([timing, name]) => [`${timing}_${kind}`, speedAtKind(speed, kind, kind === 'real' ? name : `${name}, ${KINDS_OF_CODE[kind].title.toLowerCase()}`, timing)]);
  return Object.fromEntries(Object.entries(columns).flatMap(entry => (entry[0] === 'size' ? [...Object.keys(STEPS).map(step => [step, stepColumn(programs, step)]), ...runs('real'), entry, ...runs('micro')] : [entry])));
};
/** Where a value is between the worst one that counts (0) and the best (1): in the triangle its middle and its edge. */
export const reach = ({ scale: { log, edges = [0, 1] } }, x) => {
  const f = log ? Math.log : Number, [worst, best] = edges.map(f);
  return Math.min(1, Math.max(0, (f(x) - worst) / (best - worst)));
};
/** The name of a column with the programs that its numbers come from. */
export const nameWithRuns = ({ name, runs }) => (runs ? `${name} (${runs})` : name);

/** The value of a runtime that can be compared with others, undefined without one. */
export const fairValue = (column, e) => (column.ofJavaScript && !e.runsJavaScript ? undefined : (column.fair ?? column.value)(e));
/** The same, also where the value is only good to show, such as a speed from fewer programs. */
export const anyValue = (column, e) => (column.ofJavaScript && !e.runsJavaScript ? undefined : column.value(e));

/** Which runtimes are among the three best by a column, as a Map of ids to columns. V8 does not take a place from the ones
 *  that are compared with it, and with less than four numbers nobody stands out. */
export const bestBy = (columns, engines) => {
  const best = new Map();
  for (const column of columns.filter(x => x.scale)) {
    const known = engines.filter(e => e.id !== REFERENCE).map(e => [e.id, fairValue(column, e)]).filter(([, x]) => x); // 0% is never among the best
    if (known.length < 4) continue;
    const third = known.map(([, x]) => x).sort((a, b) => (column.more ? b - a : a - b))[2];
    for (const [id, x] of known) if (column.more ? x >= third : x <= third) best.set(id, [...best.get(id) ?? [], column]);
  }
  return best;
};

/** The figures of a runtime as [ name, text ]. */
export const figuresOf = (columns, e) => Object.values(columns).filter(x => !x.show && x.inWindow !== false && (!x.ofJavaScript || e.runsJavaScript)).flatMap(column => {
  const { value, text, note } = column;
  const x = value(e);
  if (x === undefined) return [];
  const shown = text(x, e);
  return [[nameWithRuns(column), [shown.textContent ?? shown, note?.(e)].filter(Boolean).join(', ')]];
});
