'use strict';

const byId = id => document.getElementById(id);
const filter = byId('inFilter');
const retryButton = byId('menuRetry');
const tabs = Array.from(byId('menuTabs').children);
const lastLessonKey = 'mp3_2027_lastLesson';
let catalog = [];
let catalogReady = false;
let pendingLesson = '';
let request;
let message = '';
let retry;
let opener;

function selectPanel(id) {
  for (const tab of tabs) {
    const active = tab.dataset.panel === id;
    byId(tab.dataset.panel).hidden = !active;
    tab.setAttribute('aria-pressed', String(active));
    if (active) byId('menuHeading').textContent = tab.textContent.slice(2);
  }
  if (id === 'lessonsPanel') renderLessons();
  if (id === 'wordsPanel') renderMarkedWords();
  if (id === 'settingsPanel') { pauseInputs.forEach((input, i) => { input.value = state.pauses[i]; }); inRepeat.value = String(state.repeat); }
}

function openMenu(panel, trigger) {
  if (!dlgSettings.open) {
    opener = trigger || byId('btnListMenu');
    dlgSettings.showModal();
  }
  selectPanel(panel);
}

function renderLessons() {
  const query = filter.value.trim().toLocaleLowerCase();
  const matches = catalog.filter(row => [row.title, row.short_title, row.video_id]
    .some(field => field && field.toLocaleLowerCase().includes(query)));
  byId('menuStatus').textContent = message || (matches.length ? 'Знайдено уроків: ' + matches.length :
    catalog.length ? 'За цим запитом уроків немає.' : 'Каталог уроків порожній.');
  retryButton.hidden = !retry;
  const buttons = matches.map(row => {
    const button = document.createElement('button');
    const active = row.video_id === videoId;
    button.setAttribute('aria-current', String(active));
    button.dataset.selected = active ? '1' : '0';
    button.textContent = (active ? '✓ ' : '') + (row.short_title || row.title) +
      (pendingLesson === row.video_id ? ' · Завантаження…' : '');
    button.onclick = () => loadLesson(row, 'push');
    return button;
  });
  byId('lessonList').replaceChildren(...buttons);
}

let knownOnly = false;
let showWordUk = true;
let vocabulary = [];

function lessonVocabulary(marks) {
  const rows = new Map((marks.vocabulary || []).map(row => [row.key, row]));
  // Older exports carry translations only for words with audio inserts.
  for (const insert of marks.inserts || []) {
    if (!rows.has(insert.word_key)) rows.set(insert.word_key, { ...insert, key: insert.word_key });
  }
  if (!marks.vocabulary?.length) {
    for (const sentence of marks.sentences) {
      for (const key of itemWordKeys({text: sentence.text_sv})) {
        if (!rows.has(key)) rows.set(key, {key, form:key, n:sentence.n});
      }
    }
  }
  return [...rows.values()].sort((a, b) => a.form.localeCompare(b.form, 'sv'));
}

function renderMarkedWords() {
  if (byId('wordsPanel').hidden) return;
  const marked = vocabulary.filter(row => {
    const status = words[row.key]?.status;
    return status === 'known' || status === 'unknown';
  });
  const known = marked.filter(row => words[row.key]?.status === 'known');
  const list = byId('markedWords');
  byId('wordAll').textContent = 'Усі ' + marked.length;
  byId('wordAll').setAttribute('aria-pressed', String(!knownOnly));
  byId('wordKnown').textContent = '✓ ' + known.length;
  byId('wordKnown').setAttribute('aria-pressed', String(knownOnly));
  byId('wordSummary').textContent = [elMediaLog.textContent, 'Позначено: ' + marked.length, '✓ ' + known.length].join(' · ');
  const buttons = (knownOnly ? known : marked).map(row => {
    const button = document.createElement('button');
    const selected = words[row.key]?.status === 'known';
    button.type = 'button';
    button.dataset.key = row.key;
    button.dataset.form = row.form;
    button.dataset.n = row.n;
    button.setAttribute('aria-pressed', String(selected));
    const label = document.createElement('span');
    label.className = 'wordText';
    const form = document.createElement('b');
    form.textContent = row.form;
    const translation = document.createElement('small');
    translation.textContent = row.uk || row.en || '';
    label.append(form, translation);
    const check = document.createElement('span');
    check.className = 'wordCheck';
    check.setAttribute('aria-hidden', 'true');
    check.textContent = selected ? '✓' : '';
    button.append(label, check);
    return button;
  });
  const scroll = list.scrollTop;
  list.replaceChildren(...(buttons.length ? buttons : [knownOnly ? 'Ще немає відомих слів.' : 'У цьому уроці ще немає позначених слів.']));
  list.scrollTop = scroll;
}

