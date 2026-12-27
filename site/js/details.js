// What the page knows about one runtime, in a window of its own, and the ways to tell us that something is wrong.
import { $, date, el } from './ui.js';
import { cardOf } from './about.js';

const REPOSITORY = 'https://github.com/js-runtimes/js-runtimes.github.io';
/** A new issue on GitHub with a text to start from. Nothing is sent before the visitor does that there. */
const issue = (title, ...lines) => `${REPOSITORY}/issues/new?${new URLSearchParams({ title, body: lines.join('\n') })}`;

/** Fills the links of the page that lead to a new issue. */
export const feedbackLinks = () => {
  for (const node of document.querySelectorAll('a.feedback')) node.href = issue('', 'What looks wrong, or what is missing?', '', '', `Seen on ${location.origin}${location.pathname}`);
};

/** Opens the window. `figures` are [ name, text ] and `tested` is what `state.tested` answers. */
export const openDetails = (engine, project, figures, tested) => {
  const window = $('details'), measured = tested ? `Version ${tested.version}, tested on ${date(tested.at)}` : 'Not tested with test262';
  const report = issue(`${engine.name}: wrong measurement`, 'What is wrong, and what would be right?', '', '', 'What the page shows:', '', `- ${engine.name}: ${measured}`, ...figures.map(([name, text]) => `- ${name}: ${text}`), '', location.href);
  const card = cardOf(project, engine, 'h3');
  card.append(
    el('dl', {}, ...figures.flatMap(([name, text]) => [el('dt', { text: name }), el('dd', { text })])),
    el('p', { class: 'by', text: measured }),
    el('p', { class: 'actions' }, el('a', { href: report, text: 'Report a wrong measurement' }), el('button', { type: 'button', text: 'Close', onclick: () => window.close() })));
  window.replaceChildren(card);
  window.onclick = ({ target }) => { if (target === window || target.closest('.tag')) window.close(); };
  window.showModal();
  window.focus();
};
