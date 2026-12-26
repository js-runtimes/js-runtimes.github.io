// Questions that lead to the runtimes for a job, and a table that compares the ones that fit.
import { $, el, percent, ranIn, size, sumOf } from './ui.js';
import { logo } from './logos.js';

const has = (engine, group, value) => !!engine.groups[group]?.includes(value);

/** A subset can run existing code too if it aims at that of npm or Node.js. */
const runsExisting = (engine, language) => has(engine, 'accepts', language) || (has(engine, 'accepts', `${language}-subset`) && engine.groups.compatible.length > 0);
const runsPackages = engine => has(engine, 'accepts', 'js') || has(engine, 'compatible', 'npm');

/**
 * Each answer: [ id, label, which runtimes it leaves, hint ]. The third one also gets the answers so far, and what tells
 * how much an engine ships. Questions with `when` come up only then, those with `several` take more than one answer, but
 * for the one that stands `alone`.
 */
const questions = [
  { id: 'language', text: 'Which languages do you write?', several: true, alone: 'new', answers: [
    ['js', 'JavaScript', e => has(e, 'language', 'javascript')],
    ['ts', 'TypeScript', e => has(e, 'language', 'typescript') && !has(e, 'language', 'new')],
    ['new', 'A new language', e => has(e, 'language', 'new'), 'Languages of their own that come from TypeScript. They run neither JavaScript nor TypeScript as it is.'],
  ] },
  { id: 'code', text: 'Does it have to run code that exists already?', answers: [
    ['none', 'No, only new code', () => true],
    ['own', 'Yes, our own code', (e, { language }) => {
      const written = (language ?? []).filter(x => x !== 'new');
      return written.length ? written.every(x => runsExisting(e, x)) : runsExisting(e, 'js') || runsExisting(e, 'ts');
    }, 'All that take the whole language, and the subsets that aim at existing code, which may need changes.'],
    ['npm', 'Yes, npm packages', e => runsPackages(e), 'All that take the whole of JavaScript run the code of packages, after a bundler where they don\'t load packages themselves. The filter “npm” below shows the ones that aim at packages.'],
    ['node', 'Yes, programs for Node.js', e => has(e, 'compatible', 'node') || e.id === 'v8', 'All that aim at offering Node\'s modules, and V8, on which Node.js itself runs.'],
  ] },
  { id: 'target', text: 'What should come out?', answers: [
    ['source', 'Nothing, it runs the source', e => has(e, 'runs', 'interpreter') && !has(e, 'runs', 'aot') && !e.groups.output],
    ['native', 'A native program', e => has(e, 'output', 'native')],
    ['wasm', 'WebAssembly', e => has(e, 'output', 'wasm')],
  ] },
  { id: 'host', text: 'Which WebAssembly does the host run?', when: ({ target }) => target?.includes('wasm'), answers: [
    ['2', '2.0, with linear memory only', e => e.wasmVersion <= 2],
    ['3', '3.0, with garbage collection and exceptions', () => true],
  ] },
  { id: 'features', text: 'Which features of WebAssembly should it use?', several: true, when: ({ target }) => target?.includes('wasm'), hint: 'What the modules use or can use. Threads are not part of any version, a host has them or not.', answers: [
    ['linear', 'Linear memory', e => has(e, 'wasm', 'linear')],
    ['gc', 'GC', e => has(e, 'wasm', 'gc')],
    ['simd', 'SIMD', e => has(e, 'wasm', 'simd')],
    ['threads', 'Threads', e => has(e, 'wasm', 'threads')],
  ] },
  { id: 'inside', text: 'May a JavaScript engine be part of the result?', when: ({ target }) => !!target && !target.includes('source'), answers: [
    ['yes', 'Yes', () => true],
    ['no', 'No, only compiled code', e => has(e, 'standalone', 'yes')],
  ] },
  { id: 'sandbox', text: 'Do you need a sandbox?', answers: [
    ['no', 'No', () => true],
    ['program', 'Yes, around the program', e => has(e, 'output', 'wasm'), 'A WebAssembly module reaches only what its host gives it.'],
    ['modules', 'Yes, between its modules', e => has(e, 'output', 'wasm') || e.id === 'xs', 'With WebAssembly, build each module as one of its own: they share only what the host links. XS has Compartments for modules inside a program. The library SES brings these to other engines with all of ECMAScript.'],
  ] },
  { id: 'size', text: 'How small does it have to be?', hint: 'What you ship for a program of one line: with the runtime it needs, for WebAssembly without the host. Runtimes that are not measured yet are left out.', answers: [
    ['any', 'Any size', () => true],
    ['10', 'Below 10 MB', (e, _, shipped) => shipped(e) < 1e7],
    ['1', 'Below 1 MB', (e, _, shipped) => shipped(e) < 1e6],
    ['01', 'Below 100 kB', (e, _, shipped) => shipped(e) < 1e5],
  ] },
];
const FEW = 10;

