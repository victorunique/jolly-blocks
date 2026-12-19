/// <reference lib="webworker" />
import type { SwInboundMessage, SwProbeReply } from './protocol.ts';

declare const __APP_BUILD_ID__: string;
declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: ReadonlyArray<{ readonly url: string; readonly revision: string | null }>;
};

const CACHE_PREFIX = 'jolly-blocks-shell-';
const CACHE_NAME = `${CACHE_PREFIX}${__APP_BUILD_ID__}`;
const COMPLETE_MARKER = '/__jolly_precache_complete__';

const manifestUrls = Array.from(
  new Set(
    self.__WB_MANIFEST.map((entry) =>
      entry.url.startsWith('/') ? entry.url : `/${entry.url}`,
    ),
  ),
);

function expectedContentMatches(url: string, contentType: string): boolean {
  const lower = contentType.toLowerCase();
  if (url.endsWith('.js') || url.endsWith('.mjs')) return !lower.includes('text/html');
  if (url.endsWith('.css')) return lower.includes('text/css');
  if (url.endsWith('.wav') || url.endsWith('.mp3') || url.endsWith('.ogg')) return !lower.includes('text/html');
  if (url.endsWith('.png') || url.endsWith('.svg')) return lower.includes('image/');
  return true;
}

async function toNonRedirectedResponse(res: Response): Promise<Response> {
  if (!res.redirected) return res;
  const body = await res.arrayBuffer();
  return new Response(body, {
    status: res.status,
    statusText: res.statusText,
    headers: new Headers(res.headers),
  });
}

async function fetchAndCacheEntry(cache: Cache, url: string): Promise<void> {
  const fetchTarget = url === '/index.html' ? '/' : url;
  const res = await fetch(new Request(fetchTarget, { cache: 'reload' }));
  if (!res.ok) throw new Error(`Precache HTTP ${String(res.status)} for ${url}`);
  const ctype = res.headers.get('content-type') ?? '';
  if (!expectedContentMatches(url, ctype)) {
    throw new Error(`Unexpected MIME ${ctype} for ${url}`);
  }
  const clean = await toNonRedirectedResponse(res);
  await cache.put(url, clean);
}

async function precacheAll(): Promise<void> {
  const cache = await caches.open(CACHE_NAME);
  try {
    for (const url of manifestUrls) {
      await fetchAndCacheEntry(cache, url);
    }
    await cache.put(COMPLETE_MARKER, new Response(__APP_BUILD_ID__));
  } catch (err) {
    await caches.delete(CACHE_NAME);
    throw err;
  }
}

async function cleanupOldCaches(): Promise<void> {
  const keys = await caches.keys();
  const mine = keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME);
  for (let i = 1; i < mine.length; i++) {
    const oldKey = mine[i];
    if (oldKey) await caches.delete(oldKey);
  }
}

async function handleProbe(buildId: string): Promise<SwProbeReply> {
  if (buildId !== __APP_BUILD_ID__) {
    return { type: 'PROBE_RESULT', buildId: __APP_BUILD_ID__, ready: false, missing: ['build-mismatch'] };
  }
  const cache = await caches.open(CACHE_NAME);
  const marker = await cache.match(COMPLETE_MARKER);
  if (!marker) {
    return { type: 'PROBE_RESULT', buildId: __APP_BUILD_ID__, ready: false, missing: [COMPLETE_MARKER] };
  }
  const missing: string[] = [];
  for (const url of manifestUrls) {
    const hit = await cache.match(url);
    if (!hit) missing.push(url);
  }
  return { type: 'PROBE_RESULT', buildId: __APP_BUILD_ID__, ready: missing.length === 0, missing };
}

async function respondToGet(req: Request, pathname: string): Promise<Response> {
  const cache = await caches.open(CACHE_NAME);
  if (req.mode === 'navigate' && (pathname === '/' || pathname === '/index.html')) {
    const cachedIndex = await cache.match('/index.html');
    if (cachedIndex) return toNonRedirectedResponse(cachedIndex);
  }
  const exact = await cache.match(pathname);
  if (exact) return toNonRedirectedResponse(exact);
  return fetch(req);
}

self.addEventListener('install', (event: ExtendableEvent) => {
  event.waitUntil(precacheAll());
});

self.addEventListener('activate', (event: ExtendableEvent) => {
  event.waitUntil(
    (async () => {
      await cleanupOldCaches();
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event: ExtendableMessageEvent) => {
  const data = event.data as SwInboundMessage | undefined;
  if (!data) return;
  if (data.type === 'PROBE' && event.ports[0]) {
    const port = event.ports[0];
    event.waitUntil(handleProbe(data.buildId).then((reply) => { port.postMessage(reply); }));
  } else if (data.type === 'ACTIVATE' && data.buildId === __APP_BUILD_ID__) {
    event.waitUntil(self.skipWaiting());
  }
});

self.addEventListener('fetch', (event: FetchEvent) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(respondToGet(req, url.pathname));
});
