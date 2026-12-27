// The best runtimes by each measure, above the overview. The filters of the page decide which ones take part.
import { $, el, figure, percent, REFERENCE, size } from './ui.js';
import { fairValue } from './columns.js';
import { KINDS, byName, kindOf } from './engines.js';
import { gauge } from './gauge.js';
import { logo } from './logos.js';
import { onePerCompiler } from './variants.js';

/** The most that the gauge for speed shows, as a multiple of V8's speed. */
const FASTEST = 1.5;
/** Each list: its title and what its gauge shows for the value of the first, also given V8's and the worst one. */
const LISTS = {
  conformance: ['Most conformant', x => ({ part: x, text: percent(x, 1), about: 'The whole ring is all tests' })],
  packages: ['Runs most npm packages', x => ({ part: x, text: percent(x, 1, 0), about: 'The whole ring is all packages' })],
  speed: ['Fastest', x => ({ part: x / FASTEST, tick: 1 / FASTEST, text: `${Math.round(100 * x)}%`, about: `Speed as a share of V8's, which is at the mark. The whole ring is ${100 * FASTEST}%` })],
  size: ['Smallest program', (x, v8, worst) => ({ part: x / worst, tick: v8 && v8 / worst, text: size(x), about: `Emptier is smaller: the whole ring is the largest program here, ${size(worst)}.${v8 ? ` V8, at the mark, has ${size(v8)}` : ''}` })],
};
/** How many each list shows at first. */
const SHOWN = 10;
/** What stands below the title, for the lists whose gauge has a mark. */
const MARKS = { speed: 'of V8’s speed', size: 'the mark is V8' };

export const tops = (state, columns) => {
  /** The lists that show more than ten. */
  const long = new Set();
  const gauges = Object.fromEntries(Object.keys(LISTS).map(id => [id, gauge()]));
  const draw = () => $('tops').replaceChildren(...Object.entries(LISTS).filter(([id]) => columns[id]).map(([id, [title, shows]]) => {
    const column = columns[id], length = long.has(id) ? Infinity : SHOWN;
    const better = (a, b) => (column.more ? a.x > b.x : a.x < b.x);
    const reference = state.engine(REFERENCE), v8 = fairValue(column, reference);
    const entries = state.ofSide(state.listed()).filter(e => e !== reference).map(e => ({ e, x: fairValue(column, e) })).filter(({ x }) => x !== undefined);
    const all = (state.onlyBest() ? onePerCompiler(entries, better) : entries)
      .sort((a, b) => (b.x - a.x) * (column.more ? 1 : -1) || byName(a.e, b.e));
    const shown = all.slice(0, length), last = shown.at(-1)?.x, equal = all.slice(length).filter(({ x }) => x === last).length;
    const [first] = all, { node, show } = gauges[id];
    if (first) show({ ...shows(first.x, v8, Math.max(v8 ?? 0, ...entries.map(({ x }) => x))), colour: KINDS[kindOf(first.e)][1] });
    const row = (e, x, place) => el('li', { class: place === 'ref' && 'ref', colour: KINDS[kindOf(e)][1], title: place === 'ref' && 'What the others are compared with, without a place' }, el('span', { text: place }), logo(e),
      el('button', { type: 'button', class: 'name', text: e.name, onclick: () => state.open(e) }),
      el('span', { title: column.limit?.(e) }, figure(column.text(x, e))),
      el('i', { class: 'share', style: `--share: ${!first ? 0 : Math.min(1, column.more ? x / first.x : first.x / x)}`, title: 'Compared with the first' }));
    return el('div', { class: 'top' }, el('div', { class: 'first' }, ...(first ? [node] : []), el('h3', { title: column.title }, title, ...(first ? [el('small', { text: MARKS[id] ?? first.e.name })] : []), ...(column.runs ? [el('small', { text: column.runs })] : []))),
      el('ol', {}, ...(v8 === undefined ? [] : [row(reference, v8, 'ref')]), ...shown.map(({ e, x }) => row(e, x, all.findIndex(other => other.x === x) + 1)),
      ...(equal ? [el('li', { class: 'rest', text: `and ${equal} more with ${column.text(last)}` })] : [])),
      ...(all.length > SHOWN ? [el('button', { type: 'button', class: 'line', text: long.has(id) ? `Top ${SHOWN}` : `Show all ${all.length}`, onclick: () => { if (!long.delete(id)) long.add(id); draw(); } })]
        : all.length ? [] : [el('p', { class: 'note', text: 'No results yet' })]));
  }));
  return draw;
};
