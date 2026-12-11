import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = path.join(root, 'dist');
const families = ['drawing', 'view', 'raster', 'proof', 'observe', 'desk', 'ui'];

await mkdir(out, { recursive: true });
const manifest = {};

async function copy(relative) {
  const original = path.join(root, relative);
  const target = path.join(out, relative);
  const source = await readFile(original);
  await cp(original, target);
  manifest[relative] = {
    bytes: source.byteLength,
    sha256: createHash('sha256').update(source).digest('hex')
  };
}

await copy('index.html');
for (const family of families) {
  await mkdir(path.join(out, family), { recursive: true });
  for (const entry of (await readdir(path.join(root, family), { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.isFile() && /\.(js|css)$/.test(entry.name)) {
      await copy(family + '/' + entry.name);
    }
  }
}
await writeFile(path.join(out, 'build-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log('Built ' + Object.keys(manifest).length + ' static assets in ' + out);
