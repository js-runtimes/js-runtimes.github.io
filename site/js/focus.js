// Puts one runtime in the middle of the chart: the settings under which it has figures, and how it relates to the others.
import { setAddress } from './ui.js';
import { chosen, choose, SUITES } from './benchmarks.js';
import { byName, isWasm } from './engines.js';
import { HOSTS } from './hosts.js';
import { anyValue } from './columns.js';

/** What the reader can see changed: the name of a setting, and what it is now. */
const wording = { benchmark: name => `the programs of ${name}`, sized: () => 'the size of a one-line program', host: name => `the host ${name}`, side: name => (name === 'wasm' ? 'WebAssembly' : 'native programs') };

/**
 * `side` is { now, show(which) }, `hosts` as in hosts.js. `changed()` draws the page again. The same rule holds for every runtime: the settings
 * stay if speed and size are known with them, else the first of these with the most figures count: each benchmark with its own sizes, then with the size of one line, in the chosen host and then the other.
 */
export const focusing = ({ engine, columns, hosts, side, changed }) => {
  let focus, restore = () => {}, changes = [];

  const settle = e => {
    const before = { ...chosen(), host: hosts.host(), side: side.now() }, found = () => ['speed', 'size'].filter(id => columns[id] && anyValue(columns[id], e) !== undefined).length;
    const apply = ({ benchmark, sized, host }) => { choose({ benchmark, sized }); if (hosts.host() !== host) hosts.set(host); };
    const all = [before, ...[before.host, ...Object.keys(HOSTS).filter(host => isWasm(e) && host !== before.host)].flatMap(host => ['', 'hello'].flatMap(sized => SUITES.map(({ id }) => ({ benchmark: id, sized, host }))))];
    const best = all.map(settings => { apply(settings); return { settings, count: found() }; }).reduce((a, b) => (b.count > a.count ? b : a)).settings;
    apply(best);
    const wanted = isWasm(e) ? 'wasm' : 'native';
    if (e.id !== 'v8' && side.now() !== wanted) side.show(wanted);
    const after = { ...chosen(), host: hosts.host(), side: side.now() };
    const names = { benchmark: SUITES.find(({ id }) => id === after.benchmark)?.title, host: HOSTS[after.host], side: after.side };
    const different = Object.keys(before).filter(name => before[name] !== after[name]);
    changes = different.map(name => wording[name](names[name]));
    // what the reader has changed since then stays
    restore = () => {
      const now = { ...chosen(), host: hosts.host(), side: side.now() }, back = Object.fromEntries(different.filter(name => now[name] === after[name]).map(name => [name, before[name]]));
      apply({ ...now, ...back });
      if (back.side) side.show(back.side);
    };
  };
  const focusOn = id => {
    restore();
    restore = () => {};
    changes = [];
    focus = id && engine(id) ? id : undefined;
    setAddress('focus', focus);
    if (focus) settle(engine(focus));
  };
  return {
    /** The runtime in the middle, if there is one, and what was changed for it. */
    now: () => focus && { e: engine(focus), changes },
    on: id => { focusOn(id); changed(); },
    start: id => { if (id) focusOn(id); },
  };
};

/** How far a place is from another. */
const distance = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
/** Says about the runtime at `own` what stands around it: `places` of { e, values, place } hold the others, `used` are the columns. */
export const relationsOf = (own, places, used) => {
  const listed = some => `${some.slice(0, 4).map(({ e }) => e.name).join(', ')}${some.length > 4 ? ` and ${some.length - 4} more` : ''}`;
  const nearest = places.map(x => ({ ...x, far: distance(x.place, own.place) })).sort((a, b) => a.far - b.far || byName(a.e, b.e)).slice(0, 3);
  const words = { speed: 'Faster', size: 'Smaller', conformance: 'More conformant' };
  return [
    ...(nearest.length ? [['Nearest to it', nearest.map(({ e }) => e.name).join(', ')]] : []),
    ...used.map(([id, column], i) => {
      const lead = x => (x.values[i] - own.values[i]) * (column.more ? 1 : -1), better = places.filter(x => lead(x) > 0).sort((a, b) => lead(a) - lead(b));
      return [`${words[id] ?? `Better at ${column.name}`} than it`, better.length ? `${better.length} of ${places.length}: ${listed(better)}` : 'none of these'];
    }),
  ];
};
