// Atempause: background service.
// 1. A redirect rule sends every visit to a listed site to pause.html.
// 2. After the breathing exercise, exactly this tab gets a time-limited pass for that site.
// 3. A second guard (webNavigation) catches everything that slips past the rule
//    (pages from the cache, clicks within YouTube after the pass has expired).

const DEFAULTS = {
  sites: [
    'youtube.com', 'netflix.com', 'tiktok.com', 'twitch.tv', 'reddit.com', 'x.com',
    'facebook.com', 'primevideo.com', 'amazon.de/gp/video', 'amazon.de/amazon-video', 'disneyplus.com'
  ],
  seconds: 120,      // length of the breathing exercise: 6 breaths of 20 s
  passMinutes: 20,   // how long the pass for the tab stays valid
  theme: 'morgenrot', // colour mood of the landscape
  mode: 'auto',       // 'auto' (match the device), 'hell' or 'dunkel'
  lang: 'auto'        // 'auto' (device language), 'de' or 'en'
};
const THEMES = ['morgenrot', 'abendrot', 'bergsee', 'nebelwald', 'daemmerung'];
const MODES = ['auto', 'hell', 'dunkel'];
const isLang = l => l === 'auto' || /^[a-z]{2}$/.test(l || '');   // which ones exist is up to i18n.js
const SETTINGS_PASS_MS = 5 * 60 * 1000;
const PAUSE_URL = chrome.runtime.getURL('pause.html');

// Personal additions from persoenlich.js (local only, not part of the package for others).
// lateSites: sites where the Atempause only appears once the site actually responds.
// If it is blocked (e.g. via DNS), Chrome's error page shows up and no Atempause.
try { importScripts('persoenlich.js'); } catch { /* file missing: no additions */ }
const LATE = (self.PERSOENLICH && Array.isArray(self.PERSOENLICH.lateSites)) ? self.PERSOENLICH.lateSites : [];
const watched = s => s.sites.concat(LATE.filter(x => !s.sites.includes(x)));

async function getSettings() {
  const { settings } = await chrome.storage.local.get('settings');
  return { ...DEFAULTS, ...(settings || {}) };
}

// An entry is a domain (“youtube.com”, includes subdomains) or a domain
// with a path prefix (“amazon.de/gp/video”).
function parts(entry) {
  const i = entry.indexOf('/');
  return i < 0 ? { host: entry, path: '' } : { host: entry.slice(0, i), path: entry.slice(i) };
}

function siteFor(url, sites) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    const h = u.hostname.toLowerCase().replace(/\.$/, '');         // “youtube.com.” counts too
    const p = u.pathname.toLowerCase().replace(/^\/-\/[a-z]{2}(?=\/)/, '');   // Amazon's language prefix /-/en
    return sites.find(s => {
      const { host, path } = parts(s);
      return (h === host || h.endsWith('.' + host)) && (!path || p === path || p.startsWith(path + '/'));
    }) || null;
  } catch {
    return null;
  }
}

// Host of a web address without a leading www. or m., or null if it is not a web page.
function hostOf(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return u.hostname.toLowerCase().replace(/\.$/, '').replace(/^(www|m)\./, '');
  } catch {
    return null;
  }
}

function regexFor(entry) {
  const esc = t => t.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
  const { host, path } = parts(entry);
  return '^https?://([a-z0-9-]+\\.)*' + esc(host) + '\\.?(:[0-9]+)?' +
    (path ? '(/-/[a-z][a-z])?' + esc(path) : '') + '([/?#].*)?$';
}

// Search-only mode for YouTube (no breathing exercise): allowed are the home page (where
// nur-suche.css hides everything except the search box), search results and single videos.
const SEARCH_ONLY = '^https?://((www|m)\\.)?youtube\\.com/(results|watch)?([?#].*)?$|^https://consent\\.youtube\\.com/.*$';
const searchAllowed = url => new RegExp(SEARCH_ONLY).test(url);

