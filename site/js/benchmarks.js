// The programs that the page measures, in the order of the page, and which of them the speed and the size stand for.
import { $, el, segmented, setAddress } from './ui.js';
import { isWasm } from './engines.js';

/** The benchmarks and their programs. */
export const benchmarks = [
  { id: 'octane', title: 'Octane', prefix: 'octane-', names: { richards: 'Richards', deltablue: 'DeltaBlue', crypto: 'Crypto', raytrace: 'RayTrace', 'earley-boyer': 'EarleyBoyer', regexp: 'RegExp', splay: 'Splay', 'navier-stokes': 'NavierStokes' } },
  { id: 'awfy', title: 'Are We Fast Yet', prefix: 'awfy-', names: { richards: 'Richards', deltablue: 'DeltaBlue', json: 'Json', havlak: 'Havlak', cd: 'CD', nbody: 'NBody', mandelbrot: 'Mandelbrot', storage: 'Storage' } },
  { id: 'npm', title: 'npm packages', prefix: '', names: { acorn: 'Acorn', eslint: 'ESLint', lodash: 'lodash', marked: 'marked', prettier: 'Prettier', react: 'React', typescript: 'TypeScript', zod: 'zod' } },
].map(({ id, title, prefix, names }) => ({ id, title, programs: Object.entries(names).map(([program, name]) => ({ program: prefix + program, name, full: prefix ? `${title}: ${name}` : name })) }));
/** The program of one line. It belongs to no benchmark, its size and start say more than its speed. */
export const ONE_LINE = 'hello';
/** The names of the programs one by one. */
export const programNames = Object.fromEntries([...benchmarks.flatMap(({ programs }) => programs.map(({ program, full }) => [program, full])), [ONE_LINE, 'One line']]);
/** The benchmark that exists in the languages of their own, too. */
const PORTED = 'awfy';
export const isInLanguages = program => program === ONE_LINE || benchmarks.find(({ id }) => id === PORTED).programs.some(x => x.program === program);

/** The kinds of benchmarks: programs that people install from npm to use them, and those that were written to measure speed. `all` stands for all programs of a kind. */
const categories = [
  { all: 'npm', title: 'Real-world code', suites: ['npm'] },
  { all: 'micro', title: 'Microbenchmarks', suites: ['octane', 'awfy'] },
].map(category => ({ ...category, programs: benchmarks.filter(({ id }) => category.suites.includes(id)).flatMap(({ programs }) => programs) }));
const [REAL, MICRO] = categories;
/** The kinds of benchmarks by name: what stands for all of their programs. */
export const KINDS_OF_CODE = { real: REAL, micro: MICRO };

const asked = new URLSearchParams(location.search);
const known = (name, values, usual) => (values.includes(asked.get(name)) ? asked.get(name) : usual);
/** What stands for a group of programs, with their median. */
const groups = Object.fromEntries([...benchmarks, ...categories.map(({ all, ...x }) => ({ ...x, id: all }))].map(x => [x.id, x]));
const timings = {
  load: ['Cold + load', 'First call in a fresh process, including runtime initialization.'],
  cold: ['Cold execution', 'First call after loading, with no warm-up.'],
  warm: ['Warm execution', 'Second call in the same process, with the same input.'],
};
export const timing = () => choice.timing;
export const timingName = () => timings[timing()][0];
export const timingTitle = () => timings[timing()][1];
const choice = {
  timing: known('timing', Object.keys(timings), 'load'),
  benchmark: known('benchmark', [...Object.keys(groups), ...Object.keys(programNames).filter(x => x !== ONE_LINE)], REAL.all),
  sized: known('sized', Object.keys(programNames), ''), // the same as for the speed
  runtime: known('runtime', ['with', 'without'], ''),
};
/** The benchmarks in the order in which they are tried for a runtime that has no figures: real-world code first. */
export const SUITES = [REAL, ...benchmarks.filter(({ id }) => id === PORTED), ...benchmarks.filter(({ id }) => id !== PORTED && !REAL.suites.includes(id))].map(({ id, all, title }) => ({ id: id ?? all, title }));
export const chosen = () => ({ benchmark: choice.benchmark, sized: choice.sized });
/** Chooses without a change of the address. */
export const choose = settings => Object.assign(choice, settings);
const categoryNow = () => categories.find(({ all, suites, programs }) => all === choice.benchmark || suites.includes(choice.benchmark) || programs.some(({ program }) => program === choice.benchmark));
/** The names of the programs of the kind that is chosen. */
export const programsNow = () => categoryNow().programs.map(({ program }) => program);

