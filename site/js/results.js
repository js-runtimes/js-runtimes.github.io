// Our measurements with real programs, by engine.
import { describe } from './engines.js';
import { countsRuntime, sizedPrograms, speedPrograms, timing } from './benchmarks.js';

/** What an engine needed for a program, if the result was right. One with flags on is the same program as without them. */
export const resultOf = (programs, program, id) => {
  const result = programs?.programs.find(x => x.program === program)?.engines[id.replace(/_exp$/, '')];
  return result?.status === 'right' ? result : undefined;
};
/** Whether a language of its own ran a port of the programs, in place of the JavaScript that the others get. */
export const isPorted = id => !!describe(id).groups.accepts?.includes('new');

/** Legacy results contain only the first call. Startup and compilation are separate. */
export const running = ({ load, work, warm }) => timing() === 'warm' ? warm : timing() === 'cold' ? work : load + work;
export const unverified = (result, id) => id === 'nightmonkey' && result.initialization !== 'snapshot';
/** A missing or sub-clock timing on either side cannot give a speed. */
export const speedAt = (result, id) => {
  if (!result?.v8 || result.status !== 'right' || unverified(result, id)) return;
  const time = running(result), reference = running(result.v8);
  if (time > 0 && reference > 0 && Number.isFinite(time) && Number.isFinite(reference)) return reference / time;
};
/** The programs whose size counts for an engine: how many there `are`, and the right results of those that it `ran`. */
export const sizedBy = programs => e => {
  const { ids } = sizedPrograms(isPorted(e.id)), are = programs?.programs.filter(({ program }) => ids.includes(program)) ?? [];
  return { are: are.length, tried: are.some(({ engines }) => engines[e.id]), ran: are.map(({ program }) => resultOf(programs, program, e.id)).filter(Boolean) };
};
/** How much an engine ships for the chosen programs, with what runs them if that counts: the median, if at least half of them run. */
export const shippedBy = programs => e => {
  const { are, ran } = sizedBy(programs)(e);
  return ran.length && ran.length >= are / 2 ? median(ran.map(({ module, runtime }) => module + (countsRuntime(e) ? runtime : 0))) : undefined;
};
const median = values => { const sorted = values.toSorted((a, b) => a - b), at = sorted.length / 2; return (sorted[Math.ceil(at) - 1] + sorted[Math.floor(at)]) / 2; };
/** An engine at some `programs`: those that it `ran` right, and the `middle` one of its speeds as shares of V8's, which is their median, if these are at least half of them. */
export const middleOf = (programs, id) => {
  const ran = [], shares = [];
  for (const { engines } of programs) {
    const result = engines[id.replace(/_exp$/, '')], speed = speedAt(result, id);
    if (speed === undefined) continue;
    ran.push(result);
    shares.push(speed);
  }
  return { ran, shares, middle: ran.length && ran.length >= programs.length / 2 ? median(shares) : undefined };
};
/** The median of a time in milliseconds, `compile`, `start` or `load`, over the chosen programs that an engine ran right, if these are at least half: how many `ran`, of how many there `are`. */
export const stepOf = (programs, step) => id => {
  const { ids } = speedPrograms(isPorted(id)), some = programs.programs.filter(({ program }) => ids.includes(program));
  const known = some.map(({ program }) => resultOf(programs, program, id)?.[step]).filter(x => x !== undefined);
  return { are: some.length, ran: known.length, middle: known.length && known.length >= some.length / 2 ? median(known) : undefined, least: Math.min(...known), most: Math.max(...known) };
};
/** What some programs took together, in milliseconds. */
export const timeOf = ran => ran.reduce((sum, x) => sum + running(x), 0);
/**
 * How fast engines are at the chosen programs, as a share of V8's speed, so that more is faster. `time` is what the programs took together. `ran` tells how many of the
 * `parts` an engine runs, undefined if it was not measured.
 */
export const speedOf = programs => {
  const partsOf = id => { const { ids } = speedPrograms(isPorted(id)); return programs?.programs.filter(({ program }) => ids.includes(program)) ?? []; };
  return {
    parts: id => partsOf(id).length,
    speed: id => middleOf(partsOf(id), id).middle,
    time: id => timeOf(middleOf(partsOf(id), id).ran),
    ran: id => (partsOf(id).some(({ engines }) => engines[id]) ? middleOf(partsOf(id), id).ran.length : undefined),
    /** The speed at each of them that it runs. */
    shares: id => middleOf(partsOf(id), id).shares,
  };
};