// Exceptions: these addresses on listed sites always stay open, so that everyday things
// do not get stuck. Each line is a pattern for the address after “https://”.
const FREE = [
  // Signing in to Google (Gmail, Drive, “Sign in with Google”) goes through here.
  'accounts\\.youtube\\.com\\.?/',
  // “Sign in with …”, share buttons and link redirects on third-party sites
  '(www\\.|m\\.)?facebook\\.com/(v[0-9.]+/)?dialog/',
  '(www\\.|m\\.)?facebook\\.com/sharer',
  'lm?\\.facebook\\.com/',
  '(www\\.)?x\\.com/(i/oauth2|intent)/',
  'api\\.x\\.com/oauth',
  'id\\.twitch\\.tv/',
  '(www\\.|old\\.)?reddit\\.com/api/v1/authorize',
  // Single Reddit threads (e.g. from a Google search), not the home page and feeds
  '([a-z0-9-]+\\.)?reddit\\.com/(r/[^/]+/|user/[^/]+/)?comments/[a-z0-9]+',
  '([a-z0-9-]+\\.)?reddit\\.com/r/[^/]+/s/'
];
const freeRegex = f => '^https?://' + f;
const isFree = url => FREE.some(f => new RegExp(freeRegex(f), 'i').test(url));

async function syncRules() {
  const s = await getSettings();
  const old = await chrome.declarativeNetRequest.getDynamicRules();
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: old.map(r => r.id),
    addRules: s.sites.map((site, i) => ({
      id: i + 1,
      priority: 1,
      action: { type: 'redirect', redirect: { regexSubstitution: PAUSE_URL + '#\\0' } },
      condition: { regexFilter: regexFor(site), resourceTypes: ['main_frame'] }
    })).concat(FREE.map((f, i) => ({
      id: 1000 + i,
      priority: 3,
      action: { type: 'allow' },
      condition: { regexFilter: freeRegex(f), resourceTypes: ['main_frame'] }
    })))
  });
}

chrome.runtime.onInstalled.addListener(syncRules);
chrome.runtime.onStartup.addListener(syncRules);

// ---- Session data (gone when Chrome quits) ----
async function sess(key) {
  const o = await chrome.storage.session.get(key);
  return o[key] || {};
}
const setSess = (key, value) => chrome.storage.session.set({ [key]: value });

async function grant(tabId, site, minutes, mode) {
  const until = Date.now() + minutes * 60000;
  const passes = await sess('passes');
  passes[tabId] = { site, until, mode: mode || 'full' };
  await setSess('passes', passes);
  await chrome.declarativeNetRequest.updateSessionRules({
    removeRuleIds: [tabId],
    addRules: [{
      id: tabId,
      priority: 2,
      action: { type: 'allow' },
      condition: { tabIds: [tabId], regexFilter: mode === 'search' ? SEARCH_ONLY : regexFor(site), resourceTypes: ['main_frame'] }
    }]
  });
  chrome.alarms.create('pass-' + tabId, { when: until });
}

async function revoke(tabId) {
  const passes = await sess('passes');
  delete passes[tabId];
  await setSess('passes', passes);
  await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: [tabId] }).catch(() => {});
  chrome.alarms.clear('pass-' + tabId);
}

chrome.alarms.onAlarm.addListener(async a => {
  if (!a.name.startsWith('pass-')) return;
  const tabId = Number(a.name.slice(5));
  const p = (await sess('passes'))[tabId];
  await revoke(tabId);
  // The pass has run out. If the tab is still on that site, the pause comes back now,
  // not only at the next page load (a long video or an endless feed never loads a new page).
  if (!p) return;
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  if (!tab || !tab.url) return;
  const s = await getSettings();
  if (siteFor(tab.url, watched(s)) !== p.site || isFree(tab.url)) return;
  chrome.tabs.update(tabId, { url: PAUSE_URL + '?g=1#' + tab.url }).catch(() => {});
});
chrome.tabs.onRemoved.addListener(async tabId => {
  await revoke(tabId);
  const started = await sess('started');
  delete started[tabId];
  await setSess('started', started);
});

