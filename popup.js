// The window behind the toolbar icon: add the current site to the list, or open the settings.
const $ = id => document.getElementById(id);
const send = m => chrome.runtime.sendMessage(m);

$('settings').addEventListener('click', () => { chrome.runtime.openOptionsPage(); window.close(); });

(async () => {
  const look = await send({ type: 'getTheme' });
  setLang((look && look.lang) || 'auto');
  // Same colour mood and light/dark version as the breathing page (appearance only).
  const mode = look && look.mode, dark = matchMedia('(prefers-color-scheme: dark)').matches;
  document.body.dataset.theme = (look && look.theme) || '';
  document.body.dataset.mode = mode === 'hell' || mode === 'dunkel' ? mode : dark ? 'dunkel' : 'hell';

  // activeTab gives us the address of the tab the icon was clicked on, and nothing else.
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const info = tab && tab.url ? await send({ type: 'siteInfo', url: tab.url }) : null;
  if (!info || !info.ok) { $('none').hidden = false; return; }

  $('site').hidden = false;
  $('host').textContent = info.host;
  if (info.listed) { $('state').textContent = tr('popupListed'); return; }

  $('state').textContent = tr('popupNotListed');
  $('add').textContent = tr('popupAdd');
  $('add').hidden = false;
  $('add').addEventListener('click', async () => {
    $('add').disabled = true;
    const r = await send({ type: 'addSite', url: tab.url });
    if (r && r.ok) {
      $('add').hidden = true;
      $('state').textContent = tr('popupAdded');
      // Lets the redirect rule act before the page starts loading. Without it the pause still
      // comes, a moment later. Chrome may close this window while it asks.
      chrome.permissions.request({ origins: [`*://*.${r.site}/*`] }).catch(() => {});
    } else {
      $('add').disabled = false;
      $('state').textContent = tr('saveFailed');
    }
  });
})();
