// Settings. The colour mood can be changed at any time, everything else only after
// a fresh breathing exercise.
const $ = id => document.getElementById(id);
const send = m => chrome.runtime.sendMessage(m);

const darkMode = matchMedia('(prefers-color-scheme: dark)');
let lang = 'auto';                           // 'auto' (device language), 'de' or 'en'
let theme = DEFAULT_THEME, mode = 'auto';     // mode: 'auto' (match the device), 'hell' or 'dunkel'
const fassung = () => (mode === 'hell' || mode === 'dunkel' ? mode : darkMode.matches ? 'dunkel' : 'hell');

// The same landscape as in the breathing exercise, shown here as a still image (not running continuously).
const scene = createScene($('scene'), theme, fassung());
if (!scene) document.body.classList.add('nogl');
const still = () => scene && scene.draw({ t: 40, b: 0.7, dim: 0, rest: 1, liveGrain: false });

// Preview tiles: each mood is drawn once in the large image and copied, scaled down,
// into its tile. This keeps it at a single WebGL context.
const tiles = {};
for (const name of Object.keys(THEMES)) {
  const label = document.createElement('label');
  label.className = 'tile';
  const input = document.createElement('input');
  input.type = 'radio';
  input.name = 'theme';
  input.value = name;
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 200;
  const text = document.createElement('span');
  text.dataset.i18n = name;
  label.append(input, canvas, text);
  $('themes').appendChild(label);
  tiles[name] = { input, canvas };
}

function drawTiles() {
  if (!scene) return;
  const src = $('scene');
  for (const [name, tile] of Object.entries(tiles)) {
    scene.setTheme(name, fassung());
    scene.draw({ t: 40, b: 0.85, dim: 0, rest: 0, liveGrain: false });
    // Crop in tile format, shifted slightly to the right so the light is in the picture
    const h = src.height * 0.74, w = Math.min(src.width, h * 1.6);
    const x = Math.min(src.width - w, Math.max(0, src.width * 0.60 - w / 2));
    tile.canvas.getContext('2d').drawImage(src, x, src.height * 0.10, w, h, 0, 0, 320, 200);
  }
}

// Language choice: device language and each language from i18n.js under its own name
$('langs').append(new Option('', 'auto'), ...Object.keys(STRINGS).map(k => new Option(LANG_NAMES[k] || k, k)));

// Texts that are not fixed in the HTML
function words() {
  setLang(lang);
  document.title = tr('settingsTitle');
  $('langs').options[0].textContent = tr('auto');
  $('langs').value = lang;
  $('langs').setAttribute('aria-label', tr('language'));
  const dur = { 40: '40 s', 60: '60 s', 100: '100 s', 120: '2 min' };
  for (const opt of $('seconds').options) opt.textContent = tr('breaths', { n: opt.value / 20, d: dur[opt.value] });
  for (const opt of $('passMinutes').options) opt.textContent = tr('minutes', { n: opt.value });
}

function show() {
  words();
  document.body.dataset.theme = theme;
  document.body.dataset.mode = fassung();
  if (tiles[theme]) tiles[theme].input.checked = true;
  for (const input of document.querySelectorAll('input[name="mode"]')) input.checked = input.value === mode;
  drawTiles();
  if (scene) scene.setTheme(theme, fassung());
  still();
}
addEventListener('resize', still);
darkMode.addEventListener('change', show);

function take(r) {
  if (THEMES[r.theme]) theme = r.theme;
  if (['auto', 'hell', 'dunkel'].includes(r.mode)) mode = r.mode;
  if (r.lang === 'auto' || STRINGS[r.lang]) lang = r.lang;
}

// One click shows the choice immediately and saves it right away.
async function choose(change) {
  take(change);
  show();
  const r = await send({ type: 'setTheme', ...change });
  if (r && r.ok) { take(r); show(); }
  $('lookstate').textContent = r && r.ok ? tr('saved') : tr('saveFailed');
}
$('themes').addEventListener('change', e => choose({ theme: e.target.value }));
$('modes').addEventListener('change', e => choose({ mode: e.target.value }));
$('langs').addEventListener('change', e => choose({ lang: e.target.value }));

function fill(s) {
  $('sites').value = s.sites.join('\n');
  $('seconds').value = s.seconds;
  $('passMinutes').value = s.passMinutes;
}

(async () => {
  const look = await send({ type: 'getTheme' });
  if (look && look.ok) take(look);
  show();
  $('look').hidden = false;

  const r = await send({ type: 'getSettings' });
  if (r && r.ok) {
    fill(r.settings);
    $('form').hidden = false;
  } else {
    $('locked').hidden = false;
  }
})();

$('unlock').addEventListener('click', () => location.assign('pause.html?next=options'));

$('form').addEventListener('submit', async e => {
  e.preventDefault();
  // For custom entries the extension needs permission for exactly those sites.
  const origins = $('sites').value.split('\n')
    .map(l => l.trim().replace(/^[a-z]+:\/\//i, '').replace(/[\/?#].*$/, '').replace(/^www\./i, '').toLowerCase())
    .filter(h => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(h))
    .map(h => `*://*.${h}/*`);
  if (origins.length) await chrome.permissions.request({ origins }).catch(() => false);
  const r = await send({
    type: 'save',
    settings: {
      sites: $('sites').value.split('\n'),
      seconds: Number($('seconds').value),
      passMinutes: Number($('passMinutes').value),
      theme,
      mode,
      lang
    }
  });
  if (!r || !r.ok) return location.replace('pause.html?next=options');
  fill(r.settings);
  $('state').textContent = tr('savedSites', { n: r.settings.sites.length }) +
    (r.dropped && r.dropped.length ? ' ' + tr('dropped', { list: r.dropped.join(', ') }) : '');
});