/** Whether the size of a program in WebAssembly holds its host. */
export const countsHost = () => choice.runtime === 'with';
/** Whether the size of an engine holds what runs its program. Without a choice it does, but for the host of WebAssembly. */
export const countsRuntime = e => (isWasm(e) ? countsHost() : choice.runtime !== 'without');
/** The programs that the speed stands for: `ids`, their `name`, and whether it is only `one`. For a group with some that the languages of their own can't run, those get the `ported` programs. */
export const speedPrograms = ported => {
  const group = groups[ported && !comparesPorted() ? PORTED : choice.benchmark];
  return group ? { ids: group.programs.map(({ program }) => program), name: group.title } : { ids: [choice.benchmark], name: programNames[choice.benchmark], one: true };
};
/** The same for the size. */
export const sizedPrograms = ported => (choice.sized ? { ids: [choice.sized], name: choice.sized === ONE_LINE ? 'one-line program' : programNames[choice.sized], one: true } : speedPrograms(ported));
/** Answers what `f` does while the speed stands for a `benchmark` or a program with a `timing`, and the size for the same or for `sized`, whatever is chosen. */
export const withPrograms = (benchmark, f, sized = '', timing = choice.timing) => {
  const before = { ...choice };
  choose({ benchmark, sized, timing });
  try { return f(); } finally { choose(before); }
};
/** Whether ported programs stand beside the same ones in JavaScript. */
export const comparesPorted = () => !['octane', 'micro'].includes(choice.benchmark);

/** The menus for all that. `wasm()` tells whether the page shows WebAssembly, `host()` where it runs, `ported()` the names of the languages of their own that it shows. */
export const drawChoices = (measured, { wasm, host, ported }, onchange) => {
  const there = new Set(measured.map(({ program }) => program));
  const suites = benchmarks.map(suite => ({ ...suite, programs: suite.programs.filter(({ program }) => there.has(program)) })).filter(({ programs }) => programs.length);
  const option = (value, text) => el('option', { value, text });
  const set = (name, value, usual) => { choice[name] = value; setAddress(name, value !== usual && value); onchange(); };
  const menu = (id, name, usual, options) => {
    $(id).replaceChildren(...options);
    $(id).value = choice[name];
    $(id).onchange = ({ target }) => set(name, target.value, usual);
  };
  const category = categoryNow(), own = suites.filter(({ id }) => category.suites.includes(id)), count = some => some.reduce((sum, { programs }) => sum + programs.length, 0);
  const singles = some => some.map(({ title, programs }) => el('optgroup', { label: title }, ...programs.map(({ program, full }) => option(program, full))));
  segmented($('category'), categories.map(({ all, title }) => [all, title]), category.all, all => set('benchmark', all, REAL.all));
  for (const id of ['timing', 'programs-timing']) {
    menu(id, 'timing', 'load', Object.entries(timings).map(([key, [name]]) => option(key, name)));
  }
  const pending = timing() === 'warm' && !measured.some(({ engines }) => engines.v8?.warm > 0);
  $('timing-note').textContent = timings[timing()][1] + (pending ? ' Warm results have not been published yet.' : '');
  menu('benchmark', 'benchmark', REAL.all, [option(category.all, `the median of all ${count(own)}`), ...(own.length > 1 ? own.map(suite => option(suite.id, `the median of ${suite.title}, ${suite.programs.length}`)) : []), ...singles(own)]);
  menu('sized', 'sized', '', [option('', 'the same'), option(ONE_LINE, 'a one-line program'), ...singles(suites)]);
  const usual = wasm() ? 'without' : 'with', box = $('with-runtime');
  box.checked = (choice.runtime || usual) === 'with';
  box.onchange = () => { const value = box.checked ? 'with' : 'without'; set('runtime', value === usual ? '' : value, ''); };
  $('with-runtime-name').textContent = wasm() ? `with the host, ${host()}` : 'with the runtime';
  // the languages of their own have only some of the microbenchmarks
  const without = category === REAL ? ported() : [];
  $('choices-note').replaceChildren(...(without.length ? [`${new Intl.ListFormat('en').format(without)} can’t run this code, because ${without.length > 1 ? 'they are languages' : 'it is a language'} of their own. They have versions of Are We Fast Yet, `, el('button', { type: 'button', class: 'line', id: 'to-ported', text: 'among the microbenchmarks' }), '.'] : []));
  if (without.length) $('to-ported').onclick = () => set('benchmark', PORTED, REAL.all);
};
