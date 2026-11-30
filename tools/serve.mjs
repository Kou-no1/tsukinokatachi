import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import videoRange from '../dist/video-range.js';

const directory = fileURLToPath(new URL('../dist/', import.meta.url));
const types = new Map([
  ['.html', 'text/html; charset=utf-8'], ['.js', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'], ['.svg', 'image/svg+xml'], ['.webp', 'image/webp']
]);
const server = createServer(async (request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const file = path.resolve(directory, '.' + (pathname === '/' ? '/index.html' : pathname));
    const relative = path.relative(directory, file);
    if (relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) {
      response.writeHead(404).end();
      return;
    }
    if (path.extname(file) === '.mp4') {
      const info = await stat(file);
      if (!info.isFile()) {
        response.writeHead(404).end();
        return;
      }
      const range = request.method === 'GET' && !request.headers['if-range'] ? request.headers.range : null;
      const part = videoRange(info.size, range);
      response.writeHead(part.status, {...part.headers, 'Cache-Control': 'no-cache'});
      if (request.method === 'HEAD' || part.start === part.end) response.end();
      else await pipeline(createReadStream(file, {start: part.start, end: part.end - 1}), response);
      return;
    }
    const data = await readFile(file);
    response.writeHead(200, {
      'Content-Type': types.get(path.extname(file)) || 'application/octet-stream',
      'Content-Length': data.length,
      'Cache-Control': 'no-cache'
    }).end(request.method === 'HEAD' ? undefined : data);
  } catch {
    if (!response.headersSent) response.writeHead(404).end();
    else response.destroy();
  }
});
server.listen(Number(process.argv[2] || 8000), '127.0.0.1', () => {
  console.log('http://127.0.0.1:' + server.address().port + '/');
});
