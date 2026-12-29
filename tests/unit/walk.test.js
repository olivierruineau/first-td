import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { facing, walkFrame } from '../../src/view/walk.js';

const SPRITES = new URL('../../assets/sprites/', import.meta.url);

describe('walking monsters', () => {
  it('face where they go, mirrored when heading left', () => {
    const rows = [
      [1, 0, 2, false],
      [1, 1, 1, false],
      [0, 1, 0, false],
      [-1, 1, 1, true],
      [-1, 0, 2, true],
      [-1, -1, 3, true],
      [0, -1, 4, false],
      [1, -1, 3, false],
    ];
    for (const [dx, dy, row, flip] of rows) expect(facing(dx, dy)).toEqual({ row, flip });
  });

  it('change pose with the distance walked', () => {
    const frames = [0, 10, 20, 30, 40].map((progress) => walkFrame(1, progress, 10));
    expect(frames).toEqual([3, 4, 5, 4, 3]);
  });

  it('have a sheet for every monster of every world', () => {
    for (const world of ['forest', 'mountain', 'plains', 'swamp', 'volcano']) {
      const monsters = readdirSync(new URL(`${world}/enemies/`, SPRITES));
      for (const file of monsters.filter((f) => f !== 'enemy_mound.svg')) {
        expect(existsSync(new URL(`${world}/walk/${file}`, SPRITES)), `${world} ${file}`).toBe(
          true,
        );
      }
    }
  });
});
