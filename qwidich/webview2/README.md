# Qwidich for Windows — WebView2

This is the Windows desktop build of Qwidich using Microsoft's WebView2 control instead of bundling Electron/Chromium.

## Requirements

- Windows x64.
- Microsoft Edge WebView2 Runtime (Evergreen). It is commonly already installed on Windows 10/11. If it is missing, the app offers to open Microsoft's official installer page:
  https://developer.microsoft.com/microsoft-edge/webview2/

## Build

From the repository root:

```powershell
cd qwidich
npm install
npm run build
cd ..
dotnet publish qwidich/webview2/Qwidich.WebView2.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -o qwidich/release-webview2
```

The published folder contains `Qwidich.exe` and the `dist` game assets. Keep them together. The GitHub Actions workflow packages the folder as a ZIP artifact.

The .NET host is self-contained; WebView2 itself uses the installed Evergreen Runtime and is not bundled with the game.
