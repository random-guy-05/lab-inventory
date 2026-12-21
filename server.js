import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.LAB_INVENTORY_PORT || 8000);
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
};
const hidden = /(^|\/)(\.[^/]*|node_modules|supabase|scripts|tests)(\/|$)/;

function notFound(response) {
  response.writeHead(404, { 'Content-Type': 'text/plain' });
  response.end('Not found');
}

createServer(async (request, response) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  } catch {
    response.writeHead(400);
    return response.end('Invalid URL');
  }
  const file = join(root, pathname.endsWith('/') ? pathname + 'index.html' : pathname);
  const type = types[extname(file)];
  const relative = file.slice(root.length).split(sep).join('/');
  if (!['GET', 'HEAD'].includes(request.method) || !file.startsWith(root) || hidden.test(relative) || !type) {
    return notFound(response);
  }

  try {
    const body = await readFile(file);
    response.writeHead(200, {
      'Content-Type': type.startsWith('image/') ? type : type + '; charset=utf-8',
      'Content-Length': body.length,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch {
    notFound(response);
  }
}).listen(port, '127.0.0.1', () => console.log('96well is running at http://127.0.0.1:' + port));
