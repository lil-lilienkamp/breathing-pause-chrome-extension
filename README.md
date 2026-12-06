# Atempause

A Chrome extension that puts a breathing exercise in front of the sites you get lost in. Breathe first, then decide whether you really want to open the page.

"Atempause" is German for a breather.

![Atempause in motion: breathing, the question, the colour moods](docs/atempause.webp)

The same clip in full quality: [docs/atempause.mp4](docs/atempause.mp4)

## What it does

- **Breathing exercise before the page loads.** Six breaths by default, 20 s each: 6.5 s in, 2.5 s hold, 9 s out, 2 s hold, in front of a lake at dawn that brightens as you inhale. The water moves, a skein of birds passes in the distance, and a small lake monster swims across once while you breathe. The timer only runs while the tab is visible and focused. Reloading starts over.
- **Then a question.** "Do you really want to open YouTube?" *Not now* takes you back to where you came from. *Open* unlocks that site in that tab for 20 minutes; after that the pause returns. Every other tab needs its own pause.
- **A shortcut for real searches.** On YouTube, *Skip the wait, search only* opens the site at once but limits it to the search box, the results and the video you pick. Feeds, Shorts, channels and jumping from one video to the next lead back to the pause.
- **Everyday browsing stays untouched.** Only navigating to a listed site triggers the pause. Embedded videos, links and searches on other pages are not affected. Single Reddit threads (for example from a web search), Google sign-in, "Sign in with …" flows and share buttons always pass.

![The question after the exercise](docs/question.png)

## Default sites

youtube.com, netflix.com, tiktok.com, twitch.tv, reddit.com, x.com, facebook.com, primevideo.com, amazon.de/gp/video, amazon.de/amazon-video, disneyplus.com

You can edit the list in the settings. An entry without a path covers the domain and its subdomains. An entry with a path (`amazon.de/gp/video`) covers only addresses that start with it, so the rest of Amazon stays free.

## Install

Works in Chrome and other Chromium browsers (Edge, Brave, Vivaldi) on Windows, macOS and Linux. Developed and tested on macOS; on Windows and Linux the typefaces fall back to what the system has, and the layout adapts to them.

There is no store listing. Load it as an unpacked extension:

1. Download this repository (Code → Download ZIP) and unpack it somewhere permanent. Chrome loads the extension from that folder, so do not move or delete it afterwards.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the folder.
4. Optional: under **Details**, turn on **Allow in Incognito**. Otherwise an incognito window bypasses the pause.

## Adding a site

Click the extension's icon while you are on a site. The small window shows the site and a button to add it to the list. From the next visit on, the pause comes first.

## Settings

Click the extension's icon, then **Settings**.

- Colour mood: Dawn, Sunset, Mountain lake, Misty forest, Dusk, each in a light and a dark version
- Light, dark, or follow the device
- Language
- Site list, length of the exercise (2, 3, 5 or 6 breaths), how long a site stays open

![Settings](docs/settings.png)

## Languages

German, English, Chinese, Hindi, Spanish, French, Arabic, Bengali, Portuguese, Russian, Urdu, Indonesian, Japanese, Marathi, Telugu, Turkish and Tamil. The interface follows the browser language unless you pick one in the settings.

German and English were written by hand. The other fifteen are machine translations that went through one automated editing pass (tone, politeness level, platform terms, text direction). No native speaker has reviewed them, and Bengali, Marathi, Telugu and Tamil are the least certain. Corrections are welcome: all strings live in [`i18n.js`](i18n.js).

## Privacy and security

- The extension cannot make network requests. Its content security policy sets `default-src 'none'` and `connect-src 'none'` for all extension pages and the service worker.
- It has host access only to the sites on the default list. When you add a site of your own, Chrome asks you to grant access to exactly that site.
- `activeTab` lets the toolbar window read the address of the current tab at the moment you click the icon, and nothing else.
- No script runs on web pages. The only thing ever injected is a stylesheet (`nur-suche.css`) that hides elements on YouTube in search-only mode.
- Stored locally and nowhere else: your settings and a daily counter (opened, turned back). No history, no search terms.
- No build step, no dependencies, no minified code. What you load is what you can read.

## Limits

- You can switch the extension off at `chrome://extensions`, and other browsers do not know about it. It adds friction; it is not a lock.
- When a pass expires, the pause comes back in that tab, also in the middle of a video. The 20 minutes are wall-clock time from the moment you open the site; pausing a video does not stop them.
- Search-only mode depends on YouTube's page structure. When YouTube changes it, `nur-suche.css` may need an update.
- Not verified: behaviour in incognito windows, tabs restored after a browser restart, and YouTube autoplay in search-only mode while signed in.

## Why this design

A delay with an easy way out is the part that has evidence behind it. In a [field study of the one sec app](https://www.pnas.org/doi/10.1073/pnas.2213114120) (PNAS, 2023), people backed out of about a third of their attempts to open a target app, and most of the effect came from offering the option to dismiss. Removing feeds is the other intervention with support, see [Lyngs et al., CHI 2020](https://arxiv.org/abs/2001.04180), which is why the search-only mode hides them.

## How it works

| File | Role |
|---|---|
| `manifest.json` | Permissions and content security policy |
| `background.js` | Redirect rules (declarativeNetRequest), per-tab passes, exceptions (`FREE`), counter, defaults |
| `pause.html`, `pause.js` | The breathing page |
| `scene.js` | The landscape, a WebGL fragment shader with five palettes in light and dark, including the mixed forest, water, birds and the lake monster |
| `options.html`, `options.js` | Settings |
| `popup.html`, `popup.js`, `popup.css` | The small window behind the toolbar icon |
| `i18n.js`, `_locales/` | Interface strings; `_locales` only holds name and description for the browser |
| `style.css` | Styles |
| `nur-suche.css` | Hides everything but search and video on YouTube in search-only mode |

A redirect rule sends each navigation to a listed site to `pause.html`. After the exercise, a session rule lets that one tab through for that one site until the pass expires. A second guard on `webNavigation` catches what the rule cannot see, such as in-page navigation after the pass has run out.

`background.js` optionally loads a file named `persoenlich.js` for personal additions that are not part of this repository. If the file is missing, nothing happens.

## License

[MIT](LICENSE)
