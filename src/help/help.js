// "Report & get help" page. Opened from an alert, the popup scanner or the
// settings page. Everything here happens only when the user presses a button.

import { CATEGORIES, LEVELS } from "../lib/categories.js";
import { PLATFORMS, reportPlan, reportSummary, reportEmailUrl } from "../lib/reporting.js";
import { ORGANISATIONS, ONE_STOP_CENTRES, POLICE, LAWS, LEGAL_NOTE, IMAGE_REMOVAL, LAST_CHECKED } from "../lib/resources.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let incident = null;

async function init() {
  setupQuickExit();
  renderDirectory();
  renderImageRemoval(false);

  const id = new URLSearchParams(location.search).get("i");
  if (id) {
    const key = `incident:${id}`;
    incident = (await chrome.storage.session.get(key))[key] ?? null;
  }
  if (!incident) {
    $("title").textContent = "Help in Ethiopia";
    $("imagesCard").hidden = false;
    return;
  }
  renderIncident();
  renderPlatform();
  renderImageRemoval(incident.categories.includes("sextortion"));
  await renderTsinat();
}

// ---------------------------------------------------------------------------

function setupQuickExit() {
  // Leaves without adding this page to the back history.
  const leave = () => location.replace("https://www.google.com/");
  $("quickExit").onclick = leave;
  let last = 0;
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (Date.now() - last < 600) leave();
    last = Date.now();
  });
}

function currentIncident() {
  return { ...incident, sender: $("sender").value.trim() || null };
}

function renderIncident() {
  $("incidentCard").hidden = false;
  const lvl = LEVELS[incident.level] ?? LEVELS.concerning;
  $("verdict").innerHTML = `<span class="level ${esc(incident.level)}">${esc(lvl.label)}</span>` +
    incident.categories.map((c) => `<span class="tag">${CATEGORIES[c]?.icon ?? ""} ${esc(CATEGORIES[c]?.label ?? c)}</span>`).join("");
  $("msgText").textContent = incident.text;
  $("sender").value = incident.sender ?? "";
  $("facts").textContent = [
    incident.site && `Seen on ${incident.site}`,
    incident.detectedAt && new Date(incident.detectedAt).toLocaleString(),
    incident.url,
  ].filter(Boolean).join(" · ");

  $("copyReport").onclick = async () => {
    await navigator.clipboard.writeText(reportSummary(currentIncident()));
    $("evStatus").textContent = "Report text copied. Paste it into a report form, an email or a message to someone helping you.";
  };
  $("printOne").onclick = () => window.print();
  $("saveEv").onclick = async () => {
    const inc = currentIncident();
    const r = await chrome.runtime.sendMessage({
      type: "safeher:saveEvidence",
      item: { site: inc.site, url: inc.url, text: inc.text, sender: inc.sender, level: inc.level,
              categories: inc.categoryLabels ?? inc.categories.map((c) => CATEGORIES[c]?.label ?? c),
              explanation: inc.explanation, detectedAt: inc.detectedAt, savedBy: "help-page" },
    });
    $("evStatus").textContent = r?.ok ? (r.duplicate ? "This message is already in your evidence locker." : "Saved to the evidence locker on this device. Export it from SafeHer settings.") : "Couldn't save.";
    $("saveEv").disabled = !!r?.ok;
  };
}

function renderPlatform() {
  $("platformCard").hidden = false;
  const sel = $("platform");
  const ids = Object.keys(PLATFORMS);
  sel.innerHTML = `<option value="">Choose the app or website…</option>` +
    ids.map((id) => `<option value="${id}">${esc(PLATFORMS[id].name)}</option>`).join("");
  sel.value = incident.siteId && PLATFORMS[incident.siteId] ? incident.siteId : "";
  sel.onchange = showPlan;
  showPlan();
}

function showPlan() {
  const box = $("planBox");
  const plan = reportPlan($("platform").value, incident.categories);
  if (!plan) { box.innerHTML = `<p class="small">Choose where you received the message to see how to report it.</p>`; return; }
  const emailUrl = reportEmailUrl(plan.platformId, currentIncident());
  box.innerHTML = `
    <div class="reason">Report reason that fits best: <b>${esc(plan.reason.label)}</b></div>
    <ol class="steps">${plan.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
    ${plan.canAuto && incident.siteId === plan.platformId
      ? `<p class="small">Tip: the <b>Report on ${esc(plan.platform)}</b> button on the alert in the chat opens the report menu for you.</p>` : ""}
    <div class="row">
      ${plan.helpUrl ? `<a class="secondary" href="${esc(plan.helpUrl)}" target="_blank" rel="noopener">${esc(plan.platform)} help: how to report ↗</a>` : ""}
      ${emailUrl ? `<button id="emailReport" class="secondary">Email ${esc(plan.platform)}</button>` : ""}
    </div>
    ${plan.email ? `<p class="small">${esc(plan.email.note)}</p>` : ""}
    <p class="small">Reporting is anonymous on most platforms: the person is not told who reported them. Save the message as evidence first, because it may disappear once the account is removed.</p>`;
  const btn = box.querySelector("#emailReport");
  // Rebuild at click time so it includes the account name if the user typed one.
  if (btn) btn.onclick = () => { location.href = reportEmailUrl(plan.platformId, currentIncident()); };
}

