// Small building blocks shared by the sections. All text from the data goes in as text, never as markup.
export const $ = id => document.getElementById(id);

export const el = (tag, props = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'colour') node.style.setProperty('--c', value);
    else if (key === 'text') node.textContent = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children);
  return node;
};

export const svg = (tag, attributes = {}, text) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  return node;
};

/** How many tests of a scope an engine ran: our own runs may hold only a sample. */
export const ranIn = (scope, engine) => scope.ran[engine.index];
const COUNTS = ['pass', 'ran', 'v8', 'withV8', 'uncompiled', 'moreRan', 'morePass'];
/** The counts of several scopes as one. */
export const sumOf = scopes => ({
  total: scopes.reduce((n, s) => n + s.total, 0),
  // the editions of test262.fyi don't have all of these, and without a scope every count is 0
  ...Object.fromEntries(COUNTS.map(key => [key, (scopes[0]?.[key] ?? new Array(32).fill(0)).map((_, i) => scopes.reduce((n, s) => n + (s[key]?.[i] ?? 0), 0))])),
});
/** Keeps a choice in the address, so that a link shows the page as it is. An empty `value` leaves it out. */
export const setAddress = (name, value) => {
  const url = new URL(window.location.href);
  if (value) url.searchParams.set(name, value); else url.searchParams.delete(name);
  window.history.replaceState(null, '', url);
};
/** V8 is what every engine is compared with: how many of the tests that V8 passes an engine passes, of those it ran. */
export const REFERENCE = 'v8';
export const ofReference = (scope, engine) => (scope.v8[engine.index] ? percent(scope.withV8[engine.index], scope.v8[engine.index]) : '–');
export const share = (scope, engine) => scope.pass[engine.index] / ranIn(scope, engine) || 0;

/** What keeps the figure of an engine from being exact, as sentences: how many of the tests in `scope` it ran, and how. */
export const limitOf = (engine, scope) => (engine.ran && [ranIn(scope, engine) < scope.total && `Only ${number(ranIn(scope, engine))} of the ${number(scope.total)} tests were run.`, circumstances(engine)].filter(Boolean).join(' ')) || undefined;
/** test262.fyi stops every test early. Our own runs give it time. */
const circumstances = engine => (engine.run < 0 ? 'Run by test262.fyi, which stops a test after 10 seconds or at 1 GB of memory.'
  : engine.quickBuild ? `Compiled with JS²'s quick build${engine.id === 'js2' ? '' : ', and the tests that failed again with the normal one'}.` : undefined);

export const swatch = engine => el('i', { class: engine.experimental ? 'sw exp' : 'sw', colour: engine.colour });

/** The bar below a number that is no part of a whole, compared with the largest one of its column. */
export const meter = part => {
  const bar = el('i');
  bar.style.width = `${100 * part}%`;
  return el('span', { class: 'meter', 'aria-hidden': 'true' }, bar);
};

/** Colours what a cell says about a part of a whole: green above 90%, yellow above 50%, else red, and none without a part. */
export const rated = part => ({ class: part === undefined ? 'rated' : `rated ${part > 0.9 ? 'good' : part > 0.5 ? 'fair' : 'poor'}` });
/** Marks the cells of the column that a table is sorted by, as its head is. */
export const markSorted = table => {
  const at = [...table.querySelectorAll('thead tr:last-child > *')].findIndex(head => head.hasAttribute('aria-sort'));
  if (at > 0) for (const row of table.tBodies[0].rows) if (row.cells[1]?.colSpan === 1) row.cells[at].classList.add('sorted');
};
/** What the colours mean, for a table with such cells. */
export const drawScale = node => node.replaceChildren(...[[1, 'above 90%'], [0.7, 'above 50%'], [0.4, '50% and less']].map(([part, label]) => el('span', {}, el('i', rated(part)), label)));

/** A text such as “98.7%” or “42 of 50” with a large number and a small unit. What does not start with a number stays as it is. */
export const figure = text => {
  const [, value, unit] = /^([\d.,]+)(.*)$/.exec(text) ?? [];
  return value ? el('span', { class: 'figure' }, value, el('i', { text: unit })) : el('span', { text });
};

