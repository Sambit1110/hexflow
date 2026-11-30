# Hexflow

**Focus timer and daily planner by [Hextrove](https://hextrove.pages.dev).**
Plan the day in two minutes, then work in calm, timed blocks.

Hexflow runs entirely on your computer. No account, no internet connection, no tracking.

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

- **Today's plan.** Add tasks, give each a number of focus blocks, drag to reorder. Unfinished tasks can carry over to the next day.
- **Focus timer.** 25 minute blocks, 5 minute breaks and a longer break every 4 blocks. All adjustable.
- **Stays out of the way.** The countdown lives in the menu bar or tray. Closing the window keeps the timer running.
- **Gentle alerts.** A soft chime and a system notification when a block ends. Both can be turned off.
- **Progress.** Minutes focused today, the last 7 days, and your streak.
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
