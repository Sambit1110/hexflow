# Hexflow v0.2 — design

Approved by the owner on 2 Dec 2026 ("Approve, build it") after the summary in chat.

## Intent

Turn Hexflow from "a focus timer" (a crowded category) into **"know where your day went, without being
spied on"**: automatic, offline time tracking with a gentle focus mode and a study tracker. Every PC
user wonders where their time goes; trackers like RescueTime upload your activity and charge monthly.
Hexflow keeps it on the computer, free. Students preparing for exams (UPSC, JEE, NEET) are the first
audience; they already track study hours obsessively on phone apps.

## Goals

1. **Automatic timeline.** While tracking is on, record which app is in front, and for browsers which
   known website, in time segments. Pause automatically after 3 minutes without keyboard or mouse input.
2. **Timeline view** (any day): active time, time on distractions, apps and sites ranked by time.
3. **Week view**: focus minutes per day (existing), streak (existing), top apps and sites, hours per
   study subject, and **Save as image** to share.
4. **Study subjects**: pick a subject for the focus timer; finished focus minutes are counted per subject.
5. **Focus mode nudge**: during a running focus block, if the app/site in front is on the distraction
   list, Hexflow comes to the front with "You're focusing. mm:ss left." and two buttons: **Back to work**
   (hide Hexflow) and **Give me 5 minutes** (no nudges for 5 minutes).
6. **Start when the computer starts** (optional setting).
7. Works on Windows (fully), Mac (website names need the one-time Screen Recording permission; app names
   work without it), Linux X11 (Wayland: no tracking, everything else works).

## Non-goals

Hard blocking of apps or sites, browser extensions, per-tab URLs, cloud sync, team features,
categories beyond "distraction or not", editing past segments.

## Anti-goals

- Storing window titles, URLs, keystrokes or screenshots. Only app names and known site names are saved.
- Tracking without the person turning it on, or any network use.
- A nudge that traps people: it must always be one click to dismiss.

## Constraints

Hexflow's stack and conventions (Tauri 2.10, React 19, Vitest, Rust edition 2024, tray app whose window
hides on close). Existing data file `hexflow.json` stays compatible (new settings fields get defaults).
Commits use the owner's identity with no Co-Authored-By lines.

## Approaches

1. **Rust background sampler (chosen).** A thread samples the foreground window every 5 s and writes
   day files. Works while the window is hidden; one place for platform code.
2. Browser extension for sites: extra installs per browser, defeats "just works".
3. Window-side polling: impossible while the window is hidden, and the webview can't see other apps.

## Decided design

### Rust `tracker` module
- Crates: `active-win-pos-rs` (foreground app name + title on Windows, macOS, Linux X11), `user-idle`
  (seconds since last input), `chrono` (local dates).
- Every 5 s, if enabled and idle < 180 s: read the foreground window; `app` = app name (Hexflow itself
  is ignored); `site` = `site_from_title(app, title)` for browsers, else none. The title is used in
  memory only and dropped.
- Segments `{ app, site?, start, end }` (Unix seconds) for the local day; a sample extends the last
  segment if same app/site and the gap is ≤ 15 s, else starts a new one. Saved every 60 s and on quit to
  `$APPDATA/activity/YYYY-MM-DD.json`; days older than 90 are deleted at start.
- `site_from_title`: browsers = Chrome, Edge, Firefox, Safari, Brave, Opera, Arc, Vivaldi, Chromium. Strip
  the trailing browser name, drop a leading "(n) " count, split on " - ", " | ", " • ", " – " and match
  the **last part** against a table of known sites (YouTube, Instagram, WhatsApp, Facebook, X, Reddit,
  Netflix, JioHotstar, Prime Video, Spotify, Gmail, Google Docs/Sheets/Slides, ChatGPT, LinkedIn, GitHub,
  Stack Overflow, LeetCode, Notion, Canva, Amazon, Flipkart, Coursera, Udemy, Physics Wallah, Unacademy,
  Wikipedia). Unknown pages count as "Other websites".
- Each sample emits `foreground` `{ app, site }` to the window (for focus mode).
- `tracking.json` in app data keeps on/off so tracking resumes at launch before the window loads.
- Commands: `tracking_get` → `{ enabled, platformOk, titlesOk }`, `tracking_set(enabled)`,
  `activity_days(from, to)` → segments per day, `activity_clear()`, `nudge_show()`, `nudge_hide()`,
  `screen_permission_request()` (macOS), `save_image(bytes, name)` → path (Pictures, else Downloads;
  never overwrites), `reveal(path)`.
- macOS `titlesOk` = `CGPreflightScreenCaptureAccess()`. Linux `platformOk` = X11 session.

### Window
- Nav: **Today · Timeline · Week** + Settings. Timeline and Week are slide-over panels like today's
  Progress panel (which Week replaces).
- Timeline: tracking off → explanation, privacy promises, "Turn on tracking". On → day switcher, active
  total, distraction total, ranked rows (label, bar, duration, distraction toggle), pause button, Mac
  permission hint when no site names are being seen, "Delete my history" in Settings.
- Week: last 7 days focus bars + streak (existing), top 5 apps/sites, subject hours, Save as image.
- Subjects: a small subject picker under the timer (none + list + add). `DayLog.subjects` records
  minutes per subject when a focus block completes. Settings list subjects.
- Settings additions: tracking on/off, distraction list (chips), focus mode on/off, start at login,
  delete history.
- Focus nudge: on `foreground` while the timer is a running focus block, focus mode is on, the label is a
  distraction and no snooze is active → show the nudge card and call `nudge_show` (show, unminimise,
  always-on-top, focus). Back to work → `nudge_hide` (drop always-on-top, hide window), no nudge for 30 s.
  Give me 5 minutes → snooze 5 min.
- Default distractions: YouTube, Instagram, Facebook, X, Reddit, Netflix, JioHotstar, Prime Video.

## Left to the builder

Exact visuals within Hexflow's style, copy, the shared image's layout, and test structure.
