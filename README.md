# BCC Media Downloader

[Try the experimental Safari version for macOS](safari/README.md). The instructions below cover Chrome.

Download videos from app.bcc.media with this Chrome extension. Choose a resolution, select and reorder audio tracks, and save an entire video or a clip. Your MP4 appears in Chrome’s Downloads. No additional software is required. FFmpeg is included as WebAssembly.

## Installation

1. Extract the ZIP file. Keep the `extension` folder in a permanent location. Moving or deleting it will break the extension.
2. Open `chrome://extensions` in Chrome and turn on **Developer mode** in the upper right.
3. Click **Load unpacked** and select the `extension` folder.
4. Optional: Click the puzzle piece in Chrome’s toolbar and pin the extension.

## How to download

1. Sign in to app.bcc.media, open a video and play it briefly. If necessary, reload the page and start playback again.
2. Click the extension icon.
3. Norwegian audio is selected when available. Otherwise the stream default applies. Use the arrows to change the default track. Choose a filename, resolution, range (full video or clip) and audio tracks. If subtitles are available, select the languages you want. Embed subtitles in the MP4 to toggle them in your player, or save them as separate `.srt` files. For subtitles alone, clear **Download video with audio**.
4. Click **Download**. You can now close the popup.
5. Find the finished file in Chrome’s Downloads in the upper right.

## Notes

- The extension is designed for videos up to about 15–20 minutes long. The entire file must fit in browser memory. The popup warns you when the estimated size exceeds 1.1 GB.
- VLC and IINA support multiple audio tracks in an MP4. QuickTime and browsers usually play only the default track.
- Only some videos have subtitles. VLC, IINA, QuickTime and most other players support embedded subtitles. Many players show the first track automatically. Use the subtitle menu to switch tracks. Separate `.srt` files use the video filename followed by a language code, such as `.eng.srt`.
- Clips are cut without re-encoding at segment boundaries, with an accuracy of about ±6 seconds.
- If no stream is found, reload the page, play the video briefly and reopen the popup.
- To update, extract the new ZIP over the existing files and click the extension’s reload button at `chrome://extensions`.
