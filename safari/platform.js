async function sourceTab() {
  const id = Number(new URLSearchParams(location.search).get("tab"));
  const source = await browser.tabs.get(id);
  if (new URL(source.url).hostname !== "app.bcc.media") {
    throw new Error("Open a video on app.bcc.media and click the extension there.");
  }
  return source;
}

// Runs in the player tab. Native HLS playback can hide requests from Resource Timing.
function detectPlaylists() {
  const players = [...document.querySelectorAll("video")].sort((a, b) => a.paused - b.paused);
  const urls = [
    ...players.flatMap(v => [v.currentSrc, v.src, ...Array.from(v.querySelectorAll("source"), s => s.src)]),
    ...performance.getEntriesByType("resource").reverse().map(entry => entry.name),
  ];
  return [...new Set(urls.filter(url => /^https:.*\.m3u8(?:[?#]|$)/i.test(url)))].slice(0, 30);
}

async function playlistUrls(tabId) {
  const [{ result }] = await browser.scripting.executeScript({
    target: { tabId }, func: detectPlaylists,
  });
  return result || [];
}

function renderJobs() {
  $("jobs").setAttribute("aria-live", "polite");
}

async function download(job) {
  const ctrl = new AbortController();
  const status = document.createElement("p");
  const progress = document.createElement("progress");
  progress.max = 100;
  const cancel = document.createElement("button");
  cancel.textContent = "Cancel";
  cancel.onclick = () => ctrl.abort();
  for (const link of $("jobs").querySelectorAll("a")) URL.revokeObjectURL(link.href);
  $("jobs").replaceChildren(status, progress, cancel);
  $("go").disabled = true;
  try {
    const { runJob } = await import("./lib/runner.js");
    ctrl.signal.throwIfAborted();
    const files = await runJob(structuredClone(job), {
      coreURL: browser.runtime.getURL("lib/ffmpeg/ffmpeg-core.js"),
      wasmURL: browser.runtime.getURL("lib/ffmpeg/ffmpeg-core.wasm"),
      signal: ctrl.signal,
      onProgress(percent, text) {
        progress.value = percent;
        status.textContent = text;
      },
    });
    status.textContent = "Save your files before closing this tab or starting another download.";
    for (const file of files) {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(file.blob);
      link.download = file.filename.replace(/[\\/:]/g, "_");
      link.textContent = "Save " + link.download;
      $("jobs").append(link);
    }
  } catch (error) {
    status.textContent = ctrl.signal.aborted ? "Canceled" : String(error.message || error);
  } finally {
    ctrl.abort();
    progress.remove();
    cancel.remove();
    $("go").disabled = false;
  }
}
