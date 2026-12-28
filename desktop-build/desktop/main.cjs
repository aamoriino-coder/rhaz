const { app, BrowserWindow, Menu, shell } = require('electron');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
// IndexedDB and localStorage are keyed by origin, including the TCP port. Keep this
// port stable so the library opened in one session is the same library next time.
const PORT = 62682;
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.wasm': 'application/wasm',
  '.pdf': 'application/pdf', '.map': 'application/json; charset=utf-8'
};

function serve(req, res) {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname); }
  catch { res.writeHead(400).end(); return; }
  const requested = path.resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`);
  if (requested !== root && !requested.startsWith(root + path.sep)) {
    res.writeHead(403).end(); return;
  }
  fs.readFile(requested, (err, data) => {
    if (err) { res.writeHead(err.code === 'ENOENT' ? 404 : 500).end(); return; }
    res.writeHead(200, { 'Content-Type': mime[path.extname(requested).toLowerCase()] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' });
    res.end(data);
  });
}

let server;
async function createWindow() {
  server = http.createServer(serve);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(PORT, '127.0.0.1', resolve);
  });
  const port = server.address().port;
  const win = new BrowserWindow({
    width: 1440, height: 960, minWidth: 900, minHeight: 650,
    title: 'Rhaz', backgroundColor: '#e6e3db', autoHideMenuBar: true,
    icon: path.join(root, 'icons', 'icon-512.png'),
    webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true }
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  // Desktop ships its files locally. Discard old web caches while preserving the
  // library in IndexedDB, and skip registration of the web version's worker.
  await win.webContents.session.clearStorageData({ storages: ['serviceworkers', 'cachestorage'] });
  await win.loadURL(`http://127.0.0.1:${port}/?dev=desktop`);
}

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  await createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
}).catch((err) => { console.error(err); app.quit(); });

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('before-quit', () => { if (server) server.close(); });
