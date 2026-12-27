// The first table: what decides most often, side by side, for the runtimes that fit.
import { $, asterisk, date, drawNotes, el, meter, ofV8, percent, rowsOf, shaded, size, limitOf, starred, setAddress, tagsOf } from './ui.js';
import { originOf, startOf } from './about.js';
import { openDetails } from './details.js';
import { limitsOf } from './limits.js';
import { languageLogos, languagesOf, logo } from './logos.js';
import { isPorted, speedOf } from './results.js';

/** The columns that the page starts with. */
const FIRST = ['conformance', 'packages', 'speed', 'size'];

export const overview = (state, { programs, packages }) => {
  const asked = new URLSearchParams(location.search);
  const { ran, parts } = speedOf(programs), { measures } = state;
  const hello = programs?.programs.find(x => x.program === 'hello')?.engines ?? {};
  const partial = e => [ran(e.id) < parts(e.id) && `${ran(e.id)} of ${parts(e.id)} parts`, ran(e.id) && isPorted(e.id) && 'ported programs'].filter(Boolean).join(', ');
  const start = e => startOf(e.id, state.project(e.id).firstCommitAt);
  /** What the table compares: name, value (undefined if not known), text, what the title says, whether more is better,
   *  whether an engine was tried, a `note` below it, a `limit` behind an asterisk, and what makes a part of a whole out of the value, which gets a colour. Other values get a bar. */
  const columns = {
    conformance: { name: 'Conformance', ofJavaScript: true, value: measures.conformance, tried: e => e.index !== undefined, text: x => percent(x, 1), title: 'Tests of test262 that pass', more: true, part: x => x, limit: e => limitOf(e, state.scope()) },
    edition: { name: 'ECMAScript', ofJavaScript: true, value: measures.edition, tried: e => e.index !== undefined, text: (x, e) => { const { edition, open } = measures.supports(e); return edition ? `${edition.name}${open ? ' or newer' : ''}` : open ? 'not known' : 'below ES5'; }, title: 'The newest edition that it supports: it passes at least 90% of the tests for this edition, and of those for every edition before', more: true, plain: true,
      note: e => { const { next, share } = measures.supports(e) ?? {}; return next && `${next.name}: ${percent(share, 1)}`; },
      about: e => { const { open } = measures.supports(e); return open && `Too few tests of ${open.name} were run to tell`; } },
    ...(packages && { packages: { name: 'npm packages', ofJavaScript: true, value: measures.packages, tried: e => packages.engines[e.id], text: x => `${Math.round(x * packages.packages.length)} of ${packages.packages.length}`, title: 'Of the most downloaded npm packages, those that work', more: true, part: x => x } }),
    ...(packages && { frees: { name: 'Frees memory', ofJavaScript: true, value: e => { const x = measures.features(e); return x && x.includes('collection') + x.includes('cycles'); }, tried: e => packages.engines[e.id], text: x => ['no', 'not cycles', 'yes'][x], title: 'Whether it frees the memory of objects that are no longer used, tried with a program that makes many', more: true, part: x => x / 2 } }),
    ...(programs && {
      ...(parts('v8') && { speed: { name: 'Speed', value: measures.speed, tried: e => ran(e.id) !== undefined, text: ofV8, title: `Time for the benchmark Octane, compared with V8 on the same machine: the geometric mean of ${parts('v8')} parts. For derivatives of TypeScript, programs of Are We Fast Yet that were ported to them`, part: x => Math.min(1, 1 / x), note: partial } }),
      size: { name: 'Size', value: measures.size, tried: e => hello[e.id], text: size, title: 'A program of one line with the runtime it needs, for WebAssembly without the host' },
    }),
    stars: { name: 'GitHub stars', value: measures.stars, tried: () => true, text: starred, title: 'Stars of the whole project', more: true },
    started: { name: 'Started', value: e => start(e).at, tried: () => true, text: (_, e) => start(e).text, title: 'When the project was started or became public, the oldest first', plain: true, note: () => undefined, about: e => originOf(e.id, state.project(e.id).firstCommitAt).join('. ') },
    commit: { name: 'Last commit', value: measures.commit, tried: () => true, title: 'The newest commit on the main branch', more: true, show: e => state.signal(e.id) },
  };

  const known = names => (names ?? '').split(',').filter(id => Object.hasOwn(columns, id));
  let [sortBy = 'conformance'] = known(asked.get('sort'));
  const visible = new Set(asked.has('columns') ? known(asked.get('columns')) : FIRST.filter(id => columns[id]));
  /** The menu that chooses the columns. */
  const drawColumns = () => {
    const show = ids => {
      visible.clear();
      for (const id of ids) visible.add(id);
      setAddress('columns', [...visible].join(',') === FIRST.join(',') ? '' : [...visible].join(',') || 'none');
      drawColumns();
      draw();
    };
    const all = Object.keys(columns), hidden = all.length - visible.size;
    $('more-columns').textContent = hidden ? `${hidden} more columns` : 'Fewer columns';
    $('more-columns').onclick = () => show(hidden ? all : FIRST);
    $('columns').replaceChildren(...all.map(id => el('label', { class: 'check', title: columns[id].title }, el('input', { type: 'checkbox', checked: visible.has(id), onchange: ({ target }) => show(all.filter(x => (x === id ? target.checked : visible.has(x)))) }), columns[id].name)));
  };

  /** The figures of a runtime as [ name, text ], for its window. */
  const figuresOf = e => Object.values(columns).filter(x => !x.show && (!x.ofJavaScript || e.runsJavaScript)).flatMap(({ name, value, text }) => {
    const x = value(e);
    if (x === undefined) return [];
    const shown = text(x, e);
    return [[name, shown.textContent ?? shown]];
  });
  const nameCell = (e, place) => {
    const tested = state.tested(e), limits = limitsOf(e);
    return el('th', { scope: 'row', class: place === '↳' && 'member' }, el('div', { class: 'pick' }, logo(e), el('span', {},
      el('button', { type: 'button', class: 'name', title: 'All about it', text: e.name, onclick: () => openDetails(e, state.project(e.id), figuresOf(e), tested) }),
      el('small', { title: e.about, text: place === 'ref' ? 'Gold standard' : e.about }),
      ...(tested ? [el('small', { class: 'tested', title: `Version ${tested.version}, tested with test262 on ${date(tested.at)}`, text: `${tested.version} · ${date(tested.at)}` })] : []),
      el('span', { class: 'tags' }, ...tagsOf(e)), ...(limits ? [el('small', { class: 'limit', title: limits, text: limits })] : []))));
  };

  const draw = () => {
    const { value, more } = columns[sortBy], cells = Object.entries(columns).filter(([id]) => visible.has(id));
    const known = e => value(e) !== undefined;
    const groups = state.arrange(state.listed().sort((a, b) => known(b) - known(a) || (known(a) ? (value(b) - value(a)) * (more ? 1 : -1) : 0) || a.name.localeCompare(b.name)), known);
    const shown = groups.flatMap(x => x.places);
    const largest = Object.fromEntries(cells.map(([id, { value: of }]) => [id, Math.max(...shown.map(([e]) => of(e) ?? 0))]));
    $('overview-table').replaceChildren(
      el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Runtime' }), el('th', { scope: 'col', text: 'Runs' }), ...cells.map(([id, { name, title }]) => el('th', { scope: 'col', 'aria-sort': id === sortBy && (columns[id].more ? 'descending' : 'ascending') },
        el('button', { type: 'button', title: `${title}. Sort by it.`, text: name, onclick: () => { sortBy = id; setAddress('sort', id === 'conformance' ? '' : id); draw(); } }))))),
      el('tbody', {}, ...rowsOf(groups, cells.length + 1, (e, place) => el('tr', { class: place === 'ref' && 'gold' }, nameCell(e, place),
        el('td', { title: languagesOf(e).join(', ') }, el('div', { class: 'takes' }, ...languageLogos(e))),
        ...cells.map(([id, column]) => {
          if (column.ofJavaScript && !e.runsJavaScript) return el('td', { title: `${e.name} does not claim to run JavaScript or npm packages` });
          const x = column.value(e);
          if (x === undefined) {
            const waits = state.isMeasured(e) && !column.tried(e);
            return el('td', { class: 'unknown', title: waits ? 'The first measurement is under way' : e.reason ?? 'No number', text: column.note?.(e) || (waits ? 'measuring' : '–') });
          }
          if (column.show) return el('td', {}, ...column.show(e));
          if (column.plain) return el('td', { title: column.about(e) }, column.text(x, e), ...(column.note(e) ? [el('small', { text: column.note(e) })] : []));
          const note = column.note?.(e), limit = column.limit?.(e);
          return column.part ? el('td', shaded(column.part(x)), column.text(x), ...(limit ? [asterisk(limit, $('overview-notes'))] : []), ...(note ? [el('small', { text: note })] : [])) : el('td', {}, column.text(x), meter(x / largest[id]));
        })))));
    drawNotes($('overview-notes'), shown.map(([e]) => e), e => (!visible.has('conformance') || columns.conformance.value(e) === undefined ? undefined : columns.conformance.limit(e)));
    state.refreshSignals();
    if (!shown.length) $('overview-table').replaceChildren(el('caption', { text: 'No runtime fits to all of this. “Start again” takes back the search and the filters.' }));
  };
  drawColumns();
  return draw;
};
