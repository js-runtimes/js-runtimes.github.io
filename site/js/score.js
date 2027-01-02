// One number for the order of the table, from several marks between 0 and 1. What the visitor answers at the top decides how much each counts.
import { anyValue, reach } from './columns.js';
import { PRIORITIES } from './questions.js';

/** What counts as long as nobody says what matters. The others count only for those who ask for them. */
const ALWAYS = ['conformance', 'packages', 'speed', 'size'];
/** So much more than the rest counts what the answers ask for. */
const MORE = 3;
/** The column of the table that a mark comes from, where it has another name. */
const COLUMN = { speed: 'cold_real' };

/** How good a value is, from 0 to 1. Programs that fail count as 0, and one without results counts only if it was tried. */
const markOf = (column, e) => {
  if (column.ofJavaScript && !e.runsJavaScript) return undefined;
  const x = anyValue(column, e);
  return x === undefined ? (column.tried(e) ? 0 : undefined) : reach(column, x) * (column.done?.(e) ?? 1);
};

/** The columns with the overall mark before them. `asked()` names what the answers ask for. */
export const withScore = (columns, asked) => {
  const columnOf = id => columns[COLUMN[id] ?? id];
  const weights = () => Object.keys(PRIORITIES).filter(columnOf).map(id => [id, asked().has(id) ? MORE : +ALWAYS.includes(id)]).filter(([, weight]) => weight);
  const marksOf = e => weights().map(([id, weight]) => ({ id, weight, mark: markOf(columnOf(id), e) }));
  const value = e => {
    const marks = marksOf(e);
    return marks.some(({ mark }) => mark === undefined) ? undefined : marks.reduce((sum, { mark, weight }) => sum + mark * weight, 0) / marks.reduce((sum, { weight }) => sum + weight, 0);
  };
  const words = () => weights().map(([id, weight]) => `${PRIORITIES[id]}${weight === MORE ? ` ×${MORE}` : ''}`);
  const score = {
    name: 'Overall', value, more: true, tried: () => true, text: x => `${Math.round(100 * x)}`, none: () => 'not all measured',
    get runs() { return asked().size ? 'by your answers' : `${words().length} marks, equal weight`; },
    get title() { return `The mean of these marks from 0 to 100: ${words().join(', ')}`; },
    about: words,
    tip: e => (value(e) === undefined ? undefined : marksOf(e).map(({ id, weight, mark }) => `${PRIORITIES[id]}: ${Math.round(100 * mark)}${weight === MORE ? `, counts ×${MORE}` : ''}`)),
  };
  return { score, ...columns };
};
