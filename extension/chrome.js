async function sourceTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function playlistUrls(tabId) {
  const key = "m3u8_" + tabId;
  const data = await chrome.storage.session.get(key);
  return (data[key] || []).slice().reverse();
}

function download(job) {
  return chrome.runtime.sendMessage({ type: "download", job });
}

async function renderJobs() {
  const { jobs = {} } = await chrome.storage.session.get("jobs");
  $("jobs").innerHTML = Object.values(jobs).reverse().map((j) => `
    <div class="job"><b>${j.name}</b>
      ${j.state === "running" ? `<button class="small" data-c="${j.id}">Cancel</button><progress max="100" value="${j.percent || 0}"></progress>` : ""}
      <div class="${j.state === "error" ? "error" : ""}">${j.state === "done" ? "Done: " : ""}${j.text || ""}</div></div>`).join("");
  document.querySelectorAll("[data-c]").forEach((b) => (b.onclick = () => chrome.runtime.sendMessage({ type: "cancel", id: b.dataset.c })));
}
chrome.storage.session.onChanged.addListener((c) => { if (c.jobs) renderJobs(); });
