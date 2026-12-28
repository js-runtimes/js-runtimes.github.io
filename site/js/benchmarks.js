// The programs that the page measures, in the order of the page, and which of them the speed and the size stand for.
import { $, el, setAddress } from './ui.js';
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

const asked = new URLSearchParams(location.search);
const known = (name, values, usual) => (values.includes(asked.get(name)) ? asked.get(name) : usual);
const [OCTANE] = benchmarks.map(({ id }) => id);
const choice = {
  benchmark: known('benchmark', [...benchmarks.map(({ id }) => id), ...Object.keys(programNames).filter(x => x !== ONE_LINE)], OCTANE),
  sized: known('sized', Object.keys(programNames), ONE_LINE),
  runtime: known('runtime', ['with', 'without'], ''),
};

/** The program whose size counts. */
export const sizedProgram = () => choice.sized;
/** Whether the size of a program in WebAssembly holds its host. */
export const countsHost = () => choice.runtime === 'with';
/** Whether the size of an engine holds what runs its program. Without a choice it does, but for the host of WebAssembly. */
export const countsRuntime = e => (isWasm(e) ? countsHost() : choice.runtime !== 'without');
/** The programs that the speed stands for: `ids`, their `name`, and whether it is only `one`. For Octane, which the languages of their own can't run, those get the `ported` programs. */
export const speedPrograms = ported => {
  const suite = benchmarks.find(({ id }) => id === (ported && choice.benchmark === OCTANE ? PORTED : choice.benchmark));
  return suite ? { ids: suite.programs.map(({ program }) => program), name: suite.title } : { ids: [choice.benchmark], name: programNames[choice.benchmark], one: true };
};
/** Answers what `f` does while speed and size stand for one `program`, whatever is chosen. */
export const withProgram = (program, f) => {
  const { benchmark, sized } = choice;
  Object.assign(choice, { benchmark: program, sized: program });
  try { return f(); } finally { Object.assign(choice, { benchmark, sized }); }
};
/** Whether ported programs stand beside the same ones in JavaScript. */
export const comparesPorted = () => choice.benchmark !== OCTANE;

/** The menus for all that. `wasm()` tells whether the page shows WebAssembly, `host()` where it runs. */
export const drawChoices = (measured, { wasm, host }, onchange) => {
  const there = new Set(measured.map(({ program }) => program));
  const suites = benchmarks.map(suite => ({ ...suite, programs: suite.programs.filter(({ program }) => there.has(program)) })).filter(({ programs }) => programs.length);
  const option = (value, text) => el('option', { value, text });
  const set = (name, value, usual) => { choice[name] = value; setAddress(name, value !== usual && value); onchange(); };
  const menu = (id, name, usual, options) => {
    $(id).replaceChildren(...options);
    $(id).value = choice[name];
    $(id).onchange = ({ target }) => set(name, target.value, usual);
  };
  const groups = first => suites.map(({ id, title, programs }) => el('optgroup', { label: title }, ...(first ? [option(id, `${title}, all ${programs.length}`)] : []), ...programs.map(({ program, full }) => option(program, full))));
  menu('benchmark', 'benchmark', OCTANE, groups(true));
  menu('sized', 'sized', ONE_LINE, [option(ONE_LINE, 'a one-line program'), ...groups(false)]);
  const usual = wasm() ? 'without' : 'with', box = $('with-runtime');
  box.checked = (choice.runtime || usual) === 'with';
  box.onchange = () => { const value = box.checked ? 'with' : 'without'; set('runtime', value === usual ? '' : value, ''); };
  $('with-runtime-name').textContent = wasm() ? `with the host, ${host()}` : 'with the runtime';
};
