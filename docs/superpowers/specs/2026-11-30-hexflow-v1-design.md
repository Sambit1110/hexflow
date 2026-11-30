# Hexflow v1 — design

Status: draft for approval · Date: 2026-11-30 · Owner: Sambit (Hextrove)

## 1. Intent

Hexflow is the first real Hextrove app. It turns the website's "Download for Mac / Windows" buttons from *Soon* into working downloads that people can install and use the same day.

It must work **completely on the user's own computer**: no account, no database, no server, no internet needed after download. That is the reason Hexflow was picked first over Hexnote and Hexvault.

One-line pitch (already on the website): **"Focus timer and daily planner. Plan the day in two minutes, then work in calm, timed blocks."**

## 2. Who it's for and what success looks like

- **Who:** students and people working at a computer who want to plan a few tasks and then focus on them one at a time.
- **First day success:** someone downloads Hexflow from hextrove.pages.dev, installs it, writes 3 tasks for today, starts a focus block on one of them, and gets a gentle notification when the block ends. All within about two minutes of opening it.
- **Business success for Hextrove:** a real, working product on the website that people can download, plus a repeatable pipeline (build → release → website link) for the next apps.

## 3. Goals (v1)

1. **Today's plan**
   - Add a task by typing a title and pressing Enter.
   - Optionally set how many focus blocks it should take (1–8, default 1).
   - Reorder by dragging, tick off when done, delete.
   - Next day: unfinished tasks are offered back with a single "Carry over N unfinished tasks" prompt, never moved silently.
2. **Focus timer**
   - Classic cycle: focus 25 min → short break 5 min, and a long break of 15 min after every 4 focus blocks. All three durations are adjustable.
   - Start, pause, resume, skip, reset. A focus block can be linked to a task; finishing it adds one to that task's completed blocks.
   - Large circular ring timer, matching the Hexflow screen already shown on the website (time in the middle, teal progress ring).
3. **Menu bar (Mac) / system tray (Windows, Linux)**
   - Shows the remaining time while a timer runs (e.g. `18:42`).
   - Tray menu: Start/Pause, Skip, Show Hexflow, Quit.
   - Closing the window keeps the timer running in the tray; quitting from the tray actually quits.
4. **Notifications**
   - Native desktop notification when a focus block or break ends ("Focus block done. Time for a 5 minute break.").
   - Optional soft chime (on by default, can be turned off).
5. **Progress**
   - Today: focus minutes and blocks completed.
   - A 7-day bar chart of focus minutes.
   - Streak: consecutive days with at least one completed focus block.
6. **Settings**
   - Durations (focus, short break, long break, long-break interval).
   - Auto-start next block: off by default.
   - Sound on/off, notifications on/off.
   - Theme: follow the system, light, or dark.
7. **Keyboard first**
   - `Space` start/pause · `N` new task · `S` skip · `Cmd/Ctrl + ,` settings · `Esc` close panels.
8. **Looks like Hextrove**
   - Same brand as the website: bone and soot colours, Marcellus headings, Geist text, Hexflow teal `#4fb6a6` as the only accent, hexagon logo as the app icon.
9. **Downloadable from the website**
   - Installers for **macOS** (one universal `.dmg` for Intel and Apple Silicon), **Windows** (`.exe` installer, 64-bit) and **Linux** (`.AppImage`), built automatically and published on GitHub Releases.
   - The website's Hexflow Mac, Windows and Linux buttons link to the latest release, so new versions appear without editing the website again.
   - Short "first time opening it" instructions next to the buttons (see Constraints).

## 4. Non-goals (not in v1)

- Accounts, sign-in, cloud sync, or sharing between devices.
- Mobile apps (iOS, Android). The website keeps those buttons as *Soon*.
- Blocking distracting websites or apps.
- Calendar integrations, recurring tasks, projects/tags, subtasks.
- Automatic in-app updates (planned for v1.1; users download new versions from the website until then).
- Paid code signing (can be added later without code changes).

## 5. Anti-goals (would make it a failure even if it works)

- Nagging: guilt-trip messages, loud alarms, red badges, streak-loss shaming.
- Any tracking, analytics or network calls that send user data anywhere. v1 makes **no network requests at all**.
- Data loss: a crash or forced quit must not lose today's tasks or history.
- Bloat: installer over 20 MB, or using noticeable CPU while idle.
- Looking generic: it should feel like the same brand as the Hextrove website.

## 6. Constraints

- **No backend.** All data is stored locally on the device in the app's data folder (`~/Library/Application Support/…` on Mac, `%APPDATA%` on Windows) as a small JSON file written after every change.
- **Unsigned builds (for now).** Without paid signing, first launch shows a warning:
  - Mac: "Apple could not verify…". Fix: System Settings → Privacy & Security → *Open Anyway* (one time).
  - Windows: "Windows protected your PC". Fix: *More info* → *Run anyway* (one time).
  - The website and the release notes will explain this in two short lines.
