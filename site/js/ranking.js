import { $, asterisk, boardOf, compact, date, drawNotes, el, engineCells, hideTip, number, percent, ofReference, REFERENCE, ranIn, segmented, share, showTip, size, starred, sumOf, limitOf } from './ui.js';
import { byName } from './engines.js';
import { resultOf } from './results.js';

const areaNames = { language: 'Language', 'built-ins': 'Built-ins', intl402: 'Intl', annexB: 'Annex B', staging: 'Staging' };

/** Neither Intl, which is a standard of its own, nor the tests that test262 has not taken over yet. */

export const ranking = (state, { summary, history, programs }) => {
  let area = 'all', measure = 'pass';
  /** What a program of one line takes. */
  const sizeOf = e => resultOf(programs, 'hello', e.id);
  const about = e => state.project(e.id);
  const needsBeside = 'A program of one line and what it needs beside it to run, smallest first';

  /**
   * The measures that have nothing to do with the tests. `value` is undefined where it is not known, and `missing` says
   * why. The bar shows it relative to the largest one.
   */
  const others = {
    module: { title: 'Module size', note: needsBeside, value: e => sizeOf(e)?.module, text: size, second: e => (sizeOf(e).runtime ? `+ ${size(sizeOf(e).runtime)} runtime` : 'no runtime'), about: e => (sizeOf(e)?.compile ? undefined : 'runs the source itself'), missing: 'Not measured yet' },
    runtime: { title: 'Runtime size', note: needsBeside, value: e => sizeOf(e)?.runtime, text: value => (value ? size(value) : 'none'), second: e => `+ ${size(sizeOf(e).module)} module`, missing: 'Not measured yet' },
    stars: { title: 'GitHub stars', note: 'Stars of the whole project, also where the engine is only a part of it, such as Firefox or Bun', mostFirst: true, value: e => about(e).stars, text: starred, missing: 'Not on GitHub' },
    downloads: { title: 'npm downloads', note: 'Downloads in a week from npm, which only some of the engines use', mostFirst: true, value: e => about(e).downloads, text: compact, missing: 'Not installed from npm' },
    commit: { title: 'Last commit', note: 'Time since the last commit on the main branch, live from GitHub', value: e => about(e).commitAt && Date.now() - Date.parse(about(e).commitAt), text: () => '', live: true, missing: 'Not known' },
  };

  const lastResult = id => {
    const i = history.series[id]?.findLastIndex(v => v !== null) ?? -1;
    if (i < 0) return null;
    return { day: history.days[i], pass: history.series[id][i], total: history.totals[i] };
  };

  const heading = (title, about, note = '') => {
    $('ranking-title').textContent = `Ranking by ${title}`;
    $('ranking-about').replaceChildren(...about);
    $('ranking-note').textContent = note;
  };
  const TEST262 = el('a', { href: 'https://github.com/tc39/test262', text: 'test262' });

  const drawOther = ({ title, note, mostFirst, value, text, second, about: aboutRow = () => undefined, live, missing }) => {
    const known = e => value(e) !== undefined;
    const rows = [...state.shown(), ...state.missing()].sort((a, b) => known(b) - known(a) || (known(a) ? (value(a) - value(b)) * (mostFirst ? -1 : 1) : 0) || byName(a, b));
    const most = Math.max(...rows.filter(known).map(value));
    heading(/^[A-Z][a-z]+ /.test(title) ? title.toLowerCase() : title, [`${note}.`]);
    $('board').replaceChildren(...boardOf(state.ranked(rows, known), (e, place) => {
      if (!known(e)) return el('li', {}, ...engineCells(e, place), el('span', { class: 'none', text: missing }));
      const bar = el('i', { colour: e.colour });
      bar.style.width = `${(100 * value(e)) / most}%`;
      return el('li', {}, ...engineCells(e, place, aboutRow(e)), el('span', { class: 'bar' }, bar),
        el('span', { class: 'v' }, ...(live ? state.signal(e.id) : [text(value(e))]), ...(second ? [el('small', { text: second(e) })] : [])));
    }));
  };

  const drawTests = () => {
    const scope = sumOf(summary.parts.filter(part => state.counts(part.edition, part.area, area) && (area === 'all' || part.area === area)));
    const rows = state.shown().filter(e => e.runsJavaScript).sort((a, b) => share(scope, b) - share(scope, a) || byName(a, b));
    const sampled = e => ranIn(scope, e) < scope.total;
    const most = Math.max(...rows.filter(e => !sampled(e)).map(e => scope.total - scope.pass[e.index]));
    heading(measure === 'pass' ? 'ECMAScript conformance' : 'failing tests', [
      measure === 'pass' ? 'How completely a runtime implements the language: the share of tests that it passes in ' : 'What a runtime still lacks of the language: the number of tests that it fails in ',
      TEST262, ', the official test suite of the ECMAScript standard. How well it runs npm packages is measured ', el('a', { href: '#packages', text: 'separately' }), '. Languages that do not claim to run JavaScript are left out. Best result first, equal ones by name', state.onlyBest() ? ', and each compiler once, with its best target.' : '.',
    ], `${number(scope.total)} tests · ${date(summary.generatedAt)}`);
    const limited = e => (measure === 'pass' && scope.total ? limitOf(e, scope) : undefined);
    const missing = new Set(state.missing().filter(e => e.runsJavaScript));
    $('board').replaceChildren(...boardOf(state.ranked([...rows, ...missing], e => !missing.has(e)), (e, place) => {
      if (missing.has(e)) {
        const last = lastResult(e.id);
        return el('li', {}, ...engineCells(e, place),
          el('span', { class: 'none', text: last ? `No result in this run. ${percent(last.pass, last.total)} on ${date(last.day)}.` : state.isMeasured(e) && e.index === undefined ? 'The first measurement is under way.' : e.reason ?? 'Not measured yet' }));
      }
      const pass = scope.pass[e.index], total = ranIn(scope, e), left = total - pass;
      const cells = engineCells(e, place, undefined, state.signal(e.id));
      // the failures in a sample can't be compared with those in all tests
      if (!total || (sampled(e) && measure === 'fail')) return el('li', {}, ...cells, el('span', { class: 'none', text: total ? `${number(left)} of the ${number(total)} tests in our sample` : scope.total ? 'None of these tests are in our sample.' : 'There are no such tests.' }));
      const bar = el('i', { class: e.experimental && 'exp', colour: e.colour });
      bar.style.width = `${100 * (measure === 'pass' ? pass / total : left / most)}%`;
      const uncompiled = scope.uncompiled[e.index];
      return el('li', {
        onpointermove: event => showTip(event, el('strong', { text: e.name }), el('p', { text: `${number(pass)} pass, ${number(left)} fail${uncompiled ? `, ${number(uncompiled)} of them already when they are compiled` : ''}` }), ...(e.id === REFERENCE ? [] : [el('p', { text: `Passes ${ofReference(scope, e)} of the tests that V8 passes` })]),
          el('p', { text: `Version ${e.version}` }), el('p', { text: e.run >= 0 ? 'Run by this page' : 'Run by test262.fyi, which stops a test after 10 seconds or at 1 GB' })),
        onpointerleave: hideTip,
      }, ...cells,
      el('span', { class: 'bar' }, bar), el('span', { class: 'v', text: measure === 'pass' ? percent(pass, total) : number(left) },
        ...(limited(e) ? [asterisk(limited(e), $('ranking-notes'))] : []), el('small', { text: e.id === REFERENCE ? 'reference' : `${ofReference(scope, e)} of V8` })));
    }));
    drawNotes($('ranking-notes'), rows, limited);
  };

  const draw = () => {
    const other = others[measure];
    $('tests-of-ranking').hidden = !!other;
    $('ranking-notes').replaceChildren();
    if (other) drawOther(other); else drawTests();
    state.refreshSignals();
  };

  segmented($('area'), [['all', 'Everything'], ...Object.entries(areaNames).filter(([name]) => summary.areas.some(a => a.name === name))], area, v => { area = v; draw(); });
  segmented($('measure'), [['pass', 'Conformance'], ['fail', 'Failing tests'], ...Object.entries(others).map(([key, { title }]) => [key, title])], measure, v => { measure = v; draw(); });
  return draw;
};
