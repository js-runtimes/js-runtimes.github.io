import { $, date, drawScale, el, number, REFERENCE, search, segmented, setAddress, share, sumOf } from './ui.js';
import { arrange, byName, groupings, compared, describe, isWasm, projects, unreleased } from './engines.js';
import { filters } from './filters.js';
import { keepHeads } from './heads.js';
import { moving } from './motion.js';
import { tabs } from './tabs.js';
import { inNoEdition, measuresOf } from './measures.js';
import { liveProjects } from './projects.js';
import { ranking } from './ranking.js';
import { programs } from './programs.js';
import { packages } from './packages.js';
import { nodeTests } from './node.js';
import { wasiTests } from './wasi.js';
import { features, hasFeatures } from './features.js';
import { about, addressOf } from './about.js';
import { limits } from './limits.js';
import { overview } from './overview.js';
import { speed } from './speed.js';
import { historyChart } from './history.js';
import { loadTests, testViews } from './tests.js';
import { drawSources } from './sources.js';
import { feedbackLinks, openDetails, reportOf } from './details.js';
import { columnsBy, figuresOf, tableColumns } from './columns.js';
import { withScore } from './score.js';
import { momentsOf } from './timeline.js';
import { drawChoices } from './benchmarks.js';
import { isPorted } from './results.js';
import { tops } from './tops.js';
import { dots } from './dots.js';
import { focusing } from './focus.js';
import { sides } from './sides.js';
import { editions, testFeatures } from './coverage.js';
import { onePerCompiler } from './variants.js';
import { HOSTS, hostsOf } from './hosts.js';

const get = async name => {
  const response = await fetch(`view/${name}.json`);
  if (!response.ok) throw new Error(`${name}.json: ${response.status}`);
  return response.json();
};

const orNull = promise => promise.catch(() => null); // there may be no such file yet
const [summary, history, measured, checked, tested, wasi, known, timeline] = await Promise.all([get('summary'), get('history'), orNull(get('programs')), orNull(get('packages')), orNull(get('node')), orNull(get('wasi')), orNull(get('projects')), orNull(get('timeline'))]);
const data = { summary, history, programs: measured, packages: checked, node: tested, wasi, timeline };
const hosts = hostsOf(measured);

// Which engines the whole page shows. An engine that passed nothing did not run.
const engines = summary.engines.map(({ id, version }, index) => ({ ...describe(id), version, index, ran: summary.pass[index] > 0, run: summary.runs.findIndex(run => run.ids.includes(id)) }))
  // until 27 December 2026 js2 was measured with its quick build
  .map(e => ({ ...e, quickBuild: /^js2/.test(e.id) && !(summary.runs[e.run]?.engines?.[e.id] ?? summary.runs[e.run])?.defaultBuild }))
  .sort((a, b) => share(summary, b) - share(summary, a) || byName(a, b));
/** Engines that have no results of test262 yet. */
const planned = compared.filter(id => !engines.some(e => e.id === id)).map(describe).sort(byName);
const project = liveProjects(known ?? { engines: {} }, () => { drawFilters(); drawAll(); });

/** The tests that count: up to an edition such as 'ES2026', with 'proposals' too, or 'all' with Intl and staging, which belong to no edition. */
const editionNames = summary.editions.map(({ name }) => name).filter(name => name !== 'ESNext'), newest = editionNames.at(-1);
const scopes = [...[...editionNames].reverse().map(name => [name, `ECMAScript ${name.slice(2)}`]), ['proposals', 'With proposals'], ['all', 'All of test262, with Intl and staging']];
const asked = new URLSearchParams(location.search);
let upTo = scopes.some(([id]) => id === asked.get('tests')) ? asked.get('tests') : newest;
/** Whether tests of an edition in an area count. One who picks an `area` gets it also if it belongs to no edition. */
const counts = (edition, area, picked) => upTo === 'all' || ((area === picked || !inNoEdition(area))
  && (upTo === 'proposals' || editionNames.slice(0, editionNames.indexOf(upTo) + 1).includes(edition)));
const scopeNow = () => sumOf(summary.parts.filter(part => counts(part.edition, part.area)));
let scope = scopeNow();

