mod activity;
mod tracker;

use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

#[cfg(target_os = "macos")]
use tauri::menu::Submenu;
use tauri::{
    image::Image,
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, WindowEvent,
};

/// Shows the countdown next to the tray icon (macOS) or in its tooltip (Windows/Linux).
/// An empty title clears it.
#[tauri::command]
fn set_tray_title(app: AppHandle, title: String) {
    let Some(tray) = app.tray_by_id("main") else { return };
    #[cfg(target_os = "macos")]
    {
        let _ = tray.set_title(if title.is_empty() { None } else { Some(title.as_str()) });
    }
    #[cfg(not(target_os = "macos"))]
    {
        let tip = if title.is_empty() { "Hexflow".to_string() } else { format!("Hexflow · {title}") };
        let _ = tray.set_tooltip(Some(tip));
    }
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct TrackingStatus { enabled: bool, platform_ok: bool, titles_ok: bool }

#[tauri::command]
fn tracking_get(t: tauri::State<tracker::Tracker>) -> TrackingStatus {
    TrackingStatus { enabled: t.enabled(), platform_ok: tracker::platform_ok(), titles_ok: tracker::titles_ok() }
}

#[tauri::command]
fn tracking_set(t: tauri::State<tracker::Tracker>, enabled: bool) -> Result<(), String> {
    t.set_enabled(enabled)
}

/// The window asks to know what's in front during focus blocks, even with tracking off.
#[tauri::command]
fn focus_watch(t: tauri::State<tracker::Tracker>, on: bool) {
    t.set_watching(on);
}

#[tauri::command]
fn activity_days(t: tauri::State<tracker::Tracker>, from: String, to: String) -> Vec<activity::DayLog> {
    t.days(&from, &to)
}

#[tauri::command]
fn activity_clear(t: tauri::State<tracker::Tracker>) -> Result<(), String> {
    t.clear()
}

#[tauri::command]
fn screen_permission_request() -> bool {
    tracker::request_titles()
}

/// Brings Hexflow in front of a distracting app for the focus nudge.
#[tauri::command]
fn nudge_show(app: AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_always_on_top(true);
        let _ = w.set_focus();
    }
}

/// "Back to work": the window steps aside again.
#[tauri::command]
fn nudge_hide(app: AppHandle, hide: bool) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.set_always_on_top(false);
        if hide {
            let _ = w.hide();
        }
    }
}

/// Saves the weekly image in Pictures (or Downloads) without overwriting anything, and shows it.
#[tauri::command]
fn save_image(request: tauri::ipc::Request<'_>) -> Result<String, String> {
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else { return Err("expected image bytes".into()) };
    let stem = request.headers().get("x-name").and_then(|v| v.to_str().ok()).unwrap_or("Hexflow week").replace(['/', '\\', ':'], "-");
    let dir = dirs::picture_dir().or_else(dirs::download_dir).or_else(dirs::home_dir).ok_or("no folder to save in")?;
    let path = (1..).map(|n| dir.join(if n == 1 { format!("{stem}.png") } else { format!("{stem} {n}.png") })).find(|p| !p.exists()).unwrap();
    std::fs::write(&path, bytes).map_err(|e| e.to_string())?;
    #[cfg(target_os = "macos")]
    let _ = std::process::Command::new("open").arg("-R").arg(&path).spawn();
    #[cfg(target_os = "windows")]
    let _ = std::process::Command::new("explorer").arg(format!("/select,{}", path.display())).spawn();
    #[cfg(all(not(target_os = "macos"), not(target_os = "windows")))]
    let _ = std::process::Command::new("xdg-open").arg(&dir).spawn();
    Ok(path.to_string_lossy().into_owned())
}

/// Set once the app has decided to exit, so the final `exit` isn't intercepted again.
static QUITTING: AtomicBool = AtomicBool::new(false);

/// Called by the window after it has saved its last changes.
#[tauri::command]
fn quit_app(app: AppHandle) {
    app.state::<tracker::Tracker>().save();
    QUITTING.store(true, Ordering::SeqCst);
    app.exit(0);
}

/// Ask the window to save, then quit. If it doesn't answer within two seconds, quit anyway.
fn request_quit(app: &AppHandle) {
    if app.emit("quit-requested", ()).is_err() {
        QUITTING.store(true, Ordering::SeqCst);
        app.exit(0);
        return;
    }
    let handle = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(2));
        handle.state::<tracker::Tracker>().save();
        QUITTING.store(true, Ordering::SeqCst);
        handle.exit(0);
    });
}

