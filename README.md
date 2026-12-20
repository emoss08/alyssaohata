# Alyssa Ohata

Static Astro link-in-bio page.

## Editing

- **Text and links:** `src/data/profile.ts`. Links appear in the order listed.
- **Portrait:** replace `src/assets/art/portrait.webp` (any of webp/png/jpg/avif). It is also blurred to make the page backdrop.
- **Card photos:** drop a file named after the link id into `src/assets/photos/` (`tiktok.jpg`, `instagram.webp`, `discord.png`, `etsy.jpg`). A card without a photo shows a colour tile.
- **Card video:** a silent `src/assets/videos/<id>.mp4` plays on a loop inside that card while it is on screen. It needs a photo of the same id, which shows until the video plays. Strip the audio and compress before adding one.
- **Name:** the handwritten name is drawn from the script font at build time (`src/lib/signature.ts`), so changing `name` in `profile.ts` redraws it.
- **Petals:** `src/assets/art/petals.png` is a 2×2 sheet of petals on a transparent background.

Rebuild after any change; responsive AVIF/WebP sizes are generated at build time.

## Running

Use Node 24 and run `npm ci`.

- `npm run dev` for local development.
- `npm run preview:cloudflare` builds and serves the site with Wrangler at http://localhost:4321, the same way Cloudflare does. While it runs, `npm run build` in another terminal refreshes what it serves.
- `npm run deploy` builds and deploys to the `alyssaohata` Worker (`wrangler.jsonc`).

The site is static. The one piece of server code, `worker/index.js`, runs only for video files: it answers byte-range requests, which Safari needs before it will play a video and which Cloudflare's static hosting does not do by itself.
