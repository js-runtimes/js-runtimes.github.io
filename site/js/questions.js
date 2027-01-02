// The questions at the top of the page. Their answers decide which runtimes the whole page shows.
import { featureGroups } from './features.js';
import { categories } from './ui.js';

const has = (engine, group, value) => !!engine.groups[group]?.includes(value);

/** A subset can run existing code too if it aims at that of npm or Node.js. */
const runsExisting = (engine, language) => has(engine, 'accepts', language) || (has(engine, 'accepts', `${language}-subset`) && engine.groups.compatible.length > 0);
const whole = engine => has(engine, 'accepts', 'js') || has(engine, 'accepts', 'ts');

/** Asks this only of the compilers to WebAssembly, and leaves the others alone. */
export const ofWasm = fits => e => !has(e, 'output', 'wasm') || fits(e);

const atLeast = (measure, id, label, limit, hint) => [id, label, (e, _, reaches) => reaches(e, measure, x => x >= limit), hint];
const atMost = (measure, id, label, limit, hint) => [id, label, (e, _, reaches) => reaches(e, measure, x => x <= limit), hint];

/** Runtimes with which our program for a feature works. */
const works = (id, label, hint) => [id, label, (e, _, reaches) => reaches(e, 'features', x => x.includes(id)), hint];

/** What the order of the table can go by, and its name. */
export const PRIORITIES = { conformance: 'ECMAScript', packages: 'npm packages', speed: 'Speed', size: 'Small size', start: 'Quick start', node: 'Node.js', typescript: 'TypeScript' };

/**
 * Each answer: [ id, label, which runtimes it leaves, hint ]. The third one also gets the answers so far, and
 * `reaches(engine, measure, test)`, which tells whether a number of measures.js is good enough. Without an answer a question leaves all of them. Questions with `when` come up only then, where `wasm` says that the page shows WebAssembly,
 * those with `several` take more than one answer, but for the one that stands `alone`, and `more` holds those that few need. `matters` says which of PRIORITIES counts more for the order then: always the same one, or one by the answer.
 */
