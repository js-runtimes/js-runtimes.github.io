// Lets the rows of the tables and boards fade out and move when others are shown, in place of a jump. Rows are told apart
// by their `data-row`, which ui.js gives them.
const FADE = 160, MOVE = 260, FOCUSABLE = 'a, button, input';

const rowsIn = node => new Map([...node.querySelectorAll('[data-row]')].map(row => [row.dataset.row, row]));
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let finish = () => {};

/** Runs `draw`, which draws the page again, and shows how each list on the screen comes from what it was. */
export const moving = draw => {
  finish(); // the change before this one, at once
  const lists = calm.matches ? [] : [...document.querySelectorAll('table.matrix, ol.board')].filter(node => node.offsetParent && node.querySelector('[data-row]'));
  const before = lists.map(node => [...node.childNodes]), row = document.activeElement?.closest?.('[data-row]');
  const focused = row && [row.closest('[id]').id, row.dataset.row, [...row.querySelectorAll(FOCUSABLE)].indexOf(document.activeElement)];
  draw();

  const changes = lists.map((node, i) => ({ node, after: [...node.childNodes], rows: rowsIn(node), before: before[i] }));
  for (const { node, before } of changes) node.replaceChildren(...before);
  const gone = changes.flatMap(({ node, rows }) => [...rowsIn(node)].filter(([name]) => !rows.has(name)).map(([, row]) => row));
  const fades = gone.map(row => row.animate({ opacity: 0 }, { duration: FADE, fill: 'forwards' }));

  let timer;
  finish = moves => {
    clearTimeout(timer);
    finish = () => {};
    for (const { node, after, rows } of changes) {
      const tops = new Map([...rowsIn(node)].map(([name, row]) => [name, row.getBoundingClientRect().top]));
      node.replaceChildren(...after);
      if (moves) {
        for (const [name, row] of rows) {
          const by = tops.has(name) ? tops.get(name) - row.getBoundingClientRect().top : undefined;
          if (by === undefined) row.animate({ opacity: [0, 1] }, { duration: MOVE });
            else if (by) row.animate({ transform: [`translateY(${by}px)`, 'none'] }, { duration: MOVE, easing: 'ease-out' });
        }
      }
    }
    for (const fade of fades) fade.cancel();
    if (focused) {
      const [list, name, at] = focused;
      document.querySelector(`#${list} [data-row="${CSS.escape(name)}"]`)?.querySelectorAll(FOCUSABLE)[at]?.focus({ preventScroll: true });
    }
  };
  if (gone.length) timer = setTimeout(() => finish(true), FADE);
    else finish(true);
};
