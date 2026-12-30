// What the page knows about one runtime, in a window of its own, and the ways to tell us that something is wrong.
import { $, date, el } from './ui.js';
import { cardOf } from './about.js';
import { builds } from './builds.js';
import { HOSTS } from './hosts.js';
import { drawTrends } from './trends.js';

const REPOSITORY = 'https://github.com/js-runtimes/js-runtimes.github.io';
/** A new issue on GitHub with a text to start from. Nothing is sent before the visitor does that there. */
const issue = (title, ...lines) => `${REPOSITORY}/issues/new?${new URLSearchParams({ title, body: lines.join('\n') })}`;

/** Fills the links of the page that lead to a new issue. */
export const feedbackLinks = () => {
  for (const node of document.querySelectorAll('a.feedback')) node.href = issue('', 'What looks wrong, or what is missing?', '', '', `Seen on ${location.origin}${location.pathname}`);
};

const testedText = tested => (tested ? `Version ${tested.version}, ${tested.how} on ${date(tested.at)}${tested.older ? `, ${tested.older}` : ''}` : 'Not tested yet');

/** The address of a new issue about a runtime. `figures` are [ name, text ] and `tested` is what `state.tested` answers. */
export const reportOf = (engine, figures, tested) => issue(`${engine.name}: wrong measurement`, 'What is wrong, and what would be right?', '', '', 'What the page shows:', '', `- ${engine.name}: ${testedText(tested)}`, ...figures.map(([name, text]) => `- ${name}: ${text}`), '', location.href);

const buildsOf = id => {
  const command = builds[id];
  if (!command) return [];
  return typeof command === 'string' ? [`How we build its programs: ${command}`] : Object.entries(command).map(([host, text]) => `How we build its programs for ${HOSTS[host]}: ${text}`);
};

/** Opens the window, with the same values. `moments` are the earlier times of timeline.js. */
export const openDetails = (engine, project, figures, tested, moments) => {
  const window = $('details');
  const card = cardOf(project, engine, 'h3');
  card.append(
    el('dl', {}, ...figures.flatMap(([name, text]) => [el('dt', { text: name }), el('dd', { text })])),
    ...drawTrends(engine, moments),
    el('p', { class: 'by', text: testedText(tested) }),
    ...(engine.id === 'nightmonkey' ? [el('p', {}, 'NightMonkey analyzes the functions in StarlingMonkey’s snapshot. We load the plain JavaScript bundle and register its entry point at build time, then call it twice at runtime. Only verified two-phase builds count toward speed. ', el('a', { href: '#timings', text: 'How we time programs', onclick: () => window.close() }))] : []),
    ...buildsOf(engine.id).map(text => el('p', { class: 'by', text })),
    el('p', { class: 'actions' }, el('a', { href: reportOf(engine, figures, tested), text: 'Report a wrong measurement' }), el('button', { type: 'button', text: 'Close', onclick: () => window.close() })));
  window.replaceChildren(card);
  window.onclick = ({ target }) => { if (target === window || target.closest('.tag')) window.close(); };
  window.showModal();
  window.focus();
};
