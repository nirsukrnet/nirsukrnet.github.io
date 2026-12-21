// node mp3_2027/insert-plan.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { insertPlan, wordKey } = createRequire(import.meta.url)('./insert-plan.js');
const load = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const after = load('./test-fixtures/8VuKrXu49pc.marks.json'); // після B5: 130 слів
const before = load('./8VuKrXu49pc/marks.json'); // 133 слів
const total = (plan) => [...plan.values()].reduce((s, l) => s + l.length, 0);
const ns = (plan, key) => [...plan].filter(([, l]) => l.some((i) => i.word_key === key)).map(([n]) => n).sort((a, b) => a - b);
const plan = (m, R) => insertPlan(m.sentences, m.inserts, R);

test('fixture has 130 words, real file 133', () => {
  assert.equal(after.inserts.length, 130);
  assert.equal(before.inserts.length, 133);
});
test('counts after B5: R=1/3/12', () => {
  assert.equal(total(plan(after, 1)), 207);
  assert.equal(total(plan(after, 3)), 141);
  assert.equal(total(plan(after, 12)), 130);
});
test('sanity: unmodified marks.json 223/147/133', () => {
  assert.equal(total(plan(before, 1)), 223);
  assert.equal(total(plan(before, 3)), 147);
  assert.equal(total(plan(before, 12)), 133);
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