const measures = measuresOf(data, id => project.about(id), () => scope);
let withFlags = false, redrawMap = () => {};
const available = () => engines.filter(e => withFlags || !e.experimental);
const { draw: drawFilters, priorities, ask, shows, side, showSide, turnTo } = filters(() => [...available(), ...planned], measures, id => project.about(id), () => moving(drawAll));

/** Whether an engine is on a side. Programs in WebAssembly and native ones can't be compared, so the lists, the chart and the ranking show one of the two. */
const isOn = (e, which) => e.id === REFERENCE || isWasm(e) === (which === 'wasm');
/** The side that is shown: WebAssembly too if a search finds only that. */
const sideNow = () => {
  const listed = state.listed().filter(e => e.id !== REFERENCE), found = listed.filter(e => !search.misses(e)), some = found.length ? found : listed;
  return some.length && some.every(isWasm) ? 'wasm' : side();
};
const layout = { by: ['side'], together: asked.has('together'), onlyBest: asked.get('targets') !== 'all', reference: REFERENCE };
if (asked.has('group')) layout.by = [...new Set(asked.get('group').split(','))].filter(x => Object.hasOwn(groupings, x)).slice(0, 2);
/** The runtimes to compare side by side, at most three. */
const askedFor = name => (asked.get(name) ?? '').split(',').filter(id => compared.includes(id) || engines.some(e => e.id === id));
let picked = askedFor('compare').slice(0, 3);
/** The runtimes with a tick: if there are any, the chart shows only these and V8, and `onlyTicked` says whether the table does, too. */
const ticked = new Set(askedFor('only'));
let onlyTicked = asked.get('rows') === 'ticked';
/** Draws the page again, on the side of the chart that has the engine if it is given. */
const drawWith = e => { if (e && !isOn(e, sideNow())) showSide(isWasm(e) ? 'wasm' : 'native'); else moving(drawAll); };
const testedWithProgram = id => {
  const result = measured?.programs.find(x => x.program === 'hello')?.engines[id];
  return result?.version && { how: 'measured with our programs', version: result.version, at: result.measuredAt };
};
/** A version as the page shows it: commits are shortened, and say that they are no release. */
const versionText = (id, version) => version.replace(/\b[0-9a-f]{40}\b/, commit => commit.slice(0, 9)) + (unreleased.has(id) ? ' (no release)' : /^[0-9a-f]{7,40}$/.test(version) ? ' (main)' : '');
const state = {
  picked: () => picked,
  /** Takes a runtime into the comparison or out of it. A fourth one takes the place of the first. */
  pick: (...ids) => {
    for (const id of ids) picked = picked.includes(id) ? picked.filter(x => x !== id) : [...picked, id].slice(-3);
    setAddress('compare', picked.join(','));
    drawWith(state.engine(ids.findLast(id => picked.includes(id))));
  },
  ticked, onlyTicked: () => onlyTicked && ticked.size > 0,
  /** Whether the ticks leave a runtime in the chart. */
  charts: e => !ticked.size || ticked.has(e.id) || e.id === REFERENCE,
  tick: e => {
    const isFirst = ![...ticked].some(id => isOn(state.engine(id), sideNow()));
    if (!ticked.delete(e.id)) ticked.add(e.id);
    setAddress('only', [...ticked].join(','));
    state.showOnlyTicked(onlyTicked && ticked.size > 0, isFirst && ticked.has(e.id) ? e : undefined);
  },
  showOnlyTicked: (on, e) => { onlyTicked = on; setAddress('rows', on && 'ticked'); drawWith(e); },
  untick: () => { ticked.clear(); setAddress('only', ''); state.showOnlyTicked(false); },
  engine: id => [...engines, ...planned].find(e => e.id === id),
  open: e => openDetails(e, project.about(e.id), figuresOf(inTable, e), state.tested(e), timeline ? momentsOf(state, data) : []),
  report: e => reportOf(e, figuresOf(inTable, e), state.tested(e)),
  /** Whether the lists of the best and the ranking show each compiler only once. */
  onlyBest: () => layout.onlyBest,
  /** Sorted engines in the groups that the switches at the top ask for. */
  arrange: (some, known) => arrange(some, { ...layout, leads: sideNow() === 'wasm' && 'WebAssembly' }, known),
  /** Those of the side that is shown, and V8, which both are compared with. */
  ofSide: some => { const now = sideNow(); return some.filter(e => isOn(e, now)); },
  /** Sorted engines of one side as one list, whatever the groups of the tables are, with each compiler once if the switch says so. */
  ranked: (some, known) => arrange(layout.onlyBest ? onePerCompiler(state.ofSide(some).map(e => ({ e })), () => false).map(({ e }) => e) : state.ofSide(some), { by: [], reference: REFERENCE }, known),
  engines, measures, ask,
  /** Whether our runs measure an engine, so that a number that is not there is on its way. */
  isMeasured: e => !!summary.measured?.includes(e.id),
  shown: () => available().filter(e => e.ran && shows(e)),
  missing: () => [...available().filter(e => !e.ran), ...planned].filter(shows).sort(byName),
  /** All engines that are switched on, without the ones with flags on. */
  listed: () => [...engines.filter(e => !e.experimental), ...planned].filter(shows),
  address: addressOf,
  /** Where the programs in WebAssembly ran. */
  host: hosts.host,
  /** The version that was tested last, how and when: with test262, or else with a program of ours. */
  tested: ({ id, version, run, index }) => {
    const tested = index === undefined ? testedWithProgram(id)
      : { how: 'tested with test262', version, at: summary.runs[run] ? summary.runs[run].engines?.[id]?.at ?? summary.times?.engines[id]?.measured.at ?? summary.runs[run].generatedAt : summary.generatedAt };
    if (!tested) return undefined;
    // the programs can be further than test262, which takes hours: then the page names both
    const programs = testedWithProgram(id), isNewer = /^[0-9a-f]{40}$/.test(programs?.version) && programs.at > tested.at && !programs.version.startsWith(tested.version.slice(0, 9));
    if (!isNewer) return { ...tested, version: versionText(id, tested.version) };
    return { ...programs, version: versionText(id, programs.version), older: `test262 still ${versionText(id, tested.version)} · ${date(tested.at)}` };
  },
  /** For an engine that has other results than those of test262. */
  visible: id => { const of = id.startsWith(REFERENCE) ? REFERENCE : id; return shows([...engines, ...planned].find(e => e.id === of) ?? describe(of)); },
  counts, scope: () => scope,
  stars: id => project.about(id).stars, project: project.about, signal: project.signal, refreshSignals: project.refresh,
};
$('up-to').replaceChildren(...scopes.map(([value, text]) => el('option', { value, text })));
$('up-to').value = upTo;
$('up-to').onchange = ({ target }) => { upTo = target.value; scope = scopeNow(); setAddress('tests', upTo); drawFilters(); drawAll(); redrawMap(); };

