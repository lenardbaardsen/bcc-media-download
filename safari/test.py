"""Test the built page with local HLS media and mocked extension APIs."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from subprocess import check_output, check_call
from threading import Thread
from playwright.sync_api import sync_playwright
import json
import sys

root = Path(check_output(["sh", "safari/build.sh"], text=True).strip())
for name, source, codec in [("video", "color=blue:size=320x180", "libx264"),
                            ("audio", "sine=frequency=440", "aac")]:
    check_call(["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", source,
                "-t", "2", "-c", codec, "-f", "hls", str(root / (name + ".m3u8"))])
(root / "master.m3u8").write_text("""#EXTM3U
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="a",NAME="German",LANGUAGE="deu",DEFAULT=YES,URI="audio.m3u8"
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="a",NAME="Norsk",LANGUAGE="nor",URI="audio.m3u8"
#EXT-X-MEDIA:TYPE=SUBTITLES,GROUP-ID="s",NAME="English",LANGUAGE="eng",URI="subs.m3u8"
#EXT-X-STREAM-INF:BANDWIDTH=200000,RESOLUTION=320x180,AUDIO="a",SUBTITLES="s"
video.m3u8
""")
(root / "subs.m3u8").write_text("#EXTM3U\n#EXTINF:2,\nsub.vtt\n#EXT-X-ENDLIST\n")
(root / "sub.vtt").write_text("WEBVTT\n\n00:00:00.000 --> 00:00:01.000\nHello\n\n")
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=root))
Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=sys.argv[1]) if len(sys.argv)>1 else pw.webkit.launch()
    page = browser.new_page()
    page.on("pageerror", lambda error: print(error))
    page.add_init_script("""window.browser = {
      tabs: {get: async () => ({url:'https://app.bcc.media/'})},
      runtime: {getURL: path => new URL(path, location.href).href},
      scripting: {executeScript: async ({func}) => [{result: func.name === 'detectPlaylists'
        ? [location.origin + '/master.m3u8'] : 'Sample'}]}
    }""")
    page.goto(f"http://127.0.0.1:{server.server_port}/popup.html?tab=1")
    page.wait_for_selector("#audio input:checked", timeout=5000)
    assert page.locator("#audio input:checked").get_attribute("value") == "1"
    page.locator("#audio input").first.check()
    page.check("#subs input")
    page.check("#keepSrt")
    page.click("#go")
    page.wait_for_function("document.querySelector('#jobs p') && !document.querySelector('#go').disabled")
    assert page.locator("#jobs a").count() == 2, page.inner_text("#jobs")
    for link in page.locator("#jobs a").all():
        with page.expect_download(timeout=5000) as event:
            link.click()
        event.value.save_as(root / event.value.suggested_filename)
    assert "Hello" in (root / "Sample.eng.srt").read_text()
    streams = json.loads(check_output(["ffprobe", "-v", "error", "-show_streams",
                                      "-of", "json", root / "Sample.mp4"]))["streams"]
    assert [s["codec_type"] for s in streams] == ["video", "audio", "audio", "subtitle"]
    assert streams[1]["tags"]["language"] == "nor" and streams[1]["disposition"]["default"]
    print("MP4, Norwegian default, second audio track, embedded subtitles and SRT passed")
    browser.close()
