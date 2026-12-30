// node mp3_2027/insert-plan.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { insertKeys, insertPlan, wordKey } = createRequire(import.meta.url)('./insert-plan.js');
const load = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const after = load('./test-fixtures/8VuKrXu49pc.marks.json'); // після B5: 130 слів
const live = load('./8VuKrXu49pc/marks.json'); // файл уроку після B5 (крок «Вставки», 2026-12-21)
const total = (plan) => [...plan.values()].reduce((s, l) => s + l.length, 0);
const ns = (plan, key) => [...plan].filter(([, l]) => l.some((i) => i.word_key === key)).map(([n]) => n).sort((a, b) => a - b);
const plan = (m, R) => insertPlan(m.sentences, m.inserts, R);

test('fixture has 130 words; lesson file keeps them (new unknown words may be added)', () => {
  assert.equal(after.inserts.length, 130);
  const liveKeys = new Set(live.inserts.map((i) => i.word_key));
  for (const i of after.inserts) assert.ok(liveKeys.has(i.word_key), i.word_key);
  assert.deepEqual(live.sentences.map(({ text_uk2, ...s }) => s), after.sentences); // text_uk2 додано 2026-12-26
  for (const gone of ['regnet', 'landsvägen', 'träden']) assert.ok(!live.inserts.some((i) => i.word_key === gone));
});
test('counts after B5: R=1/3/12', () => {
  assert.equal(total(plan(after, 1)), 207);
  assert.equal(total(plan(after, 3)), 141);
  assert.equal(total(plan(after, 12)), 130);
});
test('sen and satte at R=3', () => {
  assert.deepEqual(ns(plan(after, 3), 'sen'), [23, 98, 232]);
  assert.deepEqual(ns(plan(after, 3), 'satte'), [30, 165, 261]);
});

const S = (...t) => t.map((text_sv, i) => ({ n: i + 1, text_sv }));
const I = { word_key: 'hund' };
test('word twice in one sentence = one occurrence', () => {
  const p = insertPlan(S('Hund och hund.', 'En hund.', 'Hund igen.'), [I], 2);
  assert.deepEqual([...p.keys()], [1, 3]);
});
test('R=1 gives every occurrence', () => {
  const p = insertPlan(S('Hund.', 'Katt.', 'Hund, hund!', 'Hund'), [I], 1);
  assert.deepEqual([...p.keys()].sort(), [1, 3, 4]);
});
test('R larger than occurrences gives only the first', () => {
  const p = insertPlan(S('Hund.', 'Katt.', 'Hund', 'Hund'), [I], 20);
  assert.deepEqual([...p.keys()], [1]);
});
test('wordKey matches mp3_words.word_key', () => {
  assert.equal(wordKey('Landsvägen,'), 'landsvägen');
  assert.equal(wordKey('e-post'), 'epost');
  assert.equal(wordKey('"Hej!"'), 'hej');
  assert.equal(wordKey('123'), '');
});
test('insert with ns sounds only in its sentences, repeats are counted over them', () => {
  const said = S('Einstein sitter där.', 'Den sitter fast.', 'Jag sitter.', 'Han sitter.');
  const word = { word_key: 'sitter', word_keys: ['sitter'], form: 'sitter', uk: 'сидіти', ns: [1, 3, 4] };
  const phrase = { word_key: 'sitter', word_keys: ['sitter', 'fast'], phrase: true, form: 'sitta fast', uk: 'застрягти', ns: [2] };
  assert.deepEqual([...insertPlan(said, [word, phrase], 1)].map(([n, l]) => [n, l.map((i) => i.uk)]).sort(),
    [[1, ['сидіти']], [2, ['застрягти']], [3, ['сидіти']], [4, ['сидіти']]]);
  assert.deepEqual([...insertPlan(said, [word, phrase], 2).keys()].sort(), [1, 2, 4]);
});
test('any word of a phrase may be the marked one; an old insert has one key', () => {
  assert.deepEqual(insertKeys({ word_key: 'beror', word_keys: ['beror', 'på'] }), ['beror', 'på']);
  assert.deepEqual(insertKeys({ word_key: 'Buss,' }), ['buss']);
});
