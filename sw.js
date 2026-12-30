// ให้แอปเปิดได้ตอนไม่มีเน็ต
// ไฟล์ของแอป: ลองโหลดจากเน็ตก่อน (ได้ของใหม่เสมอ) ถ้าไม่มีเน็ตค่อยใช้ของที่เก็บไว้
// ฟอนต์: ใช้ของที่เก็บไว้ก่อน เพราะไม่ค่อยเปลี่ยน
// ไม่เก็บอะไรที่คุยกับ GitHub API (ข้อมูลและ token)
const CACHE = 'billtracker-v20';
const CORE = [
  './', 'index.html', 'manifest.webmanifest', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/brands/ktc.svg', 'icons/brands/aeon.svg', 'icons/brands/uob.svg',
  'v2/css/tokens.css', 'v2/css/base.css', 'v2/css/components.css', 'v2/css/calendar.css',
  'v2/js/app.js', 'v2/js/store.js', 'v2/js/sync.js', 'v2/js/push.js',
  'v2/js/logic/money.js', 'v2/js/logic/totals.js', 'v2/js/logic/dates.js', 'v2/js/logic/priority.js', 'v2/js/logic/month.js',
  'v2/js/logic/pay.js', 'v2/js/logic/items.js', 'v2/js/logic/backup.js', 'v2/js/logic/installment.js', 'v2/js/logic/card.js', 'v2/js/logic/setupcode.js', 'v2/js/logic/logo.js', 'v2/js/logic/amount-input.js', 'v2/js/logic/calendar.js', 'v2/js/logic/payoff.js', 'v2/js/logic/summary.js',
  'v2/js/ui/dom.js', 'v2/js/ui/toast.js', 'v2/js/ui/sheet.js', 'v2/js/ui/swipe.js', 'v2/js/ui/morph.js', 'v2/js/ui/icons.js', 'v2/js/ui/haptics.js', 'v2/js/ui/slide.js', 'v2/js/ui/logo.js', 'v2/js/ui/image.js', 'v2/js/ui/paper.js', 'v2/js/ui/summary-image.js',
  'v2/js/screens/common.js', 'v2/js/screens/home.js', 'v2/js/screens/calendar.js', 'v2/js/screens/group.js', 'v2/js/screens/history.js',
  'v2/js/screens/finance.js', 'v2/js/screens/settings.js', 'v2/js/screens/forms.js', 'v2/js/screens/more-forms.js', 'v2/js/screens/summary.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(CORE.map((u) => c.add(u).catch(() => null)))));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'api.github.com') return;
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res;
    })));
    return;
  }
  if (url.origin !== self.location.origin) return;
  // ถามเซิร์ฟเวอร์ทุกครั้งว่าไฟล์เปลี่ยนไหม ไม่งั้นหลังอัปเดตจะได้ไฟล์เก่าปนใหม่ได้ถึง 10 นาที
  e.respondWith((req.mode === 'navigate' ? fetch(req) : fetch(req, { cache: 'no-cache' })).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});

// แจ้งเตือนจาก GitHub Actions (repo ข้อมูล) ข้อความเป็น JSON { title, body, url, tag }
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'BillTracker', {
    body: d.body || '',
    icon: 'icons/icon-192.png',
    badge: 'icons/icon-192.png',
    // แท็กซ้ำจะทับของเดิมแบบเงียบ ต้องบอกให้เด้งและมีเสียงทุกครั้ง
    tag: d.tag || undefined,
    renotify: !!d.tag,
    silent: false,
    data: { url: d.url || '' },
  }));
});

// แตะแจ้งเตือน: ถ้าแอปเปิดอยู่ให้สลับไปหน้านั้น ไม่งั้นเปิดแอปที่หน้านั้น
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  let hash = '';
  try { hash = new URL((e.notification.data && e.notification.data.url) || '', self.registration.scope).hash; } catch { hash = ''; }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const c = list.find((w) => w.url.startsWith(self.registration.scope) && !w.url.includes('/v1/'));
    if (c) { c.postMessage({ type: 'open', hash }); return c.focus(); }
    return self.clients.openWindow(self.registration.scope + hash);
  }));
});
