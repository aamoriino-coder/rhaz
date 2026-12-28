import * as store from './store.js';
import { showDialog } from './library-tools.js';

const norm = (s) => (s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const imageURL = (id) => 'https://covers.openlibrary.org/b/id/' + encodeURIComponent(id) + '-L.jpg?default=false';
const titleKey = (s) => norm(s).split(/\s+(?:pdf|ebook|epub|scanned|scan|z library|zlibrary)\b/)[0].trim();
const sameTitle = (a, b) => {
  const x = titleKey(a), y = titleKey(b);
  return !!x && (x === y || (Math.min(x.length, y.length) >= 8 && (x.startsWith(y + ' ') || y.startsWith(x + ' '))));
};
const sameAuthor = (a, names) => !norm(a) || names.some(n => {
  const x = norm(a), y = norm(n);
  return x === y || (x.length > 5 && y.length > 5 && (x.endsWith(' ' + y) || y.endsWith(' ' + x)));
});

async function search(meta) {
  const params = new URLSearchParams({ title: meta.title || '', author: meta.author || '', fields: 'title,author_name,cover_i', limit: '12' });
  const res = await fetch('https://openlibrary.org/search.json?' + params, { signal: AbortSignal.timeout(6500) });
  if (!res.ok) throw Error('Open Library is unavailable');
  const body = await res.json();
  return body.docs || [];
}

async function apply(app, meta, blob, source) {
  // Decode before saving so a failed download cannot replace a working cover.
  const image = await createImageBitmap(blob);
  image.close();
  await store.setCover(meta.id, blob, source);
  meta.look = { ...meta.look, coverMode: 'image' };
  meta.coverSource = source;
  meta.needsCoverLookup = false;
  meta.coverLookupV = 2;
  meta.coverPhotoV = 1;
  await app.syncCoverBinding(meta, blob);
  await app.updateMeta(meta, { retexture: true });
}

async function download(id) {
  const res = await fetch(imageURL(id), { signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw Error('Cover unavailable');
  return res.blob();
}

async function googleCover(meta) {
  const q = new URLSearchParams({ q: 'intitle:' + meta.title + (meta.author ? ' inauthor:' + meta.author : ''), maxResults: '12', printType: 'books' });
  const res = await fetch('https://www.googleapis.com/books/v1/volumes?' + q, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) return null;
  const items = (await res.json()).items || [];
  for (const { volumeInfo: v } of items) {
    if (!v || !sameTitle(meta.title, v.title) || !sameAuthor(meta.author, v.authors || [])) continue;
    const url = v.imageLinks?.extraLarge || v.imageLinks?.large || v.imageLinks?.thumbnail;
    if (!url) continue;
    try {
      const image = await fetch(url.replace(/^http:/, 'https:'), { signal: AbortSignal.timeout(12000) });
      if (image.ok) return await image.blob();
    } catch { /* try the next edition */ }
  }
  return null;
}

const coverLookups = new WeakMap();

/** Search only exact title/author matches. This runs after the shelf is usable and leaves the designed cloth cover in place. */
export function lookupMissingCovers(app) {
  if (coverLookups.has(app)) return coverLookups.get(app).then(() => lookupMissingCovers(app));
  const books = app.metas.filter((m) => m.title && m.look?.coverMode !== 'image' && !m.coverSource && m.coverLookupV !== 2);
  if (!books.length) return Promise.resolve();
  const job = (async () => {
    let at = 0;
    const worker = async () => {
      while (at < books.length) {
        const meta = books[at++];
        try {
          const docs = await search(meta).catch(() => []);
          const author = norm(meta.author);
          const matches = docs.filter((d) => d.cover_i && sameTitle(meta.title, d.title) && sameAuthor(meta.author, d.author_name || []));
          matches.sort((a, b) => Number(norm(b.title) === norm(meta.title)) - Number(norm(a.title) === norm(meta.title)));
          // Without an author, only use an unambiguous exact-title result.
          const match = author ? matches[0] : matches.length === 1 ? matches[0] : null;
          let found = false;
          if (match) {
            try { await apply(app, meta, await download(match.cover_i), 'Open Library'); found = true; }
            catch (err) { console.warn('Open Library cover', err); }
          }
          if (!found) {
            const blob = await googleCover(meta).catch(() => null);
            if (blob) { await apply(app, meta, blob, 'Google Books'); found = true; }
          }
          if (!found) {
            meta.coverLookupV = 2;
            await store.putBooks([meta]);
          }
        } catch (err) {
          console.warn('Cover lookup', meta.title, err);
        }
      }
    };
    await Promise.all([worker(), worker()]);
  })().finally(() => coverLookups.delete(app));
  coverLookups.set(app, job);
  return job;
}

export async function findCover(app, meta) {
  const content = document.createElement('div');
  const message = document.createElement('p');
  message.textContent = 'Searching Open Library for this title and author…';
  content.append(message);
  let selected = null;
  const grid = document.createElement('div');
  grid.style.cssText = 'display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;max-height:45vh;overflow:auto';
  content.append(grid);
  const result = showDialog('Find original cover', content, [
    { label: 'Cancel', value: false },
    { label: 'Use selected cover', value: true },
  ]);
  try {
    const docs = await search(meta).catch(() => []);
    message.textContent = docs.length ? 'Select the matching edition. Covers may vary by edition.' : 'No covers found. Try choosing an image from your PC.';
    for (const doc of docs) {
      const button = document.createElement('button');
      button.type = 'button';
      button.style.cssText = 'display:flex;flex-direction:column;gap:5px;align-items:center;min-width:0;overflow-wrap:anywhere';
      const img = document.createElement('img');
      img.src = imageURL(doc.cover_i);
      img.alt = '';
      img.style.cssText = 'width:100%;height:125px;object-fit:contain';
      const label = document.createElement('small');
      label.textContent = [doc.title, (doc.author_name || []).join(', '), doc.first_publish_year].filter(Boolean).join(' · ');
      button.append(img, label);
      button.addEventListener('click', () => {
        selected = doc.cover_i;
        for (const b of grid.children) b.style.outline = '';
        button.style.outline = '2px solid #d6a957';
      });
      grid.append(button);
    }
  } catch (err) { message.textContent = err.message + '. You can choose an image from your PC.'; }
  if (!(await result)) return;
  if (!selected) return app.ui.toast('No cover selected');
  try {
    await apply(app, meta, await download(selected), 'Open Library');
    app.ui.toast('Original cover updated');
  } catch (err) { app.ui.toast('Could not update cover: ' + err.message, 6000); }
}

export async function chooseCoverFile(app, meta, file) {
  if (!file) return;
  try {
    const image = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', .92));
    if (!blob) throw Error('Image could not be converted');
    await apply(app, meta, blob, 'Local image');
    app.ui.toast('Cover updated');
  } catch (err) { app.ui.toast('Could not use image: ' + err.message, 6000); }
}

export async function restoreCover(app, meta) {
  try {
    if (!(await store.restoreFileCover(meta.id))) return app.ui.toast('No alternate cover to restore');
    meta.coverSource = null;
    meta.needsCoverLookup = true;
    meta.look = { ...meta.look, coverMode: 'image' };
    const blob = await store.getCover(meta.id);
    if (blob) await app.syncCoverBinding(meta, blob);
    await app.updateMeta(meta, { retexture: true });
    app.ui.toast('File cover restored');
  } catch (err) { app.ui.toast('Could not restore cover: ' + err.message, 6000); }
}

let batchRunning = false;
export async function findMissingCovers(app) {
  if (batchRunning) return app.ui.toast('Cover search is already running');
  const books = app.metas.filter(m => m.needsCoverLookup && !m.coverSource && m.title);
  if (!books.length) return app.ui.toast('No missing covers marked. Use a book’s Details to choose a cover.');
  const ok = await showDialog('Find missing original covers',
    'Search Open Library for ' + books.length + ' book titles and authors? Only close title and author matches will be applied. Editions may differ.',
    [{ label: 'Cancel', value: false }, { label: 'Search', value: true }]);
  if (!ok) return;
  batchRunning = true;
  let found = 0;
  try {
    for (let i = 0; i < books.length; i++) {
      const meta = books[i];
      app.ui.toast('Finding covers ' + (i + 1) + ' / ' + books.length, 4000);
      try {
        const docs = await search(meta).catch(() => []);
        const title = norm(meta.title);
        const author = norm(meta.author);
        const match = docs.find(d => norm(d.title) === title && author &&
          (d.author_name || []).some(a => norm(a) === author));
        if (match && !meta.coverSource) {
          await apply(app, meta, await download(match.cover_i), 'Open Library');
          found++;
        }
      } catch (err) { console.warn('Cover search', meta.title, err); }
      if (i + 1 < books.length) await new Promise(r => setTimeout(r, 1200));
    }
  } finally {
    batchRunning = false;
    app.ui.toast(found + ' of ' + books.length + ' covers updated. Choose others in book Details.', 7000);
  }
}
