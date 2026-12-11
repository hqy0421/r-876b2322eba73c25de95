import { access } from 'node:fs/promises';
import path from 'node:path';
import { buildRoot, startServer } from './static.mjs';

try {
  await access(path.join(buildRoot, 'index.html'));
} catch {
  console.error('Run npm run build before npm start.');
  process.exitCode = 1;
}
if (!process.exitCode) {
  const port = Number(process.env.PORT ?? 4173);
  if (!Number.isInteger(port) || port < 0 || port > 65_535) {
    throw new Error('Invalid local port');
  }
  const app = await startServer(port);
  console.log('RasterTilePress ' + app.url + '/');
}
