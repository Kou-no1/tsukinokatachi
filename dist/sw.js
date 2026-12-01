// Updated by tools/precache.mjs after changes to the static files.
/* catalog:start */
const release = "c272c530eebe476d962a";
const files = {
  "app.js": "857e36f147a2c43f5b5c7ab0eeb7a822f91a32f1a9e1bb47a67f50106bd38b07",
  "assets/how-to.mp4": "435e3553bee78e46a11c409842639e27ed3fe7b207d081f6bd868a8fadc68f50",
  "assets/moon.webp": "32855a01b1d30270aa8d2aa93f4f4f96b24b4fddbd4637ad6c2ffbb2d2d912cf",
  "assets/orbit.svg": "ee2cb8f1d1ebd250150550e00de19a7f2bfd350c12ba162a8d92b506d1b714f8",
  "index.html": "d0b4e205030e11ccac4896bd5dc493cc846d7f2d1dbec5741bfeb0fdaf204c16",
  "model.js": "5d56ab0ab1ba0a0e72a68ffbc8f9d79f48494cc8bf9cbd94dd26a606633ebaab",
  "offline.js": "df39d7e2c7a9db3ecdcf09cd780f3acb026a4c9f2be8e921945ffc7ffc5d8e54",
  "phase-disk.js": "5e0a9dbc7490eee3016562a8bd39c99b038727b52ba9cb30fb26276b06c22091",
  "styles.css": "a2c08e9cb502b2c476ea32f868dc20571f19d29649b1824a916724e24650c7ee",
  "tonight.js": "5c6c5e6a88624ffe944366fc0b2b623c9cd74c1767c5ac8a2d5a896cd5ede5bb",
  "vendor/astronomy-2.1.19.min.js": "f41139a87941ea017ab902b954c9389fa27ea72083d7fab4971756d7769d14e6",
  "venus-geometry.js": "b7b43c4398c6b39f2a6524788e53d446266af8e7b331ba8843c29bf4fa29b066",
  "venus-orbit.js": "1efa2334f6895e7859ab92b0374e14f5373ea2bb965815a878ac739fa9e8e3a7",
  "venus.css": "14798b171f9a417178228c517c996b162b46cfa9464ab7e61830577a6e836077",
  "venus.html": "078328627aa470c3010a921b9e3f32f42a7c19f65d287776e83dc6ad34140e90",
  "venus.js": "93e045a34ee1be167f712bf993207a317becabcba1259109bc0de953fe9a88da",
  "video-range.js": "cd854bbd1e33a271cc5949e3eca2722b6fe649ce300da0be0cd17df5feabd951"
};
/* catalog:end */

importScripts('./video-range.js');
const scope = self.registration.scope;
const prefix = 'moon-shape-simulator|' + scope + '|';
const cacheName = prefix + release;
const assets = new Map(Object.entries(files).map(([name, digest]) =>
  [new URL(name, scope).href, digest]));
const entries = Object.keys(files).filter(name => name.endsWith('.html'));

async function fetchVerified(url) {
  const response = await fetch(url, {cache: 'no-store'});
  if (!response.ok || response.redirected) throw new Error('Asset unavailable: ' + url);
  const copy = response.clone();
  const isText = /\.(?:js|html|css|svg|txt|json|webmanifest)$/i.test(url);
  const bytes = isText
    ? new TextEncoder().encode((await copy.text()).replace(/\r\n/g, '\n'))
    : await copy.arrayBuffer();
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const digest = Array.from(hash, byte => byte.toString(16).padStart(2, '0')).join('');
  if (digest !== assets.get(url)) throw new Error('Unexpected asset version: ' + url);
  return response;
}

// A new version has its own cache. Its worker only activates once old tabs close.
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    try {
      if (!assets.size) throw new Error('Offline catalog missing');
      for (const url of assets.keys()) await cache.put(url, await fetchVerified(url));
    } catch (error) {
      await caches.delete(cacheName);
      throw error;
    }
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter(key => key.startsWith(prefix) && key !== cacheName);
    await Promise.all(old.map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data?.type !== 'moon-offline-check' || !event.ports[0]) return;
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(cacheName);
      const stored = new Set((await cache.keys()).map(request => request.url));
      for (const url of assets.keys()) {
        if (!stored.has(url)) await cache.put(url, await fetchVerified(url));
      }
      event.ports[0].postMessage({ready: entries.length > 0, entries});
    } catch {
      event.ports[0].postMessage({ready: false});
    }
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const video = new URL(request.url).pathname.endsWith('.mp4');
  if (request.method !== 'GET' && !(video && request.method === 'HEAD')) return;
  const url = new URL(event.request.url);
  url.search = '';
  if (event.request.mode === 'navigate' && url.href === scope) url.pathname += 'index.html';
  if (!assets.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    try {
      let saved = await cache.match(url);
      if (!saved) {
        saved = await fetchVerified(url.href);
        await cache.put(url, saved.clone());
      }
      if (!video) return saved;
      const blob = await saved.blob();
      const etag = '"' + assets.get(url.href) + '"';
      const validator = request.headers.get('If-Range');
      const range = request.method === 'GET' && (!validator || validator === etag)
        ? request.headers.get('Range') : null;
      const part = videoRange(blob.size, range);
      part.headers.ETag = etag;
      const body = request.method === 'HEAD' || part.status === 416 ? null : blob.slice(part.start, part.end);
      return new Response(body, {status: part.status, headers: part.headers});
    } catch {
      return new Response('教材の保存が完了していません。', {status: 503});
    }
  })());
});