// ---- Second guard ----
async function guard(d, inPage) {
  if (d.frameId !== 0) return;
  const s = await getSettings();
  const site = siteFor(d.url, watched(s));
  if (!site || isFree(d.url)) return;
  const passes = await sess('passes');
  const p = passes[d.tabId];
  if (p && p.site === site && p.until > Date.now()) {
    if (p.mode !== 'search') return;
    // Search only: video only from search results, not from video to video (autoplay).
    const u = new URL(d.url);
    const key = u.pathname === '/watch' ? 'v:' + u.searchParams.get('v') : u.pathname;
    const back = (d.transitionQualifiers || []).includes('forward_back');
    const hop = inPage && !back && key.startsWith('v:') && (p.last || '').startsWith('v:') && p.last !== key;
    if (searchAllowed(d.url) && !hop) {
      p.last = key;
      await setSess('passes', passes);
      if (!inPage) chrome.scripting.insertCSS({ target: { tabId: d.tabId }, files: ['nur-suche.css'] }).catch(() => {});
      return;
    }
  }
  chrome.tabs.update(d.tabId, { url: PAUSE_URL + '?g=1#' + d.url }).catch(() => {});
}
chrome.webNavigation.onCommitted.addListener(d => guard(d, false));
chrome.webNavigation.onHistoryStateUpdated.addListener(d => guard(d, true));

// ---- Counters per day ----
async function bump(field) {
  const today = new Date().toLocaleDateString('sv-SE');
  let { stats } = await chrome.storage.local.get('stats');
  if (!stats || stats.date !== today) stats = { date: today, opened: 0, left: 0 };
  if (field) {
    stats[field]++;
    await chrome.storage.local.set({ stats });
  }
  return stats;
}

// Cleans up the input. Returns the valid entries and the discarded lines.
async function cleanSites(list) {
  const sites = [], dropped = [];
  for (const raw of Array.isArray(list) ? list : []) {
    const line = String(raw).trim();
    if (!line) continue;
    let s = line.replace(/^[a-z]+:\/\//i, '').replace(/[?#].*$/, '').replace(/\/+$/, '').toLowerCase();
    const { host, path } = parts(s);
    s = host.replace(/^www\./, '').replace(/\.$/, '') + path;
    const shape = /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/[a-z0-9._~\/-]*)?$/.test(s);
    const suffixOnly = /^(com?|org|net|gov|edu|ac)\.[a-z]{2}$/.test(parts(s).host);   // e.g. co.uk
    const ok = shape && !suffixOnly && s.length <= 80 && sites.length < 100 &&
      (await chrome.declarativeNetRequest.isRegexSupported({ regex: regexFor(s) })).isSupported;
    if (!ok) dropped.push(line.slice(0, 60));
    else if (!sites.includes(s)) sites.push(s);
  }
  return { sites, dropped };
}

