// Which runtimes the whole page shows: the ones that fit to the answers, without those that are switched off one by one.
// The address keeps both, such as ?target=wasm&hide=jz.
import { $, el, swatch } from './ui.js';
import { byCategory } from './engines.js';
import { chosen, fits, questions } from './questions.js';

/** Draws the questions and the switches of `engines()`, and returns which engines are shown. */
export const filters = (engines, stars, shipped, onchange) => {
  const params = new URLSearchParams(location.search), listed = name => (params.get(name) ?? '').split(',').filter(Boolean);
  const hidden = new Set(listed('hide'));
  const given = {};
  for (const { id, answers } of questions) {
    const known = listed(id).filter(x => answers.some(([answer]) => answer === x));
    if (known.length) given[id] = known;
  }

  const changed = () => {
    // a question that no longer comes up takes its answer along
    for (const { id, when } of questions) if (when && !when(given)) delete given[id];
    const url = new URL(window.location.href);
    for (const [name, values] of [...questions.map(({ id }) => [id, given[id] ?? []]), ['hide', [...hidden]]]) if (values.length) url.searchParams.set(name, values.join(',')); else url.searchParams.delete(name);
    window.history.replaceState(null, '', url);
    draw();
    onchange();
  };
  const fitting = answers => engines().filter(e => fits(e, answers, shipped));
  const set = (some, on) => { for (const { id } of some) if (on) hidden.delete(id); else hidden.add(id); changed(); };

  const row = question => {
    const { id, text, part, several, alone, answers } = question, had = given[id] ?? [], hints = [...new Set(chosen(question, given).map(x => x[3]).filter(Boolean))];
    return el('div', { class: part ? 'ask part' : 'ask', role: 'group', 'aria-label': text }, el('span', { text }), el('div', {},
      ...answers.map(([answer, label, , hint]) => {
        const on = had.includes(answer);
        const next = on ? had.filter(x => x !== answer) : several && answer !== alone && !had.includes(alone) ? [...had, answer] : [answer];
        const left = on ? 1 : fitting({ ...given, [id]: next }).length;
        return el('button', { type: 'button', 'data-key': `${id}-${answer}`, 'aria-pressed': String(on), disabled: !left, title: left ? hint : 'Nothing fits to this and the other answers', text: label,
          onclick: () => { if (next.length) given[id] = next; else delete given[id]; changed(); } });
      }), ...(hints.length ? [el('small', { text: hints.join(' ') })] : [])));
  };

  const draw = () => {
    const focused = document.activeElement?.dataset?.key;
    const asked = more => questions.filter(x => !!x.more === more && (!x.when || x.when(given)));
    $('questions').replaceChildren(...asked(false).map(row));
    $('questions-more').replaceChildren(...asked(true).map(row));

    const some = fitting(given), shown = some.filter(({ id }) => !hidden.has(id));
    $('chips').replaceChildren(
      ...byCategory(some, stars).map(([title, list]) => el('div', { class: 'ask' }, el('span', { text: title }), el('div', {},
        ...list.map(e => el('button', { type: 'button', 'data-key': e.id, 'aria-pressed': String(!hidden.has(e.id)), onclick: () => set([e], hidden.has(e.id)) }, swatch(e), e.name))))),
      el('div', { class: 'ask' }, el('span', { text: 'All of these' }), el('div', {},
        el('button', { type: 'button', 'data-key': 'all', text: 'Show', onclick: () => set(some, true) }), el('button', { type: 'button', 'data-key': 'none', text: 'Hide', onclick: () => set(some, false) }))));
    $('fitting').textContent = shown.length === engines().length ? `All ${shown.length} runtimes` : `${shown.length} of ${engines().length} runtimes`;
    $('reset').hidden = !hidden.size && !Object.keys(given).length;
    // the buttons are new ones, so the keyboard goes on where it was
    if (focused) document.querySelector(`[data-key="${focused}"]`)?.focus({ preventScroll: true });
  };
  $('reset').onclick = () => { for (const id in given) delete given[id]; hidden.clear(); changed(); };
  const unfold = open => { $('finder').hidden = !open; $('choose').setAttribute('aria-expanded', String(open)); };
  $('choose').onclick = () => unfold($('finder').hidden);
  // what is set has to be seen
  unfold(hidden.size > 0 || Object.keys(given).length > 0 || window.location.hash === '#finder');
  if (questions.some(({ id, more }) => more && given[id])) $('questions-more').parentElement.open = true;
  draw();
  return { draw, shows: engine => !hidden.has(engine.id) && fits(engine, given, shipped) };
};
