/* Parade HQ offline files.
   Keeps the app's own files (the page, the Firebase code, fonts, crest) on the phone so Parade HQ opens with weak or no signal.
   It never touches attendance data or sign-in: Firebase traffic goes straight to the network as usual, and Firestore keeps its
   own copy of the data on the phone (see Fire.init in app.html).
   build.js fills in the version and the list of files, and writes attendance/sw.js. */
'use strict';
const CACHE = 'parade-hq-__VERSION__';
const PRECACHE = [/*PRECACHE*/];
const SCOPE = self.registration.scope;                       // https://…/attendance/
const PAGE_WAIT_MS = 4000;                                   // weak signal: after this, open the copy on the phone
const SAME_ORIGIN_FILES = /\/(bb-crest\.png|firebase-config\.js|attendance\/manifest\.webmanifest|img\/app\/[\w.-]+)$/;
const CDN = /^https:\/\/(cdn\.jsdelivr\.net\/npm\/|fonts\.googleapis\.com\/|fonts\.gstatic\.com\/)/;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(PRECACHE.map(u => {
    const url = new URL(u, SCOPE).href;
    return fetch(new Request(url, { cache: 'reload', mode: url.startsWith(self.location.origin) ? 'same-origin' : 'cors' }))
      .then(r => { if (r.ok) return c.put(url, r); }).catch(() => {});   // one missing file must not stop the rest
  }))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('parade-hq-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate' && req.url.startsWith(SCOPE)) { e.respondWith(page(req)); return; }
  if ((url.origin === self.location.origin && SAME_ORIGIN_FILES.test(url.pathname)) || CDN.test(req.url)) { e.respondWith(file(e, req)); return; }
  // everything else (Firestore, sign-in, Google Drive, WhatsApp, photos) is left alone
});

/* The page: the newest copy from the internet, or the copy on the phone if there is no signal or it takes too long. */
function page(req) {
  const key = SCOPE;   // every address inside Parade HQ (#members, ?x=…) is the same page
  return new Promise((resolve, reject) => {
    let done = false;
    const useCopy = () => caches.match(key).then(r => { if (r && !done) { done = true; resolve(r); } return r; });
    const timer = setTimeout(useCopy, PAGE_WAIT_MS);
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)); }
      if (!done) { done = true; clearTimeout(timer); resolve(res); }
    }, err => {
      clearTimeout(timer);
      if (!done) useCopy().then(r => { if (!r && !done) { done = true; reject(err); } });
    });
  });
}

/* Code, fonts and pictures: the copy on the phone straight away, refreshed in the background for next time. */
function file(e, req) {
  const fresh = fetch(req).then(res => {
    if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  });
  e.waitUntil(fresh.then(() => {}, () => {}));
  return caches.match(req, { ignoreVary: true }).then(hit => hit || fresh);
}
