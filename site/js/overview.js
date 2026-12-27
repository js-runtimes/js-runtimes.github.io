// The first table: what decides most often, side by side, for the runtimes that fit.
import { $, compact, el, meter, ofV8, percent, rowsOf, shaded, size, limitOf } from './ui.js';
import { limitsOf } from './limits.js';
import { logo } from './logos.js';
import { isPorted, speedOf } from './results.js';

const languages = { js: 'JavaScript', ts: 'TypeScript', 'js-subset': 'a part of JavaScript', 'ts-subset': 'a part of TypeScript', new: 'its own language' };
const sources = ({ groups }) => (groups.accepts ?? []).map(x => languages[x]);

export const overview = (state, { programs, packages }) => {
  let sortBy = 'conformance';
  const { ran, parts } = speedOf(programs), { measures } = state;
  const hello = programs?.programs.find(x => x.program === 'hello')?.engines ?? {};
  const partial = e => [ran(e.id) < parts(e.id) && `${ran(e.id)} of ${parts(e.id)} parts`, ran(e.id) && isPorted(e.id) && 'ported programs'].filter(Boolean).join(', ');
  /** What the table compares: name, value (undefined if not known), text, what the title says, whether more is better,
   *  whether an engine was tried, and what makes a part of a whole out of the value, which gets a colour. Other values get a bar. */
  const columns = {
    conformance: { name: 'Conformance', ofJavaScript: true, value: measures.conformance, tried: e => e.index !== undefined, text: x => percent(x, 1), title: 'Tests of test262 that pass', more: true, part: x => x, note: e => e.ran && limitOf(e) },
    ...(packages && { packages: { name: 'npm packages', ofJavaScript: true, value: measures.packages, tried: e => packages.engines[e.id], text: x => `${Math.round(x * packages.packages.length)} of ${packages.packages.length}`, title: 'Of the most downloaded npm packages, those that work', more: true, part: x => x } }),
    ...(programs && {
      ...(parts('v8') && { speed: { name: 'Speed', value: measures.speed, tried: e => ran(e.id) !== undefined, text: ofV8, title: `Time for the benchmark Octane, compared with V8 on the same machine: the geometric mean of ${parts('v8')} parts. For languages of their own, programs of Are We Fast Yet that were ported to them`, part: x => Math.min(1, 1 / x), note: partial } }),
      size: { name: 'Size', value: measures.size, tried: e => hello[e.id], text: size, title: 'A program of one line with the runtime it needs, for WebAssembly without the host' },
    }),
    stars: { name: 'GitHub stars', value: measures.stars, tried: () => true, text: compact, title: 'Stars of the whole project', more: true },
  };

  const draw = () => {
    const { value, more } = columns[sortBy];
    const known = e => value(e) !== undefined;
    const groups = state.arrange(state.listed().sort((a, b) => known(b) - known(a) || (known(a) ? (value(b) - value(a)) * (more ? 1 : -1) : 0) || a.name.localeCompare(b.name)), known);
    const shown = groups.flatMap(x => x.places);
    const largest = Object.fromEntries(Object.entries(columns).map(([id, { value: of }]) => [id, Math.max(...shown.map(([e]) => of(e) ?? 0))]));
    $('overview-table').replaceChildren(
      el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Runtime' }), el('th', { scope: 'col', text: 'Runs' }), ...Object.entries(columns).map(([id, { name, title }]) => el('th', { scope: 'col', 'aria-sort': id === sortBy && (columns[id].more ? 'descending' : 'ascending') },
        el('button', { type: 'button', title: `${title}. Sort by it.`, text: name, onclick: () => { sortBy = id; draw(); } }))))),
      el('tbody', {}, ...rowsOf(groups, Object.keys(columns).length + 1, (e, place) => el('tr', {}, el('th', { scope: 'row', class: place === '↳' && 'member' }, el('div', { class: 'pick' }, logo(e), el('span', {}, el('a', { href: state.address(e.id), text: e.name }), el('small', { title: e.about, text: place === 'ref' ? 'the reference, not WebAssembly' : e.about }), ...(limitsOf(e) ? [el('small', { class: 'limit', title: limitsOf(e), text: limitsOf(e) })] : [])))),
        el('td', { class: 'takes' }, ...sources(e).map(text => el('span', { text }))),
        ...Object.entries(columns).map(([id, column]) => {
          if (column.ofJavaScript && !e.runsJavaScript) return el('td', { title: `${e.name} does not claim to run JavaScript or npm packages` });
          const x = column.value(e);
          if (x === undefined) {
            const waits = state.isMeasured(e) && !column.tried(e);
            return el('td', { class: 'unknown', title: waits ? 'The first measurement is under way' : e.reason ?? 'No number', text: column.note?.(e) || (waits ? 'measuring' : '–') });
          }
          const note = column.note?.(e);
          return column.part ? el('td', shaded(column.part(x)), column.text(x), ...(note ? [el('small', { text: note })] : [])) : el('td', {}, column.text(x), meter(x / largest[id]));
        })))));
    if (!shown.length) $('overview-table').replaceChildren(el('caption', { text: 'No runtime fits to all of this. “Start again” takes back the search and the filters.' }));
  };
  return draw;
};
