// The best runtimes by each measure, above the overview. The filters of the page decide which ones take part.
import { $, el } from './ui.js';
import { fairValue } from './columns.js';
import { KINDS, kindOf } from './engines.js';
import { logo } from './logos.js';

const LISTS = { conformance: 'Most conformant', packages: 'Runs most npm packages', speed: 'Fastest', size: 'Smallest program' };

export const tops = (state, columns) => {
  /** The lists that show ten. */
  const long = new Set();
  const draw = () => $('tops').replaceChildren(...Object.entries(LISTS).filter(([id]) => columns[id]).map(([id, title]) => {
    const column = columns[id], length = long.has(id) ? 10 : 3;
    const all = state.listed().map(e => ({ e, x: fairValue(column, e) })).filter(({ x }) => x !== undefined)
      .sort((a, b) => (b.x - a.x) * (column.more ? 1 : -1) || a.e.name.localeCompare(b.e.name));
    const shown = all.slice(0, length), last = shown.at(-1)?.x, equal = all.slice(length).filter(({ x }) => x === last).length;
    return el('div', { class: 'top' }, el('h3', { title: column.title, text: title }),
      el('ol', {}, ...shown.map(({ e, x }) => el('li', { colour: KINDS[kindOf(e)][1] }, el('span', { text: all.findIndex(other => other.x === x) + 1 }), logo(e),
        el('button', { type: 'button', class: 'name', text: e.name, onclick: () => state.open(e) }),
        el('span', { title: column.limit?.(e) }, column.text(x, e)),
        el('i', { class: 'share', style: `--share: ${column.more ? x / all[0].x : all[0].x / x}`, title: 'Compared with the first' }))),
      ...(equal ? [el('li', { class: 'rest', text: `and ${equal} more with ${column.text(last)}` })] : [])),
      ...(all.length > 3 ? [el('button', { type: 'button', class: 'line', text: long.has(id) ? 'Top 3' : 'Top 10', onclick: () => { if (!long.delete(id)) long.add(id); draw(); } })]
        : all.length ? [] : [el('p', { class: 'note', text: 'No results yet' })]));
  }));
  return draw;
};