/** What a runtime can be, in some cases several of them: the name and what it means. */
export const categories = {
  aot: ['AOT', 'Compiles ahead of time, before the program runs'],
  jit: ['JIT', 'Compiles to machine code while the program runs'],
  interpreter: ['Interpreter', 'Runs code without compiling it to machine code first'],
  engine: ['JS Engine', 'Takes JavaScript source and runs it, also when it is part of what a compiler builds'],
  engine_aot: ['JS Engine (AOT)', 'A JavaScript engine whose programs are compiled ahead of time. The engine is part of them, for what the compiler leaves out'],
};

/** The categories that the page shows alone, filled by filters.js, which listens to the event `tag`. */
export const pickedTags = new Set();
/** What an engine is, as buttons that show only engines of this kind. */
export const tagsOf = engine => (engine.groups.runs ?? []).filter((id, _, all) => !all.includes('engine_aot') || !['aot', 'engine'].includes(id)).map(id => el('button', { type: 'button', class: 'tag', 'aria-pressed': String(pickedTags.has(id)),
  title: `${categories[id][1]}. ${pickedTags.has(id) ? 'Show the others again' : 'Show only these'}.`, text: categories[id][0], onclick: () => document.dispatchEvent(new CustomEvent('tag', { detail: id })) }));

/** A number of GitHub stars with a star behind it. */
export const starred = stars => el('span', { class: 'starred' }, compact(stars), el('i', { class: 'star' }));

/** The first two cells of an engine's row on a board. */
export const engineCells = (engine, place, about = engine.about, more = []) => [
  el('span', { class: 'n', text: place }),
  el('span', { class: place === '↳' ? 'who member' : 'who' }, swatch(engine), el('b', { text: engine.name }), ...tagsOf(engine), el('span', { title: about, text: about }, ...more)),
];

/** What the search leaves out, filled by filters.js. It stays where it is, but dark. */
export const search = { misses: () => false };
/** Darkens the columns of a table: `missed` says for each of the last ones whether to. */
export const fadeColumns = (table, missed) => {
  const first = table.rows[0] && Math.max(...[...table.rows].map(row => row.cells.length)) - missed.length;
  for (const { cells } of table.rows) if (cells.length === first + missed.length) missed.forEach((on, i) => cells[first + i].classList.toggle('faded', on));
};

/** The names of the groups that are folded, everywhere on the page. */
const folded = new Set();
/** The title of a group, which folds it: the page draws itself again at the event `fold`. */
const foldable = (text, name, engines) => el('button', { type: 'button', class: 'fold', 'aria-expanded': String(!folded.has(name)),
  onclick: () => { if (!folded.delete(name)) folded.add(name); document.dispatchEvent(new Event('fold')); } }, text, el('small', { text: engines }));
/** A row with a name, by which motion.js knows it again. */
const named = (row, name, engine) => {
  row.dataset.row = name;
  if (engine && search.misses(engine)) row.classList.add('faded');
  return row;
};
/** The rows of what `arrange` made: `title(button, inner)` for the title of each group and `row(engine, place)` for its engines. */
const unfolded = (groups, title, row) => {
  let main;
  return groups.flatMap(({ heads: [first, second], places }, i) => {
    if (first) main = first;
    const next = groups.findIndex((x, k) => k > i && x.heads[0]), inner = `${main} · ${second}`;
    const rows = first ? [named(title(foldable(first, first, groups.slice(i, next < 0 ? undefined : next).reduce((n, x) => n + x.places.length, 0)), false), first)] : [];
    if (main && folded.has(main)) return rows;
    if (second) rows.push(named(title(foldable(second, inner, places.length), true), inner));
    return second && folded.has(inner) ? rows : [...rows, ...places.map(([e, place]) => named(row(e, place), e.id, e))];
  });
};
/** On a board. */
export const boardOf = (groups, row) => unfolded(groups, (button, inner) => el('li', { class: inner ? 'group inner' : 'group' }, button), row);
/** In a table with so many `columns` beside the names. */
export const rowsOf = (groups, columns, row) => unfolded(groups, (button, inner) => el('tr', { class: inner ? 'group inner' : 'group' }, el('th', { scope: 'rowgroup' }, button), el('td', { colspan: columns })), row);
/** The same as columns: the engines and the head of the table. */
export const columnsOf = (groups, corner) => {
  const some = groups.map(({ title, places }) => ({ title, engines: places.map(([e]) => e) }));
  const engines = some.flatMap(x => x.engines);
  return { engines, head: el('thead', {},
    ...(some.some(x => x.title) ? [el('tr', { class: 'groups' }, el('td'), ...some.map(x => el('th', { scope: 'colgroup', colspan: x.engines.length, text: x.title })))] : []),
    el('tr', {}, el('th', { scope: 'col', text: corner }), ...engines.map(e => el('th', { scope: 'col' }, el('span', { title: e.name }, swatch(e), e.short))))) };
};

