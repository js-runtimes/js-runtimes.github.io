// What the engines need to compile and run programs made of npm packages: view/programs.json, from fork/bench.
import { $, categories, date, duration, el, fadeColumns, figure, meter, ofV8, processor, REFERENCE, rowsOf, segmented, rated, size, speedFigure, shareOfV8, swatch, when } from './ui.js';
import { isPorted, meanOf, running, speedAt, timeOf } from './results.js';
import { byName, describe } from './engines.js';

/** The benchmarks and their programs, in the order of the page. */
const benchmarks = [
  { title: 'Octane', prefix: 'octane-', names: { richards: 'Richards', deltablue: 'DeltaBlue', crypto: 'Crypto', raytrace: 'RayTrace', 'earley-boyer': 'EarleyBoyer', regexp: 'RegExp', splay: 'Splay', 'navier-stokes': 'NavierStokes' } },
  { title: 'Are We Fast Yet', prefix: 'awfy-', names: { richards: 'Richards', deltablue: 'DeltaBlue', json: 'Json', havlak: 'Havlak', cd: 'CD', nbody: 'NBody', mandelbrot: 'Mandelbrot', storage: 'Storage' } },
  { title: 'npm packages', prefix: '', names: { acorn: 'Acorn', eslint: 'ESLint', lodash: 'lodash', marked: 'marked', prettier: 'Prettier', react: 'React', typescript: 'TypeScript', zod: 'zod' } },
].map(({ title, prefix, names }) => ({ title, programs: Object.entries(names).map(([id, name]) => ({ program: prefix + id, name, full: prefix ? `${title}: ${name}` : name })) }));
/** The names of the programs one by one. The one of one line belongs to no benchmark, its size and start say more than its speed. */
const names = Object.fromEntries([...benchmarks.flatMap(({ programs }) => programs.map(({ program, full }) => [program, full])), ['hello', 'One line']]);
const order = Object.keys(names);

const times = (value, reference) => (reference ? ofV8(value / reference) : null);

/**
 * The columns of the table about one program: [ title, value to sort by, text, second line, whether more is better ].
 * Speed and start are first of all relative to V8's on the same machine, because engines are measured on different days and machines.
 */
const columns = [
  ['Compiling', r => r.compile, r => duration(r.compile)],
  ['Start time', r => r.start / r.v8.start, r => `${times(r.start, r.v8.start)}’s time`, r => duration(r.start)],
  ['Speed', r => (running(r.v8) ? speedAt(r) : 0), r => (running(r.v8) ? shareOfV8(speedAt(r)) : '–'), r => running(r.v8) && duration(running(r)), true],
  ['Memory', r => r.memory, r => size(r.memory * 1024), r => times(r.memory, r.v8.memory)],
  ['Module', r => r.module, r => size(r.module), r => (r.compile ? `${size(r.compressed)} gzip` : 'the source itself')],
  ['Runtime beside it', r => r.runtime, r => (r.runtime ? size(r.runtime) : 'none')],
  ['Measured', r => new Date(r.measuredAt), r => el('span', { text: when(r.measuredAt) }), (r, usual) => `${processor(r.system) === usual ? '' : 'other processor: '}${processor(r.system)}`],
];

