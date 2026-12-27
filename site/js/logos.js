import { el } from './ui.js';
import { projectName, projectOf } from './engines.js';

/** The runtimes with a logo in logos/, and those that share one. The others show their first letters. */
const logos = { v8: 'v8', sm: 'sm', jsc: 'jsc', bun: 'bun', bun_aot: 'bun', njs: 'njs', js2: 'js2', scriptc: 'scriptc', assemblyscript: 'assemblyscript', ibex: 'ibex', static_hermes: 'static_hermes' };
/** What `accepts` can hold: the language, and what it is of this language if it is not all of it. */
const languages = { js: ['JavaScript'], ts: ['TypeScript'], 'js-subset': ['JavaScript', 'subset'], 'ts-subset': ['TypeScript', 'subset'], new: ['TypeScript', 'derivative'] };
/** The languages that an engine runs, as text. */
export const languagesOf = ({ groups }) => (groups.accepts ?? []).map(x => languages[x].join(' '));
/** The same as logos, with what it is of the language below. */
export const languageLogos = engine => (engine.groups.accepts ?? []).map(x => {
  const [language, kind] = languages[x];
  return el('span', {}, el('i', { class: `language ${language.toLowerCase()}`, role: 'img', title: language, 'aria-label': language }), ...(kind ? [el('small', { text: kind })] : []));
});

const initials = name => (name.match(/[A-Z]/g)?.slice(0, 2).join('') || name.slice(0, 2)).padEnd(2, name.slice(1));
export const logo = engine => projectOf(engine.id) in logos
  ? el('img', { class: 'logo', src: `logos/${logos[projectOf(engine.id)]}.svg`, alt: '', width: 40, height: 40 })
  : el('span', { class: 'logo', 'aria-hidden': 'true', text: initials(projectName(engine)).slice(0, 2) });