$('total').textContent = [...available(), ...planned].length;
$('run').textContent = date(summary.generatedAt);
drawSources(summary, engines);
feedbackLinks();
$('revision').textContent = summary.revision;
$('revision').href = `https://github.com/tc39/test262/commit/${summary.revision}`;

// A line needs two days.
const hasHistory = history.days.length > 1;
for (const [id, there] of Object.entries({ history: hasHistory, programs: measured, packages: checked, node: tested, wasi, features: hasFeatures(checked), speed: summary.times })) for (const node of document.querySelectorAll(`#${id}, nav [href="#${id}"]`)) node.hidden = !there;

const columns = columnsBy(state, data), inTable = withScore(tableColumns(columns, data.programs), priorities);
state.focus = focusing({ engine: state.engine, columns, hosts, side: { now: sideNow, show: turnTo }, changed: () => { drawFilters(); moving(drawAll); } });
if (measured) state.focus.start(asked.get('focus'));
const sections = [overview(state, inTable), ...($('tops').hidden ? [] : [tops(state, columns)]), dots(state, columns, data), sides(state, columns), ranking(state, data), about(state), limits(state, data), ...(measured ? [programs(state, data)] : []), ...(checked ? [packages(state, data)] : []), ...(tested ? [nodeTests(state, data)] : []), ...(wasi ? [wasiTests(state, data)] : []), ...(hasFeatures(checked) ? [features(state, data)] : []), ...(summary.times ? [speed(state, data)] : []), ...(hasHistory ? [historyChart(state, data)] : []), editions(state, data), testFeatures(state, data)];
const drawAll = () => {
  $('conformance-note').textContent = `${number(scope.total)} tests · ${date(summary.generatedAt)}`;
  for (const node of document.querySelectorAll('.side')) segmented(node, [['native', 'Native'], ['wasm', 'WebAssembly']], sideNow(), showSide);
  for (const node of document.querySelectorAll('.host')) {
    segmented(node, Object.entries(HOSTS), hosts.host(), host => { hosts.choose(host); drawAll(); });
    node.parentElement.hidden = !measured || (node.dataset.with === 'side' && sideNow() !== 'wasm');
  }
  $('choices').hidden = !measured;
  if (measured) drawChoices(data.programs.programs, { wasm: () => sideNow() === 'wasm', host: () => HOSTS[hosts.host()], ported: () => state.ofSide(state.listed()).filter(e => isPorted(e.id) && measured.programs.some(({ engines }) => engines[e.id])).map(({ name }) => name) }, () => { drawFilters(); drawAll(); });
  sections.forEach(draw => draw());
};

