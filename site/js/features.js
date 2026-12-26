// What a program can count on with each engine: the programs feature-* of view/packages.json, from fork/features.
import { $, date, el, shaded, swatch } from './ui.js';
import { describe } from './engines.js';

/** By group: [ program, name, what it means for a program ]. */
const groups = {
  Memory: [
    ['collection', 'Frees memory', 'Objects that are no longer used make room for new ones. Without it a long-running program needs more and more.'],
    ['cycles', 'Frees cycles', 'Also objects that refer to each other, which counting references alone never frees.'],
    ['weak', 'Weak references', 'WeakMap, WeakRef and FinalizationRegistry, for caches that don\'t keep things alive.'],
  ],
  Language: [
    ['objects', 'Dynamic objects', 'Variables of any kind, properties that come and go.'],
    ['classes', 'Classes', 'With private fields, getters and inheritance.'],
    ['prototypes', 'Changing prototypes', 'Objects and built-ins get methods while the program runs, as polyfills do.'],
    ['generators', 'Generators', 'Functions that stop and go on.'],
    ['async', 'async and await', 'With promises.'],
    ['proxy', 'Proxy', 'Objects whose every access runs code, as Vue and MobX use them.'],
    ['eval', 'eval and new Function', 'Code that is known only at run time, as some template engines need it. A compiler needs an interpreter for that.'],
  ],
  Library: [
    ['regexp', 'Modern regular expressions', 'Named groups, looking behind and Unicode classes.'],
    ['bigint', 'BigInt', 'Whole numbers of any size.'],
    ['typed-arrays', 'Binary data', 'Typed arrays and DataView.'],
    ['shared-memory', 'Shared memory', 'SharedArrayBuffer and Atomics, which threads need.'],
    ['unicode', 'Unicode', 'Normalizing, and upper and lower case beyond English. The tables take space.'],
    ['intl', 'Intl', 'Numbers and dates in other languages. The data takes megabytes.'],
    ['temporal', 'Temporal', 'The new dates and times, part of ES2026.'],
  ],
  Errors: [
    ['exceptions', 'try and catch', 'Through several functions, with finally.'],
    ['stack', 'Endless recursion is an error', 'The program can catch it and go on. Else it crashes.'],
    ['names', 'Function names in stacks', 'error.stack says where an error came from.'],
  ],
  'Around the language': [
    ['timers', 'setTimeout', 'Not a part of ECMAScript, shells of engines often leave it out.'],
    ['web', 'URL and TextEncoder', 'Common to browsers and Node.js.'],
  ],
};

export const features = (state, { packages: { engines: results } }) => {
  const program = id => `feature-${id}`, all = Object.values(groups).flat();
  const has = (engine, [id]) => results[engine].results[program(id)]?.[0] === 'works';
  const measured = Object.keys(results).filter(id => all.some(([feature]) => results[id].results[program(feature)]));
  $('features-note').textContent = `Newest results of ${date(Math.max(...measured.map(id => results[id].measuredAt)))}`;
  return () => {
    const count = id => all.filter(feature => has(id, feature)).length;
    const engines = state.arrange(measured.filter(id => state.visible(id)).sort((a, b) => count(b) - count(a)).map(describe)).map(([e]) => e);
    $('features-table').replaceChildren(
      el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Feature' }), ...engines.map(e => el('th', { scope: 'col' }, el('span', { title: e.name }, swatch(e), e.short))))),
      el('tbody', {}, ...Object.entries(groups).flatMap(([title, list]) => [
        el('tr', { class: 'group' }, el('th', { scope: 'rowgroup', text: title }), el('td', { colspan: engines.length })),
        ...list.map(feature => el('tr', {}, el('th', { scope: 'row', class: 'explained' }, feature[1], el('small', { text: feature[2] })), ...engines.map(e => {
          const [status, reason] = results[e.id].results[program(feature[0])] ?? [];
          if (!status) return el('td', { class: 'unknown', title: `${e.name}: not run yet`, text: '–' });
          const works = status === 'works';
          return el('td', { ...(works ? shaded(1) : { class: 'no' }), title: `${feature[1]} with ${e.name}: ${works ? 'yes' : 'no'}${reason ? `, ${reason}` : ''}`, text: works ? '✓' : '✕' });
        }))),
      ])));
  };
};
/** Whether an engine ran them already. */
export const hasFeatures = packages => Object.values(packages?.engines ?? {}).some(({ results }) => Object.keys(results).some(x => x.startsWith('feature-')));
