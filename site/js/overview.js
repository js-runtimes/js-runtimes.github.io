// The first table: what decides most often, side by side, for the runtimes that fit.
import { $, compact, el, meter, ofV8, percent, ranIn, shaded, size, sumOf, withoutLimits } from './ui.js';
import { limitsOf } from './limits.js';
import { logo } from './logos.js';
import { shippedBy, speedOf } from './results.js';

const FEW = 15;

export const overview = (state, { summary, programs, packages }) => {
  let sortBy = 'conformance', all = false;
  const scope = sumOf(summary.parts);
  const works = id => packages?.engines[id] && packages.packages.filter(({ name }) => packages.engines[id].results[name]?.[0] === 'works').length;
  const { speed, ran, parts } = speedOf(programs);
  const partial = e => (ran(e.id) < parts ? `${ran(e.id)} of ${parts} parts` : undefined);
  /** What the table compares: name, value (undefined if not known), text, what the title says, whether more is better, and
   *  what makes a part of a whole out of the value, which gets a colour. Other values get a bar. */
  const columns = {
    conformance: { name: 'Conformance', value: e => (e.ran ? scope.pass[e.index] / ranIn(scope, e) : undefined), text: x => percent(x, 1), title: 'Tests of test262 that pass within 10 seconds and 1 GB', more: true, part: x => x, note: e => e.ran && [withoutLimits(summary, e)?.text, e.provisional && 'provisional'].filter(Boolean).join(', ') },
    ...(packages && { packages: { name: 'npm packages', value: e => works(e.id), text: x => `${x} of ${packages.packages.length}`, title: 'Of the most downloaded npm packages, those that work', more: true, part: x => x / packages.packages.length } }),
    ...(programs && {
      ...(parts && { speed: { name: 'Speed', value: e => speed(e.id), text: ofV8, title: `Time for the benchmark Octane, compared with V8 on the same machine: the geometric mean of ${parts} parts`, part: x => Math.min(1, 1 / x), note: partial } }),
      size: { name: 'Size', value: shippedBy(programs), text: size, title: 'A program of one line with the runtime it needs, for WebAssembly without the host' },
    }),
    stars: { name: 'GitHub stars', value: e => state.stars(e.id), text: compact, title: 'Stars of the whole project', more: true },
  };

  const draw = () => {
    const { value, more } = columns[sortBy];
    const known = e => value(e) !== undefined;
    const places = state.arrange(state.listed().sort((a, b) => known(b) - known(a) || (known(a) ? (value(b) - value(a)) * (more ? 1 : -1) : 0) || a.name.localeCompare(b.name)), known);
    const shown = all ? places : places.slice(0, FEW);
    const largest = Object.fromEntries(Object.entries(columns).map(([id, { value: of }]) => [id, Math.max(...shown.map(([e]) => of(e) ?? 0))]));
    $('overview-table').replaceChildren(
      el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Runtime' }), ...Object.entries(columns).map(([id, { name, title }]) => el('th', { scope: 'col', 'aria-sort': id === sortBy && (columns[id].more ? 'descending' : 'ascending') },
        el('button', { type: 'button', title: `${title}. Sort by it.`, text: name, onclick: () => { sortBy = id; draw(); } }))))),
      el('tbody', {}, ...shown.map(([e, place]) => el('tr', {}, el('th', { scope: 'row', class: place === '↳' && 'member' }, el('div', { class: 'pick' }, logo(e), el('span', {}, el('a', { href: state.address(e.id), text: e.name }), el('small', { title: e.about, text: e.about }), ...(limitsOf(e) ? [el('small', { class: 'limit', title: limitsOf(e), text: limitsOf(e) })] : [])))),
        ...Object.entries(columns).map(([id, column]) => {
          const x = column.value(e);
          if (x === undefined) return el('td', { class: 'unknown', title: e.reason ?? 'Not measured yet', text: column.note?.(e) || '–' });
          const note = column.note?.(e);
          return column.part ? el('td', shaded(column.part(x)), column.text(x), ...(note ? [el('small', { text: note })] : [])) : el('td', {}, column.text(x), meter(x / largest[id]));
        })))));
    if (!places.length) $('overview-table').replaceChildren(el('caption', { text: 'No runtime fits to all of this. “Start again” takes back the search and the filters.' }));
    $('overview-more').hidden = places.length <= FEW;
    $('overview-more').textContent = all ? 'Show fewer' : `Show all ${places.length}`;
  };
  $('overview-more').onclick = () => { all = !all; draw(); };
  return draw;
};
