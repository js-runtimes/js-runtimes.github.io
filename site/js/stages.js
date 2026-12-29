// What the chart of the overview can play: the programs one by one, and what the page showed at earlier times (timeline.js).
import { programNames, programsNow, withPrograms } from './benchmarks.js';
import { anyValue } from './columns.js';
import { resultOf } from './results.js';
import { timeStages } from './timeline.js';

/**
 * A stage is { name, columns, within, note }. What is asked of its `columns` has to be asked `within(f)`.
 * `note(shown, before)` answers what to say below the controls, from the values of the runtimes on it and on the one before.
 */
export const showsOf = (state, columns, data) => {
  const programs = () => {
    const there = programsNow().filter(program => state.ofSide(state.listed()).filter(e => resultOf(data.programs, program, e.id)).length > 1);
    return there.map((program, i) => ({ name: `${programNames[program]} (${i + 1} of ${there.length})`, columns, within: f => withPrograms(program, f),
      note: shown => `Speed and size are those of ${programNames[program]} alone, which ${shown.size} of these runtimes run right. The other measures stay as they are.` }));
  };
  return [
    ...(data.programs && columns.speed ? [{ id: 'programs', name: 'Play the programs one by one', title: 'Shows speed and size of one program after the other, of the kind that is chosen above', stages: programs, refresh: programs, glide: 1400, rest: 3600, loops: true }] : []),
    ...(data.timeline?.length > 1 ? [timeStages(state, data)] : []),
  ];
};
/** The values of a runtime by some columns, undefined if one is missing. */
export const valuesOf = (used, e) => { const values = used.map(column => anyValue(column, e)); return values.includes(undefined) ? undefined : values; };
