// How the figures of one runtime changed over time, in its window: a small graph for each measure, and all values as a table.
import { el, svg, when } from './ui.js';
import { anyValue, columnsByKind, nameWithRuns } from './columns.js';

const MEASURES = ['conformance', 'speed_real', 'speed_micro', 'size'];
const WIDTH = 260, HEIGHT = 76, LEFT = 6, RIGHT = 254, TOP = 8, BOTTOM = 68;
/** A graph covers at least this part of its largest value, so that small changes look small. */
const LEAST_RANGE = .2;

const textOf = (column, x, e) => { const shown = column.text(x, e); return shown.textContent ?? shown; };
const reasonOf = ({ first, newer }) => (first ? 'first result' : newer ? 'new version' : 'same version, our measuring changed');

/** The points of a measure: { at, x, text, first, newer, changed }. A time without a value stays in as a gap, with x undefined. */
const pointsOf = (id, e, moments) => {
  let last;
  return moments.map(({ at, columns, isNewVersion }) => {
    const column = columns[id], x = anyValue(column, e), text = x === undefined ? undefined : textOf(column, x, e);
    const point = { at, x, text, first: !last && x !== undefined, newer: isNewVersion(e.id, [id]), changed: x !== undefined && text !== last?.text };
    if (x !== undefined) last = point;
    return point;
  });
};

const graph = (points, start, end) => {
  const known = points.map(({ x }) => x).filter(x => x !== undefined), most = Math.max(...known), least = Math.min(...known);
  const middle = (most + least) / 2, half = Math.max(most - least, LEAST_RANGE * most) / 2 || 1;
  const across = at => LEFT + (at - start) / (end - start) * (RIGHT - LEFT), up = x => BOTTOM - (x - middle + half) / (2 * half) * (BOTTOM - TOP);
  let d = '', before;
  for (const { at, x } of points) {
    if (x !== undefined) d += before === undefined ? `M${across(at)} ${up(x)}` : `H${across(at)}V${up(x)}`;
    else if (before !== undefined) d += `H${across(at)}`;
    before = x;
  }
  const picture = svg('svg', { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, 'aria-hidden': 'true' });
  picture.append(svg('path', { d }), ...points.filter(({ changed }) => changed).map(point => {
    const dot = svg('circle', { cx: across(point.at), cy: up(point.x), r: 4, ...(!point.first && !point.newer && { class: 'ours' }) });
    dot.append(svg('title', {}, `${when(point.at)}: ${point.text}, ${reasonOf(point)}`));
    return dot;
  }));
  return picture;
};

/** The nodes for the window of a runtime, none while there is nothing to compare. */
export const drawTrends = (e, moments) => {
  const then = moments.map(moment => ({ ...moment, columns: columnsByKind(moment.columns) }));
  const lines = MEASURES.filter(id => then.at(-1)?.columns[id]).map(id => ({ id, column: then.at(-1).columns[id], points: pointsOf(id, e, then) })).filter(({ points }) => points.filter(({ x }) => x !== undefined).length > 1);
  if (!lines.length) return [];
  const [start, end] = [then[0].at, then.at(-1).at];
  const rows = then.map((_, i) => lines.map(({ points }) => points[i])).filter(row => row.some(({ changed }) => changed));
  return [
    el('h4', { text: `Since ${when(start)}` }),
    el('div', { class: 'trends' }, ...lines.map(({ column, points }) => {
      const known = points.filter(({ x }) => x !== undefined), from = known[0].text, to = known.at(-1).text;
      return el('figure', {}, el('figcaption', {}, nameWithRuns(column), el('b', { text: from === to ? to : `${from} → ${to}` })), graph(points, start, end));
    })),
    el('p', { class: 'by', text: 'A full dot is a new version of the runtime. An empty one is the same version, so our measuring made the difference, such as more programs. Each graph has its own scale.' }),
    el('details', {}, el('summary', { text: 'The same as a table' }), el('div', { class: 'scroll' }, el('table', {},
      el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Changed' }), ...lines.map(({ column }) => el('th', { scope: 'col', text: column.name })))),
      el('tbody', {}, ...rows.map(row => el('tr', {}, el('th', { scope: 'row', text: when(row[0].at) }), ...row.map(point => el('td', { title: point.changed ? reasonOf(point) : undefined, class: point.changed ? undefined : 'same', text: point.text ?? '–' })))))))),
  ];
};
