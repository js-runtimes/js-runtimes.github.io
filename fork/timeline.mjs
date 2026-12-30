// Keeps what the page showed at each time, so that its chart can go back: view/timeline.json, which holds only what changed.
//   node fork/timeline.mjs add <timeline.json> <folder of the page's data>      adds what the page shows now
//   node fork/timeline.mjs figures <folder of the page's data> <time> <file>    writes only the figures of then
//   node fork/timeline.mjs join <timeline.json> <folder with such files>        puts those of earlier times in front
// A timeline is a list of { at, changes }, where changes has by name a figure, or null for one that is gone. What the
// names and figures are is in figuresOf, and site/js/timeline.js reads them.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const json = file => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : undefined);

const works = results => results.filter(([ status ]) => status === 'works').length;
const sum = pairs => pairs.reduce(([ a, b ], [ c, d ]) => [ a + c, b + d ], [ 0, 0 ]);
/** Areas of test262 that belong to no edition, as in site/js/measures.js. */
const inNoEdition = [ 'intl402', 'staging' ];

/** Everything of the page's data that its chart shows, by name. */
const figuresOf = folder => {
  const [ summary, programs, packages, node, wasi, projects ] = [ 'summary', 'programs', 'packages', 'node', 'wasi', 'projects' ].map(name => json(join(folder, `${name}.json`)));
  const figures = {};
  summary.engines.forEach(({ id, version }, i) => {
    if (!summary.pass[i]) return; // it did not run
    const counts = {};
    for (const { area, edition, pass, ran } of summary.parts) {
      if (!ran[i]) continue;
      const name = inNoEdition.includes(area) ? `${edition} ${area}` : edition;
      counts[name] = sum([ counts[name] ?? [ 0, 0 ], [ pass[i], ran[i] ] ]);
    }
    figures[`test262 ${id}`] = { version, counts };
  });
  for (const { program, engines } of programs?.programs ?? []) for (const [ id, { status, version, module, runtime, compile, load, work, warm, initialization, v8 } ] of Object.entries(engines)) {
    // what the speed and the size are made of, see site/js/results.js
    figures[`program ${program} ${id}`] = status === 'right' ? { status, version, module, runtime, load, work, warm, initialization, v8: v8 && { load: v8.load, work: v8.work, warm: v8.warm }, ...(compile && { compile: true }) } : { status, version };
  }
  for (const [ id, { version, results } ] of Object.entries(packages?.engines ?? {})) {
    const typescript = Object.entries(results).filter(([ name ]) => name.startsWith('typescript-')).map(([ , result ]) => result);
    figures[`packages ${id}`] = { version, share: works(packages.packages.map(({ name }) => results[name] ?? [])) / packages.packages.length };
    if (typescript.length) figures[`typescript ${id}`] = { version, share: works(typescript) / typescript.length };
  }
  for (const [ id, { version, areas } ] of Object.entries(node?.engines ?? {})) {
    const [ passed, tried ] = sum(Object.values(areas));
    figures[`node ${id}`] = { version, share: passed / tried };
  }
  for (const [ id, { version, results } ] of Object.entries(wasi?.engines ?? {})) for (const [ host, all ] of Object.entries(results)) figures[`wasi ${id} ${host}`] = { version, share: works(wasi.programs.map(name => all[name] ?? [])) / wasi.programs.length };
  for (const [ id, { stars, downloads } ] of Object.entries(projects?.engines ?? {})) figures[`project ${id}`] = { stars, downloads };
  return figures;
};

/** Adds the figures of a time that is later than all in the timeline. */
const add = (timeline, at, figures) => {
  const known = Object.assign({}, ...timeline.map(({ changes }) => changes));
  const changes = { ...Object.fromEntries(Object.entries(figures).filter(([ name, figure ]) => JSON.stringify(figure) !== JSON.stringify(known[name]))),
    ...Object.fromEntries(Object.keys(known).filter(name => known[name] && !(name in figures)).map(name => [ name, null ])) };
  if (Object.keys(changes).length) timeline.push({ at, changes });
};

const [ what, ...args ] = process.argv.slice(2);
const write = (file, value) => writeFileSync(file, JSON.stringify(value));
if (what === 'add') {
  const [ file, folder ] = args, timeline = json(file) ?? [];
  add(timeline, Date.now(), figuresOf(folder));
  write(file, timeline);
} else if (what === 'figures') {
  const [ folder, at, file ] = args;
  write(file, { at: Date.parse(at), figures: figuresOf(folder) });
} else if (what === 'join') {
  const [ file, folder ] = args, later = json(file) ?? [], timeline = [];
  const earlier = readdirSync(folder, { recursive: true }).filter(x => x.endsWith('.json')).map(x => json(join(folder, x))).sort((a, b) => a.at - b.at);
  for (const { at, figures } of earlier) if (!later.length || at < later[0].at) add(timeline, at, figures);
  later.forEach(({ at }, i) => add(timeline, at, Object.fromEntries(Object.entries(Object.assign({}, ...later.slice(0, i + 1).map(({ changes }) => changes))).filter(([ , figure ]) => figure))));
  write(file, timeline);
} else throw new Error(`unknown: ${what}`);
