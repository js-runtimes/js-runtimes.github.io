// Which of the most downloaded npm packages work with each engine: view/packages.json, from fork/npm.
import { $, date, el, engineCells, shaded, swatch } from './ui.js';
import { describe } from './engines.js';

const marks = { works: '✓', wrong: 'wrong', fails: 'fails', 'not built': 'not built' };

export const packages = (state, { packages: { packages: list, engines: results, generatedAt } }) => {
  const works = id => list.filter(({ name }) => results[id].results[name]?.[0] === 'works').length;
  const ranked = Object.keys(results).map(id => ({ ...describe(id), works: works(id) })).sort((a, b) => b.works - a.works);

  $('packages-note').textContent = `${list.length} packages · newest results of ${date(generatedAt)}`;
  return () => {
    const places = state.arrange(ranked.filter(({ id }) => state.visible(id))), engines = places.map(([e]) => e);
    $('packages-board').replaceChildren(...places.map(([e, place]) => {
      const bar = el('i', { colour: e.colour });
      bar.style.width = `${(100 * e.works) / list.length}%`;
      return el('li', {}, ...engineCells(e, place), el('span', { class: 'bar' }, bar), el('span', { class: 'v', text: e.works }, el('small', { text: `of ${list.length}` })));
    }));
    $('packages-table').replaceChildren(
      el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Package, most downloaded first' }), ...engines.map(e => el('th', { scope: 'col' }, el('span', { title: e.name }, swatch(e), e.short))))),
      el('tbody', {}, ...list.map(({ name, version }) => el('tr', {}, el('th', { scope: 'row' }, el('a', { href: `https://www.npmjs.com/package/${name}`, text: name }), el('small', { text: version })),
        ...engines.map(e => {
          const [status, reason] = results[e.id].results[name] ?? [];
          if (!status) return el('td', { class: 'unknown', title: `${e.name}: not run yet`, text: '–' });
          return el('td', { ...(status === 'works' ? shaded(1) : { class: 'no' }), title: `${name} with ${e.name}: ${status}${reason ? `, ${reason}` : ''}`, text: marks[status] });
        })))));
  };
};