export const questions = [
  { id: 'first', text: 'What matters most to you?', several: true, matters: Object.fromEntries(Object.keys(PRIORITIES).map(id => [id, id])), answers: Object.entries(PRIORITIES).map(([id, name]) => [id, name, () => true, 'Counts three times in the overall mark that the table is sorted by. It hides nothing.']) },
  { id: 'language', matters: { ts: 'typescript' }, text: 'Which languages do you write?', several: true, alone: 'new', answers: [
    ['js', 'JavaScript', e => has(e, 'language', 'javascript')],
    ['ts', 'TypeScript', e => has(e, 'language', 'typescript') && !has(e, 'language', 'new')],
    ['new', 'A TypeScript derivative', e => has(e, 'language', 'new'), 'Languages of their own that come from TypeScript. They run neither JavaScript nor TypeScript as it is.'],
  ] },
  { id: 'code', matters: { npm: 'packages', node: 'node' }, text: 'Which existing code must run?', answers: [
    ['own', 'Our own', (e, { language }) => {
      const written = (language ?? []).filter(x => x !== 'new');
      return written.length ? written.every(x => runsExisting(e, x)) : runsExisting(e, 'js') || runsExisting(e, 'ts');
    }, 'All that take the whole language, and the subsets that aim at existing code, which may need changes.'],
    ['npm', 'npm packages', e => has(e, 'accepts', 'js') || has(e, 'compatible', 'npm'), 'All that take the whole of JavaScript, after a bundler where they don\'t load packages themselves, and the subsets that aim at packages.'],
    ['node', 'Programs for Node.js', e => has(e, 'compatible', 'node'), 'Node.js itself and all that aim at offering its modules.'],
  ] },
  { id: 'works', text: 'Which features must work?', several: true, answers: Object.values(featureGroups).flat().map(feature => works(...feature)) },
  { id: 'target', text: 'What should come out?', answers: [
    ['source', 'Nothing, run the source', e => has(e, 'runs', 'interpreter') && !has(e, 'runs', 'aot') && !e.groups.output],
    ['native', 'A native program', e => has(e, 'output', 'native')],
    ['wasm', 'WebAssembly', e => has(e, 'output', 'wasm')],
    ['c', 'C or C++', e => has(e, 'output', 'c') || has(e, 'output', 'cpp'), 'Source code that you can compile for any platform with its own tools. Only compilers that hand it out, not those that use C inside.'],
  ] },
  { id: 'host', text: 'What is missing in the host?', part: true, several: true, when: ({ wasm }) => wasm, answers: [
    ['3', 'WebAssembly 3.0', ofWasm(e => e.wasmVersion <= 2), 'Leaves the compilers that need neither garbage collection nor exceptions.'],
    ['js', 'JavaScript', ofWasm(e => e.host === 'wasi'), 'Leaves the compilers whose modules are known to need nothing but WASI, as in Wasmtime.'],
  ] },
  { id: 'memory', text: 'Which memory should it use?', part: true, when: ({ wasm }) => wasm, answers: [
    ['gc', 'GC', ofWasm(e => has(e, 'wasm', 'gc')), 'The garbage collector of the host manages the objects.'],
    ['linear', 'Linear memory', ofWasm(e => has(e, 'wasm', 'linear')), 'The modules manage their own memory, so any host can run them.'],
  ] },
  { id: 'features', text: 'Which features should it use?', part: true, several: true, when: ({ wasm }) => wasm, answers: [
    ['exceptions', 'Exceptions', ofWasm(e => has(e, 'wasm', 'exceptions'))],
    ['simd', 'SIMD', ofWasm(e => has(e, 'wasm', 'simd'))],
    ['threads', 'Threads', ofWasm(e => has(e, 'wasm', 'threads')), 'Threads are not part of any version of WebAssembly, a host has them or not.'],
  ] },
  { id: 'conformance', matters: 'conformance', text: 'How much of test262 must it pass?', answers: ['50', '80', '90', '98'].map(share => atLeast('conformance', share, `${share}% or more`, share / 100, 'Of the tests for the ECMAScript standard.')) },
  { id: 'edition', matters: 'conformance', text: 'Which ECMAScript must it support?', answers: [[2015, 'ES2015'], [2020, 'ES2020'], [2023, 'ES2023'], [2026, 'ES2026']].map(([year, name]) => atLeast('edition', `${year}`, `${name} or newer`, year, 'At least 90% of the tests pass, for this edition and for every one before.')) },
  { id: 'packages', matters: 'packages', text: 'How many npm packages must work?', answers: ['50', '80', '90'].map(share => atLeast('packages', share, `${share}% or more`, share / 100, 'Of the most downloaded packages, which we try with every runtime.')) },
  { id: 'speed', matters: 'speed', text: 'How fast must it be?', answers: [['1', 'As fast as V8', .995], ['3', 'A third of V8\'s speed or more', 1 / 3], ['10', '10% of V8\'s speed or more', .1], ['100', '1% of V8\'s speed or more', .01]].map(([id, label, limit]) =>
    atLeast('speed', id, label, limit, 'At the programs that are chosen above the chart, on the same machine.')) },
  { id: 'size', matters: 'size', text: 'How small must it be?', answers: [['10', 'Below 10 MB', 1e7], ['1', 'Below 1 MB', 1e6], ['01', 'Below 100 kB', 1e5]].map(([id, label, limit]) =>
    atMost('size', id, label, limit, 'Of the program that is chosen above the chart, with or without its runtime as chosen there.')) },
  { id: 'stars', text: 'How well known must it be?', answers: [['100', '100 GitHub stars'], ['1000', '1,000 stars'], ['10000', '10,000 stars']].map(([id, label]) => atLeast('stars', id, label, +id)) },
  { id: 'active', text: 'How active must it be?', answers: [['30', 'Commits within 30 days', 30], ['365', 'Within a year', 365]].map(([id, label, days]) => [id, label, (e, _, reaches) => reaches(e, 'commit', x => Date.now() - x < days * 864e5)]) },
  { id: 'sandbox', text: 'Do you need a sandbox?', more: true, answers: [
    ['yes', 'Yes', e => has(e, 'output', 'wasm') || e.id === 'xs'],
  ] },
  { id: 'around', text: 'What should it separate?', more: true, part: true, when: ({ sandbox }) => !!sandbox, answers: [
    ['program', 'The program from its host', e => has(e, 'output', 'wasm'), 'A WebAssembly module reaches only what its host gives it.'],
    ['modules', 'The modules of the program', e => has(e, 'output', 'wasm') || e.id === 'xs', 'With WebAssembly, build each module as one of its own: they share only what the host links. XS has Compartments for modules inside a program. The library SES brings these to other engines with all of ECMAScript.'],
  ] },
  { id: 'runs', text: 'How should it run code?', more: true, several: true, answers: ['interpreter', 'jit', 'aot', 'engine', 'engine_aot'].map(id => [id, { interpreter: 'Interpreted', jit: 'JIT compiled', aot: 'Compiled ahead of time', engine: 'By a JavaScript engine', engine_aot: 'By an engine, compiled ahead of time' }[id], e => has(e, 'runs', id), `${categories[id][1]}.`]) },
  { id: 'engine', text: 'May it contain an engine?', more: true, answers: [
    ['no', 'No, only compiled code', e => has(e, 'standalone', 'yes'), 'What it compiles runs without a JavaScript engine, neither beside it nor inside it.'],
  ] },
  { id: 'part', text: 'How much of the language?', more: true, answers: [
    ['all', 'All of it', whole, 'Aims at the whole of JavaScript or TypeScript.'],
    ['subset', 'A subset', e => !whole(e) && !has(e, 'language', 'new'), 'Takes only a part of JavaScript or TypeScript.'],
  ] },
];

/** Answers to start with, for what people often look for. */
export const starts = [
  ['Embed a small engine', { size: ['10'], runs: ['interpreter'], target: ['source'] }],
  ['Compile to WebAssembly', { target: ['wasm'] }],
  ['Make a native program', { target: ['native'] }],
  ['Run npm packages', { packages: ['90'] }],
  ['Run Node.js programs', { code: ['node'] }],
  ['Compile TypeScript', { language: ['ts'], runs: ['aot'], part: ['all'] }],
];

/** The answers that count, as they are in the list. */
export const chosen = ({ id, when, answers }, given) => (!when || when(given) ? answers.filter(([answer]) => given[id]?.includes(answer)) : []);
/** What the answers ask for, of PRIORITIES. */
export const prioritiesOf = given => new Set(questions.flatMap(question => chosen(question, given).map(([answer]) => question.matters?.[answer] ?? (typeof question.matters === 'string' ? question.matters : undefined))).filter(Boolean));
/** Whether an engine fits to the answers. */
export const fits = (engine, given, reaches) => questions.every(question => chosen(question, given).every(([, , leaves]) => leaves(engine, given, reaches)));
