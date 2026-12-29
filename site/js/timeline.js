// What the page showed at earlier times, from view/timeline.json, which fork/timeline.mjs writes.
import { date, when } from './ui.js';
import { columnsBy } from './columns.js';
import { ofHost } from './hosts.js';
import { shippedBy, speedOf } from './results.js';

/** The figures of a column by the names that they have in the file. */
const figuresOf = { conformance: ['test262'], speed: ['program'], speed_real: ['program'], speed_micro: ['program'], size: ['program'], stars: ['project'], downloads: ['project'] };

/** The columns as they were with the figures of a time. */
const columnsAt = (state, data, figures) => {
  const byProgram = {};
  for (const [name, figure] of Object.entries(figures)) {
    const [kind, program, id] = name.split(' '), compiler = kind === 'program' && figure && ofHost(id, state.host());
    if (compiler) (byProgram[program] ??= {})[compiler] = figure;
  }
  const programs = { programs: Object.entries(byProgram).map(([program, engines]) => ({ program, engines })) };
  const share = kind => e => (e.runsJavaScript ? figures[`${kind} ${e.id}`]?.share : undefined);
  const measures = { ...state.measures, packages: share('packages'), node: share('node'), speed: e => speedOf(programs).speed(e.id), size: shippedBy(programs),
    typescript: e => (state.measures.typescript(e) ? share('typescript')(e) : state.measures.typescript(e)),
    stars: e => figures[`project ${e.id}`]?.stars,
    conformance: e => {
      const counted = Object.entries(figures[`test262 ${e.id}`]?.counts ?? {}).filter(([name]) => { const [edition, area = ''] = name.split(' '); return state.counts(edition, area); });
      const [passed, ran] = counted.reduce(([a, b], [, [c, d]]) => [a + c, b + d], [0, 0]);
      return e.runsJavaScript && ran ? passed / ran : undefined;
    } };
  const columns = columnsBy({ ...state, measures, project: id => ({ ...state.project(id), stars: undefined, downloads: undefined, ...figures[`project ${id}`] }) }, { ...data, programs });
  return columns.wasi ? { ...columns, wasi: { ...columns.wasi, value: e => figures[`wasi ${e.id} ${state.host()}`]?.share } } : columns;
};

/** Each time as { at, columns, isNewVersion }: the columns as they were then, and what tells why a value changed. */
export const momentsOf = (state, data) => {
  let before = {};
  return data.timeline.map(({ at, changes }) => {
    const earlier = before, figures = before = { ...before, ...changes };
    /** Whether a new version of a runtime can be why its values are others. */
    const isNewVersion = (id, columns) => columns.some(column => Object.entries(changes).some(([name, figure]) => {
      const [kind, first, last] = name.split(' '), own = kind === 'program' ? ofHost(last, state.host()) : first;
      return own === id && (figuresOf[column] ?? [column]).includes(kind) && figure?.version !== earlier[name]?.version;
    }));
    return { at, columns: columnsAt(state, data, figures), isNewVersion };
  });
};

export const timeStages = (state, data) => {
  const { timeline } = data;
  const stages = () => momentsOf(state, data).map(({ at, columns: columnsThen, isNewVersion }) => ({ name: when(at), columns: columnsThen, within: f => f(),
    note: (shown, last, { moved, columns }) => {
      if (!last) return `The page's first results are from ${date(timeline[0].at)}.`;
      const named = some => some.map(id => state.engine(id).name).join(', ');
      const { true: newer = [], false: same = [] } = Object.groupBy(moved, id => isNewVersion(id, columns)), first = [...shown.keys()].filter(id => !last.has(id)), gone = [...last.keys()].filter(id => !shown.has(id));
      return [[newer, 'New version'], [same, 'Same version, so our measuring made the difference'], [first, 'First here'], [gone, 'Not here for now']].filter(([some]) => some.length).map(([some, text]) => `${text}: ${named(some)}.`).join(' ') || 'Nothing that shows in this chart.';
    } }));
  return { id: 'time', name: `Play since ${new Date(timeline[0].at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })}`, title: 'Shows how the runtimes moved from one published result to the next, on axes that stay', stages, refresh: stages, glide: 900, rest: 900, fixed: true };
};