/** 25.4K for 25,431. */
export const compact = n => n.toLocaleString('en-US', { notation: 'compact', maximumSignificantDigits: 3 });
export const number = n => n.toLocaleString('en-US');
/** 100% and 0% are kept for engines that pass everything or nothing. */
export const percent = (pass, total, digits = 1) => {
  if (pass === total || !pass) return pass ? '100%' : '0%';
  const smallest = 10 ** -digits;
  return `${Math.min(100 - smallest, Math.max(smallest, (100 * pass) / total)).toFixed(digits)}%`;
};
export const date = value => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/** When and on what something was measured, in the time zone of the reader. */
export const when = value => new Date(value).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const size = bytes => (bytes >= 1e7 ? `${Math.round(bytes / 1e6)} MB` : bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : bytes >= 1000 ? `${Math.round(bytes / 1000)} kB` : `${bytes} B`);
/** How many times of V8's a value is. */
export const ofV8 = ratio => `${ratio < 0.095 ? ratio.toFixed(2) : ratio < 9.95 ? ratio.toFixed(1) : Math.round(ratio)} × V8`;
/** A speed as a share of V8's: more is faster, and 100% is as fast as V8. */
export const shareOfV8 = speed => `${100 * speed < 9.95 ? +(100 * speed).toPrecision(100 * speed < 0.095 ? 1 : 2) : Math.round(100 * speed)}% of V8`;
/** The speed, and `quiet` the time itself, which another machine would not repeat. */
export const speedFigure = (speed, quiet) => [figure(shareOfV8(speed)), el('small', { text: quiet })];
export const duration = ms => (ms >= 10_000 ? `${Math.round(ms / 1000)} s` : ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : ms >= 10 ? `${Math.round(ms)} ms` : `${ms.toFixed(1)} ms`);
export const processor = model => model.replace(/\(R\)|\(TM\)| CPU| \d+-Core| Processor/g, '').replace(/ @.*/, '').trim();

/** A row of buttons of which one is pressed. */
export const segmented = (node, options, initial, onchange) => {
  const buttons = options.map(([value, label]) => el('button', {
    type: 'button', text: label, 'aria-pressed': String(value === initial),
    onclick: () => { buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i][0] === value))); onchange(value); },
  }));
  node.replaceChildren(...buttons);
};

const tip = $('tip');
export const showTip = (event, ...content) => {
  tip.replaceChildren(...content);
  tip.hidden = false;
  const { offsetWidth: w, offsetHeight: h } = tip;
  const x = event.clientX + 16 + w > innerWidth - 8 ? event.clientX - w - 16 : event.clientX + 16;
  tip.style.left = `${Math.max(8, x)}px`;
  tip.style.top = `${Math.max(8, Math.min(event.clientY + 16, innerHeight - h - 8))}px`;
};
export const hideTip = () => { tip.hidden = true; };
addEventListener('scroll', hideTip, { passive: true });

/** An asterisk behind a figure. It tells `text` below the pointer, and a click goes to the same text in the list `notes`. */
export const asterisk = (text, notes) => el('button', { type: 'button', class: 'asterisk', text: '*', 'aria-label': `Note: ${text}`,
  onpointermove: event => { event.stopPropagation(); showTip(event, text); }, onpointerleave: hideTip,
  onclick: () => {
    const note = [...notes.children].find(x => x.dataset.note === text);
    note.scrollIntoView({ block: 'center', behavior: 'smooth' });
    note.animate({ background: ['var(--edge)', 'transparent'] }, { duration: 1800, easing: 'ease-in' });
  } });
/** The texts of the asterisks below a table, each once with the engines that have it. */
export const drawNotes = (notes, engines, textOf) => notes.replaceChildren(...[...Map.groupBy(engines.filter(textOf), textOf)]
  .map(([text, some]) => el('li', { 'data-note': text }, `* ${some.map(e => e.name).join(', ')}: ${text}`)));
