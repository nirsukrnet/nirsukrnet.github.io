// node mp3_2027/test_mp3_queue.mjs   (or: node --test mp3_2027/test_mp3_queue.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const Q = createRequire(import.meta.url)('./mp3_queue.js');
const real = JSON.parse(readFileSync(new URL('./8VuKrXu49pc/marks.json', import.meta.url), 'utf8'));

const ins = (lemma, forms = [lemma]) => ({
  lemma, forms, uk: `${lemma}-uk`, level: 'B2', sv_file: `tts/sv_${lemma}.mp3`, uk_file: `tts/uk_${lemma}.mp3`,
});
const marks = {
  audio: 'orig.mp3',
  sentences: [
    { n: 1, text: 'Hej alla.', bytes: [0, 100], inserts: [] },
    { n: 2, text: 'En täckning och ett nät.', bytes: [100, 300], inserts: [ins('täckning'), ins('nät')] },
    { n: 3, text: 'Ingen vet.', bytes: [300, 400], inserts: [ins('vet')] },
  ],
};
const base = { known: {}, translations: 'uk', repeatSv: true, onlyNew: false };
const kinds = (steps) => steps.map((s) => s.kind);

test('order is sentence, sv, uk, per insert, then the sentence pause', () => {
  const steps = Q.sentenceSteps(marks, marks.sentences[1], base);
  assert.deepEqual(kinds(steps), ['orig', 'sv', 'uk', 'sv', 'uk', 'pause']);
  assert.deepEqual(steps.map((s) => s.pause), [null, 'p1', 'p2', 'p1', 'p2', 'p3']);
  assert.equal(steps[1].file, 'tts/sv_täckning.mp3');
  assert.equal(steps[2].file, 'tts/uk_täckning.mp3');
});

test('repeat Swedish off drops sv, uk is then preceded by pause 1', () => {
  const steps = Q.sentenceSteps(marks, marks.sentences[2], { ...base, repeatSv: false });
  assert.deepEqual(kinds(steps), ['orig', 'uk', 'pause']);
  assert.equal(steps[1].pause, 'p1');
});

test('a known insert is skipped, the unknown one stays', () => {
  const known = { [Q.wordKey('Täckning')]: 'x' };
  const steps = Q.sentenceSteps(marks, marks.sentences[1], { ...base, known });
  assert.deepEqual(steps.filter((s) => s.lemma).map((s) => s.lemma), ['nät', 'nät']);
});

test('all inserts known: only the original, no pause after it', () => {
  const known = { täckning: 1, nät: 1 };
  assert.deepEqual(kinds(Q.sentenceSteps(marks, marks.sentences[1], { ...base, known })), ['orig']);
});

test('translations off: originals only', () => {
  const queue = Q.buildQueue(marks, { ...base, translations: 'off' });
  assert.deepEqual(kinds(queue), ['orig', 'orig', 'orig']);
});

test('only new skips sentences without an unknown insert', () => {
  const opts = { ...base, onlyNew: true, known: { vet: 'x' } };
  assert.deepEqual(Q.includedIndexes(marks, opts), [1]);
  assert.deepEqual(Q.sentenceSteps(marks, marks.sentences[0], opts), []);
  assert.deepEqual(Q.sentenceSteps(marks, marks.sentences[2], opts), []);
  assert.deepEqual(Q.includedIndexes(marks, { ...opts, onlyNew: false }), [0, 1, 2]);
});

test('byte ranges and file are passed through unchanged', () => {
  const orig = Q.buildQueue(marks, base).filter((s) => s.kind === 'orig');
  assert.deepEqual(orig.map((s) => s.bytes), [[0, 100], [100, 300], [300, 400]]);
  assert.ok(orig.every((s) => s.file === 'orig.mp3'));
});

test('a sentence with an empty byte range is flagged', () => {
  const m = { audio: 'orig.mp3', sentences: [{ n: 1, text: 'x', bytes: [5, 5], inserts: [ins('nät')] }] };
  const steps = Q.sentenceSteps(m, m.sentences[0], base);
  assert.equal(steps[0].empty, true);
  assert.deepEqual(kinds(steps), ['orig', 'sv', 'uk', 'pause']);
});

test('buildQueue starts at the given sentence', () => {
  const queue = Q.buildQueue(marks, base, 2);
  assert.ok(queue.every((s) => s.n === 3));
});

test('pauses are clamped to 0..3 in steps of 0.1', () => {
  assert.equal(Q.clampPause(5, 0.6), 3);
  assert.equal(Q.clampPause(-1, 0.6), 0);
  assert.equal(Q.clampPause('0.44', 0.6), 0.4);
  assert.equal(Q.clampPause('abc', 0.6), 0.6);
  assert.deepEqual(Q.PAUSE_DEFAULTS, { p1: 0.6, p2: 0.4, p3: 0.8 });
});

test('word key is the voicetrain one', () => {
  const G = createRequire(import.meta.url)('../voicetrain/beta/glue_batches.js');
  assert.equal(Q.wordKey, G.wordKey);
});

test('highlight cuts the insert forms out of the text, whole words only', () => {
  const parts = Q.highlightParts('Täckning och täckningen.', [ins('täckning', ['täckning', 'Täckning'])]);
  assert.deepEqual(parts.filter((p) => p.lemma).map((p) => p.text), ['Täckning']);
  assert.equal(parts.map((p) => p.text).join(''), 'Täckning och täckningen.');
  assert.deepEqual(Q.highlightParts('Hej', []), [{ text: 'Hej', lemma: null }]);
});

test('unique inserts are listed once in order of appearance', () => {
  const twice = { sentences: [...marks.sentences, { n: 4, text: 'x', bytes: [0, 1], inserts: [ins('nät')] }] };
  assert.deepEqual(Q.uniqueInserts(twice).map((w) => w.lemma), ['täckning', 'nät', 'vet']);
});

test('real marks.json: sentences, inserts and byte ranges are consistent', () => {
  assert.equal(real.sentences.length, 307);
  const all = real.sentences.flatMap((s) => s.inserts);
  assert.equal(all.length, 108);
  assert.equal(real.sentences.filter((s) => s.inserts.length).length, 88);
  const opts = { ...base };
  const queue = Q.buildQueue(real, opts);
  assert.equal(queue.filter((s) => s.kind === 'orig').length, 307);
  assert.equal(queue.filter((s) => s.kind === 'sv').length, 108);
  assert.equal(queue.filter((s) => s.kind === 'uk').length, 108);
  assert.equal(Q.includedIndexes(real, { ...opts, onlyNew: true }).length, 88);
  for (const s of real.sentences) assert.ok(s.bytes[0] <= s.bytes[1]);
  // 9 sentences are cut to nothing in the data: they are flagged, not fetched
  const empty = queue.filter((s) => s.kind === 'orig' && s.empty);
  assert.equal(empty.length, real.sentences.filter((s) => s.bytes[0] === s.bytes[1]).length);
  assert.ok(empty.length > 0);
  assert.equal(Q.formatTime(54.44), '0:54');
});
