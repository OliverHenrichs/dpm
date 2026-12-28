# DPM website

The public introduction to DPM: what the app is and what it does, plus its privacy policy. It is
plain static HTML and CSS with no build step and no third-party requests: the fonts are the app's
own, served from this folder, and the one script is the style switcher. That keeps it cheap to
host anywhere and free of cookie banners.

The site comes in the app's two styles, **After Hours** (the default) and **Clipboard**, each in
light and dark. The switcher in the header sets `data-style="clipboard"` on `<html>` and remembers
the choice in the browser's `localStorage` (the privacy policy says so); light and dark follow the
system. Without JavaScript the switcher stays hidden and the page is After Hours.

| File | What it is |
|---|---|
| `index.html` | The landing page: what DPM does for dancers, a card for each of the four pages below, how figures connect, and the video tools |
| `yourself.html` | **On your own**: keeping track of your own progress. The video tools, Reels, List and Map, filtering, variations, notes and other names, sequences |
| `sharing.html` | **With classmates**: classmates or friends following one list that one of them keeps. Sharing, suggestions, _Put online_, handing the list over |
| `teaching.html` | **As a teacher**: a course list under the teacher's control. Members only, suggestion limits, video hosts with limited public access |
| `students.html` | **As a student**: what a subscriber gets, and how to subscribe |
| (all pages) | Copy speaks dancer, not app: "figure" (not pattern), "list owner" (the one who shares a list), "follow" (except when naming the Subscribe button). Export files are for backups and moving phones only, never pitched as a way to share. The screenshots are real app screenshots (`img/shots/`) and follow the style and light or dark. Every page carries the same header (the four pages, `aria-current` on the one shown, and the style switcher) and footer, written out in each file: a change to either goes in all of them, and in `build-privacy.py` |
| `styles.css` | All styling. Both styles' colours, fonts and radii mirror `src/common/theme/tokens.ts` (`palettes`, `nativeFonts`, `radii`); the pattern-type colours are from `PatternType.ts`. A token changed in the app should change here too |
| `site.js` | The style switcher, loaded in every page's `<head>` so a returning visitor's style is set before the first paint |
| `fonts/` | DM Serif Display, Manrope, IBM Plex Sans Condensed and IBM Plex Mono as WOFF2, subset to Latin from `assets/fonts/`, with their OFL licences |
| `privacy.html` | **Generated** from `/PRIVACY_POLICY.md` by `build-privacy.py`. Edit the Markdown, not the HTML |
| `terms.html` | **Generated** from `/TERMS_OF_USE.md` by the same script. The app links to it (`src/legal/`) and asks for agreement before the first share |
| `alpha.html` | Notes for the closed-test (alpha) testers: what the build does, its known limitations, where to send feedback. Hand-written; keep it in step with the release |
| `404.html` | Not-found page, with absolute paths (see "Moving the site" below) |
| `img/shots/` | App screenshots, 600 px wide. Each shot comes four times: `name-ah.webp`, `name-ah-dark.webp` (After Hours) and `name-cb.webp`, `name-cb-dark.webp` (Clipboard); the page shows the copy for the current style (`.for-ah`, `.for-cb`) |
| `img/` | Logo, favicons and the social preview image, derived from `assets/images/app-icon.png` and `store-assets/play-store-feature-graphic.png` |
| `.nojekyll`, `robots.txt` | Hosting housekeeping |

## Preview locally

```bash
python3 -m http.server 8765 --directory website   # → http://localhost:8765
```

After you edit `PRIVACY_POLICY.md` or `TERMS_OF_USE.md`, regenerate the pages with `python3 website/build-privacy.py`
(requires `pip install markdown`). The deploy workflow runs the same script, so the published copy
can't go stale.

## Deploying

`.github/workflows/pages.yml` publishes this folder to GitHub Pages on every push to `master` that
touches it (repository Settings → Pages → Source is set to **GitHub Actions**). The site is
served at `https://dancepatternmapper.com/`, set as the custom domain in Settings → Pages, with
HTTPS enforced. No `CNAME` file is needed: an Actions deploy takes the domain from that setting.
The old `https://oliverhenrichs.github.io/dpm/` addresses redirect there.

### Moving the site

These addresses are hard-coded and must change together if the domain changes:

- `index.html`, `yourself.html`, `sharing.html`, `teaching.html`, `students.html`: `canonical`,
  `og:url`, `og:image`
- `404.html`: its absolute paths start at `/` (a project path such as `/dpm/` needs that prefix)
- `PRIVACY_POLICY.md`, `TERMS_OF_USE.md`: the website address (the pages are rendered from them)
- `src/legal/legalLinks.ts`: the addresses the app opens for the terms and the privacy policy

## Before launch

- **Search engines.** Every page carries `<meta name="robots" content="noindex" />` (also in
  `build-privacy.py`'s template) so the alpha site stays out of search results. Remove those lines
  at launch (keep the one in `404.html`). `robots.txt` must keep allowing crawling: a crawler
  blocked there never reads the noindex and may still list the bare address.
- **Store badges.** When the listings go live, replace the "In development" line in the
  landing page's hero, and "On Android for now" on the student page, with the official Google
  Play and App Store badges.
- **Screenshots.** The list, map, filter and modifier shots come from the app's web build at
  phone size (412 × 870, saved 600 px wide), with a West Coast Swing group list ("WCS · Thursday
  group", tagged by course and festival, with a rhythm on each figure and a manual network layout)
  seeded into storage, once per style and theme. The web build has no embedded fonts, so the shots
  load the app's font files and point `webFonts` at them; graph labels are set in a Roboto-like
  sans, as on Android.
- **Device screenshots.** The Reels (`reels*`) and video-tool (`video-*`) shots were taken on a
  Pixel with the dev build, in each style and theme: `adb exec-out screencap -p`, status bar
  cropped off, scaled to 600 px wide, WebP at quality 82. The class video in them is a recording
  whose dancers haven't consented, so every frame of the original footage is under a strong
  Gaussian blur (the tap markers are pasted back on top); the anonymized silhouettes are not
  blurred.
- **Sharing screenshots.** The share sheet (`share-*`) and the suggestion shots (`suggest-*`) come
  from the web build like the list shots, seeded with the same list marked as published (or, for
  the subscriber's form, subscribed). The web build has no Firebase, so for the shots only, a local
  patch turned `firebaseAvailable` on and had `PatternSuggestionService` hand back fixed
  suggestions (Mia's Reverse Whip and Jonas's Throwout) and two left today; nothing was published.
- **Privacy policy.** Keep `PRIVACY_POLICY.md` in step with the app: a new network connection,
  permission or kind of stored data belongs in it before it ships.
- **Impressum.** A site run from Germany may need an Impressum (§ 5 DDG), depending on whether it
  counts as commercial. That is a legal judgement, so it isn't included here.
