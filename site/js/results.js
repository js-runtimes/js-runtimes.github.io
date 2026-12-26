// Our measurements with real programs, by engine.
/** What an engine needed for a program, if the result was right. One with flags on is the same program as without them. */
export const resultOf = (programs, program, id) => {
  const result = programs?.programs.find(x => x.program === program)?.engines[id.replace(/_exp$/, '')];
  return result?.status === 'right' ? result : undefined;
};
/** How much an engine ships for a program of one line: with the runtime it needs, for WebAssembly without the host. */
export const shippedBy = programs => e => {
  const result = resultOf(programs, 'hello', e.id);
  return result && result.module + (e.groups.output?.includes('wasm') ? 0 : result.runtime);
};
