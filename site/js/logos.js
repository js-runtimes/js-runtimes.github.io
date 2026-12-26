import { el } from './ui.js';

/** The runtimes with a logo in logos/, and those that share one. The others show their first letters. */
const logos = { v8: 'v8', sm: 'sm', jsc: 'jsc', bun: 'bun', bun_aot: 'bun', njs: 'njs', js2: 'js2', js2_linear: 'js2', js2_native: 'js2', scriptc: 'scriptc', assemblyscript: 'assemblyscript', ibex: 'ibex', static_hermes: 'static_hermes' };
const initials = name => (name.match(/[A-Z]/g)?.slice(0, 2).join('') || name.slice(0, 2)).padEnd(2, name.slice(1));
export const logo = ({ id, name }) => id in logos
  ? el('img', { class: 'logo', src: `logos/${logos[id]}.svg`, alt: '', width: 40, height: 40 })
  : el('span', { class: 'logo', 'aria-hidden': 'true', text: initials(name).slice(0, 2) });
