"use strict";
const DATA_OWNER = "Sooap95";
const DATA_REPO  = "z2h-tracker";
const BRANCH     = "main";
const API = `https://api.github.com/repos/${DATA_OWNER}/${DATA_REPO}/contents`;

const $ = (id) => document.getElementById(id);
const token = () => localStorage.getItem("z2h_token") || "";
let plan = null;
let plansByTemplate = null;
let recommendedTemplate = null;
let rows = [];
let touched = [];
const TEMPLATE_LABELS = { UPPER_A: "Upper A", LOWER: "Lower", UPPER_B: "Upper B" };
const TEMPLATE_ORDER = ["UPPER_A", "LOWER", "UPPER_B"];

async function ghGet(path) {
  return fetch(`${API}/${path}?ref=${BRANCH}`, {
    cache: "no-store",
    headers: { Authorization: `Bearer ${token()}`,
               Accept: "application/vnd.github.raw+json" },
  });
}

function daysSinceSession(iso, nowMs) {
  if (!iso) return null;
  const then = Date.parse(iso + "T00:00:00Z");
  if (Number.isNaN(then)) return null;
  return Math.floor((nowMs - then) / 86400000);
}

function cautiousRestart(iso, nowMs) {
  const days = daysSinceSession(iso, nowMs);
  return days != null && days >= 21;
}

function applyPack(pack) {
  plansByTemplate = pack.plans || {};
  recommendedTemplate = pack.recommended;
  let key = recommendedTemplate;
  try {
    const params = new URLSearchParams(location.search);
    const forced = params.get && params.get("template");
    if (forced && plansByTemplate[forced]) key = forced;
    else {
      const saved = sessionStorage.getItem("z2h_template");
      if (saved && plansByTemplate[saved]) key = saved;
    }
  } catch (_) {}
  plan = plansByTemplate[key] || plansByTemplate[recommendedTemplate];
  if (!plan) { $("subtitle").textContent = "Pack de séances illisible."; return; }
  render();
}

async function loadPlan() {
  const sub = $("subtitle");
  // Aperçu local uniquement (?preview=1 + preview-sessions.json). Jamais
  // utilisé sur GitHub Pages : le fichier n'y est pas publié.
  try {
    if (new URLSearchParams(location.search).has("preview")) {
      const preview = await fetch("preview-sessions.json", { cache: "no-store" });
      if (preview.ok) { applyPack(await preview.json()); return; }
    }
  } catch (_) {}
  if (!token()) { sub.textContent = "⚙️ Renseigne d'abord ton token dans les réglages en bas."; return; }
  sub.textContent = "Chargement de la prochaine séance…";
  try {
    const packRes = await ghGet("state/next-sessions.json");
    if (packRes.ok) {
      const pack = await packRes.json();
      applyPack(pack);
      return;
    }
    const res = await ghGet("state/next-session.json");
    if (!res.ok) {
      const hints = {
        401: "token invalide ou expiré",
        403: "accès refusé (scope du token ?)",
        404: "introuvable — le token a-t-il bien accès au repo privé z2h-tracker ?",
      };
      sub.textContent = `Erreur ${res.status} : ${hints[res.status] ?? "réponse inattendue de GitHub"}.`;
      return;
    }
    plan = await res.json();
    plansByTemplate = { [plan.template]: plan };
    recommendedTemplate = plan.template;
    render();
  } catch (e) {
    sub.textContent = `Échec réseau ou script : ${e.message}`;
  }
}

