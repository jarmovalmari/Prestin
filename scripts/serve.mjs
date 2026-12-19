import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('../docs/', import.meta.url));
const types = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.svg':'image/svg+xml', '.json':'application/json' };
const testRoot = fileURLToPath(new URL('../tests/browser/', import.meta.url));
const port = Number(process.env.PORT ?? 4173);
http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/__tests/app.html') {
      let html = await readFile(path.join(root, 'index.html'), 'utf8');
      html = html.replace('<head>', '<head><base href="/Prestin/">');
      html = html.replace('<script type="module"', '<script src="/__tests/input.js"></script><script type="module"');
      res.writeHead(200, { 'Content-Type':'text/html', 'Cache-Control':'no-store' }).end(html); return;
    }
    if (url.pathname.startsWith('/__tests/')) {
      const testFile = path.resolve(testRoot, '.' + decodeURIComponent(url.pathname.slice('/__tests'.length)));
      if (!testFile.startsWith(testRoot)) { res.writeHead(403).end(); return; }
      const data = await readFile(testFile);
      res.writeHead(200, { 'Content-Type':types[path.extname(testFile)] ?? 'application/octet-stream', 'Cache-Control':'no-store' }).end(data); return;
    }
    const relative = decodeURIComponent(url.pathname).replace(/^\/Prestin\//, '/');
    const file = path.resolve(root, '.' + relative + (relative.endsWith('/') ? 'index.html' : ''));
    if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type':types[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control':'no-store' }).end(data);
  } catch { res.writeHead(404).end('Not found'); }
}).listen(port, '127.0.0.1', () => console.log(`Prestin: http://127.0.0.1:${port}/Prestin/`));
