// Atempause: the page that appears before YouTube and the like.
// Time only runs while this tab is visible and the window has focus.

const hasExt = typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id;
const send = m => (hasExt ? chrome.runtime.sendMessage(m) : Promise.resolve(null));

const next = new URLSearchParams(location.search).get('next');   // 'options' or null
// The target address arrives in the fragment of the URL on first load (#https://…). After that
// the address bar is tidied up (pause.html#YouTube) and the target is kept in the history entry,
// so that reload and back keep working.
const kept = history.state || {};
const hash = location.hash.length > 1 ? location.hash.slice(1) : '';
const target = /^https?:/i.test(hash) ? hash : (kept.target || null);

const NAMES = {
  'youtube.com': 'YouTube', 'netflix.com': 'Netflix', 'instagram.com': 'Instagram', 'amazon.de/gp/video': 'Prime Video',
  'tiktok.com': 'TikTok', 'twitch.tv': 'Twitch', 'reddit.com': 'Reddit', 'x.com': 'X',
  'facebook.com': 'Facebook', 'primevideo.com': 'Prime Video', 'disneyplus.com': 'Disney+'
};

// Anyone looking for something specific goes straight to the results instead of the home page.
const SEARCH = {
  'youtube.com': 'https://www.youtube.com/results?search_query=',
  'reddit.com': 'https://www.reddit.com/search/?q='
};

const $ = id => document.getElementById(id);
const cue = $('cue'), rest = $('rest'), ticks = $('ticks');

// One breath: 6.5 s in, 2.5 s hold, 9 s out, 2 s hold before the next one. Together 20 s, and the
// background script and the settings count on that (lengths are whole breaths of 20 s).
const IN = 6500, HOLD = 2500, OUT = 9000, HOLD_OUT = 2000;
const CYCLE = IN + HOLD + OUT + HOLD_OUT;
const REST_B = 0.62;                         // breath state of the landscape when the question appears

let total = 60000, elapsed = 0, last = null, done = false, cueNow = '';
let name = null, site = null;

const calm = matchMedia('(prefers-reduced-motion: reduce)');
// Colour mood from the settings, light or dark version according to the system.
const darkMode = matchMedia('(prefers-color-scheme: dark)');
let theme = DEFAULT_THEME, mode = 'auto';     // mode: 'auto' (match the device), 'hell' or 'dunkel'
const fassung = () => (mode === 'hell' || mode === 'dunkel' ? mode : darkMode.matches ? 'dunkel' : 'hell');
const scene = createScene($('scene'), theme, fassung());   // null if WebGL is missing
function applyLook() {
  document.body.dataset.theme = theme;
  document.body.dataset.mode = fassung();
  if (scene) scene.setTheme(theme, fassung());
}
applyLook();
darkMode.addEventListener('change', () => { applyLook(); if (done && calm.matches) paint(breathNow, 1); });
if (!scene) document.body.classList.add('nogl');
const light = $('light');

let flow = 0, dim = 0, breathNow = 0, bars = [];

const ease = x => 0.5 - 0.5 * Math.cos(Math.PI * x);   // soft at both ends

function paint(b, restAmount) {
  breathNow = b;
  if (scene) scene.draw({ t: flow, b, dim, rest: restAmount, swim: elapsed / total, liveGrain: !calm.matches });
  else light.style.opacity = (0.35 + 0.65 * b) * (1 - 0.6 * dim);
}

function setCue(text) {
  if (text === cueNow) return;
  cueNow = text;
  cue.classList.add('swap');
  setTimeout(() => { cue.textContent = text; fitCue(); cue.classList.remove('swap'); }, 320);
}

// The display typeface differs between systems (Didot on macOS, other serifs on Windows and
// Linux), so the word is measured and shrunk when it would not fit at its widest spacing.
function fitCue() {
  cue.style.fontSize = '';
  const stage = cue.closest('.stage'), box = getComputedStyle(stage), own = getComputedStyle(cue);
  const room = stage.clientWidth - parseFloat(box.paddingLeft) - parseFloat(box.paddingRight);
  const size = parseFloat(own.fontSize), spacing = parseFloat(own.letterSpacing) || 0;
  const range = document.createRange();
  range.selectNodeContents(cue);
  const widest = range.getBoundingClientRect().width + Math.max(0, 0.066 * size - spacing) * cue.textContent.length;
  if (room > 0 && widest > room) cue.style.fontSize = `${Math.floor(size * room / widest)}px`;
}
window.addEventListener('resize', fitCue);
document.fonts.ready.then(fitCue);

function buildTicks() {
  const n = Math.round(total / CYCLE);
  ticks.textContent = '';
  bars = [];
  for (let i = 0; i < n; i++) {
    const tick = document.createElement('span');
    const fill = document.createElement('i');
    tick.appendChild(fill);
    ticks.appendChild(tick);
    bars.push(fill);
  }
}

