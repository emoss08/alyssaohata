import path from 'node:path';
import type { ImageMetadata } from 'astro';
import { getImage } from 'astro:assets';
import sharp from 'sharp';

/**
 * Images are found by file name, so replacing one is a file drop followed by
 * a rebuild. Any of .webp / .png / .jpg / .avif works.
 *
 *   src/assets/art/portrait.*   hero photo (also blurred for the page backdrop)
 *   src/assets/art/petals.*     2×2 sheet of petals, transparent background
 *   src/assets/photos/<id>.*    optional photo for a link card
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

/**
 * The page backdrop: the portrait shrunk and blurred once, here, at build
 * time. Blurring it in the browser with a CSS filter meant re-blurring a
 * full-screen layer on every frame, which is what made video stutter.
 */
export async function backdrop() {
  const key = Object.keys(art).find((file) => /\/portrait\.\w+$/.test(file))!;
  const file = path.join(process.cwd(), 'src/assets/art', key.split('/').pop()!);
  const image = await sharp(file)
    .resize(220)
    .blur(8)
    .modulate({ saturation: 1.35, brightness: 0.85 })
    .webp({ quality: 62 })
    .toBuffer();
  return `data:image/webp;base64,${image.toString('base64')}`;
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
