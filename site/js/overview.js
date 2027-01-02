// The first table: what decides most often, side by side, for the runtimes that fit.
import { $, asterisk, date, drawNotes, el, figure, hideTip, markSorted, meter, showTip, rowsOf, setAddress, rated, tagsOf } from './ui.js';
import { byName, inBrowser, isWasm } from './engines.js';
import { bestBy } from './columns.js';
import { limitsOf } from './limits.js';
import { logo } from './logos.js';

/** The columns that are there even if the window is too narrow for more, the width of the names, at least and at best, and the edge of the window. */
const FIRST = ['score', 'typescript', 'conformance', 'node', 'packages', 'compile', 'start', 'load', 'cold_real', 'warm_real', 'size'];

/** What the table is sorted by until the visitor chooses. */
const DEFAULT = 'score';

const NAMES = [410, 430], EDGE = 24;

export const overview = (state, columns) => {
  const asked = new URLSearchParams(location.search);
  /** Older links name a column that is part of another one now. */
  const known = names => (names ?? '').split(',').flatMap(id => ({ edition: ['conformance'], speed: ['cold_real', 'cold_micro'], speed_real: ['cold_real'], speed_micro: ['cold_micro'] })[id] ?? [id]).filter(id => Object.hasOwn(columns, id));
  let [sortBy = DEFAULT] = known(asked.get('sort'));
  const all = Object.keys(columns), first = FIRST.filter(id => columns[id]);
  /** Until the visitor chooses columns, there are as many as fit into the window. */
  let isChosen = asked.has('columns');
  const visible = new Set(isChosen ? known(asked.get('columns')) : all);
  /** The width of each column, known once all of them have been drawn. */
  const widths = new Map();
  const room = () => document.documentElement.clientWidth - 2 * EDGE;
  const needed = (ids, names) => names + ids.reduce((sum, id) => sum + (widths.get(id) ?? 0), 0);
  const fitting = () => all.filter((id, i) => first.includes(id) || needed([...new Set([...first, ...all.slice(0, i + 1)])], NAMES[0]) <= room());
  const setVisible = ids => { visible.clear(); for (const id of ids) visible.add(id); };
  /** The menu that chooses the columns. */
  const drawColumns = () => {
    const show = ids => {
      setVisible(ids);
      isChosen = ids.join() !== fitting().join();
      setAddress('columns', isChosen ? ids.join(',') || 'none' : '');
      drawColumns();
      draw();
    };
    const hidden = all.length - visible.size;
    $('more-columns').textContent = hidden ? `${hidden} more column${hidden === 1 ? '' : 's'}` : 'Fewer columns';
    $('more-columns').onclick = () => show(hidden ? all : first);
    $('columns').replaceChildren(...all.map(id => el('label', { class: 'check', title: columns[id].title }, el('input', { type: 'checkbox', checked: visible.has(id), onchange: ({ target }) => show(all.filter(x => (x === id ? target.checked : visible.has(x)))) }), columns[id].name)));
  };

  /** Shows what a cell has to say when somebody points at it or taps on it. */
  const tipOf = (column, e) => {
    const lines = column.tip?.(e), show = event => showTip(event, el('strong', { text: e.name }), ...lines.map(text => el('p', { text })));
    return lines ? { onpointermove: show, onclick: show, onpointerleave: event => { if (event.pointerType === 'mouse') hideTip(); } } : {};
  };
  document.addEventListener('pointerdown', hideTip);

  /** The box that chooses whether the chart shows a runtime. V8 is always there. */
  const tickOf = (e, place) => [place === 'ref' ? el('span', { class: 'tick' }) : el('label', { class: 'tick', title: 'Show only the runtimes with a tick' }, el('input', { type: 'checkbox', checked: state.ticked.has(e.id), 'aria-label': `Show ${e.name}`, onchange: () => state.tick(e) }))];
  /** A click on a row picks its runtime, but not one on something in it that does something else, or the end of selecting text. */
  const pickBy = e => ({ target }) => { if (!target.closest('a, button, input, label') && getSelection().isCollapsed) state.pick(e.id); };
  const drawTicked = () => {
    const n = state.ticked.size, only = state.onlyTicked();
    $('ticked').hidden = !n;
    $('ticked').replaceChildren(el('span', { text: `${n} ticked, the chart shows only ${n === 1 ? 'this one' : 'these'} and V8` }),
      el('button', { type: 'button', class: 'line', text: only ? 'Show all rows' : 'Show only these rows', onclick: () => state.showOnlyTicked(!only) }),
      el('button', { type: 'button', class: 'line', text: 'Untick all', onclick: state.untick }));
  };

  const nameCell = (e, place) => {
    const tested = state.tested(e), limits = limitsOf(e), isPicked = state.picked().includes(e.id);
    return el('th', { scope: 'row', class: place === '↳' && 'member' }, el('div', { class: 'pick' }, ...tickOf(e, place), logo(e), el('span', {},
      el('button', { type: 'button', class: 'name', title: 'All about it', text: e.name, onclick: () => state.open(e) }),
      el('small', { title: e.about, text: place === 'ref' ? 'Gold standard' : e.about }),
      ...(tested ? [el('small', { class: 'tested', title: `Version ${tested.version}, ${tested.how} on ${date(tested.at)}`, text: `${tested.version} · ${date(tested.at)}` }), ...(tested.older ? [el('small', { class: 'tested', text: tested.older })] : [])] : []),
      el('span', { class: 'tags' }, ...tagsOf(e), el('button', { type: 'button', class: 'tag', 'aria-pressed': String(isPicked), title: 'Marks it here and in the chart, and compares up to three side by side', text: isPicked ? '✓ Compare' : '+ Compare', onclick: () => state.pick(e.id) }),
        el('a', { class: 'tag', href: state.report(e), title: 'Something wrong here? Tell us on GitHub', 'aria-label': `Report a wrong measurement of ${e.name}`, text: '⚑ Report' })), ...(limits ? [el('small', { class: 'limit', title: limits, text: limits })] : []))));
  };

  const sortTo = id => { sortBy = id; setAddress('sort', id === DEFAULT ? '' : id); draw(); };
  /** Says what the order means, and lets the visitor choose another one. */
  const drawSorting = () => {
    const { name, more, about } = columns[sortBy];
    $('sorting').replaceChildren(el('label', {}, 'Sorted by ', el('select', { onchange: ({ target }) => sortTo(target.value) }, ...all.map(id => el('option', { value: id, selected: id === sortBy, text: columns[id].name })))),
      el('span', { text: sortBy === 'started' ? 'oldest first' : sortBy === 'commit' ? 'newest first' : more ? '↓ highest first' : '↑ lowest first' }),
      ...(sortBy === 'score' ? [el('p', {}, 'The mean of ', ...about().flatMap((text, i) => [...(i ? [' '] : []), el('b', { text })]), ' ', el('button', { type: 'button', class: 'line', text: 'Say what matters to you', onclick: state.ask }))] : [el('button', { type: 'button', class: 'line', text: `Sort by ${columns[DEFAULT].name.toLowerCase()} mark`, onclick: () => sortTo(DEFAULT) }), el('p', { text: `${name}: ${columns[sortBy].title}.` })]));
  };

  const draw = () => {
    const { value, more } = columns[sortBy], cells = Object.entries(columns).filter(([id]) => visible.has(id) || id === sortBy);
    drawSorting();
    const known = e => value(e) !== undefined;
    const listed = state.listed().sort((a, b) => known(b) - known(a) || (known(a) ? (value(b) - value(a)) * (more ? 1 : -1) : 0) || byName(a, b));
    const groups = state.arrange(state.onlyTicked() ? listed.filter(state.charts) : listed, known);
    const shown = groups.flatMap(x => x.places);
    drawTicked();
    const largest = Object.fromEntries(cells.map(([id, { value: of }]) => [id, Math.max(...listed.map(e => of(e) ?? 0))]));
    const best = new Map(Object.values(Object.groupBy(listed.filter(e => !inBrowser(e)), isWasm)).flatMap(some => [...bestBy(cells.map(([, column]) => column), some)]));
    /** Among the best by several columns, so that the whole row stands out. */
    const stands = e => (best.get(e.id)?.length ?? 0) > 1;
    $('overview-table').replaceChildren(
      el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Runtime' }), ...cells.map(([id, { name, title, runs, results, logo: language }]) => el('th', { scope: 'col', 'aria-sort': id === sortBy && (columns[id].more ? 'descending' : 'ascending') },
        el('button', { type: 'button', title: `${title}. Sort by it.`, onclick: () => sortTo(id) }, ...(language ? [el('i', { class: `language ${language}` })] : []), name), ...(runs ? [el('small', {}, results ? el('a', { href: results, title: 'Shows each program', text: runs }) : runs)] : []))))),
      el('tbody', {}, ...rowsOf(groups, cells.length, (e, place) => el('tr', { class: [place === 'ref' ? 'gold' : stands(e) && 'top-row', state.picked().includes(e.id) && 'chosen', !state.charts(e) && 'unticked'].filter(Boolean).join(' '), onclick: pickBy(e), title: stands(e) && `Among the three best ${isWasm(e) ? 'in WebAssembly' : 'of the native ones, without the engines of the browsers,'} by ${best.get(e.id).map(({ name }) => name).join(', ')}` }, nameCell(e, place),
        ...cells.map(([id, column]) => {
          if (column.ofJavaScript && !e.runsJavaScript) return el('td', { title: `${e.name} does not claim to run JavaScript or npm packages` });
          const x = column.value(e);
          if (x === undefined) {
            const waits = state.isMeasured(e) && !column.tried(e);
            return el('td', { class: waits ? 'unknown waits' : 'unknown', ...tipOf(column, e), title: waits ? 'The first measurement is under way' : e.reason ?? 'No number', text: column.none?.(e) ?? (column.note?.(e) || (waits ? 'measuring' : '–')) });
          }
          if (column.show) return el('td', {}, ...column.show(e));
          if (column.plain) return el('td', { title: column.about(e) }, column.text(x, e), ...(column.note(e) ? [el('small', { text: column.note(e) })] : []));
          const note = column.note?.(e), limit = column.limit?.(e);
          const shownText = column.text(x), text = typeof shownText === 'string' ? figure(shownText) : shownText;
          if (best.get(e.id)?.includes(column)) text.classList.add('best');
          return column.part ? el('td', { ...rated(column.part(x)), title: column.about?.(e), ...tipOf(column, e) }, text, ...(limit ? [asterisk(limit, $('overview-notes'))] : []), ...(note ? [el('small', { text: note })] : [])) : el('td', {}, text, meter(x / largest[id]), ...(note ? [el('small', { text: note })] : []));
        })))));
    markSorted($('overview-table'));
    drawNotes($('overview-notes'), shown.map(([e]) => e), e => (!visible.has('conformance') || columns.conformance.value(e) === undefined ? undefined : columns.conformance.limit(e)));
    $('overview').style.setProperty('--table', `${Math.min(room(), needed([...visible], NAMES[1]))}px`);
    state.refreshSignals();
    if (!shown.length) $('overview-table').replaceChildren(el('caption', { text: 'No runtime fits to all of this. “Start again” takes back the search and the filters.' }));
  };
  /** Takes as many columns as fit now, unless the visitor has chosen them. */
  const refit = () => {
    if (!isChosen) setVisible(fitting());
    drawColumns();
    draw();
  };
  /** Draws all columns to see how wide they are, and then those that fit. */
  const fit = () => {
    const ids = [...visible];
    setVisible(all);
    draw();
    $('overview-table').querySelectorAll('thead th').forEach((cell, i) => { if (i) widths.set(all[i - 1], cell.getBoundingClientRect().width); });
    setVisible(ids);
    refit();
  };
  document.fonts.ready.then(fit);
  let width = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; refit(); } });
  return () => (widths.size ? draw() : fit());
};
