/**
 * Falling petals on two fixed canvases: a far field that sits behind the
 * profile column and a near field that passes in front of it. Each petal is
 * a photographic sprite with its own depth, tumble, sway and response to wind.
 */

const TAU = Math.PI * 2;
const SPRITE = 128; // sprite canvas edge
const INNER = 96; // petal cell drawn inside it, leaving room for blur
const PETAL_SPAN = INNER * 0.67; // roughly how much of the cell a petal fills

const rand = (min: number, max: number) => min + Math.random() * (max - min);

interface Petal {
  x: number;
  y: number;
  z: number; // 0 = far, 1 = touching the lens
  near: boolean;
  scale: number;
  kind: number;
  blur: 0 | 1 | 2;
  alpha: number;
  rot: number;
  spin: number;
  flip: number;
  flipSpeed: number;
  roll: number;
  sway: number;
  swayFreq: number;
  swayAmp: number;
  pushX: number;
  pushY: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  scale: number;
  kind: number;
  rot: number;
  spin: number;
  flip: number;
  flipSpeed: number;
  age: number;
  ttl: number;
  /** Fraction of speed kept after one second. */
  glide: number;
}

interface Field {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  dpr: number;
  maxDpr: number;
}

export interface Petals {
  /** Scatter petals from a point, in viewport coordinates. */
  burst(x: number, y: number, count?: number, power?: number): void;
  /** A gust of wind that sweeps a flurry of petals across the screen. */
  gust(): void;
}

function buildSprites(sheet: HTMLImageElement) {
  const cell = sheet.naturalWidth / 2;
  const pad = (SPRITE - INNER) / 2;
  const canFilter = 'filter' in CanvasRenderingContext2D.prototype;
  const sprites: HTMLCanvasElement[][] = [];

  for (let kind = 0; kind < 4; kind++) {
    const sx = (kind % 2) * cell;
    const sy = Math.floor(kind / 2) * cell;
    sprites[kind] = [0, 3, 7].map((blur) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = SPRITE;
      const ctx = canvas.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      if (blur && canFilter) {
        ctx.filter = `blur(${blur}px)`;
        ctx.drawImage(sheet, sx, sy, cell, cell, pad, pad, INNER, INNER);
      } else if (blur) {
        // No canvas filters (older Safari): shrink, then let bilinear
        // upscaling stand in for the blur.
        const small = Math.round(INNER / (blur * 1.7));
        const tiny = document.createElement('canvas');
        tiny.width = tiny.height = small;
        tiny.getContext('2d')!.drawImage(sheet, sx, sy, cell, cell, 0, 0, small, small);
        ctx.drawImage(tiny, 0, 0, small, small, pad, pad, INNER, INNER);
      } else {
        ctx.drawImage(sheet, sx, sy, cell, cell, pad, pad, INNER, INNER);
      }
      return canvas;
    });
  }
  return sprites;
}

/** `depth` is the [far, near] range the petal may sit in. */
function makePetal(near: boolean, depth: [number, number], width: number, height: number): Petal {
  const z = rand(depth[0], depth[1]);
  const length = 7 + z * z * 30; // on-screen petal length in CSS px
  return {
    x: rand(-0.1, 1.05) * width,
    y: rand(-0.1, 1.05) * height,
    z,
    near,
    scale: length / PETAL_SPAN,
    kind: Math.floor(Math.random() * 4),
    // Focus sits in the middle distance; the very far and very near go soft.
    blur: z < 0.16 || z > 0.86 ? 1 : 0,
    alpha: z < 0.4 ? 0.42 + z * 1.3 : z > 0.8 ? 0.78 : 0.94,
    rot: rand(0, TAU),
    spin: rand(-0.7, 0.7),
    flip: rand(0, TAU),
    flipSpeed: rand(0.5, 1.7) * (Math.random() < 0.5 ? -1 : 1),
    roll: rand(0, TAU),
    sway: rand(0, TAU),
    swayFreq: rand(0.45, 1.15),
    swayAmp: rand(10, 34) * (0.5 + z),
    pushX: 0,
    pushY: 0,
  };
}

