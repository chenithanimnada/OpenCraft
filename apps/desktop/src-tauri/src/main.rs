#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{
    menu::{MenuBuilder, MenuItemBuilder},
    Manager,
};

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let change_server =
                MenuItemBuilder::with_id("change_server", "Change server").build(app)?;
            let quit = MenuItemBuilder::with_id("quit", "Quit OpenCraft").build(app)?;
            let menu = MenuBuilder::new(app)
                .items(&[&change_server, &quit])
                .build()?;
            app.set_menu(menu)?;
            Ok(())
        })
        .on_menu_event(|app, event| match event.id().as_ref() {
            "change_server" => {
                if let Some(window) = app.get_webview_window("main") {
                    // Windows Tauri v2 uses this local origin for bundled app assets.
                    if let Ok(url) = url::Url::parse("http://tauri.localhost/index.html") {
                        let _ = window.navigate(url);
                    }
                }
            }
            "quit" => app.exit(0),
            _ => {}
        })
        .run(tauri::generate_context!())
        .expect("OpenCraft desktop application failed to start");
}
