// Run with Node.js after editing the distributable. The generated catalog is part of sw.js.
import {createHash} from 'node:crypto';
import {readdir, readFile, writeFile} from 'node:fs/promises';
import {join, posix} from 'node:path';
import {fileURLToPath} from 'node:url';

const directory = fileURLToPath(new URL('../dist/', import.meta.url));
const workerFile = join(directory, 'sw.js');
const catalogSection = /\/\* catalog:start \*\/[\s\S]*?\/\* catalog:end \*\//;
const hash = data => createHash('sha256').update(data).digest('hex');

async function collect(relative) {
  const paths = [];
  const entries = await readdir(join(directory, relative), {withFileTypes: true});
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const path = posix.join(relative, entry.name);
    if (entry.isDirectory()) paths.push(...await collect(path));
    else if (entry.isFile() && path !== 'sw.js') paths.push(path);
  }
  return paths;
}

const worker = (await readFile(workerFile, 'utf8')).replace(/\r\n/g, '\n');
if (!catalogSection.test(worker)) throw new Error('Missing catalog section in sw.js');
const files = {};
for (const path of (await collect('')).sort()) {
  const contents = await readFile(join(directory, path));
  // Deployments can check text out with LF or CRLF. Match the worker's digest rules.
  files[path] = hash(/\.(?:js|html|css|svg|txt|json|webmanifest)$/i.test(path)
    ? contents.toString('utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n') : contents);
}
for (const path of ['index.html', 'venus.html']) {
  if (!files[path]) throw new Error('Missing required asset: ' + path);
}
const localOrigin = 'https://offline.invalid';
for (const page of Object.keys(files).filter(name => name.endsWith('.html'))) {
  const html = await readFile(join(directory, page), 'utf8');
  const pageUrl = new URL(page, localOrigin);
  const links = html.matchAll(/\s(?:src|href|poster)\s*=\s*(["'])([^"']*)\1/gi);
  for (const [, , value] of links) {
    const target = new URL(value, pageUrl);
    if (target.origin !== localOrigin) continue;
    let path = decodeURIComponent(target.pathname.slice(1));
    if (!path || path.endsWith('/')) path += 'index.html';
    if (!files[path]) throw new Error(page + ' references a missing asset: ' + value);
  }
}
const version = hash(worker.replace(catalogSection, '') + JSON.stringify(files)).slice(0, 20);
const section = [
  '/* catalog:start */',
  'const release = ' + JSON.stringify(version) + ';',
  'const files = ' + JSON.stringify(files, null, 2) + ';',
  '/* catalog:end */'
].join('\n');
await writeFile(workerFile, worker.replace(catalogSection, () => section), 'utf8');
console.log('Offline release ' + version + ', ' + Object.keys(files).length + ' assets.');
