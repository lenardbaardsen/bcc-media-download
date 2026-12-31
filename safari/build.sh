#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p build
out=$(mktemp -d build/safari.XXXXXX)
cp -R extension/fonts extension/icons extension/lib extension/popup.js "$out/"
cp safari/background.js safari/platform.js "$out/"
sed -e 's/chrome.js/platform.js/' -e 's|<head>|<head><title>BCC Media Downloader</title>|' \
    -e '/<\/header>/a\
  <p class="hint">Keep this tab open while processing. Click Save when your files are ready.</p>
' extension/popup.html > "$out/popup.html"
cat extension/popup.css safari/tab.css > "$out/popup.css"
python3 - "$out" <<'PY'
import json, pathlib, sys
manifest = json.loads(pathlib.Path("extension/manifest.json").read_text())
del manifest["key"], manifest["action"]["default_popup"]
manifest["permissions"] = ["scripting", "tabs"]
manifest["background"] = {"scripts": ["background.js"], "persistent": False}
(pathlib.Path(sys.argv[1]) / "manifest.json").write_text(json.dumps(manifest, indent=2))
PY
echo "$out"
