# Alyssa Ohata

Static Astro link-in-bio page.

## Editing

- **Text and links:** `src/data/profile.ts`. Links appear in the order listed.
- **Portrait:** replace `src/assets/art/portrait.webp` (any of webp/png/jpg/avif). It is also blurred to make the page backdrop.
- **Card photos:** drop a file named after the link id into `src/assets/photos/` (`tiktok.jpg`, `instagram.webp`, `discord.png`, `etsy.jpg`). A card without a photo shows a colour tile.
- **Card video:** set `video` on a link in `profile.ts` to the URL of a silent MP4. It loops inside that card while the card is on screen, and the card's photo shows until it plays. The TikTok clip lives in the `alyssa-ohata` R2 bucket, served at `media.alyssaohata.com`; R2 can send a video in byte ranges, which Safari requires and Cloudflare's static hosting cannot do. To replace it, strip the audio, compress, and upload: `cf r2 objects put <name>.mp4 --bucket-name alyssa-ohata --content-type video/mp4 --file <file>`.
- **Name:** the handwritten name is drawn from the script font at build time (`src/lib/signature.ts`), so changing `name` in `profile.ts` redraws it.
- **Petals:** `src/assets/art/petals.png` is a 2×2 sheet of petals on a transparent background.

Rebuild after any change; responsive AVIF/WebP sizes are generated at build time.

## Running

Use Node 24 and run `npm ci`.

- `npm run dev` for local development.
- `npm run preview:cloudflare` builds and serves the site with Wrangler at http://localhost:4321, the same way Cloudflare does. While it runs, `npm run build` in another terminal refreshes what it serves.
- `npm run deploy` builds and deploys to the `alyssaohata` Worker (`wrangler.jsonc`).

The site is fully static: Cloudflare serves `dist/` with no Worker code.