byId('markedWords').onclick = event => {
  const button = event.target.closest('button[data-key]');
  if (!button) return;
  const index = [...button.parentElement.children].indexOf(button);
  cycleWord(button, words[button.dataset.key]?.status === 'known' ? 'unknown' : 'known');
  const list = byId('markedWords');
  (list.children[Math.min(index, list.children.length - 1)] || byId('wordKnown')).focus({preventScroll:true});
};
byId('wordAll').onclick = () => { knownOnly = false; renderMarkedWords(); };
byId('wordKnown').onclick = () => { knownOnly = true; renderMarkedWords(); };
byId('wordUk').onclick = () => {
  showWordUk = !showWordUk;
  byId('wordUk').setAttribute('aria-pressed', String(showWordUk));
  byId('markedWords').classList.toggle('hideTranslation', !showWordUk);
};

function reportError(text, action) {
  message = text;
  retry = action;
  pendingLesson = '';
  openMenu('lessonsPanel');
}

function lessonUrl(id) {
  const url = new URL(location.href);
  url.searchParams.set('video', id);
  return url;
}

function stopLessonAudio() {
  if (state.playing) pausePlayback();
  sessionKeeper.pause();
  audioRequests.abort();
  audioRequests = new AbortController();
  state.clipCache.clear();
  state.insertCache.clear();
}

async function loadLesson(row, historyMode) {
  request?.abort();
  const controller = new AbortController();
  request = controller;
  stopLessonAudio();
  const id = row.video_id;
  pendingLesson = id;
  message = '';
  retry = null;
  renderLessons();
  try {
    const base = encodeURIComponent(id) + '/';
    const res = await fetch(base + 'marks.json', { signal: controller.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const marks = await res.json();
    if (marks.video_id !== id || !marks.audio || !Array.isArray(marks.sentences) ||
        !marks.sentences.every(s => typeof s?.text_sv === 'string')) throw new Error('Некоректні дані уроку');
    if (controller.signal.aborted) return;
    stopLessonAudio();
    videoId = id;
    lessonBase = base;
    state.marks = marks;
    rebuildInsertPlan();
    vocabulary = lessonVocabulary(marks);
    state.items = marks.sentences.map(s => ({ n: s.n, text: s.text_sv, en: s.text_en, uk: s.text_uk, uk2: s.text_uk2 || '', bytes: s.bytes,
      ukOwn: Array.isArray(s.uk_own) ? s.uk_own : [] }));
    state.currentIndex = state.lastPlayedIndex = state.savedIndex = -1;
    elMediaLog.textContent = row.title;
    document.title = row.title + ' · mp3_2027';
    bindMediaHandlers();
    showLesson();
    try { localStorage.setItem(lastLessonKey, id); } catch { /* storage unavailable */ }
    const url = lessonUrl(id);
    if (url.href !== location.href) history[historyMode === 'push' ? 'pushState' : 'replaceState'](null, '', url);
    pendingLesson = '';
    if (dlgSettings.open) dlgSettings.close();
  } catch (error) {
    if (!controller.signal.aborted) reportError('Не вдалося відкрити урок: ' + error.message, () => loadLesson(row, historyMode));
  }
}

function openLocation() {
  request?.abort();
  const wanted = new URLSearchParams(location.search).get('video');
  let last;
  try { last = localStorage.getItem(lastLessonKey); } catch { /* storage unavailable */ }
  const row = catalog.find(r => r.video_id === (wanted ?? last));
  if (wanted !== null && !row) {
    reportError('У каталозі немає уроку з ID ' + wanted, null);
  } else if (catalog.length) {
    loadLesson(row || catalog[0], 'replace');
  } else {
    reportError('Каталог уроків порожній.', loadCatalog);
  }
}

async function loadCatalog() {
  message = 'Завантаження каталогу…';
  retry = null;
  renderLessons();
  try {
    const res = await fetch('catalog.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const rows = await res.json();
    if (!Array.isArray(rows) || !rows.every(r => r && typeof r.title === 'string' &&
        typeof r.video_id === 'string' && /^[\w-]+$/.test(r.video_id))) throw new Error('Некоректний каталог');
    catalog = rows;
    catalogReady = true;
    openLocation();
  } catch (error) {
    reportError('Не вдалося завантажити каталог: ' + error.message, loadCatalog);
  }
}

byId('btnListMenu').onclick = e => openMenu('lessonsPanel', e.currentTarget);
byId('btnSettings').onclick = e => openMenu('settingsPanel', e.currentTarget);
byId('btnSettingsClose').onclick = () => dlgSettings.close();
dlgSettings.addEventListener('close', () => {
  if (pendingLesson) {
    request?.abort();
    pendingLesson = '';
  }
  if (videoId && new URLSearchParams(location.search).get('video') !== videoId) {
    history.replaceState(null, '', lessonUrl(videoId));
  }
  opener?.focus();
});
for (const tab of tabs) tab.onclick = () => selectPanel(tab.dataset.panel);
filter.oninput = renderLessons;
retryButton.onclick = () => retry?.();
window.addEventListener('popstate', () => { if (catalogReady) openLocation(); });
initializePreferences();
loadCatalog();
syncWordsFromDb();