function render() {
  stopAllTimers();
  $("title").textContent = plan.template_name;
  const recLabel = TEMPLATE_LABELS[recommendedTemplate] || recommendedTemplate;
  const base = `Préparée d'après la séance du ${plan.based_on_last_session ?? "—"}`;
  $("subtitle").textContent = (recommendedTemplate && plan.template !== recommendedTemplate)
    ? `${base} · hors rotation (prévue : ${recLabel})`
    : base;
  renderSwitcher();
  $("send").disabled = false;
  const zone = $("exercises");
  zone.innerHTML = "";
  rows = [];

  if (plan.deload) {
    const banner = document.createElement("div");
    banner.className = "deload-banner";
    banner.textContent = "SEMAINE DE DELOAD — 1 série par exercice, mêmes charges";
    zone.appendChild(banner);
  } else if (cautiousRestart(plan.based_on_last_session, Date.now())) {
    const banner = document.createElement("div");
    banner.className = "deload-banner break-banner";
    banner.textContent = "Reprise après interruption — ajuste les charges proposées. Pas d'échec obligatoire.";
    zone.appendChild(banner);
  }
  const guidance = $("guidance");
  if (guidance) guidance.textContent = plan.guidance || "";
  if (typeof Z2HCardio !== "undefined") Z2HCardio.mount(plan);

  plan.exercises.forEach((exo) => {
    rows.push(exo.targets.map(t => ({ weight: t.target_weight_kg, reps: t.rep_max })));
  });
  touched = plan.exercises.map(exo => exo.targets.map(() => false));

  const groups = [];
  const groupSlot = new Map();
  plan.exercises.forEach((exo, i) => {
    if (exo.superset_group == null) { groups.push([i]); return; }
    if (groupSlot.has(exo.superset_group)) {
      groupSlot.get(exo.superset_group).push(i);
    } else {
      const slot = [i];
      groupSlot.set(exo.superset_group, slot);
      groups.push(slot);
    }
  });
  groups.forEach((indices) => {
    zone.appendChild(indices.length > 1 ? supersetCard(indices) : soloCard(indices[0]));
  });
  try {
    const params = new URLSearchParams(location.search);
    const sheet = params.get && params.get("sheet");
    if (sheet && typeof Z2HLibrary !== "undefined") Z2HLibrary.open(sheet);
  } catch (_) {}

  $("f-date").value = new Date().toISOString().slice(0, 10);
  $("meta").hidden = false;
}

function renderSwitcher() {
  const box = $("switcher");
  const row = $("switcher-row");
  if (!box || !row) return;
  const keys = TEMPLATE_ORDER.filter(k => plansByTemplate && plansByTemplate[k]);
  if (keys.length < 2) { box.hidden = true; return; }
  box.hidden = false;
  row.innerHTML = "";
  keys.forEach((key) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "switcher-btn";
    if (plan.template === key) btn.classList.add("on");
    else if (recommendedTemplate === key) btn.classList.add("rec");
    btn.textContent = TEMPLATE_LABELS[key];
    btn.addEventListener("click", () => switchTemplate(key));
    row.appendChild(btn);
  });
}

function switchTemplate(key) {
  if (!plansByTemplate || !plansByTemplate[key] || plan.template === key) return;
  const dirty = touched.some(exo => exo.some(Boolean));
  if (dirty && !confirm("Changer de séance ? Les saisies en cours seront perdues.")) return;
  plan = plansByTemplate[key];
  try { sessionStorage.setItem("z2h_template", key); } catch (_) {}
  render();
}

function exoHeader(exo, prefix) {
  return `
      <button type="button" class="exo-open" data-exo="${exo.id}">${prefix}${exo.name}</button>
      <div class="exo-meta">${exo.set_type} · repos ${fmtRest(exo.rest_s)}
        · dernière fois : ${exo.last_done_on ?? "jamais"}</div>
      <div class="reason">${exo.reason}</div>`;
}

function soloCard(i) {
  const exo = plan.exercises[i];
  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = exoHeader(exo, "");
  exo.targets.forEach((t, j) => card.appendChild(setRow(i, j)));
  card.appendChild(segStrip(i, ""));
  card.appendChild(timerBtn(exo.rest_s, ""));
  appendNote(card, exo.note);
  return card;
}

