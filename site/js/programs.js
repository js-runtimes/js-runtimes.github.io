// What the engines need to compile and run programs made of npm packages: view/programs.json, from fork/bench.
import { $, columnsOf, date, duration, el, figure, meter, ofV8, processor, REFERENCE, rowsOf, segmented, rated, size, speedFigure, shareOfV8, swatch, when } from './ui.js';
import { isPorted, running, speedAt, speedOf } from './results.js';
import { byName, describe } from './engines.js';

const names = {
  'octane-richards': 'Octane: Richards', 'octane-deltablue': 'Octane: DeltaBlue', 'octane-crypto': 'Octane: Crypto', 'octane-raytrace': 'Octane: RayTrace', 'octane-earley-boyer': 'Octane: EarleyBoyer', 'octane-regexp': 'Octane: RegExp', 'octane-splay': 'Octane: Splay', 'octane-navier-stokes': 'Octane: NavierStokes',
  'awfy-richards': 'Are We Fast Yet: Richards', 'awfy-deltablue': 'Are We Fast Yet: DeltaBlue', 'awfy-json': 'Are We Fast Yet: Json', 'awfy-havlak': 'Are We Fast Yet: Havlak', 'awfy-cd': 'Are We Fast Yet: CD', 'awfy-nbody': 'Are We Fast Yet: NBody', 'awfy-mandelbrot': 'Are We Fast Yet: Mandelbrot', 'awfy-storage': 'Are We Fast Yet: Storage',
  hello: 'One line', acorn: 'Acorn', eslint: 'ESLint', lodash: 'lodash', marked: 'marked', prettier: 'Prettier', react: 'React', typescript: 'TypeScript', zod: 'zod',
};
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
  const ids = [...new Set(list.flatMap(x => Object.keys(x.engines)))];
  let chosen = (list.find(x => x.program === 'acorn') ?? list[0]).program, sortBy = 2;
  const { speed } = speedOf({ programs: list });
  const engines = () => ids.map(describe).filter(({ id }) => state.visible(id));

  /** Which program works with which engine, and how long it runs. */
  const overview = () => {
    const known = e => speed(e.id) !== undefined;
    const { engines: some, head } = columnsOf(state.arrange(engines().sort((a, b) => known(b) - known(a) || (known(a) ? speed(b.id) - speed(a.id) : 0) || byName(a, b)), known), 'Speed, compared with V8');
    $('programs-overview').replaceChildren(head, el('tbody', {}, ...list.filter(x => x.program !== 'hello').map(({ program, engines: results }) => el('tr', {}, el('th', { scope: 'row', text: names[program] }),
      ...some.map(({ id, name }) => {
        const result = results[id];
        if (!result) return el('td', { title: isPorted(id) && !program.startsWith('awfy-') ? `There is no version of it in ${name}` : `${name}: not measured yet`, text: '–' });
        if (result.status !== 'right') return el('td', { class: 'no', title: `${name} ${result.status}: ${result.reason}`, text: result.status === 'wrong result' ? 'wrong' : result.status === 'fails' ? 'fails' : 'not built' });
        return el('td', { ...rated(Math.min(1, speedAt(result))), title: `${name}, measured with ${processor(result.system)}` }, ...speedFigure(speedAt(result), duration(running(result))));
      })))));
  };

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
  $('programs-about').replaceChildren(`Every engine gets the same source, npm packages bundled into one file, and its result must be V8's. The exception are derivatives of TypeScript, such as AssemblyScript: they can't run JavaScript, so they run their version of the suite Are We Fast Yet, which was made to compare languages and has the same classes, methods and loops in each. The source is plain JavaScript: compilers that use the types of TypeScript, such as scriptc, can be faster on code that has them. StarlingMonkey's results are being checked, as DeltaBlue, Crypto and Splay do better in its authors' own tests. An engine is measured again only when the engine or the program changed. V8 runs along on the same machine every time, and speed and start time are relative to that, with the times below. The speed of V8 is 100%, and more is faster. The times are medians of five runs. Start is the time from the start of the process to the first line of the program. Memory is the peak while it runs. `,
    `A program in WebAssembly runs in Wasmtime ${wasmtime.replace('v', '')}, whose size counts as the runtime beside it; compiling includes Wasmtime's part. V8 has no separate compiling, so that column has plain times.`);
  segmented($('program'), list.map(({ program }) => [program, names[program]]), chosen, value => { chosen = value; details(); });
  return () => { overview(); details(); };
};
