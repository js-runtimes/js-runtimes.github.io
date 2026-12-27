// Our measurements with real programs, by engine.
import { describe } from './engines.js';

/** What an engine needed for a program, if the result was right. One with flags on is the same program as without them. */
export const resultOf = (programs, program, id) => {
  const result = programs?.programs.find(x => x.program === program)?.engines[id.replace(/_exp$/, '')];
  return result?.status === 'right' ? result : undefined;
};
/** How much an engine ships for a program of one line: with the runtime it needs, for WebAssembly without the host. */
export const shippedBy = programs => e => {
  const result = resultOf(programs, 'hello', e.id);
  return result && result.module + (e.groups.output?.[0] === 'wasm' ? 0 : result.runtime);
};

/** Whether a language of its own ran a port of the programs, in place of the JavaScript that the others get. */
export const isPorted = id => !!describe(id).groups.accepts?.includes('new');

export const running = ({ load, work }) => load + work;
/** The speed of a right result as a share of V8's on the same machine. */
export const speedAt = result => running(result.v8) / running(result);
const geometricMean = values => Math.exp(values.reduce((sum, x) => sum + Math.log(x), 0) / values.length);
/** An engine at some `programs`: those that it `ran` right, and the geometric `mean` of its speeds as shares of V8's, if these are at least half of them. */
export const meanOf = (programs, id) => {
  const ran = programs.map(({ program }) => resultOf({ programs }, program, id)).filter(Boolean);
  return { ran, mean: ran.length && ran.length >= programs.length / 2 ? geometricMean(ran.map(speedAt)) : undefined };
};
/** What some programs took together, in milliseconds. */
export const timeOf = ran => ran.reduce((sum, x) => sum + running(x), 0);
/**
 * How fast engines are at Octane, as a share of V8's speed, so that more is faster. `time` is what the programs took together. `ran` tells how many of the
 * `parts` an engine runs, undefined if it was not measured. A language of its own can't run Octane:
 * its number is of the suite Are We Fast Yet, which exists in such languages.
 */
export const speedOf = programs => {
  const suite = name => programs?.programs.filter(x => x.program.startsWith(name)) ?? [];
  const octane = suite('octane-'), ported = suite('awfy-');
  const partsOf = id => (isPorted(id) ? ported : octane);
  return {
    parts: id => partsOf(id).length,
    speed: id => meanOf(partsOf(id), id).mean,
    time: id => timeOf(meanOf(partsOf(id), id).ran),
    ran: id => (partsOf(id).some(({ engines }) => engines[id]) ? meanOf(partsOf(id), id).ran.length : undefined),
  };
};