function supersetCard(indices) {
  const letter = (k) => String.fromCharCode(65 + k);
  const card = document.createElement("div");
  card.className = "card superset";
  card.innerHTML = `<div class="ss-tag">SUPERSET</div>` +
    indices.map((i, k) => exoHeader(plan.exercises[i], `${letter(k)} · `)).join("");
  const maxSets = Math.max(...indices.map(i => plan.exercises[i].targets.length));
  for (let j = 0; j < maxSets; j++) {
    indices.forEach((i, k) => {
      const exo = plan.exercises[i];
      if (j >= exo.targets.length) return;
      const label = document.createElement("div");
      label.className = "ss-label";
      label.textContent = `${letter(k)}${j + 1} · ${exo.name}`;
      card.appendChild(label);
      card.appendChild(setRow(i, j));
    });
  }
  indices.forEach((i, k) => card.appendChild(segStrip(i, letter(k))));
  indices.forEach((i, k) => {
    card.appendChild(timerBtn(plan.exercises[i].rest_s, `${letter(k)} · `));
  });
  indices.forEach((i) => appendNote(card, plan.exercises[i].note));
  return card;
}

function setRow(i, j) {
  const exo = plan.exercises[i];
  const t = exo.targets[j];
  const row = document.createElement("div");
  row.className = "set-row";
  row.innerHTML = `
    <button class="btn" data-a="w-" aria-label="moins">−</button>
    <div class="w-wrap">
      <span class="w-delta" hidden></span>
      <input class="w-input" type="number" inputmode="decimal"
             step="${exo.increment_kg}" placeholder="kg"
             value="${t.target_weight_kg ?? ""}">
      <span class="w-ghost">${t.target_weight_kg != null ? `cible ${t.target_weight_kg}` : ""}</span>
    </div>
    <button class="btn" data-a="w+" aria-label="plus">+</button>
    <div class="r-wrap">
      <span class="r-range">${t.rep_min}–${t.rep_max}</span>
      <button class="btn r-btn" data-a="r-">−</button>
      <input class="r-input" type="number" inputmode="numeric" value="${t.rep_max}">
      <button class="btn r-btn" data-a="r+">+</button>
    </div>`;

  const [wInput, rInput] = [row.querySelector(".w-input"), row.querySelector(".r-input")];
  const deltaEl = row.querySelector(".w-delta");
  const updateDelta = () => {
    const cur = wInput.value === "" ? null : parseFloat(wInput.value);
    const d = (t.target_weight_kg != null && cur != null)
      ? +(cur - t.target_weight_kg).toFixed(2) : 0;
    deltaEl.hidden = !d;
    if (d) deltaEl.textContent = (d > 0 ? "+" : "−") + Math.abs(d);
  };
  const mark = () => { touched[i][j] = true; updateSegs(i); updateDelta(); };
  row.addEventListener("click", (ev) => {
    const a = ev.target.dataset?.a;
    if (!a) return;
    if (a[0] === "w") {
      const cur = parseFloat(wInput.value) || 0;
      const next = Math.max(0, cur + (a[1] === "+" ? 1 : -1) * exo.increment_kg);
      wInput.value = +next.toFixed(2);
    } else {
      const cur = parseInt(rInput.value) || 0;
      rInput.value = Math.max(0, cur + (a[1] === "+" ? 1 : -1));
    }
    sync(i, j, wInput, rInput);
    mark();
  });
  row.addEventListener("input", () => { sync(i, j, wInput, rInput); mark(); });
  return row;
}

function segStrip(i, label) {
  const wrap = document.createElement("div");
  wrap.className = "segs-row";
  if (label) {
    const l = document.createElement("span");
    l.className = "segs-label"; l.textContent = label;
    wrap.appendChild(l);
  }
  const s = document.createElement("div");
  s.className = "segs"; s.dataset.exo = i;
  plan.exercises[i].targets.forEach(() => s.appendChild(document.createElement("span")));
  wrap.appendChild(s);
  return wrap;
}

function updateSegs(i) {
  document.querySelectorAll(`.segs[data-exo="${i}"] span`).forEach((sp, j) => {
    const s = rows[i][j];
    sp.classList.toggle("on", touched[i][j] && s.reps > 0 && s.weight !== null);
  });
}

