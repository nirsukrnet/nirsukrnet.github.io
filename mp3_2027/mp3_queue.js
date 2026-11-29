// mp3_2027: one long video, sentence by sentence, with word inserts after the sentences that have them.
// Pure functions only (no DOM, no network), so node can test them. The page uses them as window.Mp3Queue.
// The word key is the one of the voicetrain player (voicetrain/beta/glue_batches.js), so the known-words list is shared.
(function (root) {
  'use strict';

  const glue = typeof module !== 'undefined' && module.exports
    ? require('../voicetrain/beta/glue_batches.js')
    : root.GlueBatches;
  if (!glue || typeof glue.wordKey !== 'function') throw new Error('glue_batches.js must be loaded before mp3_queue.js');
  const wordKey = glue.wordKey;

  const PAUSE_MIN = 0;
  const PAUSE_MAX = 3;
  const PAUSE_STEP = 0.1;
  const PAUSE_DEFAULTS = { p1: 0.6, p2: 0.4, p3: 0.8 };

  function clampPause(value, fallback) {
    const num = Number(value);
    if (!Number.isFinite(num)) return fallback;
    return Math.round(Math.min(PAUSE_MAX, Math.max(PAUSE_MIN, num)) / PAUSE_STEP) * PAUSE_STEP;
  }

  function unknownInserts(sentence, known) {
    return (sentence.inserts || []).filter((ins) => !(known && known[wordKey(ins.lemma)]));
  }

  // Sentences without an unknown insert are dropped only by "only new".
  function isIncluded(sentence, opts) {
    if (!opts.onlyNew) return true;
    return unknownInserts(sentence, opts.known).length > 0;
  }

  function includedIndexes(marks, opts) {
    const out = [];
    (marks.sentences || []).forEach((sentence, index) => {
      if (isIncluded(sentence, opts)) out.push(index);
    });
    return out;
  }

  // Steps of one sentence. `pause` is the key (p1|p2|p3) of the pause that comes before the step;
  // the page reads the current value of that pause when it waits, so a slider works at once.
  function sentenceSteps(marks, sentence, opts) {
    if (!isIncluded(sentence, opts)) return [];
    const steps = [{
      kind: 'orig', n: sentence.n, file: marks.audio, bytes: sentence.bytes, text: sentence.text, pause: null,
      // marks.json has sentences cut to nothing (a == b); the page skips their audio and plays the inserts.
      empty: !(sentence.bytes && sentence.bytes[1] > sentence.bytes[0]),
    }];
    if (opts.translations === 'off') return steps;
    const inserts = unknownInserts(sentence, opts.known);
    for (const ins of inserts) {
      let pause = 'p1';
      if (opts.repeatSv) {
        steps.push({ kind: 'sv', n: sentence.n, file: ins.sv_file, lemma: ins.lemma, text: ins.lemma, pause });
        pause = 'p2';
      }
      steps.push({ kind: 'uk', n: sentence.n, file: ins.uk_file, lemma: ins.lemma, text: ins.uk, pause });
    }
    if (inserts.length) steps.push({ kind: 'pause', n: sentence.n, pause: 'p3' });
    return steps;
  }

  function buildQueue(marks, opts, fromIndex = 0) {
    const out = [];
    (marks.sentences || []).forEach((sentence, index) => {
      if (index >= fromIndex) out.push(...sentenceSteps(marks, sentence, opts));
    });
    return out;
  }

  function escapeRegExp(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  // The sentence text cut into plain parts and insert words: [{ text, lemma }], lemma is null for plain text.
  function highlightParts(text, inserts) {
    const forms = [];
    for (const ins of inserts || []) {
      for (const form of [ins.lemma, ...(ins.forms || [])]) {
        if (form) forms.push({ form: String(form), lemma: ins.lemma });
      }
    }
    if (!forms.length) return [{ text, lemma: null }];
    forms.sort((a, b) => b.form.length - a.form.length);
    const byForm = new Map();
    for (const { form, lemma } of forms) if (!byForm.has(form.toLowerCase())) byForm.set(form.toLowerCase(), lemma);
    const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(${forms.map((f) => escapeRegExp(f.form)).join('|')})(?![\\p{L}\\p{N}])`, 'giu');
    const parts = [];
    let last = 0;
    for (const match of text.matchAll(pattern)) {
      if (match.index > last) parts.push({ text: text.slice(last, match.index), lemma: null });
      parts.push({ text: match[0], lemma: byForm.get(match[0].toLowerCase()) ?? null });
      last = match.index + match[0].length;
    }
    if (last < text.length) parts.push({ text: text.slice(last), lemma: null });
    return parts.length ? parts : [{ text, lemma: null }];
  }

  // Every insert word once (a lemma can come back in several sentences), in order of first appearance.
  function uniqueInserts(marks) {
    const seen = new Map();
    for (const sentence of marks.sentences || []) {
      for (const ins of sentence.inserts || []) {
        const key = wordKey(ins.lemma);
        if (!seen.has(key)) seen.set(key, { key, lemma: ins.lemma, uk: ins.uk || '', level: ins.level || '' });
      }
    }
    return [...seen.values()];
  }

  function formatTime(sec) {
    const total = Math.max(0, Math.floor(Number(sec) || 0));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
  }

  const api = {
    PAUSE_MIN, PAUSE_MAX, PAUSE_STEP, PAUSE_DEFAULTS, clampPause, wordKey, unknownInserts, isIncluded, includedIndexes,
    sentenceSteps, buildQueue, highlightParts, uniqueInserts, formatTime,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Mp3Queue = api;
})(typeof window !== 'undefined' ? window : globalThis);