export const programs = (state, { programs: { programs: list, wasmtime, generatedAt } }) => {
  list = list.filter(x => x.program in names).sort((a, b) => order.indexOf(a.program) - order.indexOf(b.program));
  let chosen = (list.find(x => x.program === 'acorn') ?? list[0]).program, sortBy = 2;
  const engines = () => [...new Set(list.flatMap(x => Object.keys(x.engines)))].map(describe).filter(({ id }) => state.visible(id));

  /** The benchmarks that are there, and which of them are folded to their mean. */
  const suites = benchmarks.map(suite => ({ ...suite, programs: suite.programs.map(x => ({ ...x, ...list.find(({ program }) => program === x.program) })).filter(x => x.engines) })).filter(({ programs }) => programs.length);
  const folded = new Set();
  /** What the table is sorted by: a program, or the title of a benchmark for its mean. */
  let sortedBy = suites[0].title;
  const find = $('programs-find'), only = $('programs-only');
  /** A cell is found if every word of the search is in its runtime or its program, such as “zena json”. A row or a column misses if none of its cells is found. */
  const search = (rows, columns) => {
    const words = find.value.toLowerCase().split(/\s+/).filter(Boolean), misses = others => text => !others.some(other => words.every(word => text.includes(word) || other.includes(word)));
    return { row: misses(columns), column: misses(rows) };
  };
  /** A runtime is found by its name and its kind, not by its description, whose words are in too many. */
  const textOf = ({ name, groups }) => [name, ...(groups.runs ?? []).map(id => categories[id][0])].join(' ').toLowerCase();

  /** Which program works with which engine, and how fast it runs. */
  const overview = () => {
    const all = suites.flatMap(({ title, programs }) => [
      { id: title, suite: title, name: 'All', title: `The geometric mean of ${title}`, text: `${title} all`, value: e => meanOf(programs, e.id).mean, cell: e => meanCell(programs, e) },
      ...(folded.has(title) ? [] : programs).map(x => ({ id: x.program, suite: title, name: x.name, title: x.full, text: x.full, value: e => { const result = x.engines[e.id]; return result?.status === 'right' ? speedAt(result) : undefined; }, cell: e => programCell(x, e) })),
    ]).map(column => ({ ...column, text: column.text.toLowerCase() }));
    const missed = search(engines().map(textOf), all.map(({ text }) => text));
    const shown = all.filter(({ text }) => !only.checked || !missed.column(text));
    const by = all.find(({ id }) => id === sortedBy) ?? all[0], known = e => by.value(e) !== undefined;
    const rows = engines().filter(e => !only.checked || e.id === REFERENCE || !missed.row(textOf(e))).sort((a, b) => known(b) - known(a) || (known(a) ? by.value(b) - by.value(a) : 0) || byName(a, b));
    const sort = id => { sortedBy = id; overview(); };
    $('programs-overview').replaceChildren(
      el('thead', {},
        el('tr', { class: 'groups' }, el('td'), ...[...Map.groupBy(shown, ({ suite }) => suite)].map(([title, columns]) => el('th', { scope: 'colgroup', colspan: columns.length },
          el('button', { type: 'button', class: 'fold', 'aria-expanded': String(!folded.has(title)), title: folded.has(title) ? 'Show its programs' : 'Show only the mean', onclick: () => { if (!folded.delete(title)) folded.add(title); overview(); } }, title)))),
        el('tr', {}, el('th', { scope: 'col', text: 'Speed, compared with V8' }), ...shown.map(({ id, name, title }) => el('th', { scope: 'col', 'aria-sort': id === by.id && 'descending' },
          el('button', { type: 'button', title: `${title}. Fastest first.`, text: name, onclick: () => sort(id) }))))),
      el('tbody', {}, ...rowsOf(state.arrange(rows, known), shown.length, (e, place) => el('tr', { class: [place === 'ref' && 'gold', missed.row(textOf(e)) && 'faded'].filter(Boolean).join(' ') },
        el('th', { scope: 'row', class: place === '↳' && 'member' }, el('button', { type: 'button', class: 'name', title: e.about, onclick: () => state.open(state.engine(e.id) ?? e) }, swatch(e), ` ${e.name}`)), ...shown.map(({ cell }) => cell(e))))));
    fadeColumns($('programs-overview'), shown.map(({ text }) => missed.column(text)));
  };
  const speedCell = (share, small, title) => el('td', { ...rated(Math.min(1, share)), title }, ...speedFigure(share, small));
  const meanCell = (programs, { id, name }) => {
    const { ran, mean } = meanOf(programs, id), some = `${ran.length} of ${programs.length}`;
    return mean === undefined ? el('td', { class: 'unknown', title: `${name}: too few programs for a mean`, text: ran.length ? some : '–' }) : speedCell(mean, ran.length < programs.length ? some : duration(timeOf(ran)), `${name}, ${some} programs`);
  };
  const programCell = ({ program, engines: results }, { id, name }) => {
    const result = results[id];
    if (!result) return el('td', { class: 'unknown', title: isPorted(id) && !program.startsWith('awfy-') ? `There is no version of it in ${name}` : `${name}: not measured yet`, text: '–' });
    if (result.status !== 'right') return el('td', { class: 'no', title: `${name} ${result.status}: ${result.reason}`, text: result.status === 'wrong result' ? 'wrong' : result.status === 'fails' ? 'fails' : 'not built' });
    return speedCell(speedAt(result), duration(running(result)), `${name}, measured with ${processor(result.system)}`);
  };
  find.oninput = overview;
  only.onchange = overview;

  /** Everything about one program. */
  const details = () => {
    const { engines: results } = list.find(x => x.program === chosen);
    const shown = engines().filter(e => results[e.id]);
    const most = columns.map(([, number]) => Math.max(...shown.filter(e => results[e.id].status === 'right').map(e => number(results[e.id]) ?? 0)));
    const machines = shown.filter(e => results[e.id].system).map(e => processor(results[e.id].system)), often = machine => machines.filter(x => x === machine).length;
    const usual = machines.toSorted((a, b) => often(b) - often(a))[0];
    const [, sorted, , , fromTop] = columns[sortBy];
    const value = id => (results[id].status === 'right' ? (sorted(results[id]) ?? 0) * (fromTop ? -1 : 1) : Infinity);
    $('programs-details').replaceChildren(
      el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Engine' }), ...columns.map(([title, , , , more], i) => el('th', { scope: 'col', 'aria-sort': i === sortBy && (more ? 'descending' : 'ascending') },
        el('button', { type: 'button', title: `${more ? 'Highest' : 'Lowest'} ${title.toLowerCase()} first`, text: title, onclick: () => { sortBy = i; details(); } }))))),
      el('tbody', {}, ...rowsOf(state.arrange(shown.sort((a, b) => (value(a.id) === value(b.id) ? byName(a, b) : value(a.id) - value(b.id))), e => results[e.id].status === 'right'), columns.length, (e, place) => {
        const result = results[e.id];
        const head = el('th', { scope: 'row', class: place === '↳' && 'member' }, el('span', { title: e.about }, swatch(e), ` ${e.name}`), ...(isPorted(e.id) ? [el('small', { text: 'its own version of the program' })] : []));
        if (result.status !== 'right') return el('tr', {}, head, el('td', { class: 'reason', colspan: columns.length }, el('b', { text: { fails: 'Fails', 'wrong result': 'Wrong result', 'does not compile': 'Does not compile' }[result.status] }), ` ${result.reason}`));
        return el('tr', {}, head, ...columns.map(([, number, text, second], i) => {
          if (number(result) === undefined) return el('td', { class: 'unknown', title: 'Compiles while it runs', text: '–' });
          const shown = text(result), small = second?.(result, usual);
          return el('td', {}, typeof shown === 'string' ? figure(shown) : shown, ...(small ? [el('small', { text: small })] : []), ...(typeof number(result) === 'number' && number(result) ? [meter(number(result) / most[i])] : []));
        }));
      })));
  };

  $('programs-note').textContent = `Our own measurement, newest results of ${date(generatedAt)}`;
  $('programs-about').replaceChildren(`Every engine gets the same source, npm packages bundled into one file, and its result must be V8's. The exception are derivatives of TypeScript, such as AssemblyScript: they can't run JavaScript, so they run their version of the suite Are We Fast Yet, which was made to compare languages and has the same classes, methods and loops in each. The source is plain JavaScript: compilers that use the types of TypeScript, such as scriptc, can be faster on code that has them. No program does its work while it is compiled: each reads the clock first and prints when it is done. Only StarlingMonkey loads the packages while it compiles, as its tools are made for, so its times leave out that part, a few milliseconds. StarlingMonkey's own limit of memory is 32 MB, too little for Splay. An engine is measured again only when the engine or the program changed. V8 runs along on the same machine every time, and speed and start time are relative to that, with the times below. The speed of V8 is 100%, and more is faster. The times are medians of five runs. Start is the time from the start of the process to the first line of the program. Memory is the peak while it runs. `,
    `A program in WebAssembly runs in Wasmtime ${wasmtime.replace('v', '')} or in V8's shell, as chosen above, and the size of that counts as the runtime beside it. For Wasmtime, compiling includes its part. V8 compiles a module while it starts and runs. V8 itself has no separate compiling, so that column has plain times.`);
  segmented($('program'), list.map(({ program }) => [program, names[program]]), chosen, value => { chosen = value; details(); });
  return () => { overview(); details(); };
};
