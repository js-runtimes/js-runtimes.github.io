// The chart of the overview in three dimensions, which turns slowly until somebody points at it, turns it or stops it.
import { svg } from './ui.js';

const RADIUS = 9, TILT = 0.36, DISTANCE = 3.4, SECONDS_PER_TURN = 70;
/** How high the box is, compared with its floor. */
const HIGH = 0.78;
/** The angle to start with, from where the best corner is at the back, so that the axes run away from the reader. */
const START = -0.62;
const still = matchMedia('(prefers-reduced-motion: reduce)');

/** The places of a wall's or the floor's grid lines. */
const LINES = [0, .25, .5, .75, 1];

/** Where the name of a ball at `p` can stand, by its left upper corner: first right beside it, and if others are there, farther away with a line to it. */
const BESIDE = 4, FARTHER = [30, 48, 66, 84, 102, 120, 138, 156, 174];
const placesAround = (p, r, width) => [[p.x + r, p.y - 8], [p.x - r - width, p.y - 8], [p.x - width / 2, p.y - r - 14], [p.x - width / 2, p.y + r - 2],
  ...FARTHER.flatMap(far => [-far - 16, far].flatMap(y => [-width / 2, r, -r - width].map(x => [p.x + x, p.y + y])))];

/** Answers `draw`, `stop`, and `run(on)`. `turned()` is called when somebody turned it by hand. */
export const space = (root, turned) => {
  let angle = START, scene, running = false, visible = false, held = false, last;

  /** From a place in the box, each 0 to 1, to one on the screen. `k` is larger for what is nearer. */
  const project = ([x, y, z]) => {
    const { width, size } = scene, px = x - .5, pz = .5 - z;
    const X = px * Math.cos(angle) - pz * Math.sin(angle), Z = px * Math.sin(angle) + pz * Math.cos(angle), Y = (y - .5) * HIGH;
    const depth = Z * Math.cos(TILT) + Y * Math.sin(TILT), k = DISTANCE / (DISTANCE - depth);
    return { x: width / 2 + X * size * k, y: 34 + size * .54 - (Y * Math.cos(TILT) - Z * Math.sin(TILT)) * size * k, k };
  };
  const path = (...corners) => corners.map(corner => { const { x, y } = project(corner); return `${x.toFixed(1)},${y.toFixed(1)}`; }).join(' ');
  const place = (node, attributes) => { for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, typeof value === 'number' ? value.toFixed(1) : value); };

  /** Moves everything to where it is from the present angle. */
  const update = () => {
    const { walls, floor, axes, points, layer } = scene;
    // the two walls that are behind the dots
    const farX = Math.sin(angle) > 0 ? 0 : 1, farZ = Math.cos(angle) > 0 ? 1 : 0;
    floor.set((a, b) => [a, 0, b]);
    walls[0].set((a, b) => [farX, b, a]);
    walls[1].set((a, b) => [a, b, farZ]);

    // each axis has its numbers along the edge that is in front, or, upwards, at the left
    const nearX = 1 - farX, nearZ = 1 - farZ;
    const sides = [[nearX, farZ], [farX, nearZ]].sort((a, b) => project([a[0], 0, a[1]]).x - project([b[0], 0, b[1]]).x);
    const edges = [t => [t, 0, nearZ], t => [sides[0][0], t, sides[0][1]], t => [nearX, 0, t]];
    const middle = project([.5, 0, .5]);
    const numbers = [];
    axes.forEach(({ ticks, title }, i) => {
      const [from, to] = [edges[i](0), edges[i](1)].map(project);
      // away from the box, and softly from one side to the other when the edge passes the middle
      const aside = Math.max(-1, Math.min(1, ((from.x + to.x) / 2 - middle.x) / 40));
      let shown;
      for (const { node, at } of ticks) {
        const p = project(edges[i](at));
        // numbers that would touch the one before are left out
        const fits = !shown || Math.abs(p.x - shown.x) > 58 || Math.abs(p.y - shown.y) > 16;
        const [x, y] = i === 1 ? [p.x - 10, p.y + 4] : [p.x + aside * 24, p.y + 16], width = node.textContent.length * 7, left = i === 1 ? x - width : x - width / 2;
        place(node, { x, y, 'text-anchor': i === 1 ? 'end' : 'middle' });
        node.style.opacity = fits ? 1 : 0;
        if (!fits) continue;
        shown = p;
        numbers.push([left, y - 11, left + width, y + 2]);
      }
      const p = project(edges[i](i === 1 ? 1 : .5)), left = p.x < middle.x;
      place(title, i === 1 ? { x: Math.max(0, p.x - 60), y: p.y - 16, 'text-anchor': 'start' } : { x: p.x + (left ? -48 : 48), y: p.y + 42, 'text-anchor': left ? 'end' : 'start' });
      title.textContent = i === 1 ? `↑ ${axes[i].name}` : from.x < to.x ? `${axes[i].name} →` : `← ${axes[i].name}`;
    });

    for (const { seen, stem, shadow, dot } of points) for (const node of [stem, shadow, dot]) { node.style.display = seen ? '' : 'none'; node.style.opacity = seen < 1 ? seen : ''; }
    const nearest = points.filter(({ seen }) => seen).map(point => ({ point, p: project(point.at), foot: project([point.at[0], 0, point.at[2]]) })).sort((a, b) => a.p.k - b.p.k);
    const isMarked = points.some(({ on }) => on);
    for (const { point: { ball, ring, area, stem, shadow, dot, on, seen }, p, foot } of nearest) {
      const r = RADIUS * p.k * (on ? 1.4 : 1);
      place(ball, { cx: p.x, cy: p.y, r });
      place(ring, { cx: p.x, cy: p.y, r: r + 5 });
      place(area, { cx: p.x, cy: p.y, r: 15 });
      place(stem, { x1: p.x, y1: Math.min(p.y + r, foot.y), x2: foot.x, y2: foot.y });
      place(shadow, { cx: foot.x, cy: foot.y, rx: r * .9, ry: r * .9 * Math.sin(TILT) });
      dot.style.opacity = on ? 1 : Math.min(1, .62 + (p.k - .82) * 1.1) * (isMarked ? .4 : 1) * seen;
    }
    // names of what is picked or near come first, and one that has its place keeps it against others
    const taken = [...nearest.map(({ p }) => [p.x - 9, p.y - 9, p.x + 9, p.y + 9]), ...numbers], title = project([sides[0][0], 1, sides[0][1]]);
    taken.push([title.x - 60, title.y - 30, title.x - 60 + axes[1].name.length * 7.6 + 16, title.y - 10]);
    for (const { point, p } of [...nearest].reverse().sort((a, b) => b.point.on - a.point.on)) {
      const { name, leader, beyond, width } = point, r = RADIUS * p.k + 6 + beyond;
      const free = placesAround(p, r, width).map(([left, top]) => [left, top, left + width, top + 16])
        .map(box => (box[0] < 0 || box[1] < 0 || box[2] > scene.width || taken.some(t => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1]) ? undefined : box));
      // it goes back beside its ball as soon as there is room
      if (!free[point.side] || point.side >= BESIDE) point.side = Math.max(0, free.findIndex((x, i) => x && (i < BESIDE || !free[point.side] || i === point.side)));
      const box = free[point.side];
      name.classList.toggle('away', !box);
      leader.classList.toggle('away', !box || point.side < BESIDE);
      if (!box) continue;
      taken.push(box);
      place(name, { x: box[0], y: box[1] + 13 });
      if (point.side >= BESIDE) place(leader, { x1: p.x, y1: p.y, x2: Math.max(box[0], Math.min(box[2], p.x)), y2: box[1] > p.y ? box[1] : box[3] });
    }
    // the nearer one covers the farther one
    const order = nearest.map(({ point }) => point.dot);
    if (order.some((dot, i) => layer.children[i] !== dot)) {
      const focused = document.activeElement;
      layer.replaceChildren(...order);
      if (order.includes(focused)) focused.focus({ preventScroll: true });
    }
  };

  const step = now => {
    if (!running || held || !visible) { last = undefined; return; }
    angle += Math.min(100, now - (last ?? now)) / 1000 * 2 * Math.PI / SECONDS_PER_TURN;
    last = now;
    update();
    requestAnimationFrame(step);
  };
  const wake = () => { if (last === undefined && running && !held && visible) { last = performance.now(); requestAnimationFrame(step); } };
  const hold = on => { held = on; wake(); };
  const turn = by => { angle += by; update(); };

  root.addEventListener('pointerenter', () => hold(true));
  root.addEventListener('pointerleave', () => { if (!dragged) hold(false); });
  root.addEventListener('focusin', () => hold(true));
  root.addEventListener('focusout', () => hold(false));
  root.addEventListener('keydown', event => {
    const by = { ArrowLeft: -.12, ArrowRight: .12 }[event.key];
    if (by && scene) { event.preventDefault(); turned(); turn(by); }
  });
  let dragged;
  root.addEventListener('pointerdown', ({ clientX }) => { if (scene) dragged = { from: clientX, x: clientX, far: false }; });
  addEventListener('pointermove', ({ clientX }) => {
    if (!dragged || !scene) return;
    if (!dragged.far && Math.abs(clientX - dragged.from) < 5) return;
    if (!dragged.far) { dragged.far = true; turned(); }
    turn((clientX - dragged.x) * .008);
    dragged.x = clientX;
  });
  // the click that ends a turn picks nothing
  root.addEventListener('click', event => { if (dragged?.far) { event.stopPropagation(); event.preventDefault(); } dragged = undefined; }, true);
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => { setTimeout(() => { dragged = undefined; }); hold(root.matches(':hover')); });
  new IntersectionObserver(([{ isIntersecting }]) => { visible = isIntersecting; wake(); }).observe(root);

  /** A plane with its grid. `set` moves it, by where its two directions are in the box. */
  const plane = className => {
    const area = svg('polygon', { class: className }), lines = LINES.flatMap(at => [[at, 0, at, 1], [0, at, 1, at]]).map(ends => [svg('line', { class: 'grid' }), ends]);
    return { nodes: [area, ...lines.map(([line]) => line)], set: to => {
      area.setAttribute('points', path(to(0, 0), to(1, 0), to(1, 1), to(0, 1)));
      for (const [line, [a, b, c, d]] of lines) { const from = project(to(a, b)), end = project(to(c, d)); place(line, { x1: from.x, y1: from.y, x2: end.x, y2: end.y }); }
    } };
  };

  return {
    /** Draws `points` of { e, at: [ x, y, z ], seen, dot, colour }, where `seen` is 1 or less for one that comes or goes, on `axes` as in flat.js. Answers how high the picture is. */
    draw: (points, axes, colours, width) => {
      const size = Math.min(width * .55, 400);
      const floor = plane('floor'), walls = [plane('wall'), plane('wall')], layer = svg('g'), stems = svg('g');
      const defs = svg('defs');
      defs.append(...colours.map((colour, i) => {
        const gradient = svg('radialGradient', { id: `ball-${i}`, cx: '35%', cy: '30%', r: '75%' });
        gradient.append(...[['0%', `color-mix(in oklab, ${colour}, white 65%)`], ['38%', colour], ['100%', `color-mix(in oklab, ${colour}, black 38%)`]].map(([offset, stop]) => svg('stop', { offset, style: `stop-color: ${stop}` })));
        return gradient;
      }));
      scene = { width, size, floor, walls, layer,
        // a narrow window has no room for more, and the menus above say the rest
        axes: axes.map(({ name, short, ticks }) => ({ name: width < 760 ? short : name, title: svg('text', { class: 'axis' }), ticks: ticks.map(([at, text]) => ({ at, node: svg('text', { class: 'tick' }, text) })) })),
        points: points.map(({ at, seen = 1, on, dot, partial, colour, label, ring: beyond }) => {
          const ball = svg('circle', { class: 'seen', ...(!partial && { style: `fill: url(#ball-${colours.indexOf(colour)})` }) }), area = svg('circle', { fill: 'transparent' }), name = svg('text', {}, label), leader = svg('line', { class: 'leader away' });
          const marks = `${on ? ' on' : ''}${dot.classList.contains('faded') ? ' faded' : ''}`;
          const stem = svg('line', { class: `stem${marks}`, style: `--c: ${colour}` }), shadow = svg('ellipse', { class: `shadow${marks}`, style: `--c: ${colour}` });
          const ring = svg('circle', { class: 'ring' });
          dot.append(leader, ring, ball, area, name);
          stems.append(shadow, stem);
          return { at, seen, on, dot, ball, ring, beyond, area, name, leader, stem, shadow, width: label.length * 7.2 + 4 };
        }) };
      root.replaceChildren(defs, ...floor.nodes, ...walls.flatMap(({ nodes }) => nodes), ...scene.axes.flatMap(({ title, ticks }) => [title, ...ticks.map(({ node }) => node)]), stems, layer);
      update();
      return size * 1.27 + 68;
    },
    /** Takes the same points to other places. */
    move: points => {
      scene.points.forEach((point, i) => { [point.at, point.seen] = [points[i].at, points[i].seen]; });
      update();
    },
    stop: () => { scene = undefined; running = false; },
    run: on => { running = on; wake(); },
    startsRunning: () => !still.matches,
  };
};
