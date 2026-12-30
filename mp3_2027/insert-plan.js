'use strict';
// Повтор перекладу слів: переклад звучить на появах 1, R+1, 2R+1 ... слова (за word_key).
// Вставка з `ns` (фраза або слово з перекладом свого речення) звучить лише в цих реченнях; без `ns` (старі уроки) — за word_key.
// Одне речення = одна поява, навіть якщо слово в ньому двічі. Ключ — як Dict_Kelly/video/mp3_words.py:word_key.
(function (root) {
  const LETTERS = /\p{L}+/gu;
  const KEY_SPECIAL = /[.$#[\]/]/g;

  // word_key з mp3_words.py: усі літери токена, нижній регістр, . $ # [ ] / -> _.
  function wordKey(token) {
    return (String(token || '').match(LETTERS) || []).join('').trim().toLowerCase().replace(KEY_SPECIAL, '_');
  }

  function sentenceKeys(text) {
    const keys = new Set();
    for (const token of String(text).split(/\s+/)) {
      const key = wordKey(token);
      if (key) keys.add(key);
    }
    return keys;
  }

  // sentences: [{n, text_sv}], inserts: [{word_key, ...}], R: ціле >= 1 -> Map<n, [вставки]>
  function insertPlan(sentences, inserts, R) {
    const step = Math.max(1, Math.floor(Number(R)) || 1);
    const byKey = new Map(); // key -> [n за зростанням]
    for (const s of [...sentences].sort((a, b) => a.n - b.n)) {
      for (const key of sentenceKeys(s.text_sv)) {
        if (!byKey.has(key)) byKey.set(key, []);
        byKey.get(key).push(s.n);
      }
    }
    const plan = new Map();
    for (const ins of inserts) {
      const occ = Array.isArray(ins.ns) ? ins.ns : byKey.get(wordKey(ins.word_key)) || [];
      for (let i = 0; i < occ.length; i += step) {
        if (!plan.has(occ[i])) plan.set(occ[i], []);
        plan.get(occ[i]).push(ins);
      }
    }
    return plan;
  }

  // Позначити можна будь-яке слово фрази.
  function insertKeys(ins) {
    return (ins.word_keys || [ins.word_key]).map(wordKey);
  }

  const api = { wordKey, insertKeys, insertPlan };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.InsertPlan = api;
})(typeof window !== 'undefined' ? window : globalThis);
