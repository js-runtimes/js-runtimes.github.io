// All runtimes in one chart by three measures, flat with the third as how solid a dot is (flat.js), or in space (space.js).
import { $, el, REFERENCE, search, segmented, setAddress, svg } from './ui.js';
import { anyValue, fairValue, nameWithRuns } from './columns.js';
import { relationsOf } from './focus.js';
import { KINDS, byName, kindOf, projectOf } from './engines.js';
import { drawFlat, solidity } from './flat.js';
import { space } from './space.js';
import { playback } from './playback.js';
import { showsOf, valuesOf } from './stages.js';
import { drawSummary } from './summary.js';
import { onePerCompiler } from './variants.js';

const HEIGHT = 440;

/** From the smallest to the largest value, both rounded outwards to a tick, but not beyond the `limit`: `low`, `high` and the `ticks`, about five. `from` is where it starts instead of the smallest value. */
const rangeAround = (values, { limit = Infinity, from: start = Math.min(...values) } = {}) => {
  const least = start, most = Math.max(...values), atLeast = (most - least || most || 1) / 5, power = 10 ** Math.floor(Math.log10(atLeast));
  const step = [1, 2, 5, 10].map(x => x * power).find(x => x >= atLeast);
  const to = Math.min(Math.max(Math.ceil(most / step), Math.floor(least / step) + 1), Math.round(limit / step)), from = Math.min(Math.floor(least / step), to - 1);
  return { low: from * step, high: to * step, ticks: Array.from({ length: to - from + 1 }, (_, i) => (from + i) * step) };
};

/** From a value to a place between 0 and 1, which grows with the value, also where less is better. `scale` says from which value to which, see columns.js. The value of `middle`, if there is one, is in the middle. */
const axisOf = ({ scale, more, ...column }, values, isLinear, middle) => {
  const isLog = scale.log && !isLinear, f = isLog ? Math.log10 : Number;
  let { low, high, ticks } = scale.whole ? { low: 0, high: 1, ticks: scale.ticks } : rangeAround(values, { limit: scale.limit, ...(scale.log && { from: 0 }) }); // amounts such as sizes start at nothing
  const least = Math.min(...values), most = Math.max(...values);
  if (isLog) {
    const room = Math.max(f(most / least) * 0.06, 0.02), within = scale.ticks.filter(x => x >= least && x <= most);
    if (within.length > 1) ({ ticks } = scale); // else the values are so close that the ticks of a linear axis fit
    low = f(least) - room;
    high = f(most);
  } else if (scale.log && most > low) high = most; // what has no natural end ends at the outermost runtime
  if (middle !== undefined) {
    const far = Math.max(...values.map(x => Math.abs(f(x) - f(middle)))) * 1.08 || .1;
    if (!isLog) ({ ticks } = rangeAround(values, { limit: scale.limit ?? (scale.whole ? 1 : undefined) }));
    [low, high] = [f(middle) - far, f(middle) + far];
  }
  const place = x => (f(x) - low) / (high - low);
  return { name: nameWithRuns(column), short: column.name, more, place, ticks: ticks.map(x => [place(x), scale.label(x)]).filter(([at]) => at >= 0 && at <= 1) };
};

/** What the reader can ask for at least, or for the size at most: the measure, its name in the address and what one unit is. */
const LIMITS = [['speed', 'min-speed', .01], ['conformance', 'min-conformance', .01], ['size', 'max-size', 1e6]];

/** V8 is no competitor here, so it has none of the colours of the kinds. */
const REFERENCE_COLOUR = 'var(--ink)';
const colourOf = e => (e.id === REFERENCE ? REFERENCE_COLOUR : KINDS[kindOf(e)][1]);

