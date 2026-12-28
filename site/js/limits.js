// What each runtime needs and where it ends, by the same groups as the filters and with our measurements.
import { $, el, rowsOf, size, swatch } from './ui.js';
import { byName } from './engines.js';
import { languagesOf } from './logos.js';
import { resultOf } from './results.js';
import { HOSTS } from './hosts.js';

const features = { linear: 'linear memory', gc: 'GC', exceptions: 'exceptions', simd: 'SIMD', threads: 'threads', component: 'component model' };
const hosts = {
  wasi: 'Any with WASI, no JavaScript needed',
  js: 'JavaScript around it: a browser or Node.js',
  toolkit: 'With WASI, after the WASI SDK compiled its C',
  program: 'One with the functions that the program imports',
  zena: 'Wasmtime with Zena\'s own runner',
  wamr: 'WAMR, or in part Chrome and Node.js',
};

const target = ({ output }) => (output ? output.map(x => ({ native: 'machine code', wasm: 'WebAssembly', c: 'C', cpp: 'C++', net: '.NET' })[x]).join(', ') : 'none, it runs the source');
const sandbox = ({ id, groups: { output, runs = [] } }) => {
  if (id === 'xs') return 'Between modules with Compartments. Around the program only what the app offers';
  if (id === 'nish') return 'Around the program as WebAssembly. A build can refuse access to files, network and processes';
  if (output?.includes('wasm')) return `Around the program, by the host${output.length > 1 ? ', only as WebAssembly' : ''}`;
  if (id === 'bun' || id === 'node') return 'None, a program has the rights of its process';
  return runs.includes('aot') ? 'None, a program has the rights of its process' : 'Around the program only what the app that embeds it offers';
};

/** [ title, value ], where the value is a text or nothing if it is not known. `measured(id)` is the program of one line. */
const columns = [
  ['Language', e => languagesOf(e).join(', ')],
  ['Target', ({ groups }) => target(groups)],
  ['Host of the WebAssembly', ({ groups, host }) => (groups.output?.includes('wasm') ? hosts[host] : 'needs none')],
  ['WebAssembly, features needed or possible', ({ groups, wasmVersion }) => (wasmVersion ? `${wasmVersion}.0, ${groups.wasm.map(x => features[x]).join(', ')}` : 'none')],
  ['JavaScript engine', ({ groups, inside }) => (inside ? `${inside} is inside` : groups.runs?.includes('aot') ? 'none' : 'it is one')],
  ['Sandbox', sandbox],
  ['Module of one line', (e, measured) => (measured?.compile ? size(measured.module) : e.groups.output ? undefined : 'the source itself')],
  ['Engine or runtime', (e, measured, host) => measured && (measured.runtime ? `${size(measured.runtime)}${e.groups.output?.[0] === 'wasm' ? `, the host ${host}` : ''}` : 'in the module')],
];

const onlyWasm = ({ output }) => output?.every(x => x === 'wasm');
/** The limits that decide most often, in a few words. */
export const limitsOf = ({ groups, host, wasmVersion, inside }) => [
  ...(onlyWasm(groups) && wasmVersion === 3 ? ['needs WebAssembly 3.0'] : []),
  ...(onlyWasm(groups) && host === 'js' ? ['needs JavaScript in the host'] : []),
  ...(inside ? [`holds ${inside === 'its own' ? 'an engine' : inside}`] : []),
].join(', ');

export const limits = (state, { programs }) => () => $('limits-table').replaceChildren(
  el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Runtime' }), ...columns.map(([title]) => el('th', { scope: 'col', text: title })))),
  el('tbody', {}, ...rowsOf(state.arrange(state.listed().sort(byName)), columns.length, (e, place) => el('tr', {}, el('th', { scope: 'row', class: place === '↳' && 'member' }, swatch(e), ` ${e.name}`),
    ...columns.map(([, value]) => { const text = value(e, resultOf(programs, 'hello', e.id), HOSTS[state.host()]); return el('td', { class: !text && 'unknown', text: text ?? 'not known yet' }); })))));
