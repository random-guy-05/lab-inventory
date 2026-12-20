// Local preview server. The app itself is static: accounts and data live in Supabase (see config.js),
// so any static host works. Run `node server.js` and open http://127.0.0.1:8000.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.LAB_INVENTORY_PORT || 8000);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
const hidden = /(^|\/)(\.[^/]*|node_modules|supabase|scripts|tests)(\/|$)/;

createServer(async (request, response) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  } catch {
    response.writeHead(400);
    return response.end('Invalid URL');
  }
  const file = normalize(join(root, pathname.endsWith('/') ? pathname + 'index.html' : pathname));
  const type = types[extname(file)];
  if (!['GET', 'HEAD'].includes(request.method) || !file.startsWith(root) || hidden.test(file.slice(root.length - 1).split(sep).join('/')) || !type) {
    response.writeHead(404, { 'Content-Type': 'text/plain' });
    return response.end('Not found');
  }
  try {
    const body = await readFile(file);
    response.writeHead(200, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain' });
    response.end('Not found');
  }
}).listen(port, '127.0.0.1', () => console.log('96well is running at http://127.0.0.1:' + port));
