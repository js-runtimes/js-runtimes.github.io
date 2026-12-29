// The card beside the chart of the overview: in short, what the runtime is that somebody points at or has chosen.
import { $, el, tagsOf } from './ui.js';
import { projectName } from './engines.js';

const LANGUAGES = { js: 'JavaScript', 'js-subset': 'a part of JavaScript', ts: 'TypeScript', 'ts-subset': 'a part of TypeScript', new: 'a language of its own that comes from TypeScript' };
const TARGETS = { native: 'machine code', wasm: 'WebAssembly', net: '.NET', c: 'C', cpp: 'C++' };
const joined = (names, some = []) => new Intl.ListFormat('en').format(some.map(name => names[name]).filter(Boolean));

/** Fills the card. `texts` are [ name of a measure, text ], `below` more nodes, `actions` [ text, function ]. Without a runtime it says how to get one. */
export const drawSummary = (e, texts = [], { below = [], actions = [] } = {}) => {
  if (!e) return $('dots-card').replaceChildren(el('p', { class: 'note', text: 'Point at a runtime, or choose one, to see here what it is.' }));
  const { accepts, output } = e.groups;
  $('dots-card').replaceChildren(
    el('h3', { text: e.name }), el('p', { class: 'note', text: e.about }), el('p', { class: 'tags' }, ...tagsOf(e)),
    el('dl', {}, ...[['Takes', joined(LANGUAGES, accepts)], ['Builds', joined(TARGETS, output)], ...texts].filter(([, text]) => text).flatMap(([name, text]) => [el('dt', { text: name }), el('dd', { text })])),
    ...below, el('p', { class: 'actions' }, ...actions.map(([text, onclick]) => el('button', { type: 'button', class: 'line', text, onclick }))));
  $('dots-card').setAttribute('aria-label', `${projectName(e)} in short`);
};
