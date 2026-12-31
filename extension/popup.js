const $ = (id) => document.getElementById(id);
let master = null, tab = null;
const MAX_BYTES = 1.1e9; // Warn above this size due to browser memory limits
let total = null; // Selected video duration in seconds

const fmt = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); };
function parseTime(t) {
  const p = t.trim().split(":").map(Number);
  if (!p.length || p.length > 3 || p.some((n) => !isFinite(n) || n < 0)) return NaN;
  return p.reduce((a, n) => a * 60 + n, 0);
}
async function loadLength() {
  total = null; $("len").textContent = "";
  try {
    const t = await (await fetch(master.video[+$("video").value].url)).text();
    total = [...t.matchAll(/#EXTINF:([\d.]+)/g)].reduce((a, m) => a + +m[1], 0);
    $("len").textContent = "(Duration " + fmt(total) + ")";
    if (!$("tEnd").dataset.touched) $("tEnd").value = fmt(total);
  } catch {}
}
function isNorwegian({ lang, name }) {
  return /^(no|nb|nn|nor|nob|nno)(?:[-_]|$)/i.test(lang) ||
    ((!lang || lang === "und") && /^(norsk|norwegian|bokmål|nynorsk)\b/i.test(name));
}

let order = []; // Selected audio track indices in output order

function updateSubUi() {
  const on = $("withVideo").checked, mode = $("subMode").value;
  $("subMode").hidden = !on;
  $("keepSrtLabel").hidden = !(on && mode !== "srt");
}

function renderOrder() {
  $("orderBox").hidden = order.length < 2;
  $("order").innerHTML = order.map((ai, pos) => `<li><span>${master.audio[ai].name}</span>
    <button class="mv" data-p="${pos}" data-d="-1" ${pos === 0 ? "disabled" : ""}>↑</button>
    <button class="mv" data-p="${pos}" data-d="1" ${pos === order.length - 1 ? "disabled" : ""}>↓</button></li>`).join("");
  document.querySelectorAll(".mv").forEach((b) => (b.onclick = () => {
    const p = +b.dataset.p, q = p + +b.dataset.d;
    [order[p], order[q]] = [order[q], order[p]];
    renderOrder();
  }));
}

function parseAttrs(s) {
  const o = {};
  for (const m of s.matchAll(/([A-Z0-9-]+)=("([^"]*)"|[^,]*)/g)) o[m[1]] = m[3] !== undefined ? m[3] : m[2];
  return o;
}

function parseMaster(text, base) {
  const lines = text.split("\n").map((l) => l.trim());
  const video = [], audio = [], subs = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (l.startsWith("#EXT-X-STREAM-INF:")) {
      const a = parseAttrs(l.slice(18));
      const uri = lines[i + 1];
      if (uri && !uri.startsWith("#"))
        video.push({ url: new URL(uri, base).href, bw: +a.BANDWIDTH, res: a.RESOLUTION, fps: a["FRAME-RATE"] });
    } else if (l.startsWith("#EXT-X-MEDIA:")) {
      const a = parseAttrs(l.slice(13));
      if (a.TYPE === "AUDIO" && a.URI)
        audio.push({ url: new URL(a.URI, base).href, name: a.NAME, lang: a.LANGUAGE || "und", def: a.DEFAULT === "YES" });
      else if (a.TYPE === "SUBTITLES" && a.URI)
        subs.push({ url: new URL(a.URI, base).href, name: a.NAME, lang: a.LANGUAGE || "und" });
    }
  }
  video.sort((a, b) => b.bw - a.bw);
  return { video, audio, subs };
}

async function findMaster(tabId) {
  const r = await chrome.storage.session.get("m3u8_" + tabId);
  const urls = (r["m3u8_" + tabId] || []).slice().reverse();
  for (const u of urls) {
    try {
      const t = await (await fetch(u)).text();
      if (t.includes("#EXT-X-STREAM-INF")) return { url: u, ...parseMaster(t, u) };
    } catch {}
  }
  return null;
}

async function pageTitle(tabId) {
  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => (document.querySelector("h1")?.innerText || document.title || "video").trim(),
    });
    return result;
  } catch { return "video"; }
}