function frame(now) {
  if (done) return;
  const here = document.visibilityState === 'visible' && document.hasFocus();
  const dt = last === null ? 0 : Math.min(now - last, 100);
  if (here) elapsed += dt;
  last = now;
  document.body.classList.toggle('away', !here);

  const t = elapsed % CYCLE;
  let b, word, holding = false;
  if (t < IN) { b = ease(t / IN); word = tr('inhale'); }
  else if (t < IN + HOLD) { b = 1; word = tr('hold'); holding = true; }
  else if (t < IN + HOLD + OUT) { b = 1 - ease((t - IN - HOLD) / OUT); word = tr('exhale'); }
  else { b = 0; word = tr('hold'); holding = true; }

  // Mist and waves only drift while someone is looking. While holding, everything gets calmer.
  if (here && !calm.matches) flow += dt / 1000 * (holding ? 0.45 : 1);
  const dimTo = here ? 0 : 1;
  const settled = Math.abs(dim - dimTo) < 0.002;
  dim = settled ? dimTo : dim + (dimTo - dim) * Math.min(1, dt / 260);
  if (here || !settled) paint(b, 0);

  if (!calm.matches && !NO_TRACKING.includes(LANG)) cue.style.letterSpacing = `${(0.004 + 0.062 * b).toFixed(4)}em`;

  const n = bars.length, k = Math.min(n - 1, Math.floor(elapsed / CYCLE));
  for (let i = 0; i < n; i++) {
    const part = i < k ? 1 : i > k ? 0 : t / CYCLE;
    bars[i].style.transform = `scaleX(${part.toFixed(4)})`;
  }

  if (here) {
    setCue(word);
    rest.textContent = tr('breathCount', { k: k + 1, n });
  } else {
    setCue(tr('paused'));
    rest.textContent = tr('pausedHint');
  }

  if (elapsed >= total) return finish();
  requestAnimationFrame(frame);
}

// After the last breath the landscape settles and the question appears.
// After that the mist only drifts on slowly (around 20 frames per second), and only
// while the page is visible and has focus.
function settle() {
  const from = breathNow, dimFrom = dim, t0 = performance.now();
  let prev = t0, drawn = 0;
  const step = now => {
    const x = Math.min(1, (now - t0) / 2600);
    const here = document.visibilityState === 'visible' && document.hasFocus();
    if (x < 1 || (here && !calm.matches && now - drawn >= 48)) {
      if (!calm.matches) flow += Math.min(now - prev, 100) / 1000 * 0.5;
      dim = dimFrom * (1 - x);
      paint(from + (REST_B - from) * ease(x), ease(x));
      drawn = now;
    }
    prev = now;
    if (x < 1 || !calm.matches) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function finish() {
  done = true;
  document.body.classList.remove('away');
  document.body.classList.add('done');
  for (const bar of bars) bar.style.transform = 'scaleX(1)';
  $('breath').hidden = true;
  $('ask').hidden = false;
  $('leave').focus({ preventScroll: true });
  settle();
}

function fail() {
  $('err').textContent = hasExt
    ? tr('fail')
    : tr('preview');
}

$('open').addEventListener('click', async () => {
  $('open').disabled = true;
  const r = await send({ type: 'open', url: target, next });
  if (r && r.ok) return location.replace(r.url);
  fail();
  $('open').disabled = false;
});

$('searchform').addEventListener('submit', async e => {
  e.preventDefault();
  const text = $('search').value.trim();
  if (!text || !SEARCH[site]) return $('search').focus();
  const r = await send({ type: 'open', url: SEARCH[site] + encodeURIComponent(text), next });
  if (r && r.ok) return location.replace(r.url);
  fail();
});

// YouTube only: no breathing exercise, but there is only search there.
$('searchonly').addEventListener('click', async () => {
  $('searchonly').disabled = true;
  const r = await send({ type: 'searchOnly', url: target });
  if (r && r.ok) return location.replace(r.url);
  $('searchonly').disabled = false;
});

// “Not now”: back to the page you came from. If there is none (new tab) or the
// pause came in the middle of the page (g=1), the background script closes the tab.
const viaGuard = new URLSearchParams(location.search).has('g') || !!kept.g;
$('leave').addEventListener('click', async () => {
  if (next || viaGuard || history.length < 2) return send({ type: 'leave', next });
  await send({ type: 'leave', next, keep: true });
  history.back();
  setTimeout(() => send({ type: 'leave', next: 'options' }), 900);   // in case there was no way back
});

setLang('auto');

(async () => {
  const info = await send({ type: 'begin', url: target, next });
  if (info && info.ok) {
    total = Math.ceil(info.seconds * 1000 / CYCLE) * CYCLE;   // always whole breaths
    setLang(info.lang || 'auto');
    if (NO_TRACKING.includes(LANG)) cue.style.letterSpacing = '0';
    if (THEMES[info.theme]) theme = info.theme;
    if (info.mode === 'hell' || info.mode === 'dunkel') mode = info.mode;
    applyLook();
    if (info.site) { site = info.site; name = NAMES[info.site] || info.site; }
    if (!name) name = tr('thePage');
    const s = info.stats;
    if (s && !next && s.opened + s.left > 0) {
      $('stats').textContent = tr('stats', { o: s.opened, l: s.left });
    }
    if (!next) {
      $('open').textContent = tr('open', { m: info.passMinutes });
    }
  }
  if (next === 'options') {
    $('site').textContent = tr('beforeSettings');
    $('question').textContent = tr('questionSettings');
  } else {
    if (!name) name = tr('thePage');
    $('site').textContent = tr('before', { name });
    $('question').textContent = tr('question', { name });
    document.title = tr('pageTitle', { name });
    if (target) {
      const label = site ? '#' + encodeURIComponent((NAMES[site] || site).replace(/\s+/g, '-')) : '';
      history.replaceState({ target, g: viaGuard }, '', 'pause.html' + label);
    }
    if (!site) {                       // no valid target: do not pretend anything
      $('site').textContent = '';
      $('question').textContent = tr('nothing');
      $('open').hidden = true;
      document.title = 'Atempause';
    }
    if (site === 'youtube.com') $('skip').hidden = false;
    if (SEARCH[site]) {
      $('searchform').hidden = false;
      $('search').setAttribute('aria-label', tr('searchOn', { name }));
    }
  }
  buildTicks();
  requestAnimationFrame(frame);
})();
