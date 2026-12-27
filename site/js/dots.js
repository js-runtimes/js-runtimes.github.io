// All runtimes in one chart: a measure to the right, one upwards, and the size of what they build as the size of the dot.
import { $, el, hideTip, showTip, setAddress, svg } from './ui.js';
import { fairValue } from './columns.js';
import { COLOURS, comparedBy } from './sides.js';

const HEIGHT = 520, LEFT = 74, RIGHT = 26, TOP = 26, BOTTOM = 52;

/** From a value to a place between 0 and 1, where 1 is best, for the values that are there. */
const scaleOf = ({ scale, more }, values) => {
  const f = scale.log ? Math.log10 : Number;
  let low = Math.min(...values.map(f)), high = Math.max(...values.map(f));
  const room = Math.max((high - low) * 0.06, 0.02);
  low -= room;
  high += room;
  const place = x => { const at = (f(x) - low) / (high - low); return more ? at : 1 - at; };
  return { place, ticks: scale.ticks.filter(x => (x > 0 || !scale.log) && place(x) >= 0 && place(x) <= 1) };
};
/** A dot ten times as wide as another stands for far more than ten times the size: the sizes differ too much for areas. */
const radiusOf = bytes => Math.min(24, Math.max(5, 5 + 4.5 * Math.log10(bytes / 1e4)));

export const dots = (state, columns) => {
  const measures = Object.keys(columns).filter(id => columns[id].scale), asked = new URLSearchParams(location.search);
  const axis = (name, first) => (measures.includes(asked.get(name)) ? asked.get(name) : measures.includes(first) ? first : measures[0]);
  const axes = { x: axis('x', 'speed'), y: axis('y', 'conformance') };

  const draw = () => {
    const width = $('dots').clientWidth;
    if (!width) return; // another part of the page is open
    const { ids, change } = comparedBy(state, columns);
    const x = columns[axes.x], y = columns[axes.y], all = state.listed();
    const known = all.map(e => ({ e, x: fairValue(x, e), y: fairValue(y, e), bytes: columns.size && fairValue(columns.size, e) }));
    const shown = known.filter(d => d.x !== undefined && d.y !== undefined), left = known.filter(d => !shown.includes(d));
    $('dots').setAttribute('viewBox', `0 0 ${width} ${HEIGHT}`);
    $('dots').style.height = `${HEIGHT}px`;
    $('dots-note').textContent = [left.length && `${left.length} runtimes are not in the chart, because a number is not there yet or can't be compared: ${left.map(({ e }) => e.name).sort((a, b) => a.localeCompare(b)).join(', ')}.`,
      columns.size && 'A larger dot is a larger program, in steps of ten. A dashed ring has no size yet.'].filter(Boolean).join(' ');
    if (!shown.length) return $('dots').replaceChildren(svg('text', { x: width / 2, y: HEIGHT / 2, 'text-anchor': 'middle' }, 'No runtime that fits has both numbers.'));

    const across = scaleOf(x, shown.map(d => d.x)), up = scaleOf(y, shown.map(d => d.y));
    const atX = value => LEFT + across.place(value) * (width - LEFT - RIGHT), atY = value => HEIGHT - BOTTOM - up.place(value) * (HEIGHT - TOP - BOTTOM);
    const grid = [
      ...across.ticks.filter((t, i, all) => all.slice(0, i).every(other => Math.abs(atX(other) - atX(t)) > 60)).flatMap(t => [svg('line', { class: 'grid', x1: atX(t), x2: atX(t), y1: TOP, y2: HEIGHT - BOTTOM }), svg('text', { x: atX(t), y: HEIGHT - BOTTOM + 20, 'text-anchor': 'middle' }, x.scale.label(t))]),
      ...up.ticks.flatMap(t => [svg('line', { class: 'grid', x1: LEFT, x2: width - RIGHT, y1: atY(t), y2: atY(t) }), svg('text', { x: LEFT - 10, y: atY(t) + 4, 'text-anchor': 'end' }, y.scale.label(t))]),
      svg('text', { class: 'axis', x: width - RIGHT, y: HEIGHT - 8, 'text-anchor': 'end' }, `${x.name}, better to the right →`),
      svg('text', { class: 'axis', x: 0, y: 12 }, `↑ ${y.name}`),
    ];

    // a name stands where it covers no dot and no other name, else only the pointer tells it
    const places = shown.map(d => ({ ...d, cx: atX(d.x), cy: atY(d.y), r: d.bytes ? radiusOf(d.bytes) : 7, at: ids.indexOf(d.e.id) })).sort((a, b) => b.r - a.r);
    const taken = places.map(({ cx, cy, r }) => [cx - r, cy - r, cx + r, cy + r]);
    const label = ({ e, cx, cy, r }) => {
      const w = e.name.length * 7.2 + 4;
      for (const [left, top] of [[cx + r + 5, cy - 8], [cx - r - 5 - w, cy - 8], [cx - w / 2, cy - r - 19], [cx - w / 2, cy + r + 4]]) {
        const box = [left, top, left + w, top + 16];
        if (box[0] < LEFT - 20 || box[2] > width || box[3] > HEIGHT - BOTTOM || taken.some(t => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) continue;
        taken.push(box);
        return svg('text', { x: left, y: top + 13 }, e.name);
      }
    };
    const labels = new Map([...places].sort((a, b) => b.at - a.at).map(d => [d, label(d)]));
    const nodes = places.map(d => {
      const { e, cx, cy, r, at } = d, name = labels.get(d);
      const texts = [...new Set([y, x, ...(d.bytes ? [columns.size] : [])])].map(column => { const text = column.text(column.value(e), e); return `${column.name}: ${text.textContent ?? text}`; });
      const dot = svg('g', { class: `dot${at < 0 ? '' : ' on'}${d.bytes ? '' : ' hollow'}`, tabindex: 0, role: 'button', 'aria-pressed': at >= 0, 'aria-label': `${e.name}. ${texts.join('. ')}`, ...(at < 0 ? {} : { style: `--c: ${COLOURS[at]}` }) });
      dot.append(svg('circle', { class: 'seen', cx, cy, r }), svg('circle', { cx, cy, r: Math.max(r, 12), fill: 'transparent' }), ...(name ? [name] : []));
      dot.addEventListener('pointermove', event => showTip(event, el('b', { text: e.name }), ...texts.map(text => el('div', { text }))));
      dot.addEventListener('pointerleave', hideTip);
      const pick = () => { hideTip(); change(e.id); };
      dot.addEventListener('click', pick);
      dot.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); pick(); } });
      return dot;
    });
    $('dots').replaceChildren(...grid, ...nodes);
  };

  for (const id of ['x', 'y']) {
    $(`dots-${id}`).replaceChildren(...measures.map(value => el('option', { value, text: columns[value].name })));
    $(`dots-${id}`).value = axes[id];
    $(`dots-${id}`).onchange = ({ target }) => { axes[id] = target.value; setAddress(id, target.value); draw(); };
  }
  new ResizeObserver(draw).observe($('dots').parentElement);
  return draw;
};