export const dots = (state, columns, data) => {
  const measures = Object.keys(columns).filter(id => columns[id].scale), asked = new URLSearchParams(location.search);
  const axis = (name, first) => (measures.includes(asked.get(name)) ? asked.get(name) : measures.includes(first) ? first : measures[0]);
  const axes = { x: axis('x', 'speed'), y: axis('y', 'size'), z: axis('z', 'conformance') };
  let flat = asked.get('chart') !== '3d', onlyBest = asked.get('dots') === 'best', isLinear = asked.get('scale') !== 'log';
  const turns = on => { $('dots-turn').textContent = on ? 'Stop' : 'Turn'; $('dots-turn').onclick = () => { turns(!on); solid.run(!on); }; };
  const solid = space($('dots'), () => { turns(false); solid.run(false); });

  /** Whether one of the values can't be compared with those of the others, such as a speed from fewer programs. */
  const isPartial = (e, used) => used.some(column => fairValue(column, e) === undefined);

  /** The node of a runtime, to which the charts add how it looks. */
  /** What the measures say about a runtime, as [ name, text ]. */
  const textsOf = (e, used) => [...new Set(used)].map(column => {
    const x = anyValue(column, e), text = x === undefined ? undefined : column.text(x, e), note = column.note?.(e);
    return [nameWithRuns(column), [text?.textContent ?? text ?? (column.ofJavaScript && !e.runsJavaScript ? 'not JavaScript' : note ? undefined : 'no figure'), note].filter(Boolean).join(', ')];
  });
  /** The runtime on the card, and what the measures say about it now. It stays until the next one, so that one can get to its buttons. */
  let onCard, around;
  const drawCard = (e = onCard?.e, texts = onCard?.texts) => {
    onCard = e && { e, texts };
    if (!e) return drawSummary();
    const isPicked = state.picked().includes(e.id), relations = around?.id === e.id ? [el('dl', { class: 'around' }, ...around.texts.flatMap(([name, text]) => [el('dt', { text: name }), el('dd', { text })]))] : [];
    drawSummary(e, texts(), { below: relations, actions: [state.focus.now()?.e.id === e.id ? ['Leave the focus', () => state.focus.on()] : ['Focus on it', () => state.focus.on(e.id)], [isPicked ? 'No longer compare' : 'Compare', () => state.pick(e.id)], ['All about it', () => state.open(e)]] });
  };
  const dotOf = (e, on, partial, texts) => {
    const pick = () => { drawCard(e, texts); state.pick(e.id); }, show = () => { if (onCard?.e.id !== e.id) drawCard(e, texts); };
    const dot = svg('g', { class: `dot${on ? ' on' : ''}${partial ? ' partial' : ''}${search.misses(e) ? ' faded' : ''}${e.id === REFERENCE ? ' reference' : ''}${state.focus.now()?.e.id === e.id ? ' centre' : ''}`, tabindex: 0, role: 'button', 'data-dot': e.id, 'aria-pressed': on, 'aria-label': `${e.name}. ${texts().map(([name, text]) => `${name}: ${text}`).join('. ')}`, style: `--c: ${colourOf(e)}` });
    dot.addEventListener('pointerenter', show);
    dot.addEventListener('focus', show);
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
  const size = (width, height) => { $('dots').setAttribute('viewBox', `0 0 ${width} ${height}`); $('dots').style.height = `${height}px`; };
  /** What the chart draws of a runtime, whose place is `at`. */
  const pointOf = (e, at, partial, texts) => { const on = state.picked().includes(e.id), isCentre = state.focus.now()?.e.id === e.id; return { e, on, at, dot: dotOf(e, on, partial, texts), texts, partial, colour: colourOf(e), label: e.id === REFERENCE ? `${e.name}, reference` : e.name, ring: e.id === REFERENCE || isCentre ? 6 : 0 }; };
  /** Says what how solid a dot is stands for, if the flat chart has a third measure. */
  const drawSolidity = third => {
    $('dots-solid').hidden = !third;
    if (third) $('dots-solid').replaceChildren(`${third.name}, more solid is better: `, ...third.ticks.map(([place, text]) => { const key = el('i', { class: 'key' }); key.style.opacity = solidity(place, third); return el('span', {}, key, text); }));
  };
  /** Says for which measures a higher value is better, and for which a lower one. */
  const drawBetter = scales => {
    const { true: higher, false: lower } = Object.groupBy(scales, ({ more }) => !!more), list = some => new Intl.ListFormat('en').format(new Set(some.map(x => x.short)));
    $('dots-better').textContent = `${[higher && `a higher value is better for ${list(higher)}`, lower && `a lower ${higher ? 'one' : 'value is better'} for ${list(lower)}`].filter(Boolean).join(', ')}.`.replace('a', 'A');
  };
  const drawPoints = (points, scales, width, isFlat = flat) => {
    $('dots').classList.toggle('some', points.some(({ on }) => on));
    // the card tells what the chart shows now
    const id = around?.id ?? onCard?.e.id ?? state.picked().at(-1), point = points.find(({ e }) => e.id === id);
    if (point) drawCard(point.e, point.texts); else drawCard();
    drawSolidity(isFlat && scales[2]);
    drawBetter(scales);
    if (isFlat) drawFlat($('dots'), points, scales, width, HEIGHT);
    else size(width, solid.draw(points, scales, [...new Set(points.map(({ colour }) => colour))], width));
  };
  const usedIn = of => ['x', 'y', 'z'].map(id => of[axes[id]]);
  const limitsIn = of => LIMITS.filter(([id, name]) => of[id] && Number($(name).value) > 0).map(([id, name, unit]) => ({ column: of[id], limit: $(name).value * unit }));
  /** Whether a runtime keeps the limits, undefined if a number is missing that would tell. */
  const keeps = (e, limits) => {
    const answers = limits.map(({ column, limit }) => { const x = anyValue(column, e); return x === undefined ? undefined : column.more ? x >= limit : x <= limit; });
    return answers.includes(false) ? false : answers.includes(undefined) ? undefined : true;
  };
  /** The target that is better by more of the measures, and if that is a draw, by the one upwards. */
  const beatsBy = used => (a, b) => {
    const lead = i => Math.sign(a.values[i] - b.values[i]) * (used[i].more ? 1 : -1);
    return (used.reduce((sum, _, i) => sum + lead(i), 0) || lead(1)) > 0;
  };
  const candidates = () => state.ofSide(state.listed()).filter(state.charts);

  const player = playback(showsOf(state, columns, data), { changed: before => (before === undefined ? draw() : drawStage(before)), move: t => glide(t) });
  let glide = () => {};
  /** Draws a stage of the playback, where the runtimes begin at their places in the stage `before`, or are at once at their own. */
  const drawStage = before => {
    const { stages, at: now, fixed } = player.show(), width = $('dots').clientWidth, some = candidates();
    turns(false);
    solid.run(false);
    const drawn = stages.map(({ columns: of, within }) => within(() => {
      const used = usedIn(of), limits = limitsIn(of), entries = some.filter(e => keeps(e, limits)).map(e => ({ e, values: valuesOf(used, e) })).filter(({ values }) => values);
      return { values: new Map((onlyBest ? onePerCompiler(entries, beatsBy(used)) : entries).map(({ e, values }) => [e.id, values])), partial: entries.filter(({ e }) => isPartial(e, used)).map(({ e }) => e.id) };
    }));
    // what a stage does not change keeps its axis
    const ids = usedIn(Object.fromEntries(measures.map(id => [id, id]))), all = drawn.flatMap(({ values }) => [...values.values()]);
    const scalesAt = i => stages[i].within(() => usedIn(stages[i].columns).map((column, k) => axisOf(column, (fixed || !['speed', 'size'].includes(ids[k]) ? all : [...drawn[i].values.values()]).map(values => values[k]), isLinear)));
    const placesAt = i => { if (!drawn[i].values.size) return new Map(); const scales = scalesAt(i); return new Map([...drawn[i].values].map(([id, values]) => [id, values.map((x, k) => scales[k].place(x))])); };
    const [from, to] = [placesAt(before ?? now), placesAt(now)], ends = some.filter(e => from.has(e.id) || to.has(e.id));
    const textsNow = e => () => stages[now].within(() => textsOf(e, usedIn(stages[now].columns)));
    const partial = new Set([...drawn[before ?? now].partial, ...drawn[now].partial]);
    const points = ends.map(e => pointOf(e, undefined, partial.has(e.id), textsNow(e)));
    const move = t => points.forEach(point => {
      const [a, b] = [from.get(point.e.id), to.get(point.e.id)];
      point.at = a && b ? a.map((x, k) => x + (b[k] - x) * t) : a ?? b;
      point.seen = a && b ? 1 : a ? 1 - t : t;
    });
    const moved = [...to].filter(([id, place]) => from.get(id)?.some((x, k) => Math.abs(x - place[k]) > .015)).map(([id]) => id);
    $('play-note').textContent = stages[now].note(drawn[now].values, now ? drawn[now - 1].values : undefined, { moved, columns: ids });
    $('dots-note').replaceChildren();
    $('dots-outside').textContent = '';
    $('dots-partial').hidden = !partial.size;
    if (!points.length) { solid.stop(); glide = () => {}; return $('dots').replaceChildren(svg('text', { x: width / 2, y: HEIGHT / 2, 'text-anchor': 'middle' }, 'No runtime that fits has all these numbers here.')); }
    const scales = to.size ? scalesAt(now) : scalesAt(before);
    move(before === undefined ? 1 : 0);
    drawPoints(points, scales, width);
    glide = t => { move(t); if (flat) { for (const { dot } of points) dot.replaceChildren(); drawFlat($('dots'), points, scales, width, HEIGHT); } else solid.move(points); };
  };

  const drawFocus = () => {
    const known = new Set([...state.engines.filter(e => !e.experimental), ...state.listed()]);
    $('dots-focus').replaceChildren(el('option', { value: '', text: 'none' }), ...[...known].sort(byName).map(e => el('option', { value: e.id, text: e.name })));
    $('dots-focus').value = state.focus.now()?.e.id ?? '';
    $('focus-note').textContent = '';
  };
  $('dots-focus').onchange = ({ target }) => state.focus.on(target.value);
  /** With the runtime `own` in the middle: the ones that are `near` enough for the chart, which are V8 and by each measure nine in ten of the others, and the axes. */
  const centred = (own, shown, used) => {
    const far = used.map((column, i) => {
      const f = column.scale.log && !isLinear ? Math.log : Number, by = ({ values }) => Math.abs(f(values[i]) - f(own.values[i])), all = shown.map(by).sort((a, b) => a - b), v8 = shown.find(({ e }) => e.id === REFERENCE);
      return { by, most: Math.max(all[Math.ceil(all.length * .9) - 1], v8 ? by(v8) : 0) };
    });
    const near = shown.filter(x => far.every(({ by, most }) => by(x) <= most)), scales = used.map((column, i) => axisOf(column, near.map(({ values }) => values[i]), isLinear, own.values[i]));
    const places = shown.map(({ e, values }) => ({ e, values, place: values.map((x, i) => scales[i].place(x)) }));
    around = { id: own.e.id, texts: relationsOf(places.find(({ e }) => e === own.e), places.filter(({ e }) => e !== own.e), used.map(column => [Object.keys(columns).find(id => columns[id] === column), column])) };
    return { near, scales };
  };
  /** What the focus changed on the page, and what is missing in the chart. */
  const tellFocus = ({ e, changes }, lacking, own, beyond) => {
    const list = names => new Intl.ListFormat('en').format(names);
    $('focus-note').textContent = [
      changes.length && `To show ${e.name}, the page now uses ${list(changes)}.`,
      lacking.length && `${e.name} has no figure for ${list(lacking.map(({ name }) => name))}, so ${own ? 'the chart shows only what it has' : 'it has no place in the chart'}.`,
      beyond.length && `Too far away for the chart: ${beyond.map(x => x.e.name).join(', ')}.`].filter(Boolean).join(' ');
  };
  const draw = () => {
    drawMenus();
    drawFocus();
    const width = $('dots').clientWidth;
    if (!width) return; // another part of the page is open
    for (const id of ['dots-turn', 'dots-hint']) $(id).hidden = flat;
    $('dots-third').textContent = flat ? 'More solid' : 'To the back';
    drawSolidity();
    $('dots-flat').textContent = flat ? '3D' : 'Flat';
    size(width, HEIGHT);
    player.refresh();
    around = undefined;
    if (player.show()) return drawStage();
    const focus = state.focus.now(), all = usedIn(columns), has = column => anyValue(column, focus.e) !== undefined;
    // a runtime without one of the figures has a place among those that it has, if these are two
    const isCentred = !!focus && all.filter(has).length > 1, used = isCentred ? all.filter(has) : all, isFlat = flat || used.length < 3, picked = state.picked();
    const known = [...new Set([...candidates(), ...(focus ? [focus.e] : [])])].map(e => ({ e, values: used.map(column => anyValue(column, e)) }));
    const { true: complete = [], false: incomplete = [] } = Object.groupBy(known, ({ values }) => !values.includes(undefined));
    const limits = limitsIn(columns), within = complete.filter(({ e }) => keeps(e, limits)), untold = complete.filter(({ e }) => keeps(e, limits) === undefined).length;
    $('dots-outside').textContent = limits.length ? `${complete.length - within.length} of ${complete.length} runtimes are hidden${untold ? `, ${untold} of them because we have no number to tell` : ''}.` : '';
    const best = onlyBest ? onePerCompiler(within, beatsBy(used)) : within, own = isCentred ? complete.find(({ e }) => e.id === focus.e.id) : undefined;
    const shown = own && !best.includes(own) ? [...best, own] : best;
    const isShown = e => onlyBest && shown.some(other => projectOf(other.e.id) === projectOf(e.id));
    const left = incomplete.filter(({ e }) => !isShown(e));
    $('dots-partial').hidden = !shown.some(({ e }) => isPartial(e, used));
    // every runtime that has no place in the chart, by what it lacks
    /** Why, if it was tried, such as programs that fail. */
    const reasonOf = e => { const notes = [...new Set(used.filter(column => anyValue(column, e) === undefined && column.scale).flatMap(column => column.note?.(e)?.split(', ') ?? []).filter(Boolean))]; return notes.length ? ` (${notes.join(', ')})` : ''; };
    const lacks = ({ values }) => [...new Set(used.filter((_, i) => values[i] === undefined).map(({ name }) => name))].join(', ');
    $('dots-note').replaceChildren(...(left.length ? [el('p', { text: `${left.length} runtimes have no place in it, because a number is missing:` }), el('ul', {}, ...[...Map.groupBy(left, lacks)].sort(([, a], [, b]) => a.length - b.length)
      .map(([names, some]) => el('li', {}, el('b', { text: `Without ${names}: ` }), ...some.map(({ e }) => e).sort(byName).flatMap((e, i) => [i ? ', ' : '', el('span', { class: picked.includes(e.id) && 'chosen', text: e.name }), reasonOf(e)]))))] : []));
    for (const id of ['dots-turn', 'dots-hint']) $(id).hidden = isFlat;
    if (isFlat || !shown.length) solid.stop();
    if (focus && !shown.length) tellFocus(focus, all.filter(column => !has(column)), own, []);
    if (!shown.length) return $('dots').replaceChildren(svg('text', { x: width / 2, y: HEIGHT / 2, 'text-anchor': 'middle' }, limits.length ? 'No runtime keeps these limits.' : 'No runtime that fits has all these numbers.'));

    const focused = $('dots').contains(document.activeElement) && document.activeElement.dataset.dot;
    const { near, scales } = own ? centred(own, shown, used) : { near: shown, scales: used.map((column, i) => axisOf(column, shown.map(({ values }) => values[i]), isLinear)) };
    if (focus) tellFocus(focus, all.filter(column => !has(column)), own, shown.filter(x => !near.includes(x)));
    const points = near.map(({ e, values }) => pointOf(e, values.map((x, i) => scales[i].place(x)), isPartial(e, used), () => textsOf(e, used)));
    drawPoints(points, scales, width, isFlat);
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
  $('dots-flat').onclick = () => { flat = !flat; setAddress('chart', !flat && '3d'); draw(); start(); };
  segmented($('dots-scale'), [[true, 'Linear'], [false, 'Logarithmic']], isLinear, on => { isLinear = on; setAddress('scale', !on && 'log'); draw(); });
  for (const [id, name] of LIMITS) {
    $(name).value = asked.get(name) ?? '';
    $(name).parentElement.hidden = !columns[id];
    $(name).oninput = ({ target }) => { setAddress(name, target.value); draw(); };
  }
  start();
  let drawnAt;
  new ResizeObserver(([{ contentRect: { width } }]) => { if (width !== drawnAt) { drawnAt = width; draw(); } }).observe($('dots').parentElement);
  return draw;
};
