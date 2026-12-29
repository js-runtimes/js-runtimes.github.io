// Plays the chart of the overview through several stages, such as one benchmark program after the other: the controls and the clock.
import { $, el } from './ui.js';

const still = matchMedia('(prefers-reduced-motion: reduce)');
const eased = t => (t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

/**
 * `shows` are what can be played: { id, name, title, stages, glide, rest }, with `stages` as a function that answers them, or a promise of them,
 * and the milliseconds that the chart moves to a stage and rests there. `changed(from)` is called when another stage is shown, with the one before it.
 * `move(t)` is called for each picture of the way there, from 0 to 1.
 */
export const playback = (shows, { changed, move }) => {
  let show, stages, at = 0, playing = false, timer, frame;

  const halt = () => { clearTimeout(timer); cancelAnimationFrame(frame); };
  const glide = then => {
    const start = performance.now(), step = now => {
      const t = still.matches ? 1 : Math.min(1, (now - start) / show.glide);
      move(eased(t));
      if (t < 1) frame = requestAnimationFrame(step); else then();
    };
    step(start);
  };
  const next = () => { timer = setTimeout(() => { if (at < stages.length - 1) go(at + 1); else if (show.loops) go(0); else pause(); }, show.rest); };
  const label = () => {
    $('play-at').max = stages.length - 1;
    $('play-at').value = at;
    $('play-at').setAttribute('aria-valuetext', stages[at].name);
    $('play-name').textContent = stages[at].name;
    $('play-toggle').textContent = playing ? 'Pause' : 'Play';
  };
  const go = to => {
    halt();
    const from = at;
    at = to;
    label();
    changed(from);
    glide(() => { if (playing) next(); });
  };
  const pause = () => { playing = false; clearTimeout(timer); label(); };
  const play = () => { playing = true; if (!show.loops && at === stages.length - 1) go(0); else { label(); next(); } };
  const open = async wanted => {
    const all = await wanted.stages();
    halt();
    [show, stages, at] = [wanted, all, 0];
    $('play-now').hidden = false;
    $('play-shows').hidden = true;
    playing = true;
    go(0);
  };
  const close = () => {
    halt();
    playing = false;
    show = stages = undefined;
    $('play-now').hidden = true;
    $('play-shows').hidden = false;
    changed();
  };

  $('play-shows').replaceChildren(...shows.map(x => { const button = el('button', { type: 'button', class: 'play', title: x.title, text: `▶ ${x.name}` }); button.onclick = () => open(x); return button; }));
  $('play-toggle').onclick = () => (playing ? pause() : play());
  $('play-at').oninput = ({ target }) => { playing = false; go(+target.value); };
  $('play-close').onclick = close;
  return {
    /** What is played, undefined without it. */
    show: () => show && { ...show, stages, at },
    /** Asks for the stages again, as the programs or their host may be others now. */
    refresh: () => { if (show?.refresh) { stages = show.refresh(); at = Math.min(at, stages.length - 1); label(); } },
  };
};
