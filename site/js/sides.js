// The runtimes that were picked, side by side: a table of all figures, and a triangle of the three that matter most.
import { $, el, svg } from './ui.js';
import { fairValue, nameWithRuns } from './columns.js';

const COLOURS = ['var(--blue)', 'var(--orange)', 'var(--aqua)'];
/** What to show as long as nobody picked anything: the first three of these that have all figures of the triangle. */
const KNOWN = ['v8', 'bun', 'qjs', 'sm', 'jsc', 'static_hermes', 'bun_aot', 'porffor'];
const CORNERS = [['conformance', 0, -1], ['speed', Math.sqrt(3) / 2, 1 / 2], ['size', -Math.sqrt(3) / 2, 1 / 2]];
const RADIUS = 130;

/** Where a value is between the middle of the triangle (0) and its edge (1). */
const reach = ({ scale: { logEdges, edges } }, x) => {
  const f = logEdges ? Math.log : Number, [worst, best] = edges.map(f);
  return Math.min(1, Math.max(0, (f(x) - worst) / (best - worst)));
};

const cornersOf = columns => CORNERS.filter(([id]) => columns[id]);
const isComplete = (columns, e) => cornersOf(columns).every(([id]) => fairValue(columns[id], e) !== undefined);
/** The runtimes that are side by side: the picked ones, or some to start with, which stay until one is changed. */
const comparedBy = (state, columns) => {
  const picked = state.picked(), ids = picked.length ? picked : KNOWN.filter(id => state.engine(id) && isComplete(columns, state.engine(id))).slice(0, 3);
  return { ids, change: id => (picked.length ? state.pick(id) : state.pick(...ids, id)) };
};

export const sides = (state, columns) => {
  const corners = cornersOf(columns), complete = e => isComplete(columns, e);

  const drawTable = engines => $('sides-table').replaceChildren(
    el('thead', {}, el('tr', {}, el('td'), ...engines.map((e, i) => el('th', { scope: 'col' }, el('i', { class: 'key', colour: COLOURS[i] }), el('button', { type: 'button', class: 'name', text: e.name, onclick: () => state.open(e) }))))),
    el('tbody', {}, ...Object.values(columns).filter(x => !x.show).map(column => {
      const values = engines.map(e => fairValue(column, e)), some = values.filter(x => x !== undefined);
      const best = !column.plain && some.length > 1 && new Set(some).size > 1 ? Math[column.more ? 'max' : 'min'](...some) : undefined;
      return el('tr', {}, el('th', { scope: 'row', title: column.title, text: nameWithRuns(column) }), ...engines.map((e, i) => {
        const x = values[i] ?? (column.ofJavaScript && !e.runsJavaScript ? undefined : column.value(e));
        return x === undefined ? el('td', { class: 'unknown', text: '–', title: 'No number' })
          : el('td', { class: values[i] !== undefined && values[i] === best && 'best', title: column.limit?.(e) }, column.text(x, e), ...(column.note?.(e) ? [el('small', { text: ` ${column.note(e)}` })] : []), ...(values[i] === undefined ? [el('small', { text: ' not comparable' })] : []));
      }));
    })));

  const drawTriangle = engines => {
    const at = (corner, r) => [corner[1] * r * RADIUS, corner[2] * r * RADIUS];
    const outline = r => corners.map((corner, i) => at(corner, r[i]).join()).join(' ');
    const drawn = engines.filter(complete);
    $('triangle').setAttribute('viewBox', '-210 -170 420 290');
    $('triangle').setAttribute('aria-label', 'Conformance, speed and size of the runtimes in the table');
    $('triangle').replaceChildren(
      ...[1 / 3, 2 / 3, 1].map(r => svg('polygon', { class: 'grid', points: outline([r, r, r]) })),
      ...corners.map(corner => { const [x2, y2] = at(corner, 1); return svg('line', { class: 'grid', x1: 0, y1: 0, x2, y2 }); }),
      ...corners.flatMap((corner, i) => {
        const [x, y] = at(corner, 1), { name, scale } = columns[corner[0]];
        return [[name, 'axis', i ? 22 : -26], [scale.label(scale.edges[1]), '', i ? 39 : -10]].map(([text, className, dy]) => svg('text', { class: className, x, y: y + dy, 'text-anchor': 'middle' }, text));
      }),
      ...drawn.flatMap(e => {
        const r = corners.map(([id]) => reach(columns[id], fairValue(columns[id], e))), style = `--c: ${COLOURS[engines.indexOf(e)]}`;
        return [svg('polygon', { class: 'of', points: outline(r), style }), ...corners.map((corner, i) => { const [cx, cy] = at(corner, r[i]); return svg('circle', { cx, cy, r: 5, style }); })];
      }));
    const missing = engines.filter(e => !complete(e)).map(e => e.name);
    $('triangle-note').textContent = `${missing.length ? `Not drawn, because a number is missing: ${missing.join(', ')}. ` : ''}Further out is always better. Conformance to ECMAScript goes from 0% in the middle to 100%. Speed goes from 1% of V8's to V8's or more, and size from 100 MB to 100 kB or less, both in steps of ten.`;
  };

  /** Shows the row of a runtime, or all about it if there is no row now. */
  const goTo = e => {
    document.querySelector('nav a[href="#overview"]').click();
    const row = document.querySelector(`#overview-table [data-row="${CSS.escape(e.id)}"]`);
    if (row) row.scrollIntoView({ block: 'center', behavior: 'smooth' }); else state.open(e);
  };

  return () => {
    const { ids, change } = comparedBy(state, columns), engines = ids.map(state.engine), picked = state.picked().map(state.engine);
    const others = state.listed().filter(e => !ids.includes(e.id)).sort((a, b) => a.name.localeCompare(b.name));
    $('picked').replaceChildren(...engines.map((e, i) => el('button', { type: 'button', class: 'picked', title: `Take ${e.name} away`, onclick: () => change(e.id) }, el('i', { class: 'key', colour: COLOURS[i] }), e.name, ' ×')),
      el('select', { 'aria-label': 'Add a runtime', onchange: ({ target }) => change(target.value) }, el('option', { value: '', text: ids.length < 3 ? 'Add a runtime' : 'Add another in place of the first' }), ...others.map(e => el('option', { value: e.id, text: e.name }))));
    drawTable(engines);
    drawTriangle(engines);
    $('tray').hidden = !picked.length;
    $('tray').replaceChildren(...picked.map(e => el('button', { type: 'button', title: 'Go to its row', text: e.name, onclick: () => goTo(e) })),
      el('button', { type: 'button', class: 'does', text: 'Compare', onclick: () => { document.querySelector('nav a[href="#compare"]').click(); $('compare').scrollIntoView(); } }),
      el('button', { type: 'button', class: 'does', text: 'Clear', onclick: () => state.pick(...state.picked()) }));
  };
};