fn show_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_autostart::init(tauri_plugin_autostart::MacosLauncher::LaunchAgent, Some(vec!["--hidden"])))
        .invoke_handler(tauri::generate_handler![
            set_tray_title, quit_app, tracking_get, tracking_set, focus_watch, activity_days, activity_clear,
            screen_permission_request, nudge_show, nudge_hide, save_image,
        ]);

    // macOS app menu. The stock Quit item ends the process without warning the window,
    // so ⌘Q here is our own item that saves first. Edit keeps copy/paste in text fields.
    // Windows and Linux keep their default: no menu bar.
    #[cfg(target_os = "macos")]
    let builder = builder
        .menu(|handle| {
            let app_menu = Submenu::with_items(handle, "Hexflow", true, &[
                &PredefinedMenuItem::about(handle, Some("About Hexflow"), None)?,
                &PredefinedMenuItem::separator(handle)?,
                &PredefinedMenuItem::hide(handle, None)?,
                &PredefinedMenuItem::hide_others(handle, None)?,
                &PredefinedMenuItem::show_all(handle, None)?,
                &PredefinedMenuItem::separator(handle)?,
                &MenuItem::with_id(handle, "app-quit", "Quit Hexflow", true, Some("CmdOrCtrl+Q"))?,
            ])?;
            let edit_menu = Submenu::with_items(handle, "Edit", true, &[
                &PredefinedMenuItem::undo(handle, None)?,
                &PredefinedMenuItem::redo(handle, None)?,
                &PredefinedMenuItem::separator(handle)?,
                &PredefinedMenuItem::cut(handle, None)?,
                &PredefinedMenuItem::copy(handle, None)?,
                &PredefinedMenuItem::paste(handle, None)?,
                &PredefinedMenuItem::select_all(handle, None)?,
            ])?;
            let window_menu = Submenu::with_items(handle, "Window", true, &[
                &PredefinedMenuItem::minimize(handle, None)?,
                &PredefinedMenuItem::close_window(handle, None)?,
            ])?;
            Menu::with_items(handle, &[&app_menu, &edit_menu, &window_menu])
        })
        .on_menu_event(|app, event| {
            if event.id.as_ref() == "app-quit" {
                request_quit(app);
            }
        });

    let app = builder
        .setup(|app| {
            // the tracker samples in the background, even while the window is hidden
            let dir = app.path().app_data_dir()?;
            app.manage(tracker::Tracker::new(dir));
            let handle = app.handle().clone();
            std::thread::spawn(move || loop {
                std::thread::sleep(tracker::SAMPLE);
                if let Some(fg) = handle.state::<tracker::Tracker>().sample() {
                    let _ = handle.emit("foreground", fg);
                }
            });
            // started at login: stay in the tray instead of opening the window
            if std::env::args().any(|a| a == "--hidden") {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.hide();
                }
            }
            let toggle = MenuItem::with_id(app, "toggle", "Start / Pause", true, None::<&str>)?;
            let skip = MenuItem::with_id(app, "skip", "Skip", true, None::<&str>)?;
            let show = MenuItem::with_id(app, "show", "Show Hexflow", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit Hexflow", true, None::<&str>)?;
            let sep = PredefinedMenuItem::separator(app)?;
            let menu = Menu::with_items(app, &[&toggle, &skip, &sep, &show, &quit])?;

            // macOS tints a monochrome template icon to match the menu bar; elsewhere the
            // full-colour app icon stays visible on both light and dark taskbars.
            #[cfg(target_os = "macos")]
            let builder = TrayIconBuilder::with_id("main")
                .icon_templated(Image::from_bytes(include_bytes!("../icons/tray.png"))?);
            #[cfg(not(target_os = "macos"))]
            let builder = TrayIconBuilder::with_id("main")
                .icon(Image::from_bytes(include_bytes!("../icons/32x32.png"))?);

            builder
                .tooltip("Hexflow")
                .menu(&menu)
                // macOS convention: clicking the menu bar item opens its menu.
                // Windows/Linux: left click brings the window back, right click opens the menu.
                .show_menu_on_left_click(cfg!(target_os = "macos"))
                .on_menu_event(|app, event| match event.id.as_ref() {
                    id @ ("toggle" | "skip") => {
                        let _ = app.emit("tray-action", id);
                    }
                    "show" => show_main(app),
                    "quit" => request_quit(app),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if cfg!(target_os = "macos") {
                        return;
                    }
                    if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                        show_main(tray.app_handle());
                    }
                })
                .build(app)?;
            Ok(())
        })
        // Closing the window hides it; the timer keeps running in the tray. Quit from the tray menu.
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "main" {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .build(tauri::generate_context!())
        .expect("error while building Hexflow");

    app.run(|app, event| match event {
        // Anything else asking the app to exit (e.g. the last window closing): save first.
        tauri::RunEvent::ExitRequested { api, .. } if !QUITTING.load(Ordering::SeqCst) => {
            api.prevent_exit();
            request_quit(app);
        }
        // Clicking the Dock icon brings the hidden window back.
        #[cfg(target_os = "macos")]
        tauri::RunEvent::Reopen { .. } => show_main(app),
        _ => {}
    });
}