/** `showOnly(ids)` switches all other engines of the page off. */
export const finder = (state, { summary, programs, packages }, showOnly) => {
  const answers = {};
  let sortBy = 'conformance', all = false;

  const scope = sumOf(summary.parts);
  const measured = (program, id) => { const result = programs?.programs.find(x => x.program === program)?.engines[id]; return result?.status === 'right' ? result : undefined; };
  const running = ({ load, work }) => load + work;
  const works = id => packages?.engines[id] && Object.values(packages.engines[id].results).filter(([status]) => status === 'works').length;
  const shipped = e => { const result = measured('hello', e.id); return result && result.module + (has(e, 'output', 'wasm') ? 0 : result.runtime); };
  /** What the table compares: name, value (undefined if not known), text, what the title says, and whether more is better. */
  const columns = {
    conformance: { name: 'Conformance', value: e => (e.ran ? scope.pass[e.index] / ranIn(scope, e) : undefined), text: x => percent(x, 1), title: 'Tests of test262 that pass', more: true },
    ...(packages && { packages: { name: 'npm packages', value: e => works(e.id), text: x => `${x} of ${packages.packages.length}`, title: 'Of the most downloaded npm packages, those that work', more: true } }),
    ...(programs && {
      speed: { name: 'Running Acorn', value: e => { const result = measured('acorn', e.id); return result && running(result) / running(result.v8); }, text: x => `${x < 9.95 ? x.toFixed(1) : Math.round(x)} × V8`, title: 'Time that the parser Acorn runs, compared with V8 on the same machine' },
      size: { name: 'Size', value: shipped, text: size, title: 'A program of one line with the runtime it needs, for WebAssembly without the host' },
    }),
    stars: { name: 'GitHub stars', value: e => state.stars(e.id), text: x => x.toLocaleString('en-US', { notation: 'compact', maximumSignificantDigits: 3 }), title: 'Stars of the whole project', more: true },
  };

  /** The answers that count, as they are in the list. */
  const chosen = ({ id, when, answers: list }, given) => (!when || when(given) ? list.filter(([answer]) => given[id]?.includes(answer)) : []);
  const fitting = given => {
    const some = questions.flatMap(question => chosen(question, given));
    return state.everyone().filter(e => some.every(([, , fits]) => fits(e, given, shipped)));
  };
  const choice = (key, on, text, onclick, title) => el('button', { type: 'button', 'data-key': key, 'aria-pressed': String(on), title, text, onclick });

  const draw = () => {
    const focused = document.activeElement?.dataset?.key;
    const pick = ({ id, several, alone }, answer) => () => {
      const had = answers[id] ?? [];
      const now = had.includes(answer) ? had.filter(x => x !== answer) : several && answer !== alone && !had.includes(alone) ? [...had, answer] : [answer];
      if (now.length) answers[id] = now; else delete answers[id];
      all = false;
      draw();
    };
    const asked = questions.filter(({ when }) => !when || when(answers));
    $('finder-questions').replaceChildren(
      ...asked.map(question => {
        const { id, text, hint, answers: list } = question, hints = [hint, ...chosen(question, answers).map(x => x[3])].filter(Boolean);
        return el('div', { class: 'toggles', role: 'group', 'aria-label': text }, el('span', { text }),
          ...list.map(([answer, label]) => choice(`find-${id}-${answer}`, !!answers[id]?.includes(answer), label, pick(question, answer))),
          ...(answers[id] && hints.length ? [el('small', { text: hints.join(' ') })] : []));
      }),
      el('div', { class: 'toggles', role: 'group', 'aria-label': 'What matters most?' }, el('span', { text: 'What matters most?' }),
        ...Object.entries(columns).map(([id, { name, title }]) => choice(`find-by-${id}`, sortBy === id, name, () => { sortBy = id; draw(); }, title))));

    const { value, more } = columns[sortBy];
    const places = state.arrange(fitting(answers).sort((a, b) => (value(b) !== undefined) - (value(a) !== undefined) || (value(a) !== undefined ? (value(b) - value(a)) * (more ? 1 : -1) : 0) || a.name.localeCompare(b.name))), fits = places.map(([e]) => e);
    const shown = all ? fits : fits.slice(0, FEW);
    const best = Object.fromEntries(Object.entries(columns).map(([id, column]) => { const values = shown.map(column.value).filter(x => x !== undefined); return [id, values.length > 1 ? Math[column.more ? 'max' : 'min'](...values) : undefined]; }));

    $('finder-count').textContent = (fits.length === 1 ? 'One runtime fits' : `${fits.length || 'No'} runtimes fit`) + (shown.length < fits.length ? `, the first ${shown.length} are shown` : '');
    // without a match, the answers that stand in the way
    const without = fits.length ? [] : asked.filter(({ id }) => answers[id] && fitting({ ...answers, [id]: undefined }).length);
    $('finder-none').hidden = !!fits.length;
    $('finder-none').textContent = without.length ? `Without your answer to one of these, there are some: ${without.map(({ text }) => `“${text}”`).join(' ')}` : 'Take back some of the answers to see the closest ones.';
    $('finder-table').parentElement.hidden = !fits.length;
    $('finder-table').replaceChildren(
      el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Runtime' }), ...Object.entries(columns).map(([id, { name, title }]) => el('th', { scope: 'col', title, 'aria-sort': id === sortBy && 'descending', text: name })))),
      el('tbody', {}, ...places.slice(0, shown.length).map(([e, place]) => el('tr', {}, el('th', { scope: 'row', class: place === '↳' && 'member' }, el('div', { class: 'pick' }, logo(e), el('span', {}, el('a', { href: state.address(e.id), text: e.name }), el('small', { title: e.about, text: e.about })))),
        ...Object.entries(columns).map(([id, column]) => {
          const x = column.value(e);
          return x === undefined ? el('td', { class: 'unknown', title: e.reason ?? 'Not measured yet', text: '–' }) : el('td', { class: x === best[id] && 's4', title: x === best[id] && 'The best of these', text: column.text(x) });
        })))));
    $('finder-actions').replaceChildren(
      ...(fits.length > FEW ? [el('button', { type: 'button', 'data-key': 'find-all', text: all ? 'Show fewer' : `Show all ${fits.length}`, onclick: () => { all = !all; draw(); } })] : []),
      ...(fits.length && fits.length < state.everyone().length ? [el('button', { type: 'button', 'data-key': 'find-page', text: 'Compare these in detail below', onclick: () => { showOnly(fits.map(({ id }) => id)); $('ranking').scrollIntoView({ behavior: 'smooth' }); } })] : []),
      ...(Object.keys(answers).length ? [el('button', { type: 'button', 'data-key': 'find-reset', text: 'Start again', onclick: () => { for (const id in answers) delete answers[id]; all = false; draw(); showOnly(); } })] : []));
    if (focused) document.querySelector(`#finder [data-key="${focused}"]`)?.focus({ preventScroll: true });
  };
  return draw;
};
