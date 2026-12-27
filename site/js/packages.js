// Which of the most downloaded npm packages work with each engine: view/packages.json, from fork/npm.
import { $, boardOf, columnsOf, date, el, engineCells, fadeColumns, figure, rated, search } from './ui.js';
import { byName, describe } from './engines.js';

/** The median of the seconds that a compiler took for the packages, or undefined. */
const buildTime = (list, results) => {
  const seconds = list.map(({ name }) => results[name]?.[2]).filter(x => x !== undefined).sort((a, b) => a - b);
  return seconds[seconds.length >> 1];
};
const marks = { works: '✓', wrong: 'wrong', fails: 'fails', 'not built': 'not built' };

export const packages = (state, { packages: { packages: list, engines: results, generatedAt } }) => {
  const works = id => list.filter(({ name }) => results[id].results[name]?.[0] === 'works').length;
  const ranked = Object.keys(results).map(id => ({ ...describe(id), works: works(id), build: buildTime(list, results[id].results) })).sort((a, b) => b.works - a.works || byName(a, b));

  $('packages-note').textContent = `${list.length} packages · newest results of ${date(generatedAt)}`;
  return () => {
    const groups = state.arrange(ranked.filter(({ id }) => state.visible(id))), { engines, head } = columnsOf(groups, 'Package, most downloaded first');
    $('packages-board').replaceChildren(...boardOf(groups, (e, place) => {
      const bar = el('i', { colour: e.colour });
      bar.style.width = `${(100 * e.works) / list.length}%`;
      return el('li', {}, ...engineCells(e, place), el('span', { class: 'bar' }, bar), el('span', { class: 'v', }, figure(`${e.works} of ${list.length}`), ...(e.build === undefined ? [] : [el('small', { text: `build ${e.build < 10 ? e.build : Math.round(e.build)}\u00a0s`, title: 'The median time to build a package' })])));
    }));
    $('packages-table').replaceChildren(
      head,
      el('tbody', {}, ...list.map(({ name, version }) => el('tr', {}, el('th', { scope: 'row' }, el('a', { href: `https://www.npmjs.com/package/${name}`, text: name }), el('small', { text: version })),
        ...engines.map(e => {
          const [status, reason, built] = results[e.id].results[name] ?? [];
          if (!status) return el('td', { class: 'unknown', title: `${e.name}: not run yet`, text: '–' });
          return el('td', { ...(status === 'works' ? rated(1) : { class: 'no' }), title: `${name} with ${e.name}: ${status}${reason ? `, ${reason}` : ''}${built === undefined ? '' : `, built in ${built} s`}`, text: marks[status] });
        })))));
    fadeColumns($('packages-table'), engines.map(search.misses));
  };
};
