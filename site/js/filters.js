// Which runtimes the whole page shows: the ones that fit to the answers, and to the search, without those that are switched off one
// by one. The address keeps all three, such as ?target=wasm&find=rust&hide=jz.
import { $, el, pickedTags, REFERENCE, search, setAddress, swatch } from './ui.js';
import { byCategory } from './engines.js';
import { chosen, fits, prioritiesOf, questions, starts } from './questions.js';
import { wordsOf } from './about.js';
import { quickFilters } from './quick.js';

/** Draws the questions and the switches of `engines()`, and returns which engines are shown. */
export const filters = (engines, measures, project, onchange) => {
  const params = new URLSearchParams(location.search), listed = name => (params.get(name) ?? '').split(',').filter(Boolean);
  const hidden = new Set(listed('hide'));
  const given = {};
  let side = params.get('side') === 'wasm' ? 'wasm' : 'native';
  /** Whether the page shows the compilers to WebAssembly or everything that runs natively: what the visitor chose, unless the target decides it. */
  const sideOf = ({ target }) => (target ? (target.includes('wasm') ? 'wasm' : 'native') : quick.off.has('target-wasm') ? 'native' : side);
  const withSide = answers => ({ ...answers, wasm: sideOf(answers) === 'wasm' });
  const reaches = (e, measure, test) => { const x = measures[measure](e); return x !== undefined && test(x); };
  /** The same, but what was not measured could reach it. */
  const couldReach = (e, measure, test) => { const x = measures[measure](e); return x === undefined || test(x); };
  $('find').value = params.get('find') ?? '';
  const found = engine => { const words = wordsOf(engine); return $('find').value.toLowerCase().split(/\s+/).every(word => words.includes(word)); };
  /** Whether what the search leaves out is hidden, and not only dark. */
  let shortlist = params.get('list') === 'short';
  const searches = () => !!$('find').value.trim(), keeps = e => !shortlist || found(e);
  search.misses = e => searches() && !found(e);
  $('shortlist').checked = shortlist;
  $('shortlist').onchange = ({ target }) => { shortlist = target.checked; setAddress('list', shortlist && 'short'); draw(); onchange(); };
  for (const { id, answers } of questions) {
    const known = listed(id).filter(x => answers.some(([answer]) => answer === x));
    if (known.length) given[id] = known;
  }

  const tidy = () => {
    // a question that no longer comes up takes its answer along
    for (const { id, when } of questions) if (when && !when(withSide(given))) delete given[id];
    if (sideOf(given) !== 'wasm') quick.forget();
  };
  const changed = () => {
    tidy();
    const url = new URL(window.location.href);
    for (const [name, values] of [...questions.map(({ id }) => [id, given[id] ?? []]), ['hide', [...hidden]], ['without', [...quick.off]], ['needs', [...quick.needed]], ['side', sideOf(given) === 'wasm' && !given.target ? ['wasm'] : []], ['find', [$('find').value.trim()].filter(Boolean)]]) if (values.length) url.searchParams.set(name, values.join(',')); else url.searchParams.delete(name);
    window.history.replaceState(null, '', url);
    draw();
    onchange();
  };
  const quick = quickFilters($('quick'), $('quick-more'), { without: listed('without'), needs: listed('needs'), wasm: () => sideOf(given) === 'wasm' }, measures, project, () => changed());
  /** What the others are compared with stays, unless it is searched for something else or switched off. */
  const suits = (e, answers, by = reaches) => e.id === REFERENCE || (quick.keeps(e) && fits(e, withSide(answers), by));
  const fitting = (answers, by) => engines().filter(e => keeps(e) && suits(e, answers, by));
  const set = (some, on) => { for (const { id } of some) if (on) hidden.delete(id); else hidden.add(id); changed(); };

  /** The questions that decide most are in the search bar too, as menus. Several answers at once are one more choice there. */
  const menus = { language: 'Any', target: 'Any', memory: 'Don\'t care' };
  const drawMenu = ([id, any]) => {
    const { when, answers } = questions.find(x => x.id === id), menu = $(`pick-${id}`), value = given[id]?.join(',') ?? '';
    const options = [['', any], ...answers.map(([answer, label]) => [answer, label])];
    if (value.includes(',')) options.push([value, answers.filter(([answer]) => given[id].includes(answer)).map(x => x[1]).join(' and ')]);
    menu.replaceChildren(...options.map(([answer, label]) => el('option', { value: answer, text: label })));
    menu.value = value;
    menu.parentElement.hidden = !!when && !when(withSide(given));
  };
  for (const id in menus) $(`pick-${id}`).onchange = ({ target }) => { if (target.value) given[id] = target.value.split(','); else delete given[id]; changed(); };

  const row = question => {
    const { id, text, part, several, alone, answers } = question, had = given[id] ?? [], hints = [...new Set(chosen(question, withSide(given)).map(x => x[3]).filter(Boolean))];
    return el('div', { class: part ? 'ask part' : 'ask', role: 'group', 'aria-label': text }, el('span', { text }), el('div', {},
      ...answers.map(([answer, label, , hint]) => {
        const on = had.includes(answer);
        const next = on ? had.filter(x => x !== answer) : several && answer !== alone && !had.includes(alone) ? [...had, answer] : [answer];
        const left = on ? 1 : fitting({ ...given, [id]: next }).filter(e => e.id !== REFERENCE || fits(e, { [id]: next, wasm: true }, reaches)).length;
        return el('button', { type: 'button', 'data-key': `${id}-${answer}`, 'aria-pressed': String(on), disabled: !left, title: left ? hint : 'Nothing fits to this and the rest', text: label,
          onclick: () => { if (next.length) given[id] = next; else delete given[id]; changed(); } });
      }), ...(hints.length ? [el('small', { text: hints.join(' ') })] : [])));
  };

  const draw = () => {
    pickedTags.clear();
    for (const id of given.runs ?? []) pickedTags.add(id);
    const focused = document.activeElement?.dataset?.key;
    const asked = more => questions.filter(x => !!x.more === more && (!x.when || x.when(withSide(given))));
    Object.entries(menus).forEach(drawMenu);
    $('starts').replaceChildren(...starts.map(([label, answers]) => {
      const on = questions.every(({ id }) => `${given[id] ?? ''}` === `${answers[id] ?? ''}`);
      return el('button', { type: 'button', 'data-key': label, 'aria-pressed': String(on), text: label, onclick: () => startWith(on ? {} : answers) });
    }));
    quick.draw();
    $('names').replaceChildren(...engines().map(({ name }) => el('option', { value: name })));
    $('questions').replaceChildren(...asked(false).map(row));
    $('questions-more').replaceChildren(...asked(true).map(row));

    const some = fitting(given), shown = some.filter(({ id }) => !hidden.has(id));
    $('chips').replaceChildren(
      ...byCategory(some, id => measures.stars({ id })).map(([title, list]) => el('div', { class: 'ask' }, el('span', { text: title }), el('div', {},
        ...list.map(e => el('button', { type: 'button', 'data-key': e.id, 'aria-pressed': String(!hidden.has(e.id)), onclick: () => set([e], hidden.has(e.id)) }, swatch(e), e.name))))),
      el('div', { class: 'ask' }, el('span', { text: 'All of these' }), el('div', {},
        el('button', { type: 'button', 'data-key': 'all', text: 'Show', onclick: () => set(some, true) }), el('button', { type: 'button', 'data-key': 'none', text: 'Hide', onclick: () => set(some, false) }))));
    const unknown = fitting(given, couldReach).length - some.length;
    const big = n => el('strong', { text: n }), all = big(engines().length);
    $('fitting').replaceChildren(...(shown.length === engines().length ? ['All ', all] : [big(shown.length), ' of ', all]), ` runtimes${unknown ? `, ${unknown} hidden because not measured` : ''}`, ...(searches() ? [`, ${shown.filter(found).length} found`] : []));
    const count = Object.keys(given).length + (hidden.size > 0);
    $('filter-count').hidden = !count;
    $('filter-count').textContent = count;
    $('reset').hidden = !count && !quick.off.size && !quick.needed.size && !$('find').value;
    // the buttons are new ones, so the keyboard goes on where it was
    if (focused) document.querySelector(`[data-key="${focused}"]`)?.focus({ preventScroll: true });
  };
  /** Takes back all filters, for these answers. */
  const startWith = answers => { for (const id in given) delete given[id]; Object.assign(given, structuredClone(answers)); hidden.clear(); quick.off.clear(); quick.needed.clear(); $('find').value = ''; changed(); };
  /** Turns to this side, and takes back what rules it out. */
  const turnTo = which => { side = which; if (sideOf(given) !== which) delete given.target; quick.off.delete(`target-${which}`); };
  const showSide = which => { turnTo(which); changed(); };
  $('reset').onclick = () => startWith({});
  $('find').oninput = changed;
  document.addEventListener('tag', ({ detail }) => {
    const tags = new Set(given.runs);
    if (!tags.delete(detail)) tags.add(detail);
    if (tags.size) given.runs = [...tags]; else delete given.runs;
    changed();
  });
  const buttons = [$('choose'), $('open-filter')];
  const unfold = open => { $('finder').hidden = !open; for (const button of buttons) button.setAttribute('aria-expanded', String(open)); };
  for (const button of buttons) button.onclick = () => unfold($('finder').hidden);
  // what is set has to be seen
  unfold(hidden.size > 0 || Object.keys(given).length > 0 || window.location.hash === '#finder');
  if (questions.some(({ id, more }) => more && given[id])) $('questions-more').parentElement.open = true;
  tidy();
  draw();
  return { draw, showSide, turnTo, side: () => sideOf(given), priorities: () => prioritiesOf(withSide(given)), ask: () => { unfold(true); $('finder').scrollIntoView({ behavior: 'smooth' }); }, shows: engine => !hidden.has(engine.id) && keeps(engine) && suits(engine, given) };
};
