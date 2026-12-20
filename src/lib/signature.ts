import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import opentype from 'opentype.js';

/**
 * Turns the name into drawable handwriting at build time.
 *
 * Each letter of the script font becomes SVG outlines. Every outline is
 * re-cut to begin at its leftmost point, so tracing it runs left to right
 * along the pen stroke and then back along its other edge. The page reveals
 * the letter by animating a wide stroke along that outline inside a mask,
 * which reads as ink flowing from a pen.
 */

type Command =
  | { type: 'M' | 'L'; x: number; y: number }
  | { type: 'Q'; x1: number; y1: number; x: number; y: number }
  | { type: 'C'; x1: number; y1: number; x2: number; y2: number; x: number; y: number }
  | { type: 'Z' };
type Point = [number, number];

export interface Stroke {
  d: string;
  /** When this outline starts drawing, and how long it takes (ms). */
  start: number;
  duration: number;
  /** Set on the outline the pen tip follows: the share of it that runs forward. */
  forward?: number;
}

export interface Letter {
  d: string;
  strokes: Stroke[];
  /** When the letter is fully inked (ms). */
  end: number;
}

const EM = 100;
const MARGIN = 16;
const round = (n: number) => Math.round(n * 100) / 100;

function contoursOf(commands: Command[]) {
  const contours: Command[][] = [];
  for (const command of commands) {
    if (command.type === 'M') contours.push([]);
    if (command.type !== 'Z') contours[contours.length - 1]?.push(command);
  }
  return contours.filter((contour) => contour.length > 2);
}

/** Re-cut a closed outline so it starts at its leftmost point. */
function fromLeft(contour: Command[]): Command[] {
  const ends = contour as Exclude<Command, { type: 'Z' }>[];
  let start = 0;
  ends.forEach((command, i) => {
    if (command.x < ends[start].x) start = i;
  });
  if (start === 0) return contour;
  const first = ends[0];
  const last = ends[ends.length - 1];
  const closing: Command[] = last.x === first.x && last.y === first.y ? [] : [{ type: 'L', x: first.x, y: first.y }];
  return [{ type: 'M', x: ends[start].x, y: ends[start].y }, ...ends.slice(start + 1), ...closing, ...ends.slice(1, start + 1)];
}

function flatten(contour: Command[]): Point[] {
  const points: Point[] = [];
  let [px, py] = [0, 0];
  for (const c of contour) {
    if (c.type === 'Z') continue;
    if (c.type === 'Q' || c.type === 'C') {
      for (let step = 1; step <= 12; step++) {
        const t = step / 12;
        const u = 1 - t;
        if (c.type === 'Q') {
          points.push([u * u * px + 2 * u * t * c.x1 + t * t * c.x, u * u * py + 2 * u * t * c.y1 + t * t * c.y]);
        } else {
          points.push([
            u ** 3 * px + 3 * u * u * t * c.x1 + 3 * u * t * t * c.x2 + t ** 3 * c.x,
            u ** 3 * py + 3 * u * u * t * c.y1 + 3 * u * t * t * c.y2 + t ** 3 * c.y,
          ]);
        }
      }
    } else {
      points.push([c.x, c.y]);
    }
    [px, py] = [c.x, c.y];
  }
  points.push(points[0]);
  return points;
}

/** Outline length, and how far along it the rightmost point sits (0–1). */
function measure(points: Point[]) {
  let length = 0;
  let rightmost = points[0][0];
  let atRightmost = 0;
  for (let i = 1; i < points.length; i++) {
    length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    if (points[i][0] > rightmost) {
      rightmost = points[i][0];
      atRightmost = length;
    }
  }
  return { length, forward: Math.min(0.8, Math.max(0.25, atRightmost / length)) };
}

function toPath(contour: Command[]) {
  return (
    contour
      .map((c) => {
        if (c.type === 'Z') return '';
        if (c.type === 'Q') return `Q${round(c.x1)} ${round(c.y1)} ${round(c.x)} ${round(c.y)}`;
        if (c.type === 'C') return `C${round(c.x1)} ${round(c.y1)} ${round(c.x2)} ${round(c.y2)} ${round(c.x)} ${round(c.y)}`;
        return `${c.type}${round(c.x)} ${round(c.y)}`;
      })
      .join('') + 'Z'
  );
}

export function signature(text: string, { delay = 550, duration = 2700, wordPause = 170 } = {}) {
  const file = createRequire(`${process.cwd()}/`).resolve(
    '@fontsource/mrs-saint-delafield/files/mrs-saint-delafield-latin-400-normal.woff',
  );
  const bytes = readFileSync(file);
  const font = opentype.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));

  const drawn = font.getPaths(text, 0, 0, EM).map((path) => {
    const contours = contoursOf(path.commands as Command[]).map((contour) => {
      const cut = fromLeft(contour);
      const points = flatten(cut);
      return { d: toPath(cut), points, ...measure(points) };
    });
    // The pen follows the longest outline; the rest are the loops inside it.
    const main = contours.reduce((a, b) => (b.length > a.length ? b : a), contours[0]);
    return { contours, main };
  });

  // The pen moves at one speed, so each letter's share of the time is the
  // distance the pen travels forward along it.
  const travel = drawn.reduce((sum, { main }) => sum + (main ? main.length * main.forward : 0), 0);
  let clock = delay;
  const letters: Letter[] = [];
  const all: Point[] = [];

  for (const { contours, main } of drawn) {
    if (!main) {
      clock += wordPause; // a space: the pen lifts
      continue;
    }
    const writing = (duration * main.length * main.forward) / travel;
    const strokes = contours.map((contour): Stroke => {
      if (contour === main) return { d: contour.d, start: Math.round(clock), duration: Math.round(writing / main.forward), forward: round(main.forward) };
      return { d: contour.d, start: Math.round(clock + writing * 0.25), duration: Math.round(writing * 1.2) };
    });
    letters.push({
      d: contours.map((contour) => contour.d).join(''),
      strokes,
      end: Math.max(...strokes.map((stroke) => stroke.start + stroke.duration)),
    });
    contours.forEach((contour) => all.push(...contour.points));
    clock += writing;
  }

  const xs = all.map(([x]) => x);
  const ys = all.map(([, y]) => y);
  const box = {
    x: round(Math.min(...xs) - MARGIN),
    y: round(Math.min(...ys) - MARGIN),
    width: round(Math.max(...xs) - Math.min(...xs) + MARGIN * 2),
    height: round(Math.max(...ys) - Math.min(...ys) + MARGIN * 2),
  };

  return { letters, box, viewBox: `${box.x} ${box.y} ${box.width} ${box.height}`, done: Math.round(clock) };
}
