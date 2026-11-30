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

fn show_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_notification::init())
        .invoke_handler(tauri::generate_handler![set_tray_title])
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
                    "quit" => app.exit(0),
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

    app.run(|_app, _event| {
        // Clicking the Dock icon brings the hidden window back.
        #[cfg(target_os = "macos")]
        if let tauri::RunEvent::Reopen { .. } = _event {
            show_main(_app);
        }
    });
}
