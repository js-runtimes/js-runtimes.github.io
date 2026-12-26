// The first table: what decides most often, side by side, for the runtimes that fit.
import { $, compact, el, meter, percent, ranIn, size, sumOf } from './ui.js';
import { limitsOf } from './limits.js';
import { logo } from './logos.js';
import { resultOf, shippedBy } from './results.js';

const FEW = 15;
const running = ({ load, work }) => load + work;

export const overview = (state, { summary, programs, packages }) => {
  let sortBy = 'conformance', all = false;
  const scope = sumOf(summary.parts);
  const works = id => packages?.engines[id] && Object.values(packages.engines[id].results).filter(([status]) => status === 'works').length;
  /** What the table compares: name, value (undefined if not known), text, what the title says, whether more is better, and
   *  the value of a full bar if that is not the largest one. */
  const columns = {
    conformance: { name: 'Conformance', value: e => (e.ran ? scope.pass[e.index] / ranIn(scope, e) : undefined), text: x => percent(x, 1), title: 'Tests of test262 that pass', more: true, whole: 1 },
    ...(packages && { packages: { name: 'npm packages', value: e => works(e.id), text: x => `${x} of ${packages.packages.length}`, title: 'Of the most downloaded npm packages, those that work', more: true, whole: packages.packages.length } }),
    ...(programs && {
      speed: { name: 'Running Acorn', value: e => { const result = resultOf(programs, 'acorn', e.id); return result && running(result) / running(result.v8); }, text: x => `${x < 9.95 ? x.toFixed(1) : Math.round(x)} × V8`, title: 'Time that the parser Acorn runs, compared with V8 on the same machine' },
      size: { name: 'Size', value: shippedBy(programs), text: size, title: 'A program of one line with the runtime it needs, for WebAssembly without the host' },
    }),
    stars: { name: 'GitHub stars', value: e => state.stars(e.id), text: compact, title: 'Stars of the whole project', more: true },
  };

  const draw = () => {
    const { value, more } = columns[sortBy];
    const known = e => value(e) !== undefined;
    const places = state.arrange(state.listed().sort((a, b) => known(b) - known(a) || (known(a) ? (value(b) - value(a)) * (more ? 1 : -1) : 0) || a.name.localeCompare(b.name)), known);
    const shown = all ? places : places.slice(0, FEW);
    const best = {}, full = {};
    for (const [id, column] of Object.entries(columns)) {
      const values = shown.map(([e]) => column.value(e)).filter(x => x !== undefined);
      if (new Set(values).size > 1) best[id] = Math[column.more ? 'max' : 'min'](...values);
      full[id] = column.whole ?? Math.max(...values);
    }
    $('overview-table').replaceChildren(
      el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Runtime' }), ...Object.entries(columns).map(([id, { name, title }]) => el('th', { scope: 'col', 'aria-sort': id === sortBy && (columns[id].more ? 'descending' : 'ascending') },
        el('button', { type: 'button', title: `${title}. Sort by it.`, text: name, onclick: () => { sortBy = id; draw(); } }))))),
      el('tbody', {}, ...shown.map(([e, place]) => el('tr', {}, el('th', { scope: 'row', class: place === '↳' && 'member' }, el('div', { class: 'pick' }, logo(e), el('span', {}, el('a', { href: state.address(e.id), text: e.name }), el('small', { title: e.about, text: e.about }), ...(limitsOf(e) ? [el('small', { class: 'limit', title: limitsOf(e), text: limitsOf(e) })] : [])))),
        ...Object.entries(columns).map(([id, column]) => {
          const x = column.value(e);
          return x === undefined ? el('td', { class: 'unknown', title: e.reason ?? 'Not measured yet', text: '–' }) : el('td', { class: x === best[id] && 's4', title: x === best[id] && 'The best of these' }, column.text(x), meter(x / full[id], !!column.more));
        })))));
    if (!places.length) $('overview-table').replaceChildren(el('caption', { text: 'No runtime fits to all of this. “Start again” takes back the search and the filters.' }));
    $('overview-more').hidden = places.length <= FEW;
    $('overview-more').textContent = all ? 'Show fewer' : `Show all ${places.length}`;
  };
  $('overview-more').onclick = () => { all = !all; draw(); };
  return draw;
};
