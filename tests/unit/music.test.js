import { describe, expect, it } from 'vitest';
import { BASS, LEAD } from '../../src/audio/music.js';
import { precacheList, renderServiceWorker } from '../../build/pwaPlugin.js';

describe('music', () => {
  it('has a lead and a bass of the same length, so the loop stays in step', () => {
    expect(LEAD).toHaveLength(64);
    expect(BASS).toHaveLength(64);
  });
});

describe('service worker', () => {
  it('caches the page and every file but itself', () => {
    expect(precacheList(['b.js', 'sw.js', 'a.png'])).toEqual(['./', 'a.png', 'b.js']);
    expect(renderServiceWorker("'__PRECACHE__' __BUILD_ID__", ['a'], 'x1')).toContain('x1');
  });
});
