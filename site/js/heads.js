import { el } from './ui.js';

/**
 * The header of a wide table can't stick to the top of the window itself: what makes the table scroll sideways also holds
 * `position: sticky` inside it. So a copy of the header lies over the real one, outside of that box, and sticks. The real
 * one stays for the keyboard and for screen readers.
 */
const keepHead = box => {
  const table = box.querySelector('table');
  const copy = el('table', { class: table.className });
  const head = el('div', { class: 'heads panel', 'aria-hidden': 'true' }, copy);
  const around = el('div', { class: 'headed' });
  box.replaceWith(around);
  around.append(head, box);

  const cells = () => [...table.querySelectorAll('thead tr:last-child > *')], columns = el('colgroup');
  const measure = () => {
    copy.style.width = `${table.getBoundingClientRect().width}px`;
    columns.replaceChildren(...cells().map(cell => {
      const column = el('col');
      column.style.width = `${cell.getBoundingClientRect().width}px`;
      return column;
    }));
    around.style.setProperty('--head', `${head.getBoundingClientRect().height}px`);
    head.scrollLeft = box.scrollLeft;
  };
  const sizes = new ResizeObserver(measure);
  const draw = () => {
    copy.replaceChildren(columns, ...[...table.querySelectorAll('thead')].map(thead => thead.cloneNode(true)));
    const buttons = table.querySelectorAll('thead button');
    copy.querySelectorAll('button').forEach((button, i) => { button.tabIndex = -1; button.onclick = () => buttons[i].click(); });
    sizes.disconnect();
    [table, ...cells()].forEach(node => sizes.observe(node));
  };
  new MutationObserver(draw).observe(table, { childList: true });
  draw();

  const follow = (from, to) => from.addEventListener('scroll', () => { if (to.scrollLeft !== from.scrollLeft) to.scrollLeft = from.scrollLeft; }, { passive: true });
  follow(box, head);
  follow(head, box);
};

/** Keeps the headers of all large tables in view, below the bar with the tabs. */
export const keepHeads = () => {
  const bar = document.querySelector('.bar-top');
  new ResizeObserver(() => document.documentElement.style.setProperty('--bar', `${bar.offsetHeight}px`)).observe(bar);
  document.querySelectorAll('.scroll.panel').forEach(keepHead);
};
