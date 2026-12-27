// The first table: what decides most often, side by side, for the runtimes that fit.
import { $, compact, el, meter, ofV8, percent, ranIn, rowsOf, shaded, size, sumOf, limitOf } from './ui.js';
import { limitsOf } from './limits.js';
import { logo } from './logos.js';
import { isPorted, shippedBy, speedOf } from './results.js';

/** So many rows are there before “Show all”: in one list, or in each group. */
const FEW = 15, FEW_OF_GROUP = 6;

const languages = { js: 'JavaScript', ts: 'TypeScript', 'js-subset': 'a part of JavaScript', 'ts-subset': 'a part of TypeScript', new: 'its own language' };
const sources = ({ groups }) => (groups.accepts ?? []).map(x => languages[x]);

export const overview = (state, { summary, programs, packages }) => {
  let sortBy = 'conformance', all = false;
  const scope = sumOf(summary.parts);
  const works = id => packages?.engines[id] && packages.packages.filter(({ name }) => packages.engines[id].results[name]?.[0] === 'works').length;
  const { speed, ran, parts } = speedOf(programs);
  const partial = e => [ran(e.id) < parts(e.id) && `${ran(e.id)} of ${parts(e.id)} parts`, ran(e.id) && isPorted(e.id) && 'ported programs'].filter(Boolean).join(', ');
  /** What the table compares: name, value (undefined if not known), text, what the title says, whether more is better, and
   *  what makes a part of a whole out of the value, which gets a colour. Other values get a bar. */
  const columns = {
    conformance: { name: 'Conformance', ofJavaScript: true, value: e => (e.ran ? scope.pass[e.index] / ranIn(scope, e) : undefined), text: x => percent(x, 1), title: 'Tests of test262 that pass', more: true, part: x => x, note: e => e.ran && [limitOf(e), e.provisional && 'provisional'].filter(Boolean).join(', ') },
    ...(packages && { packages: { name: 'npm packages', ofJavaScript: true, value: e => works(e.id), text: x => `${x} of ${packages.packages.length}`, title: 'Of the most downloaded npm packages, those that work', more: true, part: x => x / packages.packages.length } }),
    ...(programs && {
      ...(parts('v8') && { speed: { name: 'Speed', value: e => speed(e.id), text: ofV8, title: `Time for the benchmark Octane, compared with V8 on the same machine: the geometric mean of ${parts('v8')} parts. For languages of their own, programs of Are We Fast Yet that were ported to them`, part: x => Math.min(1, 1 / x), note: partial } }),
      size: { name: 'Size', value: shippedBy(programs), text: size, title: 'A program of one line with the runtime it needs, for WebAssembly without the host' },
    }),
    stars: { name: 'GitHub stars', value: e => state.stars(e.id), text: compact, title: 'Stars of the whole project', more: true },
  };

  const draw = () => {
    const { value, more } = columns[sortBy];
    const known = e => value(e) !== undefined;
    const groups = state.arrange(state.listed().sort((a, b) => known(b) - known(a) || (known(a) ? (value(b) - value(a)) * (more ? 1 : -1) : 0) || a.name.localeCompare(b.name)), known);
    const few = groups.length > 1 ? FEW_OF_GROUP : FEW, cut = all ? groups : groups.map(x => ({ ...x, places: x.places.slice(0, few) }));
    const total = new Set(groups.flatMap(x => x.places.map(([e]) => e))).size, shown = cut.flatMap(x => x.places);
    const largest = Object.fromEntries(Object.entries(columns).map(([id, { value: of }]) => [id, Math.max(...shown.map(([e]) => of(e) ?? 0))]));
    $('overview-table').replaceChildren(
      el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Runtime' }), el('th', { scope: 'col', text: 'Runs' }), ...Object.entries(columns).map(([id, { name, title }]) => el('th', { scope: 'col', 'aria-sort': id === sortBy && (columns[id].more ? 'descending' : 'ascending') },
        el('button', { type: 'button', title: `${title}. Sort by it.`, text: name, onclick: () => { sortBy = id; draw(); } }))))),
      el('tbody', {}, ...rowsOf(cut, Object.keys(columns).length + 1, (e, place) => el('tr', {}, el('th', { scope: 'row', class: place === '↳' && 'member' }, el('div', { class: 'pick' }, logo(e), el('span', {}, el('a', { href: state.address(e.id), text: e.name }), el('small', { title: e.about, text: place === 'ref' ? 'the reference, not WebAssembly' : e.about }), ...(limitsOf(e) ? [el('small', { class: 'limit', title: limitsOf(e), text: limitsOf(e) })] : [])))),
        el('td', { class: 'takes' }, ...sources(e).map(text => el('span', { text }))),
        ...Object.entries(columns).map(([id, column]) => {
          if (column.ofJavaScript && !e.runsJavaScript) return el('td', { title: `${e.name} does not claim to run JavaScript or npm packages` });
          const x = column.value(e);
          if (x === undefined) return el('td', { class: 'unknown', title: e.reason ?? 'Not measured yet', text: column.note?.(e) || '–' });
          const note = column.note?.(e);
          return column.part ? el('td', shaded(column.part(x)), column.text(x), ...(note ? [el('small', { text: note })] : [])) : el('td', {}, column.text(x), meter(x / largest[id]));
        })))));
    if (!total) $('overview-table').replaceChildren(el('caption', { text: 'No runtime fits to all of this. “Start again” takes back the search and the filters.' }));
    $('overview-more').hidden = groups.every(x => x.places.length <= few);
    $('overview-more').textContent = all ? 'Show fewer' : `Show all ${total}`;
  };
  $('overview-more').onclick = () => { all = !all; draw(); };
  return draw;
};
