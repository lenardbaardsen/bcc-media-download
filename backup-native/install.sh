#!/bin/bash
# Register the native messaging host for Chrome on macOS.
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
ID="$(cat "$DIR/native/extension_id.txt")"
# Copy the host to Application Support because macOS restricts Chrome access to ~/Documents.
DEST="$HOME/Library/Application Support/BCCMediaDownloader"
mkdir -p "$DEST"
cp "$DIR/native/host.py" "$DEST/host.py"
chmod +x "$DEST/host.py"
for BROWSER in "Google/Chrome" "Chromium" "BraveSoftware/Brave-Browser" "Microsoft Edge"; do
  T="$HOME/Library/Application Support/$BROWSER/NativeMessagingHosts"
  [ -d "$HOME/Library/Application Support/$BROWSER" ] || continue
  mkdir -p "$T"
  cat > "$T/com.bccdl.host.json" <<JSON
{
  "name": "com.bccdl.host",
  "description": "BCC Media Downloader (ffmpeg)",
  "path": "$DEST/host.py",
  "type": "stdio",
  "allowed_origins": ["chrome-extension://$ID/"]
}
JSON
  echo "Host registered for $BROWSER"
done
command -v ffmpeg >/dev/null || echo "WARNING: ffmpeg is missing (brew install ffmpeg)"
echo "Done. Open chrome://extensions (Developer mode → 'Load unpacked' → 'extension' folder)."
