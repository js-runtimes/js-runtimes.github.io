// Which engines the whole page shows: a switch for each engine, and above them one for each category, which switches all
// engines on or off that fit into it. The address keeps what is switched off, such as ?hide=njs,xs.
import { $, categories, el, swatch } from './ui.js';
import { byCategory } from './engines.js';

/** Groups of [ filter, value, label, explanation, class ] under a title. The class `part` is for parts of the one before. */
const switches = {
  Kind: ['engine', 'interpreter', 'jit', 'aot'].map(id => ['runs', id, ...categories[id]]),
  Compatibility: [
    ['accepts', 'js', 'ECMAScript', 'Aims at all of the language'],
    ['compatible', 'npm', 'npm', 'Aims or claims to run npm packages'],
    ['compatible', 'node', 'Node.js', 'Aims or claims to offer the modules of Node.js'],
  ],
  Target: [
    ['output', 'native', 'Native', 'Compiles to machine code for the processor'],
    ['output', 'wasm', 'WebAssembly', 'Compiles to WebAssembly'],
    ['standalone', 'yes', 'Standalone', 'What it compiles runs without a JavaScript engine, neither beside it nor inside it'],
  ],
  'WebAssembly features': [
    ['wasm', 'linear', 'Linear memory', 'The modules manage their own memory'],
    ['wasm', 'gc', 'GC', 'The modules need the garbage collector of their host'],
    ['wasm', 'exceptions', 'Exceptions', 'The modules use WebAssembly exceptions'],
    ['wasm', 'simd', 'SIMD', 'The modules use SIMD instructions, or can use them'],
    ['wasm', 'threads', 'Threads', 'The modules can use threads and shared memory'],
  ],
  Language: [
    ['language', 'javascript', 'JavaScript', 'Takes JavaScript, all of it or a part'],
    ['language', 'typescript', 'TypeScript', 'Takes TypeScript without another tool, a part of it, or a language that comes from it'],
    ['language', 'subset', 'Subset', 'Takes only a part of TypeScript', 'part'],
    ['language', 'new', 'New language', 'A language of its own that comes from TypeScript', 'part'],
  ],
};
/** Draws the switches of `engines()` and returns which engines are switched off. */
export const engineSwitches = (engines, stars, onchange) => {
  const hidden = new Set((new URLSearchParams(location.search).get('hide') ?? '').split(',').filter(Boolean));

  const set = (some, on) => {
    for (const { id } of some) if (on) hidden.delete(id); else hidden.add(id);
    const url = new URL(location.href);
    if (hidden.size) url.searchParams.set('hide', [...hidden].join(',')); else url.searchParams.delete('hide');
    window.history.replaceState(null, '', url);
    draw();
    onchange();
  };
  /** A switch for some engines, half on if only a part of them is shown. */
  const button = (some, props, ...content) => {
    const on = some.filter(e => !hidden.has(e.id)).length;
    return el('button', { type: 'button', 'aria-pressed': on === some.length ? 'true' : on ? 'mixed' : 'false', onclick: () => set(some, on < some.length), ...props }, ...content);
  };

  const draw = () => {
    const focused = document.activeElement?.dataset?.key;
    const all = engines();
    const fitting = ([key, value]) => all.filter(({ groups }) => groups[key]?.includes(value));
    $('filters').replaceChildren(
      el('div', { class: 'toggles' }, el('span', { text: 'Runtimes' }),
        el('button', { type: 'button', 'data-key': 'all', text: 'Show all', onclick: () => set(all, true) }),
        el('button', { type: 'button', 'data-key': 'none', text: 'Hide all', onclick: () => set(all, false) })),
      ...Object.entries(switches).map(([title, group]) => el('div', { class: 'toggles' }, el('span', { text: title }), ...group.filter(x => fitting(x).length).map(x => button(fitting(x), { title: x[3], class: x[4], 'data-key': x[1] }, x[2])))));
    $('chips').replaceChildren(...byCategory(all, stars).map(([title, some]) => el('div', { class: 'list' }, el('span', { text: title }),
      el('div', {}, ...some.map(e => button([e], { 'data-key': e.id }, swatch(e), e.name))))));
    // the buttons are new ones, so the keyboard goes on where it was
    if (focused) document.querySelector(`[data-key="${focused}"]`)?.focus({ preventScroll: true });
  };
  /** Switches everything else off, or without names everything on. */
  const showOnly = ids => {
    const all = engines();
    if (ids) set(all, false);
    set(ids ? all.filter(({ id }) => ids.includes(id)) : all, true);
  };
  draw();
  return { hidden, draw, showOnly };
};
