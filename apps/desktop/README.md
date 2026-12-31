# OpenCraft Desktop (Windows)

This is a separate Tauri 2 desktop client. It starts with a locally bundled server picker and opens the chosen OpenCraft deployment in its WebView. The selected server URL is stored locally on this PC. Use the native **Change server** menu item to select another instance.

Windows voice typing works inside a focused editor field: press **Win + H**. That is a Windows operating-system feature; internet access and a microphone are required.

## Development

From `apps/desktop/src-tauri`:

```powershell
cargo install tauri-cli --version "^2" --locked
cargo tauri dev
```

Build the Windows installers:

```powershell
cargo tauri build
```
