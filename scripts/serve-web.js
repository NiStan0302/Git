const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const projectRoot = path.resolve(__dirname, '..');
const port = Number(process.env.PORT) || 4173;
const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json; charset=utf-8'
};

function resolveRequestPath(urlPath) {
  const pathname = decodeURIComponent(urlPath.split('?')[0]);
  const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const target = path.resolve(projectRoot, relative);
  if (target !== projectRoot && !target.startsWith(`${projectRoot}${path.sep}`)) {
    return null;
  }
  return target;
}

const server = http.createServer((request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405).end('Method Not Allowed');
    return;
  }

  let target;
  try {
    target = resolveRequestPath(request.url);
  } catch (error) {
    response.writeHead(400).end('Bad Request');
    return;
  }
  if (!target) {
    response.writeHead(403).end('Forbidden');
    return;
  }

  fs.stat(target, (statError, stats) => {
    if (statError || !stats.isFile()) {
      response.writeHead(404).end('Not Found');
      return;
    }
    const contentType = mimeTypes[path.extname(target).toLowerCase()]
      || 'application/octet-stream';
    response.writeHead(200, { 'Content-Type': contentType });
    if (request.method === 'HEAD') {
      response.end();
      return;
    }
    fs.createReadStream(target).pipe(response);
  });
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Attendance web preview: http://127.0.0.1:${port}/`);
});
