// The switches above the tables. In most rows a runtime has some of the values, and it goes when all of these are off. In the
// row `needs` it is the other way round: nothing is on at first, and a runtime must fit to all that is.
import { el } from './ui.js';
import { questions } from './questions.js';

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
const compatible = {
  js: ['JavaScript', e => has(e, 'accepts', 'js')], ts: ['TypeScript', e => has(e, 'accepts', 'ts')],
  npm: ['npm packages', existing.npm], node: ['Node.js', existing.node],
};
const known = new Set(groups.flatMap(({ id, values }) => Object.keys(values).map(value => `${id}-${value}`)));

/** Starts with `without`, the names that are off, such as target-wasm, and with what is needed. `keeps(engine)` tells whether it stays. */
export const quickFilters = (node, { without, needs }, measures, onchange) => {
  const off = new Set(without.filter(x => known.has(x))), needed = new Set(needs.filter(x => x in compatible));
  const boxes = [];
  /** A checkbox that puts `name` into the set or takes it out. It is on if `some` has the name, or has not (`whenOff`). */
  const box = (label, some, name, whenOff) => {
    const input = el('input', { type: 'checkbox', onchange: () => { if (input.checked === whenOff) some.delete(name); else some.add(name); onchange(); } });
    boxes.push(() => { input.checked = some.has(name) !== whenOff; });
    return el('label', { class: 'check' }, input, label);
  };
  const boxesOf = ({ id, values, part }) => Object.entries(values).flatMap(([value, label]) => {
    if (part?.behind !== value) return [box(label, off, `${id}-${value}`, true)];
    const behind = el('div', { class: 'part', role: 'group', 'aria-label': part.title }, ...boxesOf(part));
    boxes.push(() => { behind.hidden = off.has(`${id}-${value}`); });
    return [box(label, off, `${id}-${value}`, true), behind];
  });
  const line = (title, inputs) => el('div', { role: 'group', 'aria-label': title }, el('span', { text: title }), el('div', {}, ...inputs));
  const draw = () => boxes.forEach(update => update());
  node.replaceChildren(...rows.map(row => line(row.title, boxesOf(row))), line('Compatible with', Object.entries(compatible).map(([id, [label]]) => box(label, needed, id, false))));
  draw();
  return {
    off, needed, draw,
    keeps: e => [...needed].every(id => compatible[id][1](e, {})) && groups.every(({ id, of }) => { const values = of(e, measures); return !values.length || values.some(x => [x].flat().every(value => !off.has(`${id}-${value}`))); }),
  };
};