document.addEventListener('fold', () => moving(drawAll));
$('only-best').checked = layout.onlyBest;
$('only-best').onchange = ({ target }) => { layout.onlyBest = target.checked; setAddress('targets', !target.checked && 'all'); drawAll(); };
$('together').checked = layout.together;
$('together').onchange = ({ target }) => { layout.together = target.checked; setAddress('together', target.checked && 'yes'); drawAll(); };
const drawGrouping = () => {
  const [first, second] = layout.by, menu = (id, none, others, value) => {
    $(id).replaceChildren(...others.map(x => el('option', { value: x, text: groupings[x][0] })), el('option', { value: '', text: none }));
    $(id).value = value ?? '';
  };
  menu('group-by', 'Nothing', Object.keys(groupings), first);
  menu('group-then', 'Nothing more', Object.keys(groupings).filter(x => x !== first), second);
  $('group-then').parentElement.hidden = !first;
};
/** What stood first and is chosen as the second, or the other way round, changes places. The address keeps the order. */
const groupBy = (first, second) => {
  layout.by = [first, second && second === first ? layout.by[0] : second].filter(Boolean);
  setAddress('group', layout.by.join(',') || 'none');
  drawGrouping();
  drawAll();
};
$('group-by').onchange = ({ target }) => groupBy(target.value, target.value && layout.by[1]);
$('group-then').onchange = ({ target }) => groupBy(layout.by[0], target.value);
drawGrouping();
const options = $('open-options'), showOptions = on => { options.setAttribute('aria-expanded', on); $('options').hidden = !on; };
options.onclick = () => showOptions($('options').hidden);
showOptions(['tests', 'group', 'together', 'without', 'needs'].some(name => asked.has(name)));
$('copy').onclick = async ({ target }) => {
  await navigator.clipboard.writeText(location.href);
  target.textContent = 'Link copied';
  setTimeout(() => { target.textContent = 'Copy link'; }, 2000);
};
$('flags').hidden = !engines.some(e => e.experimental);
segmented($('flags'), [[false, 'Default settings'], [true, 'Also with flags on']], withFlags, v => { withFlags = v; drawFilters(); drawAll(); });
drawAll();
document.querySelectorAll('.scale').forEach(drawScale);
keepHeads();
tabs(document.querySelectorAll('nav.tabs'));

$('theme').onclick = () => {
  const dark = getComputedStyle(document.documentElement).colorScheme === 'dark'
    || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'light' : 'dark';
  try { localStorage.setItem('theme', document.documentElement.dataset.theme); } catch {}
};
new MutationObserver(() => redrawMap()).observe(document.documentElement, { attributeFilter: ['data-theme'] });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => redrawMap());

try {
  const tests = await loadTests(bytes => { $('loading').textContent = `Loading the test list, ${(bytes / 1e6).toFixed(1)} MB`; });
  const views = testViews(state, data, tests);
  redrawMap = views.drawMap;
  sections.push(views.browse);
  views.browse();
} catch (error) {
  $('loading').textContent = `The test list did not load (${error.message}). Reload the page to try again.`;
}
