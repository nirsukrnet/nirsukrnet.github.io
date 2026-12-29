// node mp3_2027/uk-line.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { hasMarks, ukParts, keptWords } = createRequire(import.meta.url)('./uk-line.js');
const marked = (item) => ukParts(item).filter((p) => p.core).map((p) => [p.core, p.phrase]);

test('phrase parts, known words and plain words', () => {
  const item = { uk: 'Och det означати helt enkelt jag.', known: { words: [0, 1, 5], uk_words: [0, 1, 5] },
    phrases: [{ words: [3, 4], uk_words: [3, 4], text: 'helt enkelt', uk: 'просто' }] };
  assert.deepEqual(marked(item), [['Och', -1], ['det', -1], ['helt', 0], ['enkelt', 0], ['jag', -1]]);
  assert.equal(ukParts(item).map((p) => (p.core ? p.pre + p.core + p.post : p.text)).join(''), item.uk);
  assert.deepEqual([...keptWords(item)].sort(), [0, 1, 3, 4, 5]);
});
test('the same word: once in a phrase, once known, once a name without underline', () => {
  const item = { uk: '«på» погода для мотоцикла på På!', known: { words: [0], uk_words: [0] },
    phrases: [{ words: [2], uk_words: [4], text: 'på', uk: 'x' }] };
  assert.deepEqual(marked(item), [['på', -1], ['på', 0]]);
  assert.deepEqual(ukParts(item)[0], { text: '«på»', pre: '«', core: 'på', post: '»', phrase: -1 });
});
test('a word of two phrases belongs to the first one', () => {
  const p = (...uk_words) => ({ words: uk_words, uk_words, text: '', uk: '' });
  assert.deepEqual(marked({ uk: 'a b c', known: { words: [], uk_words: [] }, phrases: [p(0, 1), p(1, 2)] }),
    [['a', 0], ['b', 0], ['c', 1]]);
});
test('older export has no marks', () => {
  assert.equal(hasMarks({ uk: 'x' }), false);
  assert.equal(hasMarks({ uk: 'x', phrases: [], known: { words: [], uk_words: [] } }), true);
});