// ---- Messages from pause.html and options.html ----
const handlers = {
  // Breathing exercise begins: remember the start time so that “open” does not go through early.
  async begin(m, tabId) {
    const s = await getSettings();
    const started = await sess('started');
    started[tabId] = Date.now();
    await setSess('started', started);
    return {
      ok: true,
      site: m.url ? siteFor(m.url, watched(s)) : null,
      seconds: s.seconds,
      passMinutes: s.passMinutes,
      theme: THEMES.includes(s.theme) ? s.theme : DEFAULTS.theme,
      mode: MODES.includes(s.mode) ? s.mode : DEFAULTS.mode,
      lang: isLang(s.lang) ? s.lang : DEFAULTS.lang,
      stats: await bump(null)
    };
  },

  async open(m, tabId) {
    const s = await getSettings();
    const started = (await sess('started'))[tabId];
    if (!started || Date.now() - started < s.seconds * 1000 - 1000) return { ok: false, why: 'too early' };
    if (m.next === 'options') {
      await setSess('settingsPass', { until: Date.now() + SETTINGS_PASS_MS });
      return { ok: true, url: chrome.runtime.getURL('options.html') };
    }
    const site = siteFor(m.url, watched(s));
    if (!site) return { ok: false, why: 'unknown site' };
    await grant(tabId, site, s.passMinutes);
    await bump('opened');
    return { ok: true, url: m.url };
  },

  // No waiting, but search only (YouTube only).
  async searchOnly(m, tabId) {
    const s = await getSettings();
    if (siteFor(m.url, watched(s)) !== 'youtube.com') return { ok: false, why: 'YouTube only' };
    await grant(tabId, 'youtube.com', s.passMinutes, 'search');
    await bump('opened');
    const q = String(m.query || '').trim();
    return { ok: true, url: q ? 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q) : 'https://www.youtube.com/' };
  },

  async leave(m, tabId, sender) {
    if (m.next !== 'options') await bump('left');
    if (m.keep) return { ok: true };            // the page goes back to where it came from by itself
    const tabs = await chrome.tabs.query({ windowId: sender.tab.windowId });
    if (tabs.length > 1) chrome.tabs.remove(tabId);
    else chrome.tabs.update(tabId, { url: 'chrome://newtab/' });
    return { ok: true };
  },

  // Toolbar popup: is the site in this tab on the list?
  async siteInfo(m) {
    const host = hostOf(m.url);
    if (!host) return { ok: false };
    const s = await getSettings();
    return { ok: true, host, listed: !!siteFor(m.url, watched(s)) };
  },

  // Toolbar popup: add the site in this tab to the list.
  async addSite(m) {
    const host = hostOf(m.url);
    if (!host) return { ok: false };
    const s = await getSettings();
    const { sites } = await cleanSites(s.sites.concat(host));
    if (!sites.includes(host)) return { ok: false };
    const { settings } = await chrome.storage.local.get('settings');
    await chrome.storage.local.set({ settings: { ...(settings || {}), sites } });
    await syncRules();
    return { ok: true, site: host };
  },

  // The colour mood is harmless and works without a breathing exercise.
  async getTheme() {
    const s = await getSettings();
    return {
      ok: true,
      theme: THEMES.includes(s.theme) ? s.theme : DEFAULTS.theme,
      mode: MODES.includes(s.mode) ? s.mode : DEFAULTS.mode,
      lang: isLang(s.lang) ? s.lang : DEFAULTS.lang
    };
  },

  async setTheme(m) {
    const change = {};
    if (THEMES.includes(m.theme)) change.theme = m.theme;
    if (MODES.includes(m.mode)) change.mode = m.mode;
    if (isLang(m.lang)) change.lang = m.lang;
    if (!Object.keys(change).length) return { ok: false };
    const { settings } = await chrome.storage.local.get('settings');
    await chrome.storage.local.set({ settings: { ...(settings || {}), ...change } });
    return handlers.getTheme();
  },

  // The settings are reachable without a breathing exercise.
  async getSettings() {
    return { ok: true, settings: await getSettings() };
  },

  async save(m) {
    const seconds = [40, 60, 100, 120].includes(m.settings.seconds) ? m.settings.seconds : DEFAULTS.seconds;
    const passMinutes = [5, 10, 20, 30, 60].includes(m.settings.passMinutes) ? m.settings.passMinutes : DEFAULTS.passMinutes;
    const theme = THEMES.includes(m.settings.theme) ? m.settings.theme : DEFAULTS.theme;
    const mode = MODES.includes(m.settings.mode) ? m.settings.mode : (await getSettings()).mode;
    const { sites, dropped } = await cleanSites(m.settings.sites);
    const lang = isLang(m.settings.lang) ? m.settings.lang : (await getSettings()).lang;
    const settings = { sites, seconds, passMinutes, theme, mode, lang };
    await chrome.storage.local.set({ settings });
    await syncRules();
    return { ok: true, settings, dropped };
  }
};

chrome.runtime.onMessage.addListener((m, sender, respond) => {
  const h = handlers[m && m.type];
  // The toolbar popup has no tab of its own and may only use these three.
  const fromPopup = !sender.tab && ['getTheme', 'siteInfo', 'addSite'].includes(m && m.type);
  if (!h || sender.id !== chrome.runtime.id || (!sender.tab && !fromPopup)) return;
  h(m, sender.tab ? sender.tab.id : null, sender).then(respond, e => respond({ ok: false, why: String(e) }));
  return true;
});