function timerBtn(rest_s, prefix) {
  const timer = document.createElement("button");
  timer.className = "timer-btn";
  timer.textContent = `▶ Repos ${prefix}${fmtRest(rest_s)}`;
  timer.addEventListener("click", () => startTimer(timer, rest_s, prefix));
  return timer;
}

function appendNote(card, text) {
  if (!text) return;
  const note = document.createElement("div");
  note.className = "note"; note.textContent = text;
  card.appendChild(note);
}

function sync(i, j, wInput, rInput) {
  rows[i][j] = {
    weight: wInput.value === "" ? null : parseFloat(wInput.value),
    reps: parseInt(rInput.value) || 0,
  };
}

function fmtRest(s) { return `${Math.floor(s / 60)}'${String(s % 60).padStart(2, "0")}`; }

const runningTimers = new Map();
let wakeLock = null;
let audioCtx = null;
let pendingAlarm = false;

function soundEnabled() {
  try { return localStorage.getItem("z2h_alarm_sound") !== "0"; }
  catch (_) { return true; }
}

function ensureAudio() {
  // Créé seulement au moment du bip — un oscillateur / WAV silencieux
  // en boucle vole la session audio iOS et coupe YouTube / podcasts.
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!audioCtx) audioCtx = new AC();
  if (audioCtx.state === "suspended") audioCtx.resume();
}

async function acquireWakeLock() {
  if (!("wakeLock" in navigator)) return;
  try {
    if (wakeLock) return;
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener("release", () => { wakeLock = null; });
  } catch (_) {
    wakeLock = null;
  }
}

function releaseWakeLock() {
  if (!wakeLock) return;
  wakeLock.release().catch(() => {});
  wakeLock = null;
}

function syncBackgroundHold() {
  if (runningTimers.size) acquireWakeLock();
  else releaseWakeLock();
}

function playBeep() {
  if (!soundEnabled()) return;
  try {
    ensureAudio();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    [0, 0.22, 0.44].forEach((offset) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "square";
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.18, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.16);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.18);
    });
  } catch (_) {}
}

function notifyRestDone() {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  try {
    new Notification("Repos terminé", { body: "C'est reparti.", tag: "z2h-rest" });
  } catch (_) {}
}

function requestNotify() {
  if (!("Notification" in window)) return;
  if (Notification.permission === "default") {
    Notification.requestPermission().catch(() => {});
  }
}

function announceRestDone() {
  playBeep();
  if (navigator.vibrate) navigator.vibrate([300, 120, 300, 120, 300]);
  notifyRestDone();
}

function finishTimer(btn, total, prefix, announce) {
  const rec = runningTimers.get(btn);
  if (rec) {
    clearInterval(rec.id);
    runningTimers.delete(btn);
  }
  delete btn.dataset.running;
  btn.classList.remove("running");
  btn.textContent = `▶ Repos ${prefix}${fmtRest(total)}`;
  syncBackgroundHold();
  if (!announce) return;
  // iOS gèle le JS des onglets en fond. Sans keep-alive audio (qui coupe
  // les vidéos), l'alarme part maintenant si l'écran est visible, sinon
  // au retour sur l'onglet — le décompte reste juste via Date.now().
  if (document.visibilityState === "visible") announceRestDone();
  else pendingAlarm = true;
}

function tickTimer(btn) {
  const rec = runningTimers.get(btn);
  if (!rec) return;
  const left = Math.max(0, Math.ceil((rec.endsAt - Date.now()) / 1000));
  btn.textContent = `⏱ ${rec.prefix}${fmtRest(left)}`;
  if (left <= 0) finishTimer(btn, rec.total, rec.prefix, true);
}

function startTimer(btn, total, prefix) {
  if (runningTimers.has(btn)) {
    finishTimer(btn, total, prefix, false);
    return;
  }
  requestNotify();
  btn.classList.add("running");
  const rec = { endsAt: Date.now() + total * 1000, total, prefix, id: 0 };
  rec.id = setInterval(() => tickTimer(btn), 250);
  runningTimers.set(btn, rec);
  btn.dataset.running = "1";
  tickTimer(btn);
  syncBackgroundHold();
}

