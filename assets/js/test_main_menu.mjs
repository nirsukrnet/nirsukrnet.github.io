// node assets/js/test_main_menu.mjs — кожен пункт розділу Main має відому піктограму.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { ICONS } = require('./main_menu.js');
const cfg = JSON.parse(readFileSync(new URL('../../config/main_menu.json', import.meta.url), 'utf8'));

const main = cfg.sections.find((s) => s.title === 'Main:');
assert.ok(main, 'розділ Main: є');
assert.ok(main.items.length > 0, 'Main має пункти');
for (const item of main.items) {
  assert.ok(Object.hasOwn(ICONS, item.icon || ''), `піктограма для «${item.label}»: ${item.icon}`);
}
for (const s of cfg.sections) {
  for (const item of s.items) {
    if (item.icon !== undefined) assert.ok(Object.hasOwn(ICONS, item.icon), `невідома піктограма ${item.icon}`);
  }
}
console.log(`ok: ${main.items.length} плиток у Main, ${Object.keys(ICONS).length} піктограм`);
