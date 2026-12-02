mod activity;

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

/// Set once the app has decided to exit, so the final `exit` isn't intercepted again.
static QUITTING: AtomicBool = AtomicBool::new(false);

/// Called by the window after it has saved its last changes.
#[tauri::command]
fn quit_app(app: AppHandle) {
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
        .invoke_handler(tauri::generate_handler![set_tray_title, quit_app]);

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
