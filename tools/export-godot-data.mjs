// One-shot export of the Godot levels (tag godot-final) to src/data/levels.json.
// Overwrites the file: balance changes made in the JSON are lost if run again.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const show = (path) => execFileSync('git', ['show', `godot-final:${path}`], { encoding: 'utf8' });
const camel = (key) => key.replace(/_(\w)/g, (_, c) => c.toUpperCase());
const camelKeys = (value) => {
  if (Array.isArray(value)) return value.map(camelKeys);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [camel(k), camelKeys(v)]));
};
const numbers = (list) => list.split(',').map(Number);

/** Extracts the JSON-compatible literal assigned to `name` in a .tscn file. */
function literal(source, name) {
  const match = source.match(new RegExp(`^${name} = ([[{])`, 'm'));
  if (!match) return null;
  const start = match.index + match[0].length - 1;
  let depth = 0;
  for (let i = start; i < source.length; i++) {
    if ('[{'.includes(source[i])) depth++;
    if (']}'.includes(source[i]) && --depth === 0) return JSON.parse(source.slice(start, i + 1));
  }
  throw new Error(`Unterminated literal: ${name}`);
}

const STATS = [
  'level_id',
  'initial_lives',
  'initial_gold',
  'tower_cost',
  'tower_evolve_cost',
  'tower_evolve_cost_2',
  'tower_damage',
  'tower_range',
  'tower_fire_rate',
  'projectile_speed',
];
const script = show('scripts/level.gd');
const defaults = Object.fromEntries(
  STATS.map((name) => [name, Number(script.match(new RegExp(`var ${name}: \\w+ = ([\\d.]+)`))[1])]),
);

function exportLevel(id) {
  const scene = show(`scenes/Level${id}.tscn`);
  const level = {};
  for (const name of STATS) {
    const match = scene.match(new RegExp(`^${name} = ([\\d.]+)`, 'm'));
    const key = name === 'level_id' ? 'id' : camel(name);
    level[key] = match ? Number(match[1]) : defaults[name];
  }

  const curve = numbers(scene.match(/"points": PackedVector2Array\(([^)]*)\)/)[1]);
  level.path = [];
  for (let i = 0; i < curve.length; i += 6) {
    if (curve.slice(i, i + 4).some((v) => v !== 0)) throw new Error(`Level ${id}: curved path`);
    level.path.push([curve[i + 4], curve[i + 5]]);
  }
  level.spots = [
    ...scene.matchAll(/parent="TowerSpots"[^\n]*\nposition = Vector2\(([^)]*)\)/g),
  ].map((m) => numbers(m[1]));

  const waves = literal(scene, 'waves');
  if (waves) level.waves = camelKeys(waves);
  const generator = literal(scene, 'wave_generator_params');
  if (generator) level.waveGenerator = camelKeys(generator);

  const camera = scene.match(
    /name="Camera2D"[^\n]*\nposition = Vector2\(([^)]*)\)(?:\nzoom = Vector2\(([^,]*))?/,
  );
  level.camera = { position: numbers(camera[1]), zoom: Number(camera[2] ?? 1) };
  level.ground = scene.match(/backgrounds\/(\w+)\.png/)[1];
  const decor = literal(scene, 'decor_texture_paths');
  if (decor) level.decor = decor.map((p) => p.match(/(\w+)\.png$/)[1]);
  return level;
}

const map = show('scenes/WorldMap.tscn');
const mapNodes = [...map.matchAll(/parent="LevelNodes"[^\n]*\nposition = Vector2\(([^)]*)\)/g)].map(
  (m) => numbers(m[1]),
);
const data = { levels: mapNodes.map((_, i) => exportLevel(i + 1)), mapNodes };
writeFileSync(
  new URL('../src/data/levels.json', import.meta.url),
  `${JSON.stringify(data, null, 2)}\n`,
);
