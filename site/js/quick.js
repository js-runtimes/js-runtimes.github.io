// The switches above the tables. In most rows a runtime has some of the values, and it goes when all of these are off. In the
// row `needs` it is the other way round: nothing is on at first, and a runtime must fit to all that is.
import { el } from './ui.js';
import { ofWasm, questions } from './questions.js';
import { abilities, isMaintained, readiness } from './adoption.js';

const has = (e, group, value) => !!e.groups[group]?.includes(value);
const isWasm = e => has(e, 'output', 'wasm'), compiles = e => has(e, 'runs', 'aot');
const existing = Object.fromEntries(questions.find(({ id }) => id === 'code').answers.map(([id, , fits]) => [id, fits]));

/** Each row: { id, title, values: { id: label }, of(engine, measures) }, where `of` gives the values of a runtime, as a list where
 *  several must be on together, and none if the row is not about it. The row `part` only
 *  divides one value of another row and stands behind it, as long as that one is on. */
const rows = [
  { id: 'engine', title: 'Engines', values: { jit: 'With a JIT compiler', interpreter: 'Interpreters' }, of: e => (compiles(e) ? [] : [has(e, 'runs', 'jit') ? 'jit' : 'interpreter']) },
  { id: 'target', title: 'Compilers to', values: { native: 'Native', wasm: 'WebAssembly' }, of: e => (compiles(e) ? [isWasm(e) ? 'wasm' : 'native'] : []),
    part: { id: 'memory', of: e => (compiles(e) && isWasm(e) ? [has(e, 'wasm', 'gc') ? 'gc' : 'linear'] : []), title: 'Memory of the WebAssembly', behind: 'wasm', values: { gc: 'GC', linear: 'Linear' } } },
  { id: 'language', title: 'Language', values: { js: 'JavaScript', ts: 'TypeScript', subset: 'Include subsets', derivative: 'Include incompatible derivatives' },
    of: e => (e.groups.accepts ?? []).map(x => ({ 'js-subset': ['js', 'subset'], 'ts-subset': ['ts', 'subset'], new: ['ts', 'derivative'] })[x] ?? x) },
  { id: 'frees', title: 'Garbage collection', values: { yes: 'Yes', no: 'No', unknown: 'Not measured' }, of: (e, { features }) => { const works = features(e); return [!works ? 'unknown' : works.includes('collection') ? 'yes' : 'no']; } },
];
const groups = rows.flatMap(({ part, ...row }) => [row, ...(part ? [part] : [])]);
/** What can be asked for: the label and whether a runtime fits. `project(id)` is what is known of its project. */
const wants = {
  js: ['JavaScript', e => has(e, 'accepts', 'js')], ts: ['TypeScript', e => has(e, 'accepts', 'ts')],
  npm: ['npm packages', existing.npm], node: ['Node.js', existing.node],
  production: ['Ready for production', (e, _, project) => !!readiness(e.id, project(e.id)), 'Version 1.0 or later is released, or a released product that we know of runs it. The window of a runtime tells which.'],
  maintained: ['Actively maintained', (e, _, project) => isMaintained(project(e.id)), 'A commit in the last 90 days'],
  threads: ['Threads', ofWasm(e => abilities.threads(e.id)?.[0]), 'A program can run on several cores at the same time'],
  simd: ['SIMD', ofWasm(e => abilities.simd(e.id)?.[0]), 'It can calculate several numbers with one instruction'],
  component: ['Components only', ofWasm(e => has(e, 'wasm', 'component')), 'The tool puts out a component of the WebAssembly component model, not only a description of one'],
};
/** What concerns only WebAssembly: it is there, and counts, only while the page shows that. */
const WASM_NEEDS = ['component', 'threads', 'simd'], WASM_VALUES = ['memory-gc', 'memory-linear'];
const known = new Set(groups.flatMap(({ id, values }) => Object.keys(values).map(value => `${id}-${value}`)));

/** Puts the kinds of runtimes into `node` and the rest into `more`. Starts with `without`, the names that are off, such as target-wasm, and with what is needed. `keeps(engine)` tells whether it stays, and `forget()` takes back what concerns only WebAssembly, for when `wasm()` is false. */
export const quickFilters = (node, more, { without, needs, wasm }, measures, project, onchange) => {
  const off = new Set(without.filter(x => known.has(x))), needed = new Set(needs.filter(x => x in wants));
  const boxes = [];
  /** A checkbox that puts `name` into the set or takes it out. It is on if `some` has the name, or has not (`whenOff`). */
  const box = (label, some, name, whenOff, title) => {
    const input = el('input', { type: 'checkbox', onchange: () => { if (input.checked === whenOff) some.delete(name); else some.add(name); onchange(); } });
    boxes.push(() => { input.checked = some.has(name) !== whenOff; });
    return el('label', { class: 'check', title }, input, label);
  };
  const want = id => box(wants[id][0], needed, id, false, wants[id][2]);
  const boxesOf = ({ id, values, part }) => Object.entries(values).flatMap(([value, label]) => {
    if (part?.behind !== value) return [box(label, off, `${id}-${value}`, true)];
    const behind = el('div', { class: 'part', role: 'group', 'aria-label': part.title }, ...boxesOf(part), want('component'));
    boxes.push(() => { behind.hidden = !wasm() || off.has(`${id}-${value}`); });
    return [box(label, off, `${id}-${value}`, true), behind];
  });
  const wantOfWasm = id => { const input = want(id); boxes.push(() => { input.hidden = !wasm(); }); return input; };
  const line = (title, inputs) => el('div', { role: 'group', 'aria-label': title }, el('span', { text: title }), el('div', {}, ...inputs));
  const draw = () => boxes.forEach(update => update());
  const [engines, compilers, ...others] = rows.map(row => line(row.title, boxesOf(row)));
  node.replaceChildren(engines, compilers);
  more.replaceChildren(...others, line('Compatible with', ['js', 'ts', 'npm', 'node'].map(want)), line('Show only', ['production', 'maintained'].map(want).concat(['threads', 'simd'].map(wantOfWasm))));
  return {
    off, needed, draw,
    forget: () => { WASM_NEEDS.forEach(id => needed.delete(id)); WASM_VALUES.forEach(name => off.delete(name)); },
    keeps: e => [...needed].every(id => wants[id][1](e, {}, project)) && groups.every(({ id, of }) => { const values = of(e, measures); return !values.length || values.some(x => [x].flat().every(value => !off.has(`${id}-${value}`))); }),
  };
};
