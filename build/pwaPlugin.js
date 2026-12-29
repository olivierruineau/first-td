// Writes `sw.js` from the template, with the list of built files and a build identifier.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const TEMPLATE = new URL('./sw.template.js', import.meta.url);

/** Relative paths to cache: the page and every emitted file except the worker itself. */
export function precacheList(fileNames) {
  return ['./', ...fileNames.filter((f) => f !== 'sw.js').sort()];
}

/** Short fingerprint of the build: it changes as soon as any file does. */
export function buildId(files) {
  const hash = createHash('sha256');
  for (const [name, source] of files) hash.update(name).update(source);
  return hash.digest('hex').slice(0, 10);
}

/** Fills in the template. */
export function renderServiceWorker(template, fileNames, id) {
  return template
    .replace('__BUILD_ID__', id)
    .replace("'__PRECACHE__'", JSON.stringify(precacheList(fileNames), null, 2));
}

export function pwaPlugin() {
  return {
    name: 'first-td-pwa',
    apply: 'build',
    // `public/` is copied after `generateBundle`: its files are listed by hand.
    generateBundle(_options, bundle) {
      const entries = Object.entries(bundle).map(([name, chunk]) => [
        name,
        chunk.type === 'chunk' ? chunk.code : chunk.source,
      ]);
      const names = entries.map(([name]) => name);
      const publicFiles = [
        'manifest.webmanifest',
        'icons/icon-192.png',
        'icons/icon-512.png',
        'icons/icon-maskable-512.png',
        'icons/apple-touch-icon.png',
      ];
      // Their content counts too: a new icon must reach installed copies.
      for (const file of publicFiles) {
        entries.push([file, readFileSync(new URL(`../public/${file}`, import.meta.url))]);
      }
      const id = buildId(entries);
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: renderServiceWorker(readFileSync(TEMPLATE, 'utf8'), [...names, ...publicFiles], id),
      });
    },
  };
}
