// The flat chart of the overview: one measure to the right, one upwards, and the third as how solid a dot is.
import { svg } from './ui.js';

const RADIUS = 8, LEFT = 74, RIGHT = 26, TOP = 26, BOTTOM = 52;

/** How solid a dot is, from its `place` on the axis of the third measure, if there is one: the better, the more. The faintest can still be seen. */
export const solidity = (place, axis) => (axis ? .2 + .8 * Math.min(Math.max(axis.more ? place : 1 - place, 0), 1) : 1);

/** Draws `points` of { at: [ x, y, third ], dot, label, ring }, where `ring` is the room that a ring around the dot takes, and `seen` is less than 1 for one that comes or goes, whose places are between 0 and 1, on `axes` of { name, more, ticks: [ place, text ] }. */
export const drawFlat = (root, points, [across, up, third], width, height) => {
  const atX = place => LEFT + place * (width - LEFT - RIGHT), atY = place => height - BOTTOM - place * (height - TOP - BOTTOM);
  const grid = [
    ...across.ticks.filter(([place], i, all) => all.slice(0, i).every(([other]) => Math.abs(atX(other) - atX(place)) > 60)).flatMap(([place, text]) => [svg('line', { class: 'grid', x1: atX(place), x2: atX(place), y1: TOP, y2: height - BOTTOM }), svg('text', { x: atX(place), y: height - BOTTOM + 20, 'text-anchor': 'middle' }, text)]),
    ...up.ticks.flatMap(([place, text]) => [svg('line', { class: 'grid', x1: LEFT, x2: width - RIGHT, y1: atY(place), y2: atY(place) }), svg('text', { x: LEFT - 10, y: atY(place) + 4, 'text-anchor': 'end' }, text)]),
    svg('text', { class: 'axis', x: width - RIGHT, y: height - 8, 'text-anchor': 'end' }, `${across.name} →`),
    svg('text', { class: 'axis', x: 0, y: 12 }, `↑ ${up.name}`),
  ];

  // a name stands where it covers no dot and no other name, else only the pointer tells it
  const places = points.filter(({ seen = 1 }) => seen).map(point => ({ ...point, cx: atX(point.at[0]), cy: atY(point.at[1]) }));
  const taken = places.map(({ cx, cy }) => [cx - RADIUS, cy - RADIUS, cx + RADIUS, cy + RADIUS]);
  taken.push([0, 0, up.name.length * 7.6 + 16, 16]);
  const label = ({ label: name, ring, cx, cy }) => {
    const w = name.length * 7.2 + 4, r = RADIUS + ring;
    for (const [left, top] of [[cx + r + 5, cy - 8], [cx - r - 5 - w, cy - 8], [cx - w / 2, cy - r - 19], [cx - w / 2, cy + r + 4]]) {
      const box = [left, top, left + w, top + 16];
      if (box[0] < LEFT - 6 || box[2] > width || box[3] > height - BOTTOM || taken.some(t => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) continue;
      taken.push(box);
      return [svg('text', { x: left, y: top + 13 }, name)];
    }
    return [];
  };
  for (const place of [...places].sort((a, b) => b.on - a.on)) {
    const { dot, cx, cy, seen = 1 } = place;
    dot.style.opacity = seen < 1 ? seen : '';
    dot.append(svg('circle', { class: 'ring', cx, cy, r: RADIUS + 5 }), svg('circle', { class: 'seen', cx, cy, r: place.on ? RADIUS * 1.4 : RADIUS, opacity: solidity(place.at[2], third) }), svg('circle', { cx, cy, r: 14, fill: 'transparent' }), ...label(place));
  }
  root.replaceChildren(...grid, ...places.sort((a, b) => a.ring - b.ring).map(({ dot }) => dot));
};
