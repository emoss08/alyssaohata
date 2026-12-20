import { createPetals } from './petals';

const still = window.matchMedia('(prefers-reduced-motion: reduce)');


/* Petals */
const far = document.querySelector<HTMLCanvasElement>('.petals--far')!;
const near = document.querySelector<HTMLCanvasElement>('.petals--near')!;
const petals = createPetals(far, near, near.dataset.sprite!);

/* Cards: reveal on scroll, light that follows the pointer, press feedback */
const items = [...document.querySelectorAll<HTMLElement>('.cards__item')];
const reveal = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const item = entry.target as HTMLElement;
      // Cards already on screen at load wait for the hero sequence to finish.
      const wait = Math.max(0, 1400 - performance.now()) + Number(item.style.getPropertyValue('--i')) * 110;
      item.style.transitionDelay = `${wait}ms`;
      item.classList.add('is-in');
      reveal.unobserve(item);
    }
  },
  { rootMargin: '0px 0px -8% 0px', threshold: 0.12 },
);
items.forEach((item) => reveal.observe(item));

for (const card of document.querySelectorAll<HTMLAnchorElement>('.card')) {
  let queued = 0;
  let released = 0;

  const aim = (event: PointerEvent) => {
    const box = card.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    card.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
    card.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
    return [x * 2 - 1, y * 2 - 1];
  };

  card.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || queued) return;
    queued = requestAnimationFrame(() => {
      queued = 0;
      // The card leans toward the pointer, a few degrees at most.
      const [x, y] = aim(event);
      card.style.setProperty('--tx', x.toFixed(3));
      card.style.setProperty('--ty', y.toFixed(3));
    });
  });

  card.addEventListener('pointerleave', () => {
    cancelAnimationFrame(queued);
    queued = 0;
    card.style.setProperty('--tx', '0');
    card.style.setProperty('--ty', '0');
  });

  card.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    clearTimeout(released);
    aim(event);
    card.classList.add('is-pressed');
    if (event.pointerType === 'touch') navigator.vibrate?.(8);
  });

  // Hold the pressed state briefly so even a quick tap is felt.
  const release = () => {
    released = window.setTimeout(() => card.classList.remove('is-pressed'), 140);
  };
  card.addEventListener('pointerup', release);
  card.addEventListener('pointercancel', release);
  card.addEventListener('pointerleave', release);
}

/* Card videos: play only while on screen, and not at all for reduced motion */
const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
const clips = [...document.querySelectorAll<HTMLVideoElement>('.card__video')];

if (clips.length && !saveData) {
  const watch = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const clip = entry.target as HTMLVideoElement;
        if (entry.isIntersecting && !still.matches) clip.play().catch(() => {}); // e.g. Low Power Mode
        else clip.pause();
      }
    },
    { threshold: 0.35 },
  );
  for (const clip of clips) {
    clip.muted = true;
    clip.addEventListener('playing', () => clip.classList.add('is-playing'));
    watch.observe(clip);
  }
  still.addEventListener('change', () => {
    for (const clip of clips) {
      // Re-observing makes the observer report again, which restarts playback.
      watch.unobserve(clip);
      watch.observe(clip);
    }
  });
}

/* A point of light writes the name, shedding petals as it goes */
const signature = document.querySelector<HTMLElement>('.signature')!;
const ink = signature.querySelector<SVGSVGElement>('.signature__ink')!;
const pen = signature.querySelector<HTMLElement>('.signature__pen')!;

// One entry per letter: the outline the pen follows, and when (ms).
const passes = [...ink.querySelectorAll<SVGPathElement>('[data-pen]')].map((path) => {
  const [start, duration, forward] = path.dataset.pen!.split(',').map(Number);
  return { path, start, end: start + duration * forward, duration, length: path.getTotalLength() };
});
const drawing = passes[0]?.path.getAnimations()[0];

if (drawing && !still.matches) {
  const done = Number(ink.dataset.done);
  let dropped = 0;

  const follow = () => {
    // Same clock as the CSS that reveals the letters.
    const began = drawing.startTime;
    const now = began == null ? -1 : Number(document.timeline.currentTime) - Number(began);
    if (now > done + 600) {
      // Written: swap the animated masks for plain letters, which cost
      // nothing to repaint when the page scrolls.
      pen.classList.remove('is-writing');
      ink.querySelectorAll('path[mask]').forEach((letter) => letter.removeAttribute('mask'));
      ink.querySelector('defs')?.remove();
      return;
    }
    const pass = passes.find((p) => now >= p.start && now <= p.end);
    if (pass) {
      const point = pass.path.getPointAtLength(((now - pass.start) / pass.duration) * pass.length);
      const onScreen = new DOMPoint(point.x, point.y).matrixTransform(ink.getScreenCTM()!);
      const box = signature.getBoundingClientRect();
      pen.style.transform = `translate3d(${onScreen.x - box.left}px, ${onScreen.y - box.top}px, 0)`;
      if (performance.now() - dropped > 85) {
        dropped = performance.now();
        petals.burst(onScreen.x, onScreen.y, 1, 0.28);
      }
    }
    pen.classList.toggle('is-writing', Boolean(pass));
    requestAnimationFrame(follow);
  };
  requestAnimationFrame(follow);
}

/* The blossom in the bio sends a gust across the page */
const blossom = document.querySelector<HTMLButtonElement>('.blossom')!;
blossom.addEventListener('click', () => {
  petals.gust();
  blossom.classList.remove('is-spun');
  void blossom.offsetWidth; // restart the spin
  blossom.classList.add('is-spun');
});

/* Share */
const share = document.querySelector<HTMLButtonElement>('.share')!;
const toast = document.querySelector<HTMLElement>('.toast')!;
let toastTimer = 0;

function say(message: string) {
  toast.textContent = message;
  toast.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('is-on'), 2400);
}

share.hidden = false;
share.addEventListener('click', async () => {
  const url = location.href.split('#')[0];
  if (navigator.share) {
    try {
      await navigator.share({ title: document.title, url });
      return;
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    say('Link copied');
  } catch {
    window.prompt('Copy this link', url);
  }
});
