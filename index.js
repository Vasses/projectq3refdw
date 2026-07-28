/**
 * Roblox Util Panel v4.0
 * -----------------------
 * A draggable, themeable utility panel for roblox.com pages.
 * Paste into the browser console, or use with iOS Shortcuts'
 * "Run JavaScript on Web Page" action (calls completion() at the end).
 *
 * Tabs: User, Item, Group, Badges, Game, Friends, Compare, History,
 *       Favorites, Convert, Tweaks, Settings, Nav
 *
 * Scope, on purpose: everything here either (a) reads PUBLIC Roblox API
 * data one lookup at a time, or (b) makes cosmetic/local changes to the
 * page you're currently on. Nothing automates gameplay or trading, does
 * bulk/mass scraping, or sends your data anywhere off this page. History
 * and Favorites are stored only in this browser's localStorage.
 */
(function () {
  'use strict';
  if (document.getElementById('ru-panel')) return;

  /* ---------- local storage helpers ---------- */
  function lsGet(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v == null ? fallback : JSON.parse(v);
    } catch (e) { return fallback; }
  }
  function lsSet(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* ignore */ }
  }

  /* ---------- theme presets ---------- */
  const THEMES = {
    dark:   { bg:'#1e1f26', bg2:'#111219', bg3:'#101017', border:'#2a2b33', text:'#eeeeee', muted:'#999999', accent:'#4d7fff' },
    amoled: { bg:'#000000', bg2:'#000000', bg3:'#0a0a0a', border:'#1a1a1a', text:'#eeeeee', muted:'#888888', accent:'#4d7fff' },
    hacker: { bg:'#04140a', bg2:'#02100a', bg3:'#071d10', border:'#123321', text:'#b8ffcf', muted:'#5fa07f', accent:'#22ff88' },
    light:  { bg:'#f4f5f7', bg2:'#e9eaee', bg3:'#ffffff', border:'#dcdde2', text:'#1a1a1a', muted:'#666666', accent:'#2f6fed' }
  };
  const SCALES = { small: { w: 300, f: 12 }, medium: { w: 340, f: 13 }, large: { w: 385, f: 14.5 } };

  const settings = Object.assign({
    theme: 'dark', accent: null, opacity: 100, scale: 'medium',
    persistTweaks: true, logHistory: true, soundFeedback: false,
    hotkeyEnabled: true, lockPosition: false
  }, lsGet('ru-settings-v1', {}));

  /* ---------- styles ---------- */
  const css = `
  #ru-panel{position:fixed;top:80px;right:20px;background:var(--ru-bg,#1e1f26);color:var(--ru-text,#eee);
    font:13px/1.4 -apple-system,Segoe UI,Roboto,sans-serif;border-radius:10px;
    box-shadow:0 8px 24px rgba(0,0,0,.5);z-index:999999;overflow:hidden;border:1px solid var(--ru-border,#333)}
  #ru-head{background:var(--ru-bg2,#111219);padding:8px 10px;display:flex;align-items:center;
    justify-content:space-between;cursor:grab;user-select:none}
  #ru-head b{font-size:13px;color:var(--ru-text,#fff)}
  #ru-head span{opacity:.6;font-size:11px}
  #ru-min{cursor:pointer;background:none;border:none;color:var(--ru-muted,#aaa);font-size:16px;padding:0 4px}
  #ru-tabs{display:flex;flex-wrap:wrap;background:var(--ru-bg2,#15161d);border-bottom:1px solid var(--ru-border,#2a2b33)}
  #ru-tabs button{flex:1 1 25%;min-width:25%;background:none;border:none;color:var(--ru-muted,#999);padding:7px 0;
    font-size:10.5px;cursor:pointer;border-bottom:2px solid transparent}
  #ru-tabs button.active{color:var(--ru-text,#fff);border-bottom-color:var(--ru-accent,#4d7fff);background:var(--ru-bg3,#1a1b23)}
  #ru-body{padding:10px;max-height:440px;overflow-y:auto}
  #ru-body.hidden,#ru-tabs.hidden{display:none}
  .ru-row{display:flex;gap:6px;margin-bottom:6px}
  .ru-row input,.ru-row select{flex:1;background:var(--ru-bg3,#101017);border:1px solid var(--ru-border,#333);color:var(--ru-text,#eee);
    padding:6px 8px;border-radius:6px;font-size:12px}
  .ru-hint{font-size:10.5px;opacity:.5;margin:-2px 0 6px 2px}
  .ru-btn{background:var(--ru-accent,#4d7fff);border:none;color:#fff;padding:6px 10px;border-radius:6px;
    cursor:pointer;font-size:12px;white-space:nowrap}
  .ru-btn.gray{background:var(--ru-bg3,#33343e);color:var(--ru-text,#eee);border:1px solid var(--ru-border,#333)}
  .ru-btn.full{width:100%;margin-bottom:6px}
  .ru-btn.small{padding:3px 7px;font-size:10.5px}
  .ru-card{background:var(--ru-bg3,#101017);border:1px solid var(--ru-border,#2a2b33);border-radius:8px;padding:8px;margin-top:6px}
  .ru-card img{border-radius:6px;max-width:100%;display:block;margin:4px 0}
  .ru-card small{opacity:.6}
  .ru-badges{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
  .ru-badges div{text-align:center;width:64px;font-size:10px}
  .ru-badges img{width:64px;height:64px;border-radius:6px}
  .ru-group-label{font-size:10.5px;opacity:.55;text-transform:uppercase;letter-spacing:.04em;margin:10px 0 4px 2px}
  .ru-group-label:first-child{margin-top:0}
  .ru-toggle{display:flex;align-items:center;justify-content:space-between;
    background:var(--ru-bg3,#101017);border:1px solid var(--ru-border,#2a2b33);border-radius:8px;padding:8px 10px;margin-bottom:6px}
  .ru-toggle span{font-size:12px}
  .ru-switch{width:36px;height:20px;background:#333;border-radius:10px;position:relative;cursor:pointer;flex-shrink:0}
  .ru-switch.on{background:var(--ru-accent,#4d7fff)}
  .ru-switch i{position:absolute;top:2px;left:2px;width:16px;height:16px;background:#fff;border-radius:50%;transition:left .15s}
  .ru-switch.on i{left:18px}
  #ru-status{font-size:11px;opacity:.7;margin-top:4px}
  .ru-navgrid{display:grid;grid-template-columns:1fr 1fr;gap:6px}
  .ru-cmp{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  .ru-hist-item{display:flex;justify-content:space-between;align-items:center;background:var(--ru-bg3,#101017);
    border:1px solid var(--ru-border,#2a2b33);border-radius:6px;padding:6px 8px;margin-bottom:5px;font-size:11.5px}
  .ru-settings-row{display:flex;align-items:center;justify-content:space-between;
    background:var(--ru-bg3,#101017);border:1px solid var(--ru-border,#2a2b33);border-radius:8px;padding:8px 10px;margin-bottom:6px}
  .ru-swatches{display:flex;gap:6px}
  .ru-swatch{width:22px;height:22px;border-radius:50%;cursor:pointer;border:2px solid transparent;transition:transform .15s}
  .ru-swatch.active{border-color:var(--ru-text,#fff)}
  .ru-swatch:hover{transform:scale(1.2)}

  /* ---------- animations ---------- */
  @keyframes ru-panelIn{0%{opacity:0;transform:translateY(-16px) scale(.96)}100%{opacity:1;transform:translateY(0) scale(1)}}
  @keyframes ru-fadeSlide{0%{opacity:0;transform:translateY(6px)}100%{opacity:1;transform:translateY(0)}}
  @keyframes ru-cardIn{0%{opacity:0;transform:translateY(8px) scale(.98)}100%{opacity:1;transform:translateY(0) scale(1)}}
  @keyframes ru-spin{to{transform:rotate(360deg)}}
  @keyframes ru-spinReverse{to{transform:rotate(-360deg)}}
  @keyframes ru-pulseGlow{0%,100%{box-shadow:0 0 6px 0 #4d7fff}50%{box-shadow:0 0 20px 5px #4d7fff}}
  @keyframes ru-shimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}
  @keyframes ru-dotPulse{0%,80%,100%{opacity:.25;transform:scale(.7)}40%{opacity:1;transform:scale(1)}}
  @keyframes ru-float{0%,100%{transform:translateY(0) translateX(0)}50%{transform:translateY(-14px) translateX(6px)}}
  @keyframes ru-ripple{to{transform:scale(3);opacity:0}}
  @keyframes ru-barSweep{0%{transform:translateX(-120%)}100%{transform:translateX(220%)}}

  #ru-panel{animation:ru-panelIn .45s cubic-bezier(.2,.9,.3,1.2)}
  #ru-tabs button{transition:color .2s,background .2s}
  #ru-body{animation:ru-fadeSlide .22s ease}
  .ru-card{animation:ru-cardIn .35s ease}
  .ru-toggle,.ru-hist-item{animation:ru-fadeSlide .3s ease}
  .ru-switch{transition:background .2s,transform .1s}
  .ru-switch:active{transform:scale(.88)}
  .ru-switch.on i{box-shadow:0 0 6px var(--ru-accent,#4d7fff)}
  .ru-btn{position:relative;overflow:hidden;transition:transform .12s,box-shadow .2s,filter .2s}
  .ru-btn:hover{filter:brightness(1.12);box-shadow:0 0 10px 0 var(--ru-accent,#4d7fff)}
  .ru-btn:active{transform:scale(.95)}
  .ru-ripple{position:absolute;border-radius:50%;background:rgba(255,255,255,.5);transform:scale(0);
    animation:ru-ripple .5s ease-out;pointer-events:none}
  #ru-min{transition:transform .2s}
  #ru-min:hover{transform:scale(1.25) rotate(10deg)}

  /* ---------- loading screen ---------- */
  #ru-loader{position:fixed;top:0;left:0;right:0;bottom:0;z-index:1000000;
    background:radial-gradient(circle at 50% 38%,#1a1c26 0%,#07070b 75%);
    display:flex;align-items:center;justify-content:center;flex-direction:column;
    font-family:-apple-system,Segoe UI,Roboto,sans-serif;overflow:hidden;transition:opacity .4s ease}
  #ru-loader.ru-loader-out{opacity:0;pointer-events:none}
  .ru-loader-particles{position:absolute;inset:0;overflow:hidden}
  .ru-particle{position:absolute;border-radius:50%;opacity:.55;animation-name:ru-float;animation-timing-function:ease-in-out;animation-iteration-count:infinite}
  .ru-loader-core{position:relative;width:120px;height:120px;display:flex;align-items:center;justify-content:center}
  .ru-loader-ring{position:absolute;inset:0;border-radius:50%;border:3px solid transparent}
  .ru-loader-ring.r1{border-top-color:#4d7fff;border-right-color:#4d7fff;animation:ru-spin 1.1s linear infinite}
  .ru-loader-ring.r2{inset:14px;border-bottom-color:#22ff88;border-left-color:#22ff88;animation:ru-spinReverse 1.6s linear infinite}
  .ru-loader-ring.r3{inset:28px;border-top-color:#ff4d6d;border-left-color:#ff4d6d;animation:ru-spin 2.1s linear infinite}
  .ru-loader-logo{position:relative;font-weight:700;font-size:15px;color:#fff;letter-spacing:.05em;
    animation:ru-pulseGlow 1.8s ease-in-out infinite;border-radius:50%;width:52px;height:52px;
    display:flex;align-items:center;justify-content:center;background:#101017}
  .ru-loader-title{margin-top:22px;font-size:16px;font-weight:700;letter-spacing:.05em;
    background:linear-gradient(90deg,#4d7fff,#22ff88,#ff4d6d,#4d7fff);background-size:300% 100%;
    -webkit-background-clip:text;background-clip:text;color:transparent;animation:ru-shimmer 2.4s linear infinite}
  .ru-loader-sub{margin-top:8px;color:#8a8b96;font-size:11px;letter-spacing:.03em;min-height:14px;display:flex;align-items:center;gap:6px}
  .ru-loader-dots span{display:inline-block;width:5px;height:5px;border-radius:50%;background:#8a8b96;
    margin:0 1px;animation:ru-dotPulse 1.2s ease-in-out infinite}
  .ru-loader-dots span:nth-child(2){animation-delay:.15s}
  .ru-loader-dots span:nth-child(3){animation-delay:.3s}
  .ru-loader-bar{position:relative;width:180px;height:3px;background:#1d1e26;border-radius:2px;margin-top:18px;overflow:hidden}
  .ru-loader-bar i{position:absolute;top:0;bottom:0;left:0;width:35%;
    background:linear-gradient(90deg,transparent,#4d7fff,#22ff88,transparent);
    animation:ru-barSweep 1.1s ease-in-out infinite}
  .ru-loader-pct{margin-top:8px;color:#5c5d68;font-size:10.5px;letter-spacing:.08em;font-variant-numeric:tabular-nums}
  .ru-loader-title{animation:ru-shimmer 2.4s linear infinite, ru-titleJitter 4s ease-in-out infinite}
  @keyframes ru-titleJitter{0%,92%,100%{transform:translate(0,0)}94%{transform:translate(-1px,.5px)}96%{transform:translate(1px,-.5px)}98%{transform:translate(-.5px,0)}}

  /* ---------- pranks ---------- */
  @keyframes ru-shake{10%,90%{transform:translate3d(-1px,0,0)}20%,80%{transform:translate3d(2px,0,0)}
    30%,50%,70%{transform:translate3d(-4px,0,0)}40%,60%{transform:translate3d(4px,0,0)}}
  @keyframes ru-wobble{0%,100%{transform:rotate(0deg)}50%{transform:rotate(.5deg)}}
  @keyframes ru-hueRotate{0%{filter:hue-rotate(0deg)}100%{filter:hue-rotate(360deg)}}
  @keyframes ru-emojiFall{0%{transform:translateY(-40px) rotate(0deg);opacity:1}100%{transform:translateY(110vh) rotate(360deg);opacity:.9}}
  @keyframes ru-toastIn{0%{opacity:0;transform:translate(-50%,12px)}100%{opacity:1;transform:translate(-50%,0)}}
  @keyframes ru-trailFade{0%{opacity:.9;transform:translate(-50%,-50%) scale(1)}100%{opacity:0;transform:translate(-50%,-50%) scale(.2)}}
  html.ru-prank-shake{animation:ru-shake .5s ease}
  html.ru-prank-wobble{animation:ru-wobble 2.6s ease-in-out infinite}
  html.ru-prank-hue{animation:ru-hueRotate 9s linear infinite}
  html.ru-prank-upsidedown body > *:not(#ru-panel):not(#ru-loader){transform:rotate(180deg)}
  html.ru-prank-comicsans body,html.ru-prank-comicsans body *:not(#ru-panel):not(#ru-panel *){font-family:'Comic Sans MS','Comic Sans',cursive!important}
  .ru-fx-canvas{position:fixed;inset:0;z-index:999998;pointer-events:none}
  .ru-trail-dot{position:fixed;width:9px;height:9px;border-radius:50%;z-index:999998;pointer-events:none;
    animation:ru-trailFade .6s ease-out forwards}
  .ru-toast{position:fixed;left:50%;bottom:26px;transform:translate(-50%,0);background:#101017;color:#eee;
    border:1px solid #2a2b33;padding:10px 16px;border-radius:20px;font-size:12.5px;z-index:1000001;
    box-shadow:0 6px 18px rgba(0,0,0,.4);animation:ru-toastIn .3s ease;transition:opacity .4s,transform .4s}
  `;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  /* ---------- panel skeleton ---------- */
  const panel = document.createElement('div');
  panel.id = 'ru-panel';
  panel.innerHTML = `
    <div id="ru-head">
      <div><b>Roblox Util</b> <span>v4.0</span></div>
      <button id="ru-min">–</button>
    </div>
    <div id="ru-tabs">
      <button data-tab="user" class="active">User</button>
      <button data-tab="item">Item</button>
      <button data-tab="group">Group</button>
      <button data-tab="badges">Badges</button>
      <button data-tab="game">Game</button>
      <button data-tab="friends">Friends</button>
      <button data-tab="compare">Compare</button>
      <button data-tab="history">History</button>
      <button data-tab="favorites">Favs</button>
      <button data-tab="convert">Convert</button>
      <button data-tab="tweaks">Tweaks</button>
      <button data-tab="pranks">Pranks</button>
      <button data-tab="settings">Settings</button>
      <button data-tab="nav">Nav</button>
    </div>
    <div id="ru-body"></div>
  `;
  panel.style.display = 'none';
  document.body.appendChild(panel);

  /* ---------- loading screen ---------- */
  const loader = document.createElement('div');
  loader.id = 'ru-loader';
  const particleColors = ['#4d7fff', '#22ff88', '#ff4d6d', '#ffb84d', '#c77dff', '#ffffff'];
  const particlesHtml = Array.from({ length: 24 }).map(() => {
    const size = (2 + Math.random() * 5).toFixed(1);
    const left = (Math.random() * 100).toFixed(1);
    const top = (Math.random() * 100).toFixed(1);
    const dur = (2.2 + Math.random() * 3).toFixed(2);
    const delay = (Math.random() * 2).toFixed(2);
    const color = particleColors[Math.floor(Math.random() * particleColors.length)];
    return `<div class="ru-particle" style="width:${size}px;height:${size}px;left:${left}%;top:${top}%;
      background:${color};animation-duration:${dur}s;animation-delay:${delay}s"></div>`;
  }).join('');
  loader.innerHTML = `
    <div class="ru-loader-particles">${particlesHtml}</div>
    <div class="ru-loader-core">
      <div class="ru-loader-ring r1"></div>
      <div class="ru-loader-ring r2"></div>
      <div class="ru-loader-ring r3"></div>
      <div class="ru-loader-logo">RU</div>
    </div>
    <div class="ru-loader-title">ROBLOX UTIL</div>
    <div class="ru-loader-sub" id="ru-loader-sub">
      <span id="ru-loader-msg">Booting panel</span>
      <span class="ru-loader-dots"><span></span><span></span><span></span></span>
    </div>
    <div class="ru-loader-bar"><i></i></div>
    <div class="ru-loader-pct" id="ru-loader-pct">0%</div>
  `;
  document.body.appendChild(loader);

  const loaderMessages = [
    'Booting panel', 'Warming up the API client', 'Polishing the buttons', 'Aligning the pixels',
    'Spinning up tabs', 'Caffeinating the servers', 'Untangling the wires', 'Buffing the icons',
    'Negotiating with Roblox', 'Herding the pixels', 'Reticulating splines', 'Almost there'
  ];
  let loaderMsgIndex = 0;
  const loaderMsgTimer = setInterval(() => {
    loaderMsgIndex = (loaderMsgIndex + 1) % loaderMessages.length;
    const el = document.getElementById('ru-loader-msg');
    if (el) el.textContent = loaderMessages[loaderMsgIndex];
  }, 420);

  const LOAD_DURATION = 4200;
  const loadStart = Date.now();
  const loaderPctTimer = setInterval(() => {
    const elapsed = Date.now() - loadStart;
    const pct = Math.min(100, Math.round((elapsed / LOAD_DURATION) * 100));
    const el = document.getElementById('ru-loader-pct');
    if (el) el.textContent = pct + '%';
  }, 60);

  function finishLoading() {
    clearInterval(loaderMsgTimer);
    clearInterval(loaderPctTimer);
    const pctEl = document.getElementById('ru-loader-pct');
    if (pctEl) pctEl.textContent = '100%';
    loader.classList.add('ru-loader-out');
    setTimeout(() => {
      loader.remove();
      panel.style.display = '';
    }, 420);
  }
  setTimeout(finishLoading, LOAD_DURATION);

  function applyTheme(name) {
    const t = THEMES[name] || THEMES.dark;
    panel.style.setProperty('--ru-bg', t.bg);
    panel.style.setProperty('--ru-bg2', t.bg2);
    panel.style.setProperty('--ru-bg3', t.bg3);
    panel.style.setProperty('--ru-border', t.border);
    panel.style.setProperty('--ru-text', t.text);
    panel.style.setProperty('--ru-muted', t.muted);
    panel.style.setProperty('--ru-accent', settings.accent || t.accent);
  }
  function applyOpacity(v) { panel.style.opacity = String(v / 100); }
  function applyScale(name) {
    const s = SCALES[name] || SCALES.medium;
    panel.style.width = s.w + 'px';
    panel.style.fontSize = s.f + 'px';
  }
  applyTheme(settings.theme);
  applyOpacity(settings.opacity);
  applyScale(settings.scale);

  function beep(ok) {
    if (!settings.soundFeedback) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.value = ok ? 880 : 220;
      o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.05, ctx.currentTime);
      o.start(); o.stop(ctx.currentTime + 0.08);
    } catch (e) { /* ignore */ }
  }

  const body = panel.querySelector('#ru-body');
  const tabsBar = panel.querySelector('#ru-tabs');
  const minBtn = panel.querySelector('#ru-min');
  let minimized = false;
  function toggleMinimize() {
    minimized = !minimized;
    body.classList.toggle('hidden', minimized);
    tabsBar.classList.toggle('hidden', minimized);
    minBtn.textContent = minimized ? '+' : '–';
  }
  minBtn.onclick = toggleMinimize;

  document.addEventListener('keydown', (e) => {
    if (settings.hotkeyEnabled && e.altKey && e.key.toLowerCase() === 'k') toggleMinimize();
  });

  /* ---------- drag ---------- */
  (function makeDraggable(handle, el) {
    let ox, oy, dragging = false;
    handle.addEventListener('mousedown', (e) => {
      if (settings.lockPosition) return;
      dragging = true; ox = e.clientX - el.offsetLeft; oy = e.clientY - el.offsetTop;
      handle.style.cursor = 'grabbing';
    });
    handle.addEventListener('touchstart', (e) => {
      if (settings.lockPosition) return;
      const t = e.touches[0]; dragging = true; ox = t.clientX - el.offsetLeft; oy = t.clientY - el.offsetTop;
    }, { passive: true });
    window.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      el.style.left = (e.clientX - ox) + 'px'; el.style.top = (e.clientY - oy) + 'px'; el.style.right = 'auto';
    });
    window.addEventListener('touchmove', (e) => {
      if (!dragging) return;
      const t = e.touches[0];
      el.style.left = (t.clientX - ox) + 'px'; el.style.top = (t.clientY - oy) + 'px'; el.style.right = 'auto';
    }, { passive: true });
    window.addEventListener('mouseup', () => { dragging = false; handle.style.cursor = 'grab'; });
    window.addEventListener('touchend', () => { dragging = false; });
  })(panel.querySelector('#ru-head'), panel);

  /* ---------- generic helpers ---------- */
  async function j(url, opts) {
    const r = await fetch(url, Object.assign({ credentials: 'include' }, opts));
    if (!r.ok) throw new Error(r.status + ' ' + r.statusText);
    return r.json();
  }
  function copy(text, btn) {
    try {
      navigator.clipboard.writeText(text).then(() => {
        const old = btn.textContent; btn.textContent = 'Copied!'; setTimeout(() => (btn.textContent = old), 900);
      });
    } catch (e) { btn.textContent = 'Copy failed'; }
  }
  function fmt(n) { return n == null ? '—' : Number(n).toLocaleString(); }
  function status(el, msg) { el.textContent = msg; }

  /* ripple feedback on any button click inside the panel */
  panel.addEventListener('click', (e) => {
    const btn = e.target.closest('.ru-btn, #ru-tabs button');
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const ripple = document.createElement('span');
    const size = Math.max(rect.width, rect.height) * 1.4;
    ripple.className = 'ru-ripple';
    ripple.style.width = ripple.style.height = size + 'px';
    ripple.style.left = (e.clientX - rect.left - size / 2) + 'px';
    ripple.style.top = (e.clientY - rect.top - size / 2) + 'px';
    const prevPosition = getComputedStyle(btn).position;
    if (prevPosition === 'static') btn.style.position = 'relative';
    btn.style.overflow = 'hidden';
    btn.appendChild(ripple);
    setTimeout(() => ripple.remove(), 500);
  });

  function extractId(raw, type) {
    const val = (raw || '').trim();
    if (!val) return val;
    if (!/roblox\.com/i.test(val)) return val;
    try {
      const url = new URL(val.startsWith('http') ? val : 'https://' + val);
      const path = url.pathname;
      const patterns = {
        user: [/\/users\/(\d+)/i, /user\.aspx\?id=(\d+)/i, /userId=(\d+)/i],
        item: [/\/catalog\/(\d+)/i, /assetId=(\d+)/i],
        group: [/\/groups\/(\d+)/i, /gid=(\d+)/i],
        game: [/\/games\/(\d+)/i, /placeId=(\d+)/i]
      };
      const list = patterns[type] || [];
      for (const re of list) { const m = (path + url.search).match(re); if (m) return m[1]; }
    } catch (e) { /* fall through */ }
    return val;
  }
  function urlHint(example) {
    return `<div class="ru-hint">Accepts an ID, username, or a pasted URL like ${example}</div>`;
  }

  /* ---------- history & favorites ---------- */
  function addHistory(type, label, id) {
    if (!settings.logHistory) return;
    const list = lsGet('ru-history-v1', []);
    list.unshift({ type, label, id, ts: Date.now() });
    lsSet('ru-history-v1', list.slice(0, 50));
  }
  function isFavorite(type, id) {
    return lsGet('ru-favorites-v1', []).some((f) => f.type === type && f.id === id);
  }
  function toggleFavorite(type, id, label, btn) {
    let list = lsGet('ru-favorites-v1', []);
    if (isFavorite(type, id)) {
      list = list.filter((f) => !(f.type === type && f.id === id));
      if (btn) btn.textContent = '☆ Save';
    } else {
      list.unshift({ type, id, label, ts: Date.now() });
      if (btn) btn.textContent = '★ Saved';
    }
    lsSet('ru-favorites-v1', list.slice(0, 100));
  }
  function favButton(type, id, label) {
    const saved = isFavorite(type, id);
    return `<button class="ru-btn gray small" data-fav="${type}:${id}" data-label="${label.replace(/"/g, '&quot;')}">${saved ? '★ Saved' : '☆ Save'}</button>`;
  }
  function wireFavButtons(container) {
    container.querySelectorAll('[data-fav]').forEach((btn) => {
      btn.onclick = () => {
        const [type, id] = btn.dataset.fav.split(':');
        toggleFavorite(type, id, btn.dataset.label, btn);
      };
    });
  }

  /* ---------- tab: USER ---------- */
  function renderUserTab() {
    body.innerHTML = `
      <div class="ru-row">
        <input id="u-input" placeholder="Username, User ID, or profile URL">
        <button class="ru-btn" id="u-go">Lookup</button>
      </div>
      ${urlHint('roblox.com/users/123/profile')}
      <div id="ru-status"></div>
      <div id="u-result"></div>
    `;
    const input = body.querySelector('#u-input');
    const statusEl = body.querySelector('#ru-status');
    const result = body.querySelector('#u-result');

    body.querySelector('#u-go').onclick = async () => {
      const val = extractId(input.value.trim(), 'user');
      if (!val) return;
      status(statusEl, 'Looking up...'); result.innerHTML = '';
      try {
        let userId = /^\d+$/.test(val) ? val : null;
        if (!userId) {
          const search = await j('https://users.roblox.com/v1/usernames/users', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ usernames: [val], excludeBannedUsers: false })
          });
          if (!search.data || !search.data.length) throw new Error('User not found');
          userId = search.data[0].id;
        }
        const [profile, thumb] = await Promise.all([
          j(`https://users.roblox.com/v1/users/${userId}`),
          j(`https://thumbnails.roblox.com/v1/users/avatar?userIds=${userId}&size=150x150&format=Png`)
        ]);
        const avatarUrl = thumb.data && thumb.data[0] ? thumb.data[0].imageUrl : '';
        result.innerHTML = `
          <div class="ru-card">
            <img src="${avatarUrl}" width="100">
            <div><b>${profile.name}</b> ${profile.hasVerifiedBadge ? '✅' : ''}</div>
            <div><small>Display: ${profile.displayName}</small></div>
            <div><small>ID: ${profile.id}</small></div>
            <div><small>Joined: ${new Date(profile.created).toLocaleDateString()}</small></div>
            <div style="margin-top:6px">${(profile.description || '').slice(0, 200) || '<i>No description</i>'}</div>
            <div class="ru-row" style="margin-top:8px">
              <button class="ru-btn gray small" id="u-copy-id">Copy ID</button>
              <button class="ru-btn gray small" id="u-copy-link">Copy Link</button>
              ${favButton('user', String(profile.id), profile.name)}
            </div>
          </div>
        `;
        body.querySelector('#u-copy-id').onclick = (e) => copy(String(profile.id), e.target);
        body.querySelector('#u-copy-link').onclick = (e) => copy(`https://www.roblox.com/users/${profile.id}/profile`, e.target);
        wireFavButtons(result);
        addHistory('user', profile.name, String(profile.id));
        status(statusEl, ''); beep(true);
      } catch (err) { status(statusEl, 'Error: ' + err.message); beep(false); }
    };
  }

  /* ---------- tab: ITEM ---------- */
  function renderItemTab() {
    body.innerHTML = `
      <div class="ru-row">
        <input id="i-input" placeholder="Item/Asset ID or catalog URL">
        <button class="ru-btn" id="i-go">Lookup</button>
      </div>
      ${urlHint('roblox.com/catalog/123/Name')}
      <div id="ru-status"></div>
      <div id="i-result"></div>
    `;
    const input = body.querySelector('#i-input');
    const statusEl = body.querySelector('#ru-status');
    const result = body.querySelector('#i-result');

    body.querySelector('#i-go').onclick = async () => {
      const id = extractId(input.value.trim(), 'item');
      if (!/^\d+$/.test(id)) return status(statusEl, 'Enter a numeric item ID or catalog URL');
      status(statusEl, 'Looking up...'); result.innerHTML = '';
      try {
        const info = await j(`https://economy.roblox.com/v2/assets/${id}/details`);
        const thumb = await j(`https://thumbnails.roblox.com/v1/assets?assetIds=${id}&size=150x150&format=Png`);
        const img = thumb.data && thumb.data[0] ? thumb.data[0].imageUrl : '';
        result.innerHTML = `
          <div class="ru-card">
            <img src="${img}" width="100">
            <div><b>${info.Name}</b></div>
            <div><small>Creator: ${info.Creator ? info.Creator.Name : 'Unknown'}</small></div>
            <div>Price: ${info.PriceInRobux != null ? fmt(info.PriceInRobux) + ' R$' : 'Not for sale'}</div>
            <div>For sale: ${info.IsForSale ? 'Yes' : 'No'}</div>
            <div><small>Created: ${info.Created ? new Date(info.Created).toLocaleDateString() : '—'}</small></div>
            <div><small>Updated: ${info.Updated ? new Date(info.Updated).toLocaleDateString() : '—'}</small></div>
            <div class="ru-row" style="margin-top:8px">
              <button class="ru-btn gray small" id="i-copy-id">Copy ID</button>
              ${favButton('item', id, info.Name)}
            </div>
          </div>
        `;
        body.querySelector('#i-copy-id').onclick = (e) => copy(id, e.target);
        wireFavButtons(result);
        addHistory('item', info.Name, id);
        status(statusEl, ''); beep(true);
      } catch (err) { status(statusEl, 'Error: item not found or endpoint blocked'); beep(false); }
    };
  }

  /* ---------- tab: GROUP ---------- */
  function renderGroupTab() {
    body.innerHTML = `
      <div class="ru-row">
        <input id="g-input" placeholder="Group ID or group URL">
        <button class="ru-btn" id="g-go">Lookup</button>
      </div>
      ${urlHint('roblox.com/groups/123/Name')}
      <div id="ru-status"></div>
      <div id="g-result"></div>
    `;
    const input = body.querySelector('#g-input');
    const statusEl = body.querySelector('#ru-status');
    const result = body.querySelector('#g-result');

    body.querySelector('#g-go').onclick = async () => {
      const id = extractId(input.value.trim(), 'group');
      if (!/^\d+$/.test(id)) return status(statusEl, 'Enter a numeric group ID or group URL');
      status(statusEl, 'Looking up...'); result.innerHTML = '';
      try {
        const g = await j(`https://groups.roblox.com/v1/groups/${id}`);
        result.innerHTML = `
          <div class="ru-card">
            <div><b>${g.name}</b></div>
            <div><small>Members: ${fmt(g.memberCount)}</small></div>
            <div><small>Owner: ${g.owner ? g.owner.username : 'None'}</small></div>
            <div style="margin-top:6px">${g.shout ? '"' + g.shout.body.slice(0, 150) + '"' : '<i>No shout</i>'}</div>
            <div class="ru-row" style="margin-top:8px">${favButton('group', id, g.name)}</div>
          </div>
        `;
        wireFavButtons(result);
        addHistory('group', g.name, id);
        status(statusEl, ''); beep(true);
      } catch (err) { status(statusEl, 'Error: ' + err.message); beep(false); }
    };
  }

  /* ---------- tab: BADGES ---------- */
  function renderBadgesTab() {
    body.innerHTML = `
      <div class="ru-row">
        <input id="b-input" placeholder="User ID or profile URL">
        <button class="ru-btn" id="b-go">Fetch</button>
      </div>
      ${urlHint('roblox.com/users/123/profile')}
      <div id="ru-status"></div>
      <div class="ru-badges" id="b-result"></div>
    `;
    const input = body.querySelector('#b-input');
    const statusEl = body.querySelector('#ru-status');
    const result = body.querySelector('#b-result');

    body.querySelector('#b-go').onclick = async () => {
      const id = extractId(input.value.trim(), 'user');
      if (!/^\d+$/.test(id)) return status(statusEl, 'Enter a numeric user ID or profile URL');
      status(statusEl, 'Fetching badges...'); result.innerHTML = '';
      try {
        const data = await j(`https://badges.roblox.com/v1/users/${id}/badges?limit=10&sortOrder=Desc`);
        result.innerHTML = data.data.map((b) => `
          <div>
            <img src="${b.iconImageId ? 'https://www.roblox.com/asset-thumbnail/image?assetId=' + b.iconImageId + '&width=150&height=150&format=png' : ''}">
            <div>${b.name.slice(0, 20)}</div>
          </div>
        `).join('');
        addHistory('badges', 'User ' + id, id);
        status(statusEl, data.data.length ? '' : 'No badges found'); beep(true);
      } catch (err) { status(statusEl, 'Error: ' + err.message); beep(false); }
    };
  }

  /* ---------- tab: GAME ---------- */
  async function fetchGame(rawId) {
    const id = extractId(rawId, 'game');
    if (!/^\d+$/.test(id)) throw new Error('Enter a numeric place/universe ID or game URL');
    let universeId = id;
    try {
      const conv = await j(`https://apis.roblox.com/universes/v1/places/${id}/universe`);
      if (conv && conv.universeId) universeId = conv.universeId;
    } catch (e) { /* assume already a universe id */ }
    const g = await j(`https://games.roblox.com/v1/games?universeIds=${universeId}`);
    const info = g.data && g.data[0];
    if (!info) throw new Error('Game not found');
    const thumb = await j(`https://thumbnails.roblox.com/v1/games/icons?universeIds=${universeId}&size=150x150&format=Png`);
    const img = thumb.data && thumb.data[0] ? thumb.data[0].imageUrl : '';
    return { info, universeId, img };
  }

  function renderGameTab() {
    body.innerHTML = `
      <div class="ru-row">
        <input id="ga-input" placeholder="Place/Universe ID or game URL">
        <button class="ru-btn" id="ga-go">Lookup</button>
      </div>
      ${urlHint('roblox.com/games/123/Title')}
      <div id="ru-status"></div>
      <div id="ga-result"></div>
    `;
    const input = body.querySelector('#ga-input');
    const statusEl = body.querySelector('#ru-status');
    const result = body.querySelector('#ga-result');

    body.querySelector('#ga-go').onclick = async () => {
      status(statusEl, 'Looking up...'); result.innerHTML = '';
      try {
        const { info, universeId, img } = await fetchGame(input.value.trim());
        result.innerHTML = `
          <div class="ru-card">
            <img src="${img}" width="100">
            <div><b>${info.name}</b></div>
            <div><small>By: ${info.creator ? info.creator.name : 'Unknown'}</small></div>
            <div>Playing now: ${fmt(info.playing)}</div>
            <div>Visits: ${fmt(info.visits)}</div>
            <div>Favorites: ${fmt(info.favoritedCount)}</div>
            <div class="ru-row" style="margin-top:8px">
              <button class="ru-btn gray small" id="ga-copy-id">Copy Universe ID</button>
              ${favButton('game', String(universeId), info.name)}
            </div>
          </div>
        `;
        body.querySelector('#ga-copy-id').onclick = (e) => copy(String(universeId), e.target);
        wireFavButtons(result);
        addHistory('game', info.name, String(universeId));
        status(statusEl, ''); beep(true);
      } catch (err) { status(statusEl, 'Error: ' + err.message); beep(false); }
    };
  }

  /* ---------- tab: FRIENDS ---------- */
  function renderFriendsTab() {
    body.innerHTML = `
      <div class="ru-row">
        <input id="f-input" placeholder="User ID or profile URL">
        <button class="ru-btn" id="f-go">Fetch</button>
      </div>
      ${urlHint('roblox.com/users/123/profile')}
      <div id="ru-status"></div>
      <div id="f-result"></div>
    `;
    const input = body.querySelector('#f-input');
    const statusEl = body.querySelector('#ru-status');
    const result = body.querySelector('#f-result');

    body.querySelector('#f-go').onclick = async () => {
      const id = extractId(input.value.trim(), 'user');
      if (!/^\d+$/.test(id)) return status(statusEl, 'Enter a numeric user ID or profile URL');
      status(statusEl, 'Fetching...'); result.innerHTML = '';
      try {
        const count = await j(`https://friends.roblox.com/v1/users/${id}/friends/count`);
        const followers = await j(`https://friends.roblox.com/v1/users/${id}/followers/count`).catch(() => null);
        result.innerHTML = `
          <div class="ru-card">
            <div>Friends: ${fmt(count.count)}</div>
            <div>Followers: ${followers ? fmt(followers.count) : '—'}</div>
            <div><small>Note: live online-status requires an authenticated presence call and may be blocked by CORS.</small></div>
          </div>
        `;
        addHistory('friends', 'User ' + id, id);
        status(statusEl, ''); beep(true);
      } catch (err) { status(statusEl, 'Error: ' + err.message); beep(false); }
    };
  }

  /* ---------- tab: COMPARE ---------- */
  function renderCompareTab() {
    body.innerHTML = `
      <div class="ru-row">
        <select id="cmp-type">
          <option value="item">Items</option>
          <option value="user">Users</option>
          <option value="game">Games</option>
        </select>
      </div>
      <div class="ru-row"><input id="cmp-a" placeholder="First ID/username/URL"></div>
      <div class="ru-row"><input id="cmp-b" placeholder="Second ID/username/URL"></div>
      <button class="ru-btn full" id="cmp-go">Compare</button>
      <div id="ru-status"></div>
      <div class="ru-cmp" id="cmp-result"></div>
    `;
    const typeSel = body.querySelector('#cmp-type');
    const aInput = body.querySelector('#cmp-a');
    const bInput = body.querySelector('#cmp-b');
    const statusEl = body.querySelector('#ru-status');
    const result = body.querySelector('#cmp-result');

    async function fetchItem(raw) {
      const id = extractId(raw.trim(), 'item');
      const info = await j(`https://economy.roblox.com/v2/assets/${id}/details`);
      return `<div class="ru-card"><b>${info.Name}</b><div>Price: ${info.PriceInRobux != null ? fmt(info.PriceInRobux) + ' R$' : 'N/A'}</div><div>For sale: ${info.IsForSale ? 'Yes' : 'No'}</div></div>`;
    }
    async function fetchUser(raw) {
      let val = extractId(raw.trim(), 'user');
      if (!/^\d+$/.test(val)) {
        const search = await j('https://users.roblox.com/v1/usernames/users', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ usernames: [val], excludeBannedUsers: false })
        });
        if (!search.data || !search.data.length) throw new Error('not found');
        val = search.data[0].id;
      }
      const profile = await j(`https://users.roblox.com/v1/users/${val}`);
      return `<div class="ru-card"><b>${profile.name}</b><div><small>ID: ${profile.id}</small></div><div><small>Joined: ${new Date(profile.created).toLocaleDateString()}</small></div></div>`;
    }
    async function fetchGameCard(raw) {
      const { info } = await fetchGame(raw.trim());
      return `<div class="ru-card"><b>${info.name}</b><div>Playing: ${fmt(info.playing)}</div><div>Visits: ${fmt(info.visits)}</div></div>`;
    }

    body.querySelector('#cmp-go').onclick = async () => {
      status(statusEl, 'Comparing...'); result.innerHTML = '';
      try {
        const fetcher = { item: fetchItem, user: fetchUser, game: fetchGameCard }[typeSel.value];
        const [a, b] = await Promise.all([fetcher(aInput.value), fetcher(bInput.value)]);
        result.innerHTML = a + b;
        status(statusEl, ''); beep(true);
      } catch (err) { status(statusEl, 'Error: ' + err.message); beep(false); }
    };
  }

  /* ---------- tab: HISTORY ---------- */
  function renderHistoryTab() {
    const list = lsGet('ru-history-v1', []);
    body.innerHTML = `
      <div class="ru-row">
        <button class="ru-btn gray" id="h-export">Export .txt</button>
        <button class="ru-btn gray" id="h-clear">Clear</button>
      </div>
      <div id="ru-status"></div>
      <div id="h-list"></div>
    `;
    const listEl = body.querySelector('#h-list');
    if (!list.length) {
      listEl.innerHTML = '<div class="ru-hint">No history yet — lookups appear here (toggle in Settings).</div>';
    } else {
      listEl.innerHTML = list.map((h) => `
        <div class="ru-hist-item">
          <span>[${h.type}] ${h.label}</span>
          <span><small>${new Date(h.ts).toLocaleTimeString()}</small></span>
        </div>
      `).join('');
    }
    body.querySelector('#h-export').onclick = () => {
      const text = list.map((h) => `${new Date(h.ts).toISOString()}\t${h.type}\t${h.label}\t${h.id}`).join('\n');
      const blob = new Blob([text || 'No history'], { type: 'text/plain' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'roblox-util-history.txt';
      a.click();
    };
    body.querySelector('#h-clear').onclick = () => { lsSet('ru-history-v1', []); renderHistoryTab(); };
  }

  /* ---------- tab: FAVORITES ---------- */
  function renderFavoritesTab() {
    const list = lsGet('ru-favorites-v1', []);
    body.innerHTML = `<div id="ru-status"></div><div id="fav-list"></div>`;
    const listEl = body.querySelector('#fav-list');
    if (!list.length) {
      listEl.innerHTML = '<div class="ru-hint">Nothing saved yet — use the ☆ Save button on a lookup result.</div>';
      return;
    }
    listEl.innerHTML = list.map((f) => `
      <div class="ru-hist-item">
        <span>[${f.type}] ${f.label} <small>(${f.id})</small></span>
        <button class="ru-btn gray small" data-unfav="${f.type}:${f.id}">Remove</button>
      </div>
    `).join('');
    listEl.querySelectorAll('[data-unfav]').forEach((btn) => {
      btn.onclick = () => {
        const [type, id] = btn.dataset.unfav.split(':');
        toggleFavorite(type, id, '');
        renderFavoritesTab();
      };
    });
  }

  /* ---------- tab: CONVERT ---------- */
  function renderConvertTab() {
    const savedRate = lsGet('ru-robux-rate', 0.0035);
    body.innerHTML = `
      <div class="ru-group-label">Robux → estimated value</div>
      <div class="ru-row"><input id="cv-robux" type="number" placeholder="Robux amount" value="1000"></div>
      <div class="ru-row"><input id="cv-rate" type="number" step="0.0001" placeholder="Value per Robux" value="${savedRate}"></div>
      <div class="ru-hint">This rate is not fetched live — set it yourself based on whatever exchange reference you trust, then it's remembered.</div>
      <div class="ru-card" id="cv-result"></div>
      <div class="ru-group-label">Selling fee estimate (30% marketplace cut)</div>
      <div class="ru-row"><input id="cv-sell" type="number" placeholder="Sale price in Robux" value="100"></div>
      <div class="ru-card" id="cv-sell-result"></div>
    `;
    function recalc() {
      const robux = parseFloat(body.querySelector('#cv-robux').value) || 0;
      const rate = parseFloat(body.querySelector('#cv-rate').value) || 0;
      lsSet('ru-robux-rate', rate);
      body.querySelector('#cv-result').innerHTML = `${fmt(robux)} R$ ≈ ${(robux * rate).toFixed(2)} (your unit)`;
    }
    function recalcSell() {
      const price = parseFloat(body.querySelector('#cv-sell').value) || 0;
      const proceeds = price * 0.7;
      body.querySelector('#cv-sell-result').innerHTML = `Sale price: ${fmt(price)} R$ → est. proceeds after ~30% fee: ${fmt(Math.round(proceeds))} R$`;
    }
    body.querySelector('#cv-robux').oninput = recalc;
    body.querySelector('#cv-rate').oninput = recalc;
    body.querySelector('#cv-sell').oninput = recalcSell;
    recalc(); recalcSell();
  }

  /* ---------- tab: TWEAKS ---------- */
  const defaultTweaks = {
    dark: false, invertimg: false, grayscale: false, highcontrast: false, sepia: false, nightblue: false,
    roundedcorners: false, bigfont: false, hugefont: false, widelayout: false, hidescrollbars: false,
    hideads: false, hidechat: false, hidefooter: false, hidesidebar: false, hiderecommended: false,
    hidenotifs: false, hidepremiumupsell: false, hidebanners: false, focusmode: false,
    hiderobuxbalance: false, hideonlinestatus: false, blurthumbnails: false,
    mutevideo: false, noautoplay: false, noanim: false, allowselect: false, allowrightclick: false,
    disablehover: false, crispimages: false,
    underlinelinks: false, largecursor: false, dyslexiafont: false, focusoutline: false,
    autoexpanddesc: false, compactcards: false, hideemptystates: false
  };
  const tweakState = Object.assign({}, defaultTweaks, settings.persistTweaks ? lsGet('ru-tweaks-v1', {}) : {});
  let tweakStyleEl = null;

  function applyTweakCSS() {
    if (!tweakStyleEl) {
      tweakStyleEl = document.createElement('style');
      tweakStyleEl.id = 'ru-tweak-style';
      document.head.appendChild(tweakStyleEl);
    }
    let rules = '';
    if (tweakState.dark) rules += `html{filter:invert(1) hue-rotate(180deg)!important;background:#fff!important}
      img,video,iframe,canvas,[style*="background-image"]{filter:invert(1) hue-rotate(180deg)!important}`;
    if (tweakState.invertimg && !tweakState.dark) rules += `img,video,canvas{filter:invert(1) hue-rotate(180deg)!important}`;
    if (tweakState.grayscale) rules += `html{filter:${tweakState.dark ? 'invert(1) hue-rotate(180deg) grayscale(1)' : 'grayscale(1)'}!important}`;
    if (tweakState.highcontrast) rules += `body,body *{text-shadow:none!important} a,button{outline:1px solid rgba(255,255,255,.15)!important}`;
    if (tweakState.sepia) rules += `html{filter:sepia(.4)!important}`;
    if (tweakState.nightblue) rules += `html{filter:brightness(.92) sepia(.15)!important}`;
    if (tweakState.roundedcorners) rules += `img,video,[class*="card" i],[class*="thumbnail" i]{border-radius:10px!important;overflow:hidden!important}`;
    if (tweakState.bigfont) rules += `body{font-size:110%!important}`;
    if (tweakState.hugefont) rules += `body{font-size:130%!important}`;
    if (tweakState.widelayout) rules += `.container-main,.container-fluid,#content,main{max-width:none!important;width:100%!important}`;
    if (tweakState.hidescrollbars) rules += `*{scrollbar-width:none!important} *::-webkit-scrollbar{display:none!important}`;
    if (tweakState.hideads) rules += `iframe[id*="ad" i],div[class*="ad-container" i],div[id*="ad-container" i],
      div[class*="advertisement" i],[data-testid*="ad" i]{display:none!important}`;
    if (tweakState.hidechat) rules += `#chat-container,[class*="chat-widget" i],[class*="chat-panel" i]{display:none!important}`;
    if (tweakState.hidefooter) rules += `#roblox-footer,footer,[class*="footer" i]{display:none!important}`;
    if (tweakState.hidesidebar) rules += `.rbx-left-col,.left-col,[class*="left-navigation" i]{display:none!important}`;
    if (tweakState.hiderecommended) rules += `[class*="recommend" i],[class*="carousel" i],[class*="also-favorited" i]{display:none!important}`;
    if (tweakState.hidenotifs) rules += `[class*="notification" i] .badge,[id*="notification" i] .badge,.notification-badge-container{display:none!important}`;
    if (tweakState.hidepremiumupsell) rules += `[class*="premium-upsell" i],[class*="upsell" i],[class*="get-premium" i]{display:none!important}`;
    if (tweakState.hidebanners) rules += `[class*="banner" i],[class*="promo" i]{display:none!important}`;
    if (tweakState.focusmode) rules += `#header,.rbx-header,footer,#roblox-footer,[class*="sidebar" i],[class*="recommend" i],
      [class*="ad-container" i],[class*="upsell" i]{display:none!important}
      #content,main,[role="main"]{max-width:900px!important;margin:0 auto!important}`;
    if (tweakState.hiderobuxbalance) rules += `#nav-robux-amount,[class*="robux-balance" i],[class*="currency-amount" i]{filter:blur(6px)!important}`;
    if (tweakState.hideonlinestatus) rules += `[class*="presence" i],[class*="online-status" i],[class*="status-dot" i]{display:none!important}`;
    if (tweakState.blurthumbnails) rules += `[class*="thumbnail" i] img,[class*="game-card" i] img{filter:blur(8px)!important}`;
    if (tweakState.noanim) rules += `*{transition:none!important;animation:none!important}`;
    if (tweakState.allowselect) rules += `*{user-select:text!important;-webkit-user-select:text!important}`;
    if (tweakState.disablehover) rules += `[title]{pointer-events:none!important}`;
    if (tweakState.crispimages) rules += `img{image-rendering:pixelated!important}`;
    if (tweakState.underlinelinks) rules += `a{text-decoration:underline!important}`;
    if (tweakState.largecursor) rules += `*{cursor:url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><polygon points="0,0 0,24 8,18 14,30 18,28 12,16 22,16" fill="white" stroke="black"/></svg>') 0 0, auto!important}`;
    if (tweakState.dyslexiafont) rules += `body,body *{font-family:Comic Sans MS,Verdana,sans-serif!important;letter-spacing:.02em!important}`;
    if (tweakState.focusoutline) rules += `*:focus{outline:2px solid var(--ru-accent,#4d7fff)!important;outline-offset:2px!important}`;
    if (tweakState.autoexpanddesc) rules += `[class*="description" i],[class*="truncat" i]{max-height:none!important;-webkit-line-clamp:unset!important;overflow:visible!important}`;
    if (tweakState.compactcards) rules += `[class*="game-card" i],[class*="item-card" i]{padding:2px!important;margin:2px!important}`;
    if (tweakState.hideemptystates) rules += `[class*="empty-state" i]{display:none!important}`;
    tweakStyleEl.textContent = rules;
  }
  function applyMuteVideo() { document.querySelectorAll('video').forEach((v) => { v.muted = tweakState.mutevideo; }); }
  function applyNoAutoplay() { document.querySelectorAll('video').forEach((v) => { if (tweakState.noautoplay) { v.autoplay = false; v.pause(); } }); }
  let rightClickHandler = null;
  function applyAllowRightClick() {
    if (tweakState.allowrightclick && !rightClickHandler) {
      rightClickHandler = (e) => e.stopPropagation();
      document.addEventListener('contextmenu', rightClickHandler, true);
    } else if (!tweakState.allowrightclick && rightClickHandler) {
      document.removeEventListener('contextmenu', rightClickHandler, true);
      rightClickHandler = null;
    }
  }
  applyTweakCSS(); applyMuteVideo(); applyNoAutoplay(); applyAllowRightClick();

  function renderTweaksTab() {
    const groups = [
      ['Appearance', [
        ['dark', 'Dark filter (invert page)'], ['invertimg', 'Invert images/video only'],
        ['grayscale', 'Grayscale mode'], ['highcontrast', 'Higher contrast text/links'],
        ['sepia', 'Sepia tone'], ['nightblue', 'Reduce blue light'],
        ['roundedcorners', 'Force rounded corners'], ['bigfont', 'Slightly larger text'],
        ['hugefont', 'Much larger text'], ['widelayout', 'Wider page layout'], ['hidescrollbars', 'Hide scrollbars']
      ]],
      ['Declutter', [
        ['hideads', 'Hide ad containers (best effort)'], ['hidechat', 'Hide chat widget (best effort)'],
        ['hidefooter', 'Hide page footer'], ['hidesidebar', 'Hide side navigation (best effort)'],
        ['hiderecommended', 'Hide "recommended" carousels'], ['hidenotifs', 'Hide notification badges'],
        ['hidepremiumupsell', 'Hide Premium upsell banners'], ['hidebanners', 'Hide promo banners'],
        ['focusmode', 'Focus mode (header/footer/sidebar off)']
      ]],
      ['Privacy', [
        ['hiderobuxbalance', 'Blur Robux balance (screen-share safe)'],
        ['hideonlinestatus', 'Hide online-status indicators'],
        ['blurthumbnails', 'Blur game/item thumbnails']
      ]],
      ['Media & input', [
        ['mutevideo', 'Mute all page videos'], ['noautoplay', 'Stop autoplay videos'],
        ['noanim', 'Disable animations/transitions'], ['allowselect', 'Force-enable text selection'],
        ['allowrightclick', 'Force-enable right-click menu'], ['disablehover', 'Disable hover tooltips'],
        ['crispimages', 'Crisp/pixelated image scaling']
      ]],
      ['Accessibility', [
        ['underlinelinks', 'Underline all links'], ['largecursor', 'Larger cursor'],
        ['dyslexiafont', 'Dyslexia-friendly font'], ['focusoutline', 'Visible focus outlines']
      ]],
      ['Productivity', [
        ['autoexpanddesc', 'Auto-expand truncated descriptions'],
        ['compactcards', 'Compact card spacing'],
        ['hideemptystates', 'Hide empty-state placeholders']
      ]]
    ];
    body.innerHTML = groups.map(([label, items]) => `
      <div class="ru-group-label">${label}</div>
      ${items.map(([key, itemLabel]) => `
        <div class="ru-toggle" data-key="${key}">
          <span>${itemLabel}</span>
          <div class="ru-switch ${tweakState[key] ? 'on' : ''}" data-key="${key}"><i></i></div>
        </div>
      `).join('')}
    `).join('') + `<div id="ru-status">Tweaks are cosmetic/CSS/JS only, applied to the current page. Nothing here touches gameplay, trading, or your account.</div>`;

    body.querySelectorAll('.ru-switch').forEach((sw) => {
      sw.onclick = () => {
        const key = sw.dataset.key;
        tweakState[key] = !tweakState[key];
        sw.classList.toggle('on', tweakState[key]);
        applyTweakCSS();
        if (key === 'mutevideo') applyMuteVideo();
        if (key === 'noautoplay') applyNoAutoplay();
        if (key === 'allowrightclick') applyAllowRightClick();
        if (settings.persistTweaks) lsSet('ru-tweaks-v1', tweakState);
      };
    });
  }

  /* ---------- tab: PRANKS ---------- */
  /* Self-directed novelty effects for your OWN screen only — one-shot bursts
     and toggles, all reversible, none of them deceptive (no fake virus/ban/
     hacked screens) and none of them flash/strobe. Nothing persists across
     a page reload. */
  const prankState = { matrix: false, trail: false, comicsans: false, hue: false, wobble: false, upsidedown: false };
  let matrixTimer = null, matrixCanvas = null;
  let trailHandler = null;

  function showToast(text) {
    const toast = document.createElement('div');
    toast.className = 'ru-toast';
    toast.textContent = text;
    document.body.appendChild(toast);
    setTimeout(() => { toast.style.opacity = '0'; toast.style.transform = 'translate(-50%,8px)'; }, 2200);
    setTimeout(() => toast.remove(), 2700);
  }

  function burstConfetti() {
    const canvas = document.createElement('canvas');
    canvas.className = 'ru-fx-canvas';
    canvas.width = innerWidth; canvas.height = innerHeight;
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    const colors = ['#4d7fff', '#22ff88', '#ff4d6d', '#ffb84d', '#c77dff', '#ffffff'];
    const pieces = Array.from({ length: 140 }).map(() => ({
      x: Math.random() * canvas.width, y: -20 - Math.random() * canvas.height * 0.5,
      w: 5 + Math.random() * 5, h: 8 + Math.random() * 6,
      vy: 2 + Math.random() * 3, vx: -1.5 + Math.random() * 3,
      rot: Math.random() * 360, vr: -6 + Math.random() * 12,
      color: colors[Math.floor(Math.random() * colors.length)]
    }));
    const start = Date.now();
    (function frame() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      pieces.forEach((p) => {
        p.x += p.vx; p.y += p.vy; p.rot += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate((p.rot * Math.PI) / 180);
        ctx.fillStyle = p.color; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
      });
      if (Date.now() - start < 2600) requestAnimationFrame(frame); else canvas.remove();
    })();
  }

  function shakeScreen() {
    document.documentElement.classList.add('ru-prank-shake');
    setTimeout(() => document.documentElement.classList.remove('ru-prank-shake'), 550);
  }

  function emojiRain() {
    const emojis = ['🎉', '💀', '🔥', '⭐', '🤡', '💎', '🎲', '👑', '😂', '🧦'];
    const container = document.createElement('div');
    container.className = 'ru-fx-canvas';
    document.body.appendChild(container);
    for (let i = 0; i < 40; i++) {
      const span = document.createElement('span');
      span.textContent = emojis[Math.floor(Math.random() * emojis.length)];
      span.style.cssText = `position:absolute;left:${Math.random() * 100}%;top:-40px;font-size:${18 + Math.random() * 18}px;
        animation:ru-emojiFall ${2 + Math.random() * 1.6}s linear forwards;animation-delay:${Math.random() * 0.8}s`;
      container.appendChild(span);
    }
    setTimeout(() => container.remove(), 3600);
  }

  function airHorn() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [0, 260, 520].forEach((delay) => {
        setTimeout(() => {
          const o = ctx.createOscillator(); const g = ctx.createGain();
          o.type = 'sawtooth'; o.frequency.setValueAtTime(320, ctx.currentTime);
          o.frequency.exponentialRampToValueAtTime(180, ctx.currentTime + 0.35);
          g.gain.setValueAtTime(0.001, ctx.currentTime);
          g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.03);
          g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
          o.connect(g); g.connect(ctx.destination);
          o.start(); o.stop(ctx.currentTime + 0.4);
        }, delay);
      });
    } catch (e) { /* ignore */ }
  }

  function toggleMatrixRain(on) {
    if (on && !matrixCanvas) {
      matrixCanvas = document.createElement('canvas');
      matrixCanvas.className = 'ru-fx-canvas';
      matrixCanvas.style.opacity = '0.75';
      matrixCanvas.width = innerWidth; matrixCanvas.height = innerHeight;
      document.body.appendChild(matrixCanvas);
      const ctx = matrixCanvas.getContext('2d');
      const cols = Math.floor(matrixCanvas.width / 16);
      const drops = new Array(cols).fill(0);
      const chars = 'アイウエオカキクケコ0123456789';
      matrixTimer = setInterval(() => {
        ctx.fillStyle = 'rgba(0,0,0,0.08)';
        ctx.fillRect(0, 0, matrixCanvas.width, matrixCanvas.height);
        ctx.fillStyle = '#22ff88'; ctx.font = '14px monospace';
        drops.forEach((y, i) => {
          const ch = chars[Math.floor(Math.random() * chars.length)];
          ctx.fillText(ch, i * 16, y * 16);
          drops[i] = (y * 16 > matrixCanvas.height && Math.random() > 0.975) ? 0 : y + 1;
        });
      }, 45);
    } else if (!on && matrixCanvas) {
      clearInterval(matrixTimer); matrixTimer = null;
      matrixCanvas.remove(); matrixCanvas = null;
    }
  }

  function toggleCursorTrail(on) {
    if (on && !trailHandler) {
      const colors = ['#4d7fff', '#22ff88', '#ff4d6d', '#ffb84d', '#c77dff'];
      trailHandler = (e) => {
        const dot = document.createElement('div');
        dot.className = 'ru-trail-dot';
        dot.style.left = e.clientX + 'px'; dot.style.top = e.clientY + 'px';
        dot.style.background = colors[Math.floor(Math.random() * colors.length)];
        document.body.appendChild(dot);
        setTimeout(() => dot.remove(), 600);
      };
      document.addEventListener('mousemove', trailHandler);
    } else if (!on && trailHandler) {
      document.removeEventListener('mousemove', trailHandler);
      trailHandler = null;
    }
  }

  function togglePrankClass(className, on) { document.documentElement.classList.toggle(className, on); }

  function renderPranksTab() {
    const oneShots = [
      ['Confetti burst', burstConfetti], ['Screen shake', shakeScreen], ['Emoji rain', emojiRain],
      ['Air horn', airHorn],
      ['"Achievement unlocked" toast', () => showToast('🏆 Achievement Unlocked: Found the Pranks tab')],
      ['"1% battery" toast', () => showToast('🔋 1% battery remaining (not really)')]
    ];
    const toggles = [
      ['matrix', 'Matrix rain overlay'], ['trail', 'Rainbow cursor trail'],
      ['comicsans', 'Comic Sans everything'], ['hue', 'Slow party color-cycle'],
      ['wobble', 'Gentle page wobble'], ['upsidedown', 'Flip page upside down']
    ];
    body.innerHTML = `
      <div class="ru-group-label">One-shot fun</div>
      <div class="ru-navgrid">${oneShots.map(([label], idx) => `<button class="ru-btn gray" data-oneshot="${idx}">${label}</button>`).join('')}</div>
      <div class="ru-group-label">Toggles</div>
      ${toggles.map(([key, label]) => `
        <div class="ru-toggle" data-key="${key}">
          <span>${label}</span>
          <div class="ru-switch ${prankState[key] ? 'on' : ''}" data-pk="${key}"><i></i></div>
        </div>
      `).join('')}
      <div id="ru-status">Self-directed and reversible only — nothing here fakes an error, a ban, or a virus, and none of it persists after a page reload.</div>
    `;
    body.querySelectorAll('[data-oneshot]').forEach((btn) => {
      btn.onclick = () => oneShots[Number(btn.dataset.oneshot)][1]();
    });
    body.querySelectorAll('[data-pk]').forEach((sw) => {
      sw.onclick = () => {
        const key = sw.dataset.pk;
        prankState[key] = !prankState[key];
        sw.classList.toggle('on', prankState[key]);
        if (key === 'matrix') toggleMatrixRain(prankState.matrix);
        if (key === 'trail') toggleCursorTrail(prankState.trail);
        if (key === 'comicsans') togglePrankClass('ru-prank-comicsans', prankState.comicsans);
        if (key === 'hue') togglePrankClass('ru-prank-hue', prankState.hue);
        if (key === 'wobble') togglePrankClass('ru-prank-wobble', prankState.wobble);
        if (key === 'upsidedown') togglePrankClass('ru-prank-upsidedown', prankState.upsidedown);
      };
    });
  }

  /* ---------- tab: SETTINGS ---------- */
  function renderSettingsTab() {
    body.innerHTML = `
      <div class="ru-group-label">Theme</div>
      <div class="ru-row">
        <select id="s-theme">
          <option value="dark">Dark</option>
          <option value="amoled">AMOLED black</option>
          <option value="hacker">Hacker green</option>
          <option value="light">Light</option>
        </select>
      </div>
      <div class="ru-settings-row">
        <span>Accent color</span>
        <div class="ru-swatches" id="s-accent">
          ${['#4d7fff','#ff4d6d','#22ff88','#ffb84d','#c77dff','#ffffff'].map(c =>
            `<div class="ru-swatch" data-color="${c}" style="background:${c}"></div>`).join('')}
        </div>
      </div>
      <div class="ru-group-label">Panel</div>
      <div class="ru-settings-row"><span>Opacity</span><input id="s-opacity" type="range" min="50" max="100" value="${settings.opacity}" style="width:140px"></div>
      <div class="ru-row">
        <select id="s-scale"><option value="small">Compact</option><option value="medium">Medium</option><option value="large">Large</option></select>
      </div>
      <div class="ru-toggle"><span>Lock position (disable drag)</span><div class="ru-switch ${settings.lockPosition ? 'on' : ''}" data-set="lockPosition"><i></i></div></div>
      <div class="ru-toggle"><span>Alt+K hotkey to minimize</span><div class="ru-switch ${settings.hotkeyEnabled ? 'on' : ''}" data-set="hotkeyEnabled"><i></i></div></div>
      <div class="ru-group-label">Behavior</div>
      <div class="ru-toggle"><span>Save tweak toggles across reloads</span><div class="ru-switch ${settings.persistTweaks ? 'on' : ''}" data-set="persistTweaks"><i></i></div></div>
      <div class="ru-toggle"><span>Log lookups to local History tab</span><div class="ru-switch ${settings.logHistory ? 'on' : ''}" data-set="logHistory"><i></i></div></div>
      <div class="ru-toggle"><span>Sound feedback on lookups</span><div class="ru-switch ${settings.soundFeedback ? 'on' : ''}" data-set="soundFeedback"><i></i></div></div>
      <div class="ru-group-label">Data</div>
      <button class="ru-btn gray full" id="s-export">Export all settings/history/favorites (.json)</button>
      <button class="ru-btn gray full" id="s-reset">Reset everything to defaults</button>
      <div id="ru-status">All of this is stored only in this browser's localStorage.</div>
    `;
    body.querySelector('#s-theme').value = settings.theme;
    body.querySelector('#s-scale').value = settings.scale;
    body.querySelector('#s-theme').onchange = (e) => { settings.theme = e.target.value; applyTheme(settings.theme); lsSet('ru-settings-v1', settings); };
    body.querySelector('#s-opacity').oninput = (e) => { settings.opacity = Number(e.target.value); applyOpacity(settings.opacity); lsSet('ru-settings-v1', settings); };
    body.querySelector('#s-scale').onchange = (e) => { settings.scale = e.target.value; applyScale(settings.scale); lsSet('ru-settings-v1', settings); };
    body.querySelectorAll('#s-accent .ru-swatch').forEach((sw) => {
      if (sw.dataset.color === settings.accent) sw.classList.add('active');
      sw.onclick = () => {
        settings.accent = sw.dataset.color;
        body.querySelectorAll('#s-accent .ru-swatch').forEach((s2) => s2.classList.remove('active'));
        sw.classList.add('active');
        applyTheme(settings.theme); lsSet('ru-settings-v1', settings);
      };
    });
    body.querySelectorAll('[data-set]').forEach((sw) => {
      sw.onclick = () => {
        const key = sw.dataset.set;
        settings[key] = !settings[key];
        sw.classList.toggle('on', settings[key]);
        lsSet('ru-settings-v1', settings);
      };
    });
    body.querySelector('#s-export').onclick = () => {
      const payload = { settings, tweaks: tweakState, history: lsGet('ru-history-v1', []), favorites: lsGet('ru-favorites-v1', []) };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'roblox-util-export.json'; a.click();
    };
    body.querySelector('#s-reset').onclick = () => {
      if (!confirm('Reset all Roblox Util settings, tweaks, history, and favorites?')) return;
      ['ru-settings-v1', 'ru-tweaks-v1', 'ru-history-v1', 'ru-favorites-v1', 'ru-robux-rate'].forEach((k) => { try { localStorage.removeItem(k); } catch (e) {} });
      location.reload();
    };
  }

  /* ---------- tab: NAV ---------- */
  function renderNavTab() {
    const links = [
      ['Home', 'https://www.roblox.com/home'], ['Catalog', 'https://www.roblox.com/catalog'],
      ['Avatar Editor', 'https://www.roblox.com/my/avatar'], ['Inventory', 'https://www.roblox.com/users/profile#!/inventory'],
      ['Trade', 'https://www.roblox.com/trades'], ['Groups', 'https://www.roblox.com/groups'],
      ['Friends', 'https://www.roblox.com/users/friends'], ['Messages', 'https://www.roblox.com/my/messages'],
      ['Transactions', 'https://www.roblox.com/transactions'], ['Create/Develop', 'https://create.roblox.com'],
      ['Account Settings', 'https://www.roblox.com/my/account'], ['Premium', 'https://www.roblox.com/premium/membership'],
      ['Discover', 'https://www.roblox.com/discover'], ['Charts', 'https://www.roblox.com/charts'],
      ['Blog', 'https://blog.roblox.com'], ['DevForum', 'https://devforum.roblox.com'],
      ['Support', 'https://www.roblox.com/support'], ['Privacy Settings', 'https://www.roblox.com/my/account#!/privacy'],
      ['Billing', 'https://www.roblox.com/my/billing'], ['Gift Cards', 'https://www.roblox.com/giftcards'],
      ['Parental Controls', 'https://www.roblox.com/parental-controls'], ['Downloads', 'https://www.roblox.com/download']
    ];
    body.innerHTML = `<div class="ru-navgrid">` +
      links.map(([label, url]) => `<button class="ru-btn gray" data-url="${url}">${label}</button>`).join('') + `</div>`;
    body.querySelectorAll('button[data-url]').forEach((btn) => { btn.onclick = () => { window.location.href = btn.dataset.url; }; });
  }

  /* ---------- tab switching ---------- */
  const tabs = {
    user: renderUserTab, item: renderItemTab, group: renderGroupTab, badges: renderBadgesTab,
    game: renderGameTab, friends: renderFriendsTab, compare: renderCompareTab, history: renderHistoryTab,
    favorites: renderFavoritesTab, convert: renderConvertTab, tweaks: renderTweaksTab,
    pranks: renderPranksTab, settings: renderSettingsTab, nav: renderNavTab
  };
  panel.querySelectorAll('#ru-tabs button').forEach((btn) => {
    btn.onclick = () => {
      panel.querySelectorAll('#ru-tabs button').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      body.style.animation = 'none';
      body.style.opacity = '0';
      body.style.transform = 'translateY(4px)';
      requestAnimationFrame(() => {
        tabs[btn.dataset.tab]();
        requestAnimationFrame(() => {
          body.style.transition = 'opacity .18s ease, transform .18s ease';
          body.style.opacity = '1';
          body.style.transform = 'translateY(0)';
          setTimeout(() => { body.style.transition = ''; }, 200);
        });
      });
    };
  });

  renderUserTab();

  if (typeof completion === 'function') {
    completion('Roblox Util panel loaded');
  }
})();
