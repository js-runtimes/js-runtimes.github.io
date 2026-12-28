// What programs in WebAssembly can ask of the system through WASI, and how fast: view/wasi.json, from fork/wasi.
import { $, columnsOf, date, duration, el, fadeColumns, rated, search } from './ui.js';
import { byName, describe, isWasm } from './engines.js';
import { HOSTS } from './hosts.js';
import { isPorted } from './results.js';

/** By group: [ program, name, what the program does ]. */
const groups = {
  Program: [
    ['arguments', 'Arguments', 'Gets the ones that it is started with.'],
    ['environment', 'Environment', 'Reads a variable of the environment.'],
    ['input', 'Standard input', 'Reads a text to its end.'],
    ['output', 'Standard output', 'Prints lines, also beyond ASCII.'],
    ['errors', 'Standard error', 'Prints a warning apart from the output.'],
    ['exit-code', 'Exit code', 'Ends in the middle and says that something failed.'],
  ],
  'Time and chance': [
    ['clock', 'Clock', 'Knows the time of the day.'],
    ['stopwatch', 'Stopwatch', 'Measures time that never goes back.'],
    ['sleep', 'Waiting', 'Waits for 200 milliseconds.'],
    ['random', 'Random numbers', 'Gets others each time, fit for cryptography.'],
  ],
  Files: [
    ['read-file', 'Reading', 'Reads a file.'],
    ['read-part', 'Reading a part', 'Reads from the middle of a file.'],
    ['file-size', 'Size', 'Asks how large a file is.'],
    ['missing-file', 'Missing file', 'Notices that a file is not there, and goes on.'],
    ['write-file', 'Writing', 'Writes a file, also over an older one.'],
    ['append', 'Appending', 'Adds to the end of a file.'],
    ['folders', 'Folders', 'Makes, lists and removes them.'],
    ['rename', 'Renaming', 'Gives a file another name.'],
    ['delete', 'Deleting', 'Removes a file.'],
  ],
};
const speeds = [
  ['speed-output', 'Printing', '100,000 lines.'],
  ['speed-input', 'Reading the input', '16 MB.'],
  ['speed-large-file', 'A large file', 'Writes and reads 32 MB.'],
  ['speed-small-files', 'Many small files', 'Writes, reads and removes 1,000 files.'],
];

/** Of the programs, the share that works in the chosen host. */
export const wasiShare = (wasi, host) => e => {
  const results = wasi?.engines[e.id]?.results[host()];
  return results && wasi.programs.filter(name => results[name]?.[0] === 'works').length / wasi.programs.length;
};

export const wasiTests = (state, { wasi }) => {
  const share = wasiShare(wasi, state.host), count = e => Math.round(share(e) * wasi.programs.length);
  $('wasi-note').textContent = `${wasi.programs.length} programs · newest results of ${date(wasi.generatedAt)}`;
  return () => {
    const host = state.host(), resultOf = (e, name) => wasi.engines[e.id].results[host][name] ?? [];
    const { engines, head } = columnsOf(state.arrange(Object.keys(wasi.engines).filter(state.visible).map(describe).sort((a, b) => share(b) - share(a) || byName(a, b))), `In ${HOSTS[host]}`);
    const named = (name, about) => el('th', { scope: 'row', class: 'explained' }, name, el('small', { text: about }));
    const titled = (title, ...rows) => [el('tr', { class: 'group' }, el('th', { scope: 'rowgroup', text: title }), el('td', { colspan: engines.length })), ...rows];
    const missing = (e, name) => { const [status, why] = resultOf(e, name); return el('td', { class: status ? 'no' : 'unknown', title: `${e.name}: ${status ? why ?? status : 'not run yet'}`, text: status ? '✕' : '–' }); };
    $('wasi-table').replaceChildren(head, el('tbody', {},
      el('tr', {}, named('Works', `of ${wasi.programs.length} programs`), ...engines.map(e => el('td', rated(share(e)), el('a', { href: wasi.engines[e.id].runUrl, text: count(e), title: 'The run, whose log says why the others do not work' })))),
      el('tr', {}, named('Version of WASI', 'that the modules ask for'), ...engines.map(e => el('td', { text: wasi.engines[e.id].wasi.join(', ') || '–' }))),
      ...Object.entries(groups).flatMap(([title, list]) => titled(title, ...list.map(([name, title, about]) => el('tr', {}, named(title, about), ...engines.map(e =>
        (resultOf(e, name)[0] === 'works' ? el('td', { ...rated(1), title: `${title} with ${e.name}: yes`, text: '✓' }) : missing(e, name))))))),
      ...titled('Speed, compared with Node.js', ...speeds.map(([name, title, about]) => el('tr', {}, named(title, about), ...engines.map(e => {
        const [status, , , own, node] = resultOf(e, name);
        return status === 'works' && node ? el('td', { ...rated(Math.min(1, node / own)), title: `${title} with ${e.name}: ${duration(own)}, Node.js ${duration(node)}` }, `${Math.round(100 * node / own)}%`, el('small', { text: duration(own) })) : missing(e, name);
      }))))));
    fadeColumns($('wasi-table'), engines.map(search.misses));
    const without = state.listed().filter(e => isWasm(e) && state.isMeasured(e) && isPorted(e.id)).map(({ name }) => name);
    $('wasi-without').textContent = without.length ? `Not measured here: ${without.join(', ')}. The programs are in JavaScript, and languages of their own need a port of them.` : '';
  };
};
