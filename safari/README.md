# Safari on macOS (experimental)

Use Safari 18 or later on a Mac. This is an unpacked Web Extension for local testing. It has no Apple signature or standalone installer.

## Try the unpacked extension

1. Extract the Safari ZIP. If building from source, run `sh safari/build.sh` at the repository root with Python 3 installed. Use the folder printed by the script.
2. In Safari → Settings → Advanced, enable **Show features for web developers**.
3. Find **Add Temporary Extension** in Safari's developer settings and select the folder containing `manifest.json`. If the option is unavailable, use Xcode below. Temporary extensions may need to be loaded again after restarting Safari.
4. Allow access to app.bcc.media and the media hosts requested by Safari. Sign in, open a video you have permission to download and play it briefly.
5. Click the toolbar icon on the video page. Keep the new downloader tab open. Check the title, choose tracks and click **Download**. Norwegian is preferred when available.
6. Click each **Save** link before closing the tab or starting another job. Closing the tab ends processing and discards unsaved files.

## Build with Xcode on macOS

From the repository root with Xcode and its command-line tools installed, run

```sh
folder=$(sh safari/build.sh)
xcrun safari-web-extension-converter "$PWD/$folder" --macos-only --app-name "BCC Media Downloader" --bundle-identifier com.example.bccmediadownloader
```

Choose your own unique bundle identifier for signing. Select your development team for both targets in Xcode. Run the macOS app and enable the extension in Safari → Settings → Extensions.

## Limits and testing

The downloader checks video sources and recent resource URLs in the active BCC page for HLS master playlists. If none appears, check website permissions, reload the video page and play it again. Safari can hide native playback requests. The extension cannot process encrypted streams or playlists without the required separate tracks.

Processing uses the bundled FFmpeg WebAssembly engine. Start with a short clip. The entire result must fit in browser memory. No separate FFmpeg installation is required for playback or downloading.

For development, run `python3 safari/test.py` from the repository root with Playwright WebKit, FFmpeg and FFprobe installed. The test uses synthetic HLS files and simulated extension APIs. It verifies MP4 track order, Norwegian default audio and embedded and separate subtitles. Real Safari toolbar behavior, permissions, stream detection and Xcode packaging still need validation on macOS.
