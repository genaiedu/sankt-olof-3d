// Keep the binary parts outside Vite's public directory. The deployed player
// uses one seekable, fast-start MP4 and ordinary browser range requests.
import { createHash } from 'node:crypto';
import { copyFile, readFile, rename, open, rm } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const media = new URL('film-media/', root);
const out = new URL('public/jahresfilm/', root);
const { parts, sha256, size } = JSON.parse(await readFile(new URL('film.json', media), 'utf8'));
const temp = new URL('sankt-olof.mp4.tmp', out);
const file = await open(temp, 'w');
try {
  const hash = createHash('sha256');
  let length = 0;
  for (let n = 0; n < parts; ++n) {
    const piece = await readFile(new URL('jahresfilm.' + String(n).padStart(3, '0'), media));
    hash.update(piece);
    length += piece.length;
    await file.writeFile(piece);
  }
  await file.close();
  if (length !== size || hash.digest('hex') !== sha256) throw Error('Die Filmdatei ist unvollständig.');
  await rename(temp, new URL('sankt-olof.mp4', out));
} catch (error) {
  await file.close();
  await rm(temp, { force: true });
  throw error;
}
for (const name of ['FiraSans-Regular', 'EBGaramond-Italic[wght]']) {
  await copyFile(new URL('src/fonts/' + name + '.woff2', root),
    new URL(name.replace('[wght]', '') + '.woff2', out));
}
console.log('Jahresfilm geprüft und bereitgestellt.');
