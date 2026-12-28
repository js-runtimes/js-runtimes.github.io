// All runtimes in one chart, by three measures in space (space.js) or by two of them (flat.js).
import { $, el, hideTip, REFERENCE, search, showTip, setAddress, svg } from './ui.js';
import { anyValue, fairValue, nameWithRuns } from './columns.js';
import { KINDS, byName, kindOf, projectOf } from './engines.js';
import { drawFlat } from './flat.js';
import { space } from './space.js';
import { onePerCompiler } from './variants.js';

const HEIGHT = 440;

/** From the smallest to the largest value, both rounded outwards to a tick, but not beyond the `limit`: `low`, `high` and the `ticks`, about five. */
const rangeAround = (values, limit = Infinity) => {
  const least = Math.min(...values), most = Math.max(...values), atLeast = (most - least || most || 1) / 5, power = 10 ** Math.floor(Math.log10(atLeast));
  const step = [1, 2, 5, 10].map(x => x * power).find(x => x >= atLeast);
  const to = Math.min(Math.max(Math.ceil(most / step), Math.floor(least / step) + 1), Math.round(limit / step)), from = Math.min(Math.floor(least / step), to - 1);
  return { low: from * step, high: to * step, ticks: Array.from({ length: to - from + 1 }, (_, i) => (from + i) * step) };
};

/** From a value to a place between 0 and 1, where 1 is best. `scale` says from which value to which, see columns.js. */
const axisOf = ({ scale, more, ...column }, values) => {
  const f = scale.log ? Math.log10 : Number;
  let low = 0, high = 1, { ticks } = scale;
  if (!ticks) ({ low, high, ticks } = rangeAround(values, scale.limit));
  else if (!scale.whole) {
    low = Math.min(...values.map(f));
    high = Math.max(...values.map(f));
    const room = Math.max((high - low) * 0.06, 0.02);
    low -= room;
    high += room;
  }
  const place = x => { const at = (f(x) - low) / (high - low); return more ? at : 1 - at; };
  return { name: nameWithRuns(column), short: column.name, place, ticks: ticks.map(x => [place(x), scale.label(x)]).filter(([at]) => at >= 0 && at <= 1) };
};

/** The points in the first quarter of every axis that is crowded there. */
const crowdedCorner = (points, used) => used.reduce((left, { scale }, i) => {
  if (!scale.crowded) return left;
  const { low, high } = rangeAround(points.map(({ values }) => values[i]));
  return left.filter(({ values }) => values[i] <= low + (high - low) / 4);
}, points);

/** V8 is no competitor here, so it has none of the colours of the kinds. */
const REFERENCE_COLOUR = 'var(--ink)';
const colourOf = e => (e.id === REFERENCE ? REFERENCE_COLOUR : KINDS[kindOf(e)][1]);