- **Windows builds can't be made on this Mac**, so GitHub's free build machines (GitHub Actions) build all three installers whenever a version tag like `v0.1.0` is pushed.
- **Public downloads need a public repository.** GitHub Release files from a *private* repo can't be downloaded by the public. Hexflow's code therefore lives in a **public** repo `Sambit1110/hexflow` under the **MIT licence** (matching the licence change you asked for on the website).
- **Version:** first release is `v0.1.0`, labelled *Beta* on the website.

## 7. Approaches considered

| Approach | Trade-offs | Decision |
| --- | --- | --- |
| **Tauri 2 + React + TypeScript** | Small installers (~5–10 MB), low memory, native tray and notifications, same React/Tailwind skills and look as the website. Needs Rust to build (installed). | **Chosen** |
| Electron + React | Very mature, no Rust, but ~100 MB installers and much higher memory use for a small timer app. | Rejected: too heavy |
| Installable web app (PWA) | No install file, works on phones, but it isn't a real download, and tray and notification support is limited. | Rejected: doesn't meet "download it for their PC" |

## 8. How it works (decided)

- **Stack:** Tauri 2 (Rust shell) + React + TypeScript + Vite + Tailwind CSS 4 + Motion, same fonts self-hosted as the website.
- **Tauri plugins:** notifications, local store (JSON file), and tray icon support from Tauri core.
- **Timer accuracy:** the timer is based on a start timestamp, not counting ticks, so it stays correct when the window is hidden, the laptop sleeps, or the app is busy.
- **Day boundaries:** a "day" is the user's local calendar day; history is stored per date.
- **Screens:** one main window with three areas:
  ```
  ┌──────────────────────────────────────────────────────────┐
  │ ⬡ Hexflow                       Today · Progress · ⚙     │
  ├───────────────────────────────┬──────────────────────────┤
  │                               │  Today, Mon 30 Nov       │
  │          ╭────────╮           │  ┌────────────────────┐  │
  │        ╱   18:42    ╲         │  │ + Add a task…      │  │
  │       │    FOCUS     │        │  └────────────────────┘  │
  │        ╲  Write essay╱        │  ◉ Write essay   ●●○     │
  │          ╰────────╯           │  ○ Read chapter 4 ○      │
  │                               │  ✓ Email Priya    ●      │
  │   [ Pause ]  [ Skip ]  [ ↺ ]  │                          │
  │   Block 2 of 4 · 50 min today │  3 tasks · 1 done        │
  └───────────────────────────────┴──────────────────────────┘
  ```
  Progress and Settings open as panels over the right side.
- **Distribution:** a GitHub Actions workflow builds macOS universal, Windows x64 and Linux x64 on tag push, attaches them to a GitHub Release with stable file names (`Hexflow-mac.dmg`, `Hexflow-windows-setup.exe`, `Hexflow-linux.AppImage`), so the website can link to `releases/latest/download/<name>`.
- **Website changes (hextrove repo):** fill in Hexflow's `mac`, `windows` and `linux` links in `src/data/site.ts`, add a small *Beta* tag and the first-launch instructions, and change the website's licence to MIT.

### Calls made while writing this (Claude's, easy to change)

- **App ID:** `com.hextrove.hexflow`; app name *Hexflow*; window minimum size 900 × 600.
- **Linux included** because the website already lists Linux for Hexflow, and it costs nothing extra in the build.
- **History kept for 365 days**; older days are trimmed automatically to keep the data file tiny.
- **Launch at login:** not in v1 (one less permission prompt); candidate for v1.1.
- **Corrupted data file:** if the file can't be read, Hexflow keeps a backup copy and starts fresh instead of crashing.
- **Windows check:** the CI also launches the built Windows app once to confirm it starts, since there is no Windows PC here.

## 9. Left to the builder

- Internal code structure, state management, and component breakdown.
- Exact chime sound (generated in the app, no audio files needed) and notification wording beyond the examples.
- Chart drawing (a small hand-made SVG chart is enough; no chart library).
- App icon export sizes, generated from the hexagon logo.
- Exact empty-state wording, following the website's tone: plain, calm, short.

## 10. How we'll know it's done

- Fresh install on a Mac from the website link works after the one-time *Open Anyway* step.
- The Windows installer downloaded from the website installs and runs (verified via the CI build and a Windows test run in CI; there is no Windows machine here).
- Tasks and history survive quitting and reopening the app.
- Timer stays correct after the laptop sleeps for 10 minutes mid-block.
- The app makes zero network requests.
- The website's Hexflow buttons download the latest release files.
