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
const entryHtml = await readFile(join(directory, 'index.html'), 'utf8');
const linkedAssets = [...entryHtml.matchAll(/\b(?:src|href)=["']\.\/([^"'?#]+)["']/g)]
  .map(match => match[1]);
for (const path of ['index.html', ...linkedAssets]) {
  if (!files[path]) throw new Error('Missing required asset: ' + path);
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