function stopAllTimers() {
  for (const [btn, rec] of [...runningTimers.entries()]) {
    finishTimer(btn, rec.total, rec.prefix, false);
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  if (pendingAlarm) {
    pendingAlarm = false;
    announceRestDone();
  }
  if (!runningTimers.size) return;
  acquireWakeLock();
  for (const btn of runningTimers.keys()) tickTimer(btn);
});

function bindAlarmToggle() {
  const el = $("f-alarm");
  if (!el) return;
  el.checked = soundEnabled();
  el.addEventListener("change", () => {
    try { localStorage.setItem("z2h_alarm_sound", el.checked ? "1" : "0"); }
    catch (_) {}
  });
}

async function send() {
  const date = $("f-date").value;
  if (!date) { return status("Renseigne la date.", true); }
  const session = {
    date,
    template: plan.template,
    duration_min: $("f-dur").value ? +$("f-dur").value : null,
    bodyweight_kg: $("f-bw").value ? +$("f-bw").value : null,
    notes: $("f-notes").value,
    ...(plan.prescription ? { prescription: plan.prescription } : {}),
    ...(plan.deload ? { deload: true } : {}),
    exercises: plan.exercises.map((exo, i) => ({
      id: exo.id,
      sets: rows[i].filter(s => s.reps > 0 && s.weight !== null)
                   .map(s => ({ weight_kg: s.weight, reps: s.reps })),
    })).filter(e => e.sets.length > 0),
  };
  if (session.exercises.length === 0) { return status("Aucune série remplie.", true); }
  if (typeof Z2HCardio !== "undefined") {
    const cardioLog = Z2HCardio.journal();
    if (cardioLog) session.cardio = cardioLog;
  }

  const path = `data/sessions/${date}_${plan.template}.json`;
  $("send").disabled = true;
  status("Envoi…");
  try {
    let sha;
    const head = await fetch(`${API}/${path}?ref=${BRANCH}`, {
      cache: "no-store",
      headers: { Authorization: `Bearer ${token()}` },
    });
    if (head.ok) sha = (await head.json()).sha;
    const res = await fetch(`${API}/${path}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token()}`,
                 Accept: "application/vnd.github+json" },
      body: JSON.stringify({
        message: `Séance ${date} ${plan.template}`,
        branch: BRANCH,
        content: btoa(unescape(encodeURIComponent(JSON.stringify(session, null, 2) + "\n"))),
        ...(sha ? { sha } : {}),
      }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    status("✔ Séance enregistrée — le recalcul tourne, la prochaine séance sera prête dans ~1 min.", false, true);
  } catch (e) {
    status(`Échec de l'envoi (${e.message}). Les données restent à l'écran, réessaie.`, true);
    $("send").disabled = false;
  }
}

function status(msg, isErr, isOk) {
  const el = $("status");
  el.textContent = msg;
  el.className = isErr ? "err" : isOk ? "ok" : "";
}

$("save-token").addEventListener("click", () => {
  const value = $("f-token").value.trim();
  if (!value) { $("subtitle").textContent = "Le champ token est vide."; return; }
  try {
    localStorage.setItem("z2h_token", value);
  } catch (e) {
    $("subtitle").textContent = `Stockage impossible (${e.name}) — navigation privée ? Le token ne peut pas être retenu.`;
    return;
  }
  $("f-token").value = "";
  $("subtitle").textContent = "Token enregistré ✔";
  loadPlan();
});
$("send").addEventListener("click", send);
document.addEventListener("click", (ev) => {
  const btn = ev.target && ev.target.closest && ev.target.closest("[data-exo]");
  if (!btn || typeof Z2HLibrary === "undefined") return;
  Z2HLibrary.open(btn.getAttribute("data-exo"));
});
bindAlarmToggle();
loadPlan();
