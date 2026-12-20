import type { ImageMetadata } from 'astro';
import { getImage } from 'astro:assets';

/**
 * Images are found by file name, so replacing one is a file drop followed by
 * a rebuild. Any of .webp / .png / .jpg / .avif works.
 *
 *   src/assets/art/portrait.*   hero photo (also blurred for the page backdrop)
 *   src/assets/art/petals.*     2×2 sheet of petals, transparent background
 *   src/assets/photos/<id>.*    optional photo for a link card
 *   src/assets/videos/<id>.mp4  optional silent loop for that card (plus .webm);
 *                               the photo is what shows until it plays
 */
type Mod = { default: ImageMetadata };
const art = import.meta.glob<Mod>('../assets/art/{portrait,petals}.{avif,webp,png,jpg,jpeg}', { eager: true });
const photos = import.meta.glob<Mod>('../assets/photos/*.{avif,webp,png,jpg,jpeg}', { eager: true });

function find(files: Record<string, Mod>, name: string) {
  const hit = Object.keys(files).find((path) => path.split('/').pop()!.replace(/\.\w+$/, '') === name);
  return hit ? files[hit].default : undefined;
}

export function required(name: 'portrait' | 'petals'): ImageMetadata {
  const image = find(art, name);
  if (!image) throw new Error(`Missing src/assets/art/${name}.(webp|png|jpg|avif)`);
  return image;
}

export const photo = (id: string) => find(photos, id);

const videos = import.meta.glob<string>('../assets/videos/*.{mp4,webm}', { eager: true, query: '?url', import: 'default' });

/** Sources for a card's video, smallest format first. */
export function video(id: string) {
  return ['webm', 'mp4']
    .map((type) => ({ type: `video/${type}`, src: videos[`../assets/videos/${id}.${type}`] }))
    .filter((source) => source.src);
}

/** AVIF + WebP srcsets, never upscaling past the original. */
export async function responsive(src: ImageMetadata, widths: number[], quality = 60) {
  const sizes = [...new Set(widths.map((w) => Math.min(w, src.width)))].sort((a, b) => a - b);
  const width = sizes[sizes.length - 1];
  const [avif, webp] = await Promise.all([
    getImage({ src, width, widths: sizes, format: 'avif', quality }),
    getImage({ src, width, widths: sizes, format: 'webp', quality: Math.min(quality + 14, 90) }),
  ]);
  return { avif: avif.srcSet.attribute, webp: webp.srcSet.attribute, src: webp.src, width: src.width, height: src.height };
}
