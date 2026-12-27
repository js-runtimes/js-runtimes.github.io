// The switches above the tables: each runtime belongs to one value of every row, and the page leaves out the values that are off.
import { el, REFERENCE } from './ui.js';

const has = (e, group, value) => !!e.groups[group]?.includes(value);

/** Each row: { id, title, values: { id: label }, of(engine, measures) }, where `of` gives the value of a runtime. */
const rows = [
  { id: 'runs', title: 'Runs code', values: { aot: 'Compiled ahead (AOT)', jit: 'JIT', interpreter: 'Interpreter' }, of: e => ['aot', 'jit'].find(x => has(e, 'runs', x)) ?? 'interpreter' },
  { id: 'target', title: 'Target', values: { native: 'Native', gc: 'WebAssembly GC', linear: 'WebAssembly linear' }, of: e => (!has(e, 'output', 'wasm') ? 'native' : has(e, 'wasm', 'gc') ? 'gc' : 'linear') },
  { id: 'language', title: 'Language', values: { js: 'JavaScript', ts: 'Only TypeScript', new: 'Its own' }, of: e => ['js', 'ts'].find(x => e.groups.accepts?.some(y => y.startsWith(x))) ?? 'new' },
  { id: 'frees', title: 'Garbage collection', values: { yes: 'Yes', no: 'No', unknown: 'Not measured' }, of: (e, { features }) => { const works = features(e); return !works ? 'unknown' : works.includes('collection') ? 'yes' : 'no'; } },
];
const known = new Set(rows.flatMap(({ id, values }) => Object.keys(values).map(value => `${id}-${value}`)));

/** `off` starts with the names in `initial`, such as runs-aot. `keeps(engine)` is always true for what the others are compared with. */
export const quickFilters = (node, initial, measures, onchange) => {
  const off = new Set(initial.filter(x => known.has(x)));
  const boxes = rows.flatMap(({ id, values }) => Object.keys(values).map(value => {
    const name = `${id}-${value}`;
    return [name, el('input', { type: 'checkbox', onchange: ({ target }) => { if (target.checked) off.delete(name); else off.add(name); onchange(); } })];
  }));
  const box = new Map(boxes);
  const draw = () => { for (const [name, input] of box) input.checked = !off.has(name); };
  node.replaceChildren(...rows.map(({ id, title, values }) => el('div', { role: 'group', 'aria-label': title }, el('span', { text: title }),
    el('div', {}, ...Object.entries(values).map(([value, label]) => el('label', { class: 'check' }, box.get(`${id}-${value}`), label))))));
  draw();
  return { off, draw, keeps: e => e.id === REFERENCE || rows.every(({ id, of }) => !off.has(`${id}-${of(e, measures)}`)) };
};
