/**
 * The site is static: Cloudflare serves everything in dist/ on its own.
 * This Worker runs only for video files (see run_worker_first in
 * wrangler.jsonc) and does one job: answer byte-range requests.
 *
 * Cloudflare's static asset host always returns the whole file, and Safari
 * will not play a video unless the server can return just the bytes it asks
 * for. So for a request with a Range header, this fetches the file and
 * replies with that slice and a 206.
 */
export default {
  async fetch(request, env) {
    // Ask for the whole file; the slicing happens here.
    const headers = new Headers(request.headers);
    headers.delete('Range');
    headers.delete('If-Range');
    const asset = await env.ASSETS.fetch(new Request(request.url, { method: request.method, headers }));

    const range = request.headers.get('Range');
    const ifRange = request.headers.get('If-Range');
    const stale = ifRange !== null && ifRange !== asset.headers.get('ETag');
    const reply = new Headers(asset.headers);
    reply.set('Accept-Ranges', 'bytes');

    if (request.method !== 'GET' || asset.status !== 200 || !range || stale) {
      return new Response(asset.body, { status: asset.status, headers: reply });
    }

    const bytes = await asset.arrayBuffer();
    const size = bytes.byteLength;
    const slice = parseRange(range, size);
    if (!slice) {
      reply.set('Content-Range', `bytes */${size}`);
      reply.delete('Content-Length');
      return new Response(null, { status: 416, headers: reply });
    }

    const [start, end] = slice;
    reply.set('Content-Range', `bytes ${start}-${end}/${size}`);
    reply.set('Content-Length', String(end - start + 1));
    return new Response(bytes.slice(start, end + 1), { status: 206, headers: reply });
  },
};

/** "bytes=0-99", "bytes=100-" or "bytes=-500" → [start, end], or null if it can't be satisfied. */
function parseRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || (match[1] === '' && match[2] === '')) return null;
  const [, from, to] = match;
  if (from === '') {
    const last = Number(to);
    return last > 0 ? [Math.max(0, size - last), size - 1] : null;
  }
  const start = Number(from);
  const end = to === '' ? size - 1 : Math.min(Number(to), size - 1);
  return start <= end && start < size ? [start, end] : null;
}