export function createPetals(farCanvas: HTMLCanvasElement, nearCanvas: HTMLCanvasElement, spriteUrl: string): Petals {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fields: Field[] = [
    { canvas: farCanvas, ctx: farCanvas.getContext('2d')!, dpr: 1, maxDpr: 1 },
    { canvas: nearCanvas, ctx: nearCanvas.getContext('2d')!, dpr: 1, maxDpr: 2 },
  ];

  let sprites: HTMLCanvasElement[][] | undefined;
  let petals: Petal[] = [];
  let sparks: Spark[] = [];
  let width = 0;
  let height = 0;
  let frame = 0;
  let last = 0;
  let clock = rand(0, 100);
  let lastScroll = window.scrollY;
  let gustAt = -100;
  const pointer = { x: -1e4, y: -1e4, vx: 0, vy: 0, at: 0 };

  // On phones the far canvas is hidden (the column covers it), so every
  // petal goes on the near one and nothing is drawn where it can't be seen.
  const layered = () => farCanvas.clientWidth > 0;

  function populate() {
    const area = width * height;
    if (!layered()) {
      const total = still.matches ? 5 : Math.round(Math.min(12, Math.max(8, area / 40000)));
      petals = Array.from({ length: total }, () => makePetal(true, [0.1, 0.9], width, height));
      return;
    }
    const total = still.matches ? 9 : Math.round(Math.min(30, Math.max(12, area / 60000)));
    const nearCount = Math.round(total * 0.25);
    petals = Array.from({ length: total }, (_, i) => makePetal(i < nearCount, i < nearCount ? [0.5, 1] : [0, 0.5], width, height));
  }

  function resize() {
    const nextWidth = nearCanvas.clientWidth;
    const nextHeight = nearCanvas.clientHeight;
    if (!nextWidth || !nextHeight) return;
    const grew = Math.abs(nextWidth - width) > 80 || !petals.length;
    width = nextWidth;
    height = nextHeight;
    for (const field of layered() ? fields : [fields[1]]) {
      // Sharp on a phone, but never more than about two million pixels to
      // repaint per frame, however large the monitor.
      field.dpr = Math.min(window.devicePixelRatio || 1, field.maxDpr, Math.sqrt(2_200_000 / (width * height)));
      field.canvas.width = Math.round(width * field.dpr);
      field.canvas.height = Math.round(height * field.dpr);
    }
    if (grew) populate();
    if (still.matches) draw();
  }

  function stamp(
    field: Field,
    sprite: HTMLCanvasElement,
    x: number,
    y: number,
    rot: number,
    scaleX: number,
    scaleY: number,
    alpha: number,
  ) {
    const { ctx, dpr } = field;
    const cos = Math.cos(rot) * dpr;
    const sin = Math.sin(rot) * dpr;
    ctx.setTransform(cos * scaleX, sin * scaleX, -sin * scaleY, cos * scaleY, x * dpr, y * dpr);
    ctx.globalAlpha = alpha;
    ctx.drawImage(sprite, -SPRITE / 2, -SPRITE / 2);
  }

  function draw() {
    if (!sprites) return;
    for (const field of layered() ? fields : [fields[1]]) {
      field.ctx.setTransform(1, 0, 0, 1, 0, 0);
      field.ctx.clearRect(0, 0, field.canvas.width, field.canvas.height);
    }
    for (const p of petals) {
      // A tumbling petal shows its face, then its edge, then its back.
      const face = Math.cos(p.flip);
      const scaleY = p.scale * (Math.abs(face) < 0.1 ? 0.1 * Math.sign(face || 1) : face);
      const scaleX = p.scale * (0.8 + 0.2 * Math.cos(p.roll));
      const alpha = p.alpha * (0.72 + 0.28 * Math.abs(face));
      stamp(fields[p.near ? 1 : 0], sprites[p.kind][p.blur], p.x, p.y, p.rot, scaleX, scaleY, alpha);
    }
    for (const s of sparks) {
      const fade = Math.min(1, (s.ttl - s.age) / (s.ttl * 0.45));
      const grow = Math.min(1, s.age / 0.12);
      stamp(fields[1], sprites[s.kind][0], s.x, s.y, s.rot, s.scale * grow, s.scale * grow * Math.cos(s.flip), fade * 0.95);
    }
  }

  function step(dt: number) {
    clock += dt;
    // Layered sines make an uneven breeze: mostly drifting right, with lulls
    // and the occasional gust.
    const breeze = 16 + 24 * Math.sin(clock * 0.21) + 13 * Math.sin(clock * 0.67 + 1.3) + 7 * Math.sin(clock * 1.9 + 4);
    const sinceGust = clock - gustAt;
    const wind = breeze + (sinceGust < 6 ? 520 * Math.exp(-sinceGust * 1.5) : 0);

    const scroll = window.scrollY;
    const scrolled = scroll - lastScroll;
    lastScroll = scroll;

    const stirring = performance.now() - pointer.at < 120;
    const radius = 150;

    for (const p of petals) {
      const depth = 0.35 + p.z * 1.15;
      p.sway += p.swayFreq * dt;
      p.rot += p.spin * dt;
      p.flip += p.flipSpeed * dt;
      p.roll += p.flipSpeed * 0.61 * dt;

      if (stirring) {
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const distance = Math.hypot(dx, dy);
        if (distance < radius) {
          const pull = (1 - distance / radius) * (0.3 + p.z * 0.5) * dt * 7;
          p.pushX += pointer.vx * pull;
          p.pushY += pointer.vy * pull;
        }
      }
      const drag = Math.pow(0.12, dt);
      p.pushX *= drag;
      p.pushY *= drag;

      p.x += (wind * depth + Math.cos(p.sway) * p.swayAmp * p.swayFreq + p.pushX) * dt;
      // Petals fall faster edge-on and stall when they catch the air flat.
      p.y += ((24 + 46 * p.z) * (1.12 - 0.3 * Math.abs(Math.cos(p.flip))) + p.pushY) * dt;
      // Scrolling moves near petals more than far ones, like real parallax.
      p.y -= scrolled * (0.06 + 0.3 * p.z);

      const margin = p.scale * SPRITE * 0.5;
      if (p.y > height + margin) {
        p.y = -margin;
        p.x = rand(-0.25, 1) * width;
      } else if (p.y < -margin * 2) {
        p.y = height + margin;
      }
      if (p.x > width + margin) p.x = -margin;
      else if (p.x < -margin) p.x = width + margin;
    }

    if (sparks.length) {
      for (const s of sparks) {
        s.age += dt;
        s.vy += 210 * dt;
        const drag = Math.pow(s.glide, dt);
        s.vx = s.vx * drag + breeze * 0.4 * dt;
        s.vy *= drag;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rot += s.spin * dt;
        s.flip += s.flipSpeed * dt;
      }
      sparks = sparks.filter((s) => s.age < s.ttl);
    }
  }

  function tick(now: number) {
    // Book the next frame first, so one bad frame can never stop the loop.
    frame = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    step(dt);
    draw();
  }

  function start() {
    cancelAnimationFrame(frame);
    if (!sprites) return;
    if (still.matches) {
      sparks = [];
      populate();
      draw();
      return;
    }
    last = performance.now();
    lastScroll = window.scrollY;
    frame = requestAnimationFrame(tick);
  }

  new ResizeObserver(resize).observe(nearCanvas);
  // Coming back to the tab, or back to the page from another app, restarts
  // the loop in case the browser dropped it while the page was away.
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && start());
  window.addEventListener('pageshow', start);
  still.addEventListener('change', () => {
    populate();
    start();
  });

  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return;
      const now = performance.now();
      const dt = Math.max(8, now - pointer.at) / 1000;
      const clamp = (v: number) => Math.max(-900, Math.min(900, v));
      pointer.vx = clamp((event.clientX - pointer.x) / dt);
      pointer.vy = clamp((event.clientY - pointer.y) / dt);
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.at = now;
    },
    { passive: true },
  );

  const sheet = new Image();
  sheet.decoding = 'async';
  sheet.onload = () => {
    sprites = buildSprites(sheet);
    resize();
    start();
    farCanvas.classList.add('is-live');
    nearCanvas.classList.add('is-live');
  };
  sheet.src = spriteUrl;

  function spark(x: number, y: number, vx: number, vy: number, length: number, ttl: number, glide: number) {
    sparks.push({
      x,
      y,
      vx,
      vy,
      scale: length / PETAL_SPAN,
      kind: Math.floor(Math.random() * 4),
      rot: rand(0, TAU),
      spin: rand(-5, 5),
      flip: rand(0, TAU),
      flipSpeed: rand(-7, 7),
      age: 0,
      ttl,
      glide,
    });
    if (sparks.length > 90) sparks.splice(0, sparks.length - 90);
  }

  return {
    burst(x, y, count = 7, power = 1) {
      if (!sprites || still.matches) return;
      for (let i = 0; i < count; i++) {
        const angle = rand(-Math.PI * 0.95, -Math.PI * 0.05);
        const speed = rand(90, 250) * power;
        spark(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, rand(9, 19), rand(1, 1.7), 0.22);
      }
    },
    gust() {
      if (!sprites || still.matches) return;
      gustAt = clock;
      const count = Math.round(Math.min(26, 10 + width / 90));
      for (let i = 0; i < count; i++) {
        spark(rand(-0.3, 0) * width, rand(-0.05, 0.85) * height, rand(420, 900), rand(-60, 50), rand(9, 24), rand(2.6, 3.8), 0.62);
      }
    },
  };
}
