(function () {
  const CONFIG_URL = 'config/main_menu.json';

  // Піктограми плиток: ключ = поле "icon" пункту в config/main_menu.json (24×24, лише stroke).
  const ICONS = {
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M8 7h7M8 11h5"/>',
    speak: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
    yt: '<rect x="2.5" y="5" width="19" height="14" rx="3.5"/><path d="M10 9.5v5l4.5-2.5z"/>',
    cards: '<rect x="6" y="7" width="14" height="13" rx="2"/><path d="M4 16V5a2 2 0 0 1 2-2h10"/><path d="M10 12h6M10 15h4"/>',
    trans: '<path d="M3 5h8M7 3v2M5 5c0 4 3 7 6 8M9 5c0 3-2 6-5 8"/><path d="M13 21l4-10 4 10M14.5 18h5"/>',
    rec: '<rect x="9" y="2.5" width="6" height="10" rx="3"/><path d="M5.5 10a6.5 6.5 0 0 0 13 0M12 16.5V19"/><path d="M4 21h3M9.5 21h5M17 21h3"/>',
    text: '<path d="M4 6h16M4 10h16M4 14h10M4 18h7"/><circle cx="18" cy="17" r="2.5"/><path d="M19.8 18.8 22 21"/>',
    pdf: '<path d="M6 2.5h8l5 5V21a.5.5 0 0 1-.5.5H6a.5.5 0 0 1-.5-.5V3a.5.5 0 0 1 .5-.5z"/><path d="M14 2.5V8h5"/><path d="M8.5 17v-4h1.5a1.2 1.2 0 0 1 0 2.5H8.5M13 13v4h1a2 2 0 0 0 0-4z"/>',
    phones: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="1.5"/><rect x="17" y="14" width="4" height="7" rx="1.5"/>'
  };

  const TILE_CSS = `
.mm-tiles{list-style:none;padding:0;margin:0 0 16px;display:grid;gap:12px;max-width:760px;
  grid-template-columns:repeat(auto-fill,minmax(150px,1fr));
  --mm-line:#dcd8ee;--mm-acc:#4a2fc4;--mm-accbg:#e6e0ff;--mm-hover:#f3f1fb;--mm-ink:#16161d}
@media (max-width:420px){.mm-tiles{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}}
.mm-tiles a.mm-tile{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:10px;height:100%;
  padding:18px 10px 16px;border:1px solid var(--mm-line);border-radius:18px;color:var(--mm-ink);text-align:center;
  text-decoration:none;-webkit-tap-highlight-color:transparent;transition:border-color .15s,background .15s,transform .15s}
.mm-tiles a.mm-tile:hover{border-color:var(--mm-acc);background:var(--mm-hover)}
.mm-tiles a.mm-tile:active{transform:scale(.97)}
.mm-tiles a.mm-tile:focus-visible{outline:3px solid var(--mm-acc);outline-offset:2px}
.mm-ic{width:64px;height:64px;border-radius:18px;background:var(--mm-accbg);color:var(--mm-acc);display:grid;place-items:center;flex:none}
.mm-ic svg{width:34px;height:34px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.mm-nm{font-size:15px;font-weight:600;line-height:1.25;overflow-wrap:anywhere}
@media (prefers-reduced-motion: reduce){.mm-tiles a.mm-tile{transition:none}}`;

  function ensureTileCss() {
    if (document.getElementById('mmTileCss')) return;
    const styleEl = document.createElement('style');
    styleEl.id = 'mmTileCss';
    styleEl.textContent = TILE_CSS;
    document.head.appendChild(styleEl);
  }

  function renderTile(item) {
    const linkEl = document.createElement('a');
    linkEl.className = 'mm-tile';
    linkEl.href = item.href;

    const icEl = document.createElement('span');
    icEl.className = 'mm-ic';
    // ICONS — сталі рядки з цього файлу, не дані з конфігу.
    icEl.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[item.icon]}</svg>`;

    const nmEl = document.createElement('span');
    nmEl.className = 'mm-nm';
    nmEl.textContent = item.label;

    linkEl.append(icEl, nmEl);
    return linkEl;
  }

  function renderPlain(item) {
    const linkEl = document.createElement('a');
    linkEl.href = item.href;
    linkEl.textContent = item.label;
    return linkEl;
  }

  function renderMainMenu(sections, rootEl) {
    rootEl.replaceChildren();

    for (const section of sections) {
      const titleEl = document.createElement('p');
      titleEl.textContent = section.title || '';
      rootEl.appendChild(titleEl);

      const items = section.items || [];
      // Плитки — лише коли кожен пункт розділу має відому піктограму.
      const tiles = items.length > 0 && items.every((item) => Object.hasOwn(ICONS, item.icon || ''));
      if (tiles) ensureTileCss();

      const listEl = document.createElement('ul');
      if (tiles) listEl.className = 'mm-tiles';
      for (const item of items) {
        const liEl = document.createElement('li');
        liEl.appendChild(tiles ? renderTile(item) : renderPlain(item));
        listEl.appendChild(liEl);
      }
      rootEl.appendChild(listEl);
    }
  }

  async function loadMainMenu() {
    const rootEl = document.getElementById('mainMenuRoot');
    if (!rootEl) return;

    try {
      const response = await fetch(CONFIG_URL, { cache: 'no-store' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      const sections = Array.isArray(data.sections) ? data.sections : [];
      renderMainMenu(sections, rootEl);
    } catch (err) {
      rootEl.replaceChildren();
      const errorEl = document.createElement('p');
      errorEl.textContent = `Failed to load menu config: ${String(err)}`;
      rootEl.appendChild(errorEl);
    }
  }

  if (typeof module === 'object' && module.exports) {
    module.exports = { ICONS };
  } else {
    document.addEventListener('DOMContentLoaded', loadMainMenu);
  }
})();