export const dots = (state, columns) => {
  const measures = Object.keys(columns).filter(id => columns[id].scale), asked = new URLSearchParams(location.search);
  const axis = (name, first) => (measures.includes(asked.get(name)) ? asked.get(name) : measures.includes(first) ? first : measures[0]);
  const axes = { x: axis('x', 'speed'), y: axis('y', 'conformance'), z: axis('z', 'size') };
  let flat = asked.get('chart') === 'flat', onlyBest = asked.get('dots') === 'best', closeUp = asked.get('range') === 'close';
  const turns = on => { $('dots-turn').textContent = on ? 'Stop' : 'Turn'; $('dots-turn').onclick = () => { turns(!on); solid.run(!on); }; };
  const solid = space($('dots'), () => { turns(false); solid.run(false); });

  /** Whether one of the values can't be compared with those of the others, such as a speed from fewer programs. */
  const isPartial = (e, used) => used.some(column => fairValue(column, e) === undefined);

  /** The node of a runtime, to which the charts add how it looks. */
  const dotOf = (e, used, on) => {
    const texts = [...new Set(used)].map(column => { const text = column.text(column.value(e), e); return `${column.name}: ${[text.textContent ?? text, column.note?.(e)].filter(Boolean).join(', ')}`; });
    const pick = () => { hideTip(); state.pick(e.id); };
    const dot = svg('g', { class: `dot${on ? ' on' : ''}${isPartial(e, used) ? ' partial' : ''}${search.misses(e) ? ' faded' : ''}${e.id === REFERENCE ? ' reference' : ''}`, tabindex: 0, role: 'button', 'data-dot': e.id, 'aria-pressed': on, 'aria-label': `${e.name}. ${texts.join('. ')}`, style: `--c: ${colourOf(e)}` });
    dot.addEventListener('pointermove', event => showTip(event, el('strong', { text: e.name }), ...texts.map(text => el('p', { text }))));
    dot.addEventListener('pointerleave', hideTip);
    dot.addEventListener('click', pick);
    dot.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); pick(); } });
    return dot;
  };

  /** The names tell the chosen programs, so they change with them. */
  const drawMenus = () => {
    for (const [id, value] of Object.entries(axes)) {
      $(`dots-${id}`).replaceChildren(...measures.map(measure => el('option', { value: measure, text: nameWithRuns(columns[measure]) })));
      $(`dots-${id}`).value = value;
    }
  };
  const draw = () => {
    drawMenus();
    const width = $('dots').clientWidth;
    if (!width) return; // another part of the page is open
    const used = ['x', 'y', ...(flat ? [] : ['z'])].map(id => columns[axes[id]]), picked = state.picked();
    const known = state.ofSide(state.listed()).filter(state.charts).map(e => ({ e, values: used.map(column => anyValue(column, e)) }));
    const { true: complete = [], false: incomplete = [] } = Object.groupBy(known, ({ values }) => !values.includes(undefined));
    // the target that is better by more of the measures, and if that is a draw, by the one upwards
    const lead = (a, b, i) => Math.sign(a.values[i] - b.values[i]) * (used[i].more ? 1 : -1);
    const beats = (a, b) => (used.reduce((sum, _, i) => sum + lead(a, b, i), 0) || lead(a, b, 1)) > 0;
    const all = onlyBest ? onePerCompiler(complete, beats) : complete;
    const corner = crowdedCorner(all, used), hasCorner = corner.length > 1 && corner.length < all.length, shown = closeUp && hasCorner ? corner : all;
    $('dots-close').hidden = !hasCorner;
    $('dots-close').textContent = closeUp ? 'Full range' : 'Close-up';
    $('dots-outside').hidden = shown === all;
    $('dots-outside').textContent = `Close-up of the crowded corner, with ${shown.length} of ${all.length} runtimes.`;
    const isShown = e => onlyBest && all.some(other => projectOf(other.e.id) === projectOf(e.id));
    const left = incomplete.filter(({ e }) => !isShown(e));
    const size = height => { $('dots').setAttribute('viewBox', `0 0 ${width} ${height}`); $('dots').style.height = `${height}px`; };
    size(HEIGHT);
    for (const id of ['dots-deep', 'dots-turn', 'dots-hint']) $(id).hidden = flat;
    $('dots-flat').textContent = flat ? '3D' : 'Flat';
    $('dots-partial').hidden = !shown.some(({ e }) => isPartial(e, used));
    // every runtime that has no place in the chart, by what it lacks
    /** Why, if it was tried, such as programs that fail. */
    const reasonOf = e => { const notes = [...new Set(used.filter(column => anyValue(column, e) === undefined && column.scale).map(column => column.note?.(e)).filter(Boolean))]; return notes.length ? ` (${notes.join(', ')})` : ''; };
    const lacks = ({ values }) => [...new Set(used.filter((_, i) => values[i] === undefined).map(({ name }) => name))].join(', ');
    $('dots-note').replaceChildren(...(left.length ? [el('p', { text: `${left.length} runtimes have no place in it, because a number is missing:` }), el('ul', {}, ...[...Map.groupBy(left, lacks)].sort(([, a], [, b]) => a.length - b.length)
      .map(([names, some]) => el('li', {}, el('b', { text: `Without ${names}: ` }), ...some.map(({ e }) => e).sort(byName).flatMap((e, i) => [i ? ', ' : '', el('span', { class: picked.includes(e.id) && 'chosen', text: e.name }), reasonOf(e)]))))] : []));
    if (flat || !shown.length) solid.stop();
    if (!shown.length) return $('dots').replaceChildren(svg('text', { x: width / 2, y: HEIGHT / 2, 'text-anchor': 'middle' }, 'No runtime that fits has all these numbers.'));

    $('dots').classList.toggle('some', shown.some(({ e }) => picked.includes(e.id)));
    const focused = $('dots').contains(document.activeElement) && document.activeElement.dataset.dot;
    const scales = used.map((column, i) => axisOf(column, shown.map(({ values }) => values[i])));
    const points = shown.map(({ e, values }) => { const on = picked.includes(e.id); return { e, on, at: values.map((x, i) => scales[i].place(x)), dot: dotOf(e, used, on), partial: isPartial(e, used), colour: colourOf(e), label: e.id === REFERENCE ? `${e.name}, reference` : e.name, ring: e.id === REFERENCE ? 6 : 0 }; });
    if (flat) drawFlat($('dots'), points, scales, width, HEIGHT);
    else size(solid.draw(points, scales, [...new Set(points.map(({ colour }) => colour))], width));
    // the dots are new ones, so the keyboard goes on where it was
    if (focused) points.find(({ e }) => e.id === focused)?.dot.focus({ preventScroll: true });
  };

  $('dots-kinds').replaceChildren(...Object.values(KINDS).map(([name, colour]) => el('span', {}, el('i', { class: 'key', colour }), name)), el('span', {}, el('i', { class: 'key reference', colour: REFERENCE_COLOUR }), 'V8, the reference'));
  for (const id of ['x', 'y', 'z']) {
    $(`dots-${id}`).onchange = ({ target }) => { axes[id] = target.value; setAddress(id, target.value); draw(); };
  }
  const start = () => { const on = !flat && solid.startsRunning(); turns(on); solid.run(on); };
  $('dots-best').checked = onlyBest;
  $('dots-best').onchange = ({ target }) => { onlyBest = target.checked; setAddress('dots', onlyBest && 'best'); draw(); };
  $('dots-flat').onclick = () => { flat = !flat; setAddress('chart', flat && 'flat'); draw(); start(); };
  $('dots-close').onclick = () => { closeUp = !closeUp; setAddress('range', closeUp && 'close'); draw(); };
  start();
  new ResizeObserver(draw).observe($('dots').parentElement);
  return draw;
};
