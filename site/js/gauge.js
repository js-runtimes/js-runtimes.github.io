// A round gauge whose arm moves to its value once it is in view, after the one on js2's website.
import { el, figure } from './ui.js';

const seen = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) if (isIntersecting) { target.classList.add('seen'); seen.unobserve(target); }
}, { threshold: 0.4 });

/** Answers `{ node, show }`: `show({ part, text, colour, tick, about })` moves the arm to `part` of the ring and puts a mark at `tick`. */
export const gauge = () => {
  const value = el('span', { class: 'value' }), mark = el('i', { class: 'mark' });
  const node = el('div', { class: 'gauge' }, mark, el('i', { class: 'arm' }), value);
  seen.observe(node);
  return { node, show: ({ part, text, colour, tick, about }) => {
    node.style.cssText = `--part: ${Math.min(1, Math.max(0, part))}; --tick: ${tick ?? 0}; --c: ${colour}`;
    node.title = about;
    mark.hidden = tick === undefined;
    value.replaceChildren(figure(text));
  } };
};