function render() {
  $("video").innerHTML = master.video.map((v, i) =>
    `<option value="${i}">${v.res ? v.res.split("x")[1] + "p" : "?"} (${v.res || "?"}) · ${(v.bw / 1e6).toFixed(1)} Mbit/s</option>`).join("");
  const preferred = master.audio.findIndex(isNorwegian);
  order = preferred >= 0 ? [preferred] : master.audio.flatMap((a, i) => (a.def ? [i] : []));
  $("audio").innerHTML = master.audio.map((a, i) =>
    `<label><input type="checkbox" name="a" value="${i}" ${order.includes(i) ? "checked" : ""}> ${a.name}</label>`).join("");
  document.querySelectorAll("input[name=a]").forEach((c) => (c.onchange = () => {
    const i = +c.value;
    // Put newly selected Norwegian tracks first.
    order = !c.checked ? order.filter((x) => x !== i) : isNorwegian(master.audio[i]) ? [i, ...order] : [...order, i];
    renderOrder();
  }));
  renderOrder();
  $("subsBox").hidden = $("videoToggle").hidden = !master.subs.length;
  $("subs").innerHTML = master.subs.map((s, i) => `<label><input type="checkbox" name="s" value="${i}"> ${s.name}</label>`).join("");
}

$("go").onclick = async () => {
  const v = master.video[+$("video").value];
  const audios = order.map((i) => master.audio[i]);
  const subs = [...document.querySelectorAll("input[name=s]:checked")].map((c) => master.subs[+c.value]);
  const noVideo = !$("withVideo").checked;
  const subMode = noVideo ? "srt" : $("subMode").value;
  if (noVideo && !subs.length) return alert("Select at least one subtitle language.");
  if (!noVideo && !audios.length) return alert("Select at least one audio track.");
  let start = null, end = null;
  if ($("range").value === "part") {
    start = parseTime($("tStart").value); end = parseTime($("tEnd").value);
    if (isNaN(start) || isNaN(end) || end <= start || (total && start >= total)) return alert("Invalid time range. Start must be before the end and within the video.");
    if (total && end >= total - 1) end = null; // until the end
  }
  const secs = (end === null ? (total || 0) : end) - (start || 0);
  const estBytes = ((v.bw + audios.length * 192000) / 8) * secs;
  if (!noVideo && estBytes > MAX_BYTES && !confirm(`Estimated download size: ${Math.round(estBytes / 1e6)} MB. The download may fail if Chrome runs out of memory.\nContinue anyway? Try a lower resolution, fewer audio tracks or a shorter clip.`)) return;
  const job = {
    start, duration: end === null ? null : end - start,
    totalDuration: total,
    id: Date.now().toString(),
    filename: $("fname").value.trim() || "video",
    video: v, audios, subs, noVideo, subMode, keepSrt: $("keepSrt").checked,
  };
  await chrome.runtime.sendMessage({ type: "download", job });
};

async function renderJobs() {
  const { jobs = {} } = await chrome.storage.session.get("jobs");
  $("jobs").innerHTML = Object.values(jobs).reverse().map((j) => `
    <div class="job"><b>${j.name}</b>
      ${j.state === "running" ? `<button class="small" data-c="${j.id}">Cancel</button><progress max="100" value="${j.percent || 0}"></progress>` : ""}
      <div class="${j.state === "error" ? "error" : ""}">${j.state === "done" ? "Done: " : ""}${j.text || ""}</div></div>`).join("");
  document.querySelectorAll("[data-c]").forEach((b) => (b.onclick = () => chrome.runtime.sendMessage({ type: "cancel", id: b.dataset.c })));
}
chrome.storage.session.onChanged.addListener((c) => { if (c.jobs) renderJobs(); });

(async () => {
  renderJobs();
  [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  master = await findMaster(tab.id);
  if (!master) {
    $("status").textContent = "No M3U8 stream found. Reload the page, play the video and reopen this popup.";
    return;
  }
  $("status").hidden = true;
  $("main").hidden = false;
  $("fname").value = await pageTitle(tab.id);
  render();
  $("video").onchange = loadLength;
  $("withVideo").onchange = () => {
    const on = $("withVideo").checked;
    $("videoPart").hidden = !on;
    updateSubUi();
  };
  $("subMode").onchange = updateSubUi;
  $("range").onchange = () => ($("partBox").hidden = $("range").value !== "part");
  $("tEnd").oninput = () => ($("tEnd").dataset.touched = "1");
  loadLength();
})();
