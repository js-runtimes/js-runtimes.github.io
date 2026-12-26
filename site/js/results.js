// Our measurements with real programs, by engine.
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

export const running = ({ load, work }) => load + work;
const geometricMean = values => Math.exp(values.reduce((sum, x) => sum + Math.log(x), 0) / values.length);
/**
 * How long engines take for Octane, as times of V8's: the geometric mean over the `parts` that an engine runs, at least
 * half of them. `ran` tells how many that are, undefined if it was not measured.
 */
export const speedOf = programs => {
  const octane = programs?.programs.filter(x => x.program.startsWith('octane-')) ?? [];
  const ratios = id => octane.map(({ program }) => resultOf(programs, program, id)).filter(Boolean).map(x => running(x) / running(x.v8));
  return {
    parts: octane.length,
    speed: id => { const known = ratios(id); return octane.length && known.length >= octane.length / 2 ? geometricMean(known) : undefined; },
    ran: id => (octane.some(({ engines }) => engines[id]) ? ratios(id).length : undefined),
  };
};
