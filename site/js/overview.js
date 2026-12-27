// The first table: what decides most often, side by side, for the runtimes that fit.
import { $, asterisk, date, drawNotes, el, figure, meter, rowsOf, setAddress, rated, tagsOf } from './ui.js';
import { bestBy } from './columns.js';
import { limitsOf } from './limits.js';
import { languageLogos, languagesOf, logo } from './logos.js';

/** The columns that the page starts with. */
const FIRST = ['conformance', 'edition', 'packages', 'speed', 'size', 'stars'];

export const overview = (state, columns) => {
  const asked = new URLSearchParams(location.search);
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

  const nameCell = (e, place) => {
    const tested = state.tested(e), limits = limitsOf(e), isPicked = state.picked().includes(e.id);
    return el('th', { scope: 'row', class: place === '↳' && 'member' }, el('div', { class: 'pick' }, logo(e), el('span', {},
      el('button', { type: 'button', class: 'name', title: 'All about it', text: e.name, onclick: () => state.open(e) }),
      el('small', { title: e.about, text: place === 'ref' ? 'Gold standard' : e.about }),
      ...(tested ? [el('small', { class: 'tested', title: `Version ${tested.version}, tested with test262 on ${date(tested.at)}`, text: `${tested.version} · ${date(tested.at)}` })] : []),
      el('span', { class: 'tags' }, ...tagsOf(e), el('button', { type: 'button', class: 'tag', 'aria-pressed': String(isPicked), title: 'Compare up to three side by side', text: isPicked ? '✓ Compare' : '+ Compare', onclick: () => state.pick(e.id) }),
        el('a', { class: 'tag', href: state.report(e), title: 'Something wrong here? Tell us on GitHub', 'aria-label': `Report a wrong measurement of ${e.name}`, text: '⚑ Report' })), ...(limits ? [el('small', { class: 'limit', title: limits, text: limits })] : []))));
  };

  const draw = () => {
    const { value, more } = columns[sortBy], cells = Object.entries(columns).filter(([id]) => visible.has(id));
    const known = e => value(e) !== undefined;
    const groups = state.arrange(state.listed().sort((a, b) => known(b) - known(a) || (known(a) ? (value(b) - value(a)) * (more ? 1 : -1) : 0) || a.name.localeCompare(b.name)), known);
    const shown = groups.flatMap(x => x.places);
    const largest = Object.fromEntries(cells.map(([id, { value: of }]) => [id, Math.max(...shown.map(([e]) => of(e) ?? 0))]));
    const best = bestBy(cells.map(([, column]) => column), shown.map(([e]) => e));
    /** Among the best by several columns, so that the whole row stands out. */
    const stands = e => (best.get(e.id)?.length ?? 0) > 1;
    $('overview-table').replaceChildren(
      el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Runtime' }), el('th', { scope: 'col', text: 'Runs' }), ...cells.map(([id, { name, title }]) => el('th', { scope: 'col', 'aria-sort': id === sortBy && (columns[id].more ? 'descending' : 'ascending') },
        el('button', { type: 'button', title: `${title}. Sort by it.`, text: name, onclick: () => { sortBy = id; setAddress('sort', id === 'conformance' ? '' : id); draw(); } }))))),
      el('tbody', {}, ...rowsOf(groups, cells.length + 1, (e, place) => el('tr', { class: place === 'ref' ? 'gold' : stands(e) && 'top-row', title: stands(e) && `Among the three best by ${best.get(e.id).map(({ name }) => name).join(', ')}` }, nameCell(e, place),
        el('td', { title: languagesOf(e).join(', ') }, el('div', { class: 'takes' }, ...languageLogos(e))),
        ...cells.map(([id, column]) => {
          if (column.ofJavaScript && !e.runsJavaScript) return el('td', { title: `${e.name} does not claim to run JavaScript or npm packages` });
          const x = column.value(e);
          if (x === undefined) {
            const waits = state.isMeasured(e) && !column.tried(e);
            return el('td', { class: 'unknown', title: waits ? 'The first measurement is under way' : e.reason ?? 'No number', text: column.none?.(e) ?? (column.note?.(e) || (waits ? 'measuring' : '–')) });
          }
          if (column.show) return el('td', {}, ...column.show(e));
          if (column.plain) return el('td', { title: column.about(e) }, column.text(x, e), ...(column.note(e) ? [el('small', { text: column.note(e) })] : []));
          const note = column.note?.(e), limit = column.limit?.(e);
          const shownText = column.text(x), text = typeof shownText === 'string' ? figure(shownText) : shownText;
          if (best.get(e.id)?.includes(column)) text.classList.add('best');
          return column.part ? el('td', rated(column.part(x)), text, ...(limit ? [asterisk(limit, $('overview-notes'))] : []), ...(note ? [el('small', { text: note })] : [])) : el('td', {}, text, meter(x / largest[id]));
        })))));
    drawNotes($('overview-notes'), shown.map(([e]) => e), e => (!visible.has('conformance') || columns.conformance.value(e) === undefined ? undefined : columns.conformance.limit(e)));
    state.refreshSignals();
    if (!shown.length) $('overview-table').replaceChildren(el('caption', { text: 'No runtime fits to all of this. “Start again” takes back the search and the filters.' }));
  };
  drawColumns();
  return draw;
};
