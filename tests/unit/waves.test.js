import { describe, expect, it } from 'vitest';
import { generateWaves } from '../../src/core/waves.js';

describe('generateWaves', () => {
  it('builds level 6 with its two bosses and one fast wave', () => {
    const waves = generateWaves({ bossWaveIndices: [2, 7] }, 6);
    expect(waves).toHaveLength(9);
    expect(waves.flatMap((w, i) => (w.boss ? [i + 1] : []))).toEqual([2, 7]);
    expect(waves.flatMap((w, i) => (w.type === 'fast' ? [i + 1] : []))).toEqual([8]);
    expect(waves[0]).toMatchObject({ count: 12, delay: 5, hp: 32, speed: 80, gold: 5 });
  });
});
