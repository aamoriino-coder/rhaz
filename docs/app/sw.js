const ROOT = new URL('./', self.location.href).href;
const PREFIX = 'rhaz-app-' + ROOT + '-';
const CACHE = PREFIX + '20261227-2';
const CORE = ["./assets/sound/rain.ogg","./sample/quiet-page.txt","./assets/bindings/cloth.webp","./assets/bindings/leather.webp","./assets/book/edges.webp","./assets/light/candle-front.webp","./assets/light/candle-table.webp","./assets/light/desk-front.webp","./assets/light/oil-front.webp","./assets/light/oil-table.webp","./assets/light/rain.webp","./assets/light/sun.webp","./assets/oak.webp","./assets/paper/wove.webp","./assets/ui/bindings.webp","./assets/ui/boards.webp","./assets/ui/faces.webp","./assets/ui/lights.webp","./assets/ui/papers.webp","./assets/ui/skins.webp","./assets/ui/tray.webp","./css/app.css","./css/platform.css","./fonts/folio-caps.woff2","./fonts/folio-display-italic.woff2","./fonts/folio-display.woff2","./fonts/folio-serif-italic.woff2","./fonts/folio-serif.woff2","./fonts/LICENSE-FolioDisplay.txt","./fonts/LICENSE-FolioSerif.txt","./icons/icon-180.png","./icons/icon-192.png","./icons/icon-512.png","./icons/rhaz-logo.png","./icons/rhaz-logo.svg","./index.html","./js/airleaf.js","./js/ambience.js","./js/anim.js","./js/arrange.js","./js/art-slides.js","./js/art-slideshow.js","./js/backup.js","./js/beams.js","./js/bend.js","./js/binding.js","./js/block.js","./js/book3d.js","./js/booklight.js","./js/bookmats.js","./js/cover-catalog.js","./js/cover.js","./js/gestures.js","./js/icons.js","./js/ink.js","./js/jump.js","./js/lampshow.js","./js/leaf.js","./js/leaves.js","./js/library-tools.js","./js/library.js","./js/lightfield.js","./js/lighting.js","./js/lights.js","./js/loupe.js","./js/main.js","./js/markers.js","./js/openbook.js","./js/pages.js","./js/pagestore.js","./js/palette.js","./js/paper.js","./js/papermaps.js","./js/pdfdoc.js","./js/press.js","./js/reader-common.js","./js/reader-fit.js","./js/reader-view.js","./js/reader.js","./js/reading-room.js","./js/room.js","./js/roomlight.js","./js/shelf.js","./js/shelfdeco.js","./js/stage.js","./js/stamping.js","./js/store.js","./js/text.js","./js/textbook.js","./js/textmarks.js","./js/textstore.js","./js/textures.js","./js/thumbs.js","./js/titles.js","./js/turning.js","./js/type/columns.js","./js/type/compose.js","./js/type/epub.js","./js/type/faces.js","./js/type/gather.js","./js/type/grounds.js","./js/type/hyphen.js","./js/type/letters.js","./js/type/letterset.js","./js/type/lines.js","./js/type/load.js","./js/type/markup.js","./js/type/md.js","./js/type/ornaments.js","./js/type/pdf.js","./js/type/rtl.js","./js/type/styles.js","./js/type/txt.js","./js/type/worker.js","./js/ui-book.js","./js/ui-common.js","./js/ui-ink.js","./js/ui-panel.js","./js/ui-pictures.js","./js/ui-room.js","./js/ui-shelf.js","./js/ui-type.js","./js/ui.js","./js/wallpapers.js","./js/words.js","./js/years.js","./js/zip.js","./manifest.webmanifest","./vendor/pdfjs/pdf.min.mjs","./vendor/pdfjs/pdf.worker.min.mjs","./vendor/three/three.module.min.js"];
async function install() {
  const cache = await caches.open(CACHE);
  for (let i = 0; i < CORE.length; i += 16) await cache.addAll(CORE.slice(i, i + 16));
  await self.skipWaiting();
}
async function activate() {
  for (const key of await caches.keys()) if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
  await self.clients.claim();
}
async function serve(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req, {ignoreSearch:true});
  if (hit) return hit;
  try {
    const response = await fetch(req);
    if (response.ok) await cache.put(req, response.clone());
    return response;
  } catch {
    if (req.mode === 'navigate') return (await cache.match('./index.html')) || Response.error();
    return Response.error();
  }
}
self.addEventListener('install', e => e.waitUntil(install()));
self.addEventListener('activate', e => e.waitUntil(activate()));
self.addEventListener('fetch', e => {
  if (e.request.method === 'GET' && e.request.url.startsWith(ROOT)) e.respondWith(serve(e.request));
});
