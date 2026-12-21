/* Global Islamic Care — service worker
 * শুধু একটা কাজ: নেট না থাকলে অফলাইন পাতা দেখানো।
 * লগইন, Supabase, বিজ্ঞাপন, অ্যানালিটিক্স বা অন্য কোনো সাইটের রিকোয়েস্ট এখানে ছোঁয়া হয় না,
 * আর সাইটের কোনো পাতা বা ডেটা জমা রাখা হয় না, তাই পুরনো লেখা আটকে থাকার ভয় নেই।
 * অফলাইন পাতা বা আইকন বদলালে নিচের VERSION বাড়ান।
 */
const VERSION = 'gic-offline-v1';
const OFFLINE_URL = '/offline';
const PRECACHE = [
  OFFLINE_URL,
  '/icons/icon-192.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION)
      .then((cache) => cache.addAll(PRECACHE.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('gic-') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   // Supabase, Google, বিজ্ঞাপন: কখনো না
  if (url.pathname.startsWith('/api/')) return;

  // পাতা খোলা: সবসময় আগে নেট থেকে, নেট না থাকলে অফলাইন পাতা
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(() => caches.match(OFFLINE_URL).then((r) => r || Response.error()))
    );
    return;
  }

  // অফলাইন পাতার নিজের আইকন
  if (PRECACHE.includes(url.pathname)) {
    event.respondWith(
      fetch(req).catch(() => caches.match(url.pathname).then((r) => r || Response.error()))
    );
  }
});