function renderImageRemoval(urgent) {
  $("imageList").innerHTML = IMAGE_REMOVAL.map((s) => `
    <div class="org"><b>${esc(s.name)}</b> <span class="small">· ${esc(s.who)}</span>
      <p>${esc(s.what)}</p>
      <a class="contact" href="${esc(s.url)}" target="_blank" rel="noopener"><b>Open</b> ${esc(new URL(s.url).host)} ↗</a></div>`).join("");
  if (urgent) {
    $("imagesCard").hidden = false;
    $("imagesTitle").textContent = "Stop intimate images being shared";
  }
}

async function renderTsinat() {
  $("tsinatCard").hidden = false;
  const status = await chrome.runtime.sendMessage({ type: "safeher:casesStatus" }).catch(() => null);
  if (!status?.configured) {
    $("tsinatNotReady").hidden = false;
    $("tsinatNotReady").textContent = "Sending cases to Tsinat isn't switched on in this version of SafeHer yet. You can still contact the organisations below directly.";
    $("caseForm").querySelectorAll("input, select, textarea, button").forEach((el) => (el.disabled = true));
    return;
  }
  $("contactMethod").onchange = (e) => ($("contactBox").hidden = e.target.value === "none");
  $("caseForm").onsubmit = sendCase;
  $("consent").onchange = () => { $("caseStatus").textContent = ""; };
}

async function sendCase(e) {
  e.preventDefault();
  const status = $("caseStatus");
  if (!$("consent").checked) { status.textContent = "Please tick the box to agree before sending."; status.className = "small err"; return; }
  const btn = $("sendCase");
  btn.disabled = true; btn.textContent = "Sending…";
  const share = {
    consent: true,
    sender: $("sender").value.trim() || null,
    includeMessage: $("incMessage").checked,
    includeLink: $("incLink").checked,
    contactMethod: $("contactMethod").value,
    contactValue: $("contactValue").value,
    safeToCall: $("safeToCall").checked,
    bestTime: $("bestTime").value,
    language: $("language").value,
    note: $("note").value,
  };
  const r = await chrome.runtime.sendMessage({ type: "safeher:sendCase", incident, share }).catch((err) => ({ ok: false, error: String(err?.message || err) }));
  if (r?.ok) {
    $("caseForm").innerHTML = `<div class="success">Sent. Your case reference is <b>${esc(r.reference)}</b>.<br>
      Write it down: quote it if you contact Tsinat. ${share.contactMethod === "none" ? "You chose not to be contacted." : "Someone from the team will contact you the way you chose."}</div>`;
  } else {
    status.textContent = r?.error || "Something went wrong.";
    status.className = "small err";
    btn.disabled = false; btn.textContent = "Send to Tsinat";
  }
}

function renderDirectory() {
  $("emergency").innerHTML = `In immediate danger? ${esc(POLICE.emergency.label)}: <a href="tel:${esc(POLICE.emergency.value)}">${esc(POLICE.emergency.value)}</a> · Free legal help (EWLA): <a href="tel:7711">7711</a>`;
  $("orgs").innerHTML = ORGANISATIONS.map((o) => `
    <div class="org">
      <b>${esc(o.name)}</b> <span class="am">${esc(o.am)}</span>
      <p>${esc(o.what)}</p>
      <div class="contacts">${o.contacts.map((c) => {
        const href = c.type === "phone" ? `tel:${c.value.replace(/\s/g, "")}` : c.value;
        const shown = c.type === "phone" ? c.value : new URL(c.value).host + new URL(c.value).pathname.replace(/\/$/, "");
        return `<a class="contact" href="${esc(href)}" ${c.type === "web" ? 'target="_blank" rel="noopener"' : ""}><b>${esc(c.label)}</b> ${esc(shown)}</a>` +
          (c.note ? ` <span class="small">${esc(c.note)}</span>` : "");
      }).join("")}</div>
    </div>`).join("");
  $("oscTitle").textContent = ONE_STOP_CENTRES.title;
  $("oscWhat").textContent = ONE_STOP_CENTRES.what;
  $("oscPlaces").innerHTML = ONE_STOP_CENTRES.places.map((p) => `<li>${esc(p)}</li>`).join("");
  $("oscNote").textContent = ONE_STOP_CENTRES.note;
  $("policeSteps").innerHTML = POLICE.steps.map((s) => `<li>${esc(s)}</li>`).join("");
  $("checked").textContent = `Contacts last checked ${LAST_CHECKED}. If a number doesn't work, EWLA (7711) can point you to current services.`;
  $("laws").innerHTML = LAWS.map((l) => `<h3>${esc(l.name)}</h3><ul>${l.plain.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>`).join("");
  $("legalNote").textContent = LEGAL_NOTE;
}

init();
