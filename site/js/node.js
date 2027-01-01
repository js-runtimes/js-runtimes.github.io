// How many of the tests of Node.js work with each engine: view/node.json, from fork/node.
import { $, boardOf, columnsOf, date, el, engineCells, fadeColumns, figure, percent, rated, search } from './ui.js';
import { byName, describe } from './engines.js';

const sum = areas => Object.values(areas).reduce(([works, tried], [a, b]) => [works + a, tried + b], [0, 0]);
/** Areas with fewer tests share a row. */
const ENOUGH = 8;
const names = { async: 'async_hooks', child: 'child_process', diagnostics: 'diagnostics_channel', runner: 'test', web: 'Web APIs', worker: 'worker_threads', cli: 'command line' };

/** The share of the tests that work. */
export const nodeShare = node => e => {
  const areas = node?.engines[e.id]?.areas;
  if (!areas) return undefined;
  const [works, tried] = sum(areas);
  return works / tried;
};

/** How many tests ran if that is only a sample of those that count. A few more or less are no sample: Node does not pass the same ones each time. */
export const sampleOf = (node, { id }) => {
  const [, tried] = sum(node.engines[id]?.areas ?? {}), [, counted] = sum(node.areas);
  return tried && tried < counted / 2 ? tried : undefined;
};

export const nodeTests = (state, { node }) => {
  const share = nodeShare(node), [, counted] = sum(node.areas);
  const ranked = Object.keys(node.engines).map(id => describe(id)).filter(e => e.runsJavaScript).map(e => ({ ...e, share: share(e), counts: sum(node.engines[e.id].areas) })).sort((a, b) => b.share - a.share || byName(a, b));
  /** Those without a result so far, which come last. */
  const waiting = state.engines.filter(e => e.runsJavaScript && !e.experimental && state.isMeasured(e) && !node.engines[e.id]).sort(byName);
  const large = Object.entries(node.areas).filter(([, [, tried]]) => tried >= ENOUGH).sort(([, a], [, b]) => b[1] - a[1]).map(([area]) => area);
  const rows = [...large.map(area => ({ name: names[area] ?? area, tests: node.areas[area][1], of: areas => areas[area] ?? [0, 0] })),
    { name: 'all others', tests: counted - sum(large.map(area => node.areas[area]))[1], of: areas => sum(Object.entries(areas).filter(([area]) => !large.includes(area)).map(([, x]) => x)) }];

  $('node-note').textContent = `${counted} tests of Node.js ${node.node.slice(1)} · newest results of ${date(node.generatedAt)}`;
  /** js2 can be newer here than in the other measurements. */
  const newer = ({ id }) => {
    const { version } = node.engines[id], commit = /^[0-9a-f]{40}$/.test(version) && version.slice(0, 9);
    return commit && !state.engine(id)?.version.startsWith(commit) ? `, main ${commit}` : '';
  };
  return () => {
    const groups = state.arrange([...ranked, ...waiting].filter(({ id }) => state.visible(id)), e => !waiting.includes(e)), { engines, head } = columnsOf(groups, 'Part of Node.js, most tests first');
    $('node-board').replaceChildren(...boardOf(groups, (e, place) => {
      if (waiting.includes(e)) return el('li', {}, ...engineCells(e, place), el('span', { class: 'none', text: 'measuring, no result yet' }));
      const bar = el('i', { colour: e.colour });
      bar.style.width = `${100 * e.share}%`;
      return el('li', {}, ...engineCells(e, place), el('span', { class: 'bar' }, bar), el('span', { class: 'v' }, figure(percent(e.share, 1)), el('small', {}, el('a', { href: node.engines[e.id].runUrl, text: `${e.counts[0]} of ${e.counts[1]}`, title: `The run with version ${node.engines[e.id].version}, whose log says why the others do not work` }), newer(e), sampleOf(node, e) ? ', a sample' : '')));
    }));
    $('node-table').replaceChildren(head, el('tbody', {}, ...rows.map(({ name, tests, of }) => el('tr', {}, el('th', { scope: 'row' }, name, el('small', { text: `${tests} tests` })),
      ...engines.map(e => {
        if (waiting.includes(e)) return el('td', { class: 'unknown waits', title: 'No result yet', text: 'measuring' });
        const [works, tried] = of(node.engines[e.id].areas);
        if (!tried) return el('td', { class: 'unknown', text: '–' });
        return el('td', { ...(works ? rated(works / tried) : { class: 'no' }), title: `${name} with ${e.name}: ${works} of ${tried}`, text: percent(works, tried, 0) });
      })))));
    fadeColumns($('node-table'), engines.map(search.misses));
  };
};
