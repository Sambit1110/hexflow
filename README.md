# Hexflow

**Know where your day went, without being spied on. By [Hextrove](https://hextrove.pages.dev).**
An automatic timeline of your apps and websites, a focus timer that nudges you back from distractions, and a study tracker with subjects and streaks.

Hexflow runs entirely on your computer. No account, no internet connection, nothing uploaded. Tracking is off until you turn it on.

## Download

Get the latest version for Mac, Windows or Linux from **[hextrove.pages.dev](https://hextrove.pages.dev/#apps)** or the [Releases page](https://github.com/Sambit1110/hexflow/releases/latest).

| Platform | File |
|---|---|
| Mac (Apple silicon and Intel) | [Hexflow-mac.dmg](https://github.com/Sambit1110/hexflow/releases/latest/download/Hexflow-mac.dmg) |
| Windows 10 and 11 | [Hexflow-windows-setup.exe](https://github.com/Sambit1110/hexflow/releases/latest/download/Hexflow-windows-setup.exe) |
| Linux: Ubuntu, Debian (small) | [Hexflow-linux.deb](https://github.com/Sambit1110/hexflow/releases/latest/download/Hexflow-linux.deb) |
| Linux: any distribution | [Hexflow-linux.AppImage](https://github.com/Sambit1110/hexflow/releases/latest/download/Hexflow-linux.AppImage) |

**First launch.** Hexflow is in beta and not code-signed yet, so your computer asks once:

- **Mac:** "Apple could not verify…". Open System Settings → Privacy & Security → **Open Anyway**.
- **Windows:** "Windows protected your PC". Click **More info** → **Run anyway**.
- **Linux:** install the `.deb` with `sudo apt install ./Hexflow-linux.deb`, or make the AppImage executable (`chmod +x Hexflow-linux.AppImage`) and open it.

## What it does

- **Where your day went.** Turn on tracking and Hexflow notes which app, and for browsers which website, is in front while you're active. The Timeline shows today (or any day) ranked by time, with time on distractions. Only app and website names are saved: never page contents, keystrokes or screenshots. History is kept 90 days and can be deleted any time.
- **Focus mode.** During a focus block, opening a distraction (YouTube and Instagram by default; you choose) brings Hexflow forward with a one-click "Back to work" or "Give me 5 minutes".
- **Study tracker.** Pick a subject under the timer; the Week view shows hours per subject, your streak, the apps you used most, and a shareable image of your week.
- **Platforms.** Windows: everything works. Mac: website names need the one-time Screen Recording permission (app names work without it). Linux: automatic tracking needs an X11 session; everything else works everywhere.
- **Today's plan.** Add tasks, give each a number of focus blocks, drag to reorder. Unfinished tasks can carry over to the next day.
- **Focus timer.** 25 minute blocks, 5 minute breaks and a longer break every 4 blocks. All adjustable.
- **Stays out of the way.** The countdown lives in the menu bar or tray. Closing the window keeps the timer (and tracking) running. It can start with your computer.
- **Gentle alerts.** A soft chime and a system notification when a block ends. Both can be turned off.
- **Keyboard first.** Space start or pause · N new task · S skip · ⌘, or Ctrl+, settings · Esc close.

Your data is one JSON file in your app data folder. If it ever gets corrupted, Hexflow keeps a backup and starts fresh.

## Develop

Requires Node.js 20.19+ and Rust (stable).

```bash
npm install
npm run tauri dev     # run the app
npm test              # run the tests
npm run tauri build   # build an installer for this computer
```

## License

[MIT](LICENSE) © 2026 Hextrove
