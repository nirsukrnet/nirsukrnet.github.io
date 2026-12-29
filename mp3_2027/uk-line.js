'use strict';
// Рядок перекладу, розкладений на частини за позиціями з marks.json (Dict_Kelly, план 1_1_20):
// phrases = [{words, uk_words, text, uk}], known = {words, uk_words}; номери слів — поділ рядка за пробілами, з 0.
(function (root) {
  const CORE = /^([^\p{L}\p{M}]*)(.*?[\p{L}\p{M}])([^\p{L}\p{M}]*)$/u;

  // Є позиції — підкреслення лише за ними; немає (урок старого експорту) — сторінка шукає шведські слова сама.
  function hasMarks(item) {
    return !!item.known && Array.isArray(item.phrases);
  }

  // -> [{text}] для звичайного тексту, [{text, pre, core, post, phrase}] для слова з пунктиром;
  // phrase — номер фрази в item.phrases або -1 для слова з ref_words_know.
  function ukParts(item) {
    const at = new Map(item.known.uk_words.map((i) => [i, -1]));
    item.phrases.forEach((p, k) => p.uk_words.forEach((i) => { if (!(at.get(i) >= 0)) at.set(i, k); }));
    let word = -1;
    return item.uk.split(/(\s+)/).filter(Boolean).map((text) => {
      if (/^\s/.test(text)) return { text };
      word += 1;
      const m = at.has(word) ? text.match(CORE) : null;
      return m ? { text, pre: m[1], core: m[2], post: m[3], phrase: at.get(word) } : { text };
    });
  }

  // Номери слів шведського речення, що лишилися шведськими в перекладі.
  function keptWords(item) {
    return new Set([...item.known.words, ...item.phrases.flatMap((p) => p.words)]);
  }

  const api = { hasMarks, ukParts, keptWords };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.UkLine = api;
})(typeof window !== 'undefined' ? window : globalThis);
