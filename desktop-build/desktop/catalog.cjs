const { URL } = require('node:url');

// The desktop process fetches catalog data because Open Library's search endpoint
// does not expose its responses to browser JavaScript. Queries run only on request.
async function catalogRequest(url, res) {
  try {
    if (url.pathname === '/catalog/covers') {
      const title = (url.searchParams.get('title') || '').slice(0, 300);
      const author = (url.searchParams.get('author') || '').slice(0, 200);
      if (!title) return res.writeHead(400).end();
      const search = new URL('https://openlibrary.org/search.json');
      search.searchParams.set('title', title);
      if (author) search.searchParams.set('author', author);
      search.searchParams.set('fields', 'title,author_name,cover_i,first_publish_year');
      search.searchParams.set('limit', '8');
      const response = await fetch(search, { signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw Error('Catalog unavailable');
      const data = await response.json();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify((data.docs || []).filter(d => d.cover_i)));
    }
    const id = url.searchParams.get('id');
    if (!/^\d{1,12}$/.test(id || '')) return res.writeHead(400).end();
    const response = await fetch('https://covers.openlibrary.org/b/id/' + id + '-L.jpg?default=false', { signal: AbortSignal.timeout(15000) });
    if (!response.ok) return res.writeHead(404).end();
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > 12e6) return res.writeHead(413).end();
    res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=86400' });
    res.end(bytes);
  } catch {
    if (!res.headersSent) res.writeHead(502);
    res.end();
  }
}
module.exports = { catalogRequest };
