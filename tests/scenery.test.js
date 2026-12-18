import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { vistaChanges } from '../src/passage-route.js';

const read = (path, encoding = 'utf8') => readFileSync(new URL('../' + path, import.meta.url), encoding);
const folder = 'public/journey/panoramas/';
const panoramas = readdirSync(new URL('../' + folder, import.meta.url)).filter(name => name.endsWith('.svg'));

test('every route panorama has a content-addressed SVG and an offline preview', () => {
  const stops = new Set(['kottayam', ...vistaChanges.map(change => change[2])]);
  for (const stop of stops) {
    const file = panoramas.find(name => name.startsWith(stop + '.'));
    assert.ok(file, stop);
    const hash = createHash('sha256').update(read(folder + file)).digest('hex').slice(0, 8);
    assert.equal(file, `${stop}.${hash}.svg`);
    if (stop === 'kottayam') assert.ok(read('index.html').includes('/journey/panoramas/' + file));
    assert.match(read(`src/assets/cinema/previews/${stop}.webp`, 'latin1'), /^RIFF[\s\S]{4}WEBP/);
  }
});

test('scenery uses self-contained vectors with unique, resolvable paint and shape IDs', () => {
  const plants = ['palm', 'acacia', 'cedar', 'shrub', 'reeds'];
  const files = [...panoramas.map(name => folder + name), ...plants.map(name => `src/assets/cinema/${name}.svg`)];
  for (const file of files) {
    const svg = read(file);
    assert.doesNotMatch(svg, /<(?:image|script|foreignObject)\b|href="(?!#)/, file);
    const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(ids.length, new Set(ids).size, file);
    for (const [, id] of svg.matchAll(/(?:href="|url\()#([^")]+)/g)) {
      assert.ok(ids.includes(id), `${file} references missing #${id}`);
    }
  }
});
