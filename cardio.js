// Minuteur vélo 8 s / 12 s. Indépendant du moteur de progression :
// le journal part dans session.cardio, jamais dans exercises.
var Z2HCardio = (function () {
  var EFFORT = 8;
  var RECOVERY = 12;
  var CYCLE = EFFORT + RECOVERY;
  var state = {
    stageMin: 6,
    elapsedS: 0,
    running: false,
    prescribed: false,
    rpe: "",
    runStart: 0,
    timer: 0,
    lastPhase: "",
    note: "",
    easy: [2, 3],
  };

  function cyclesFor(minutes) {
    var total = minutes * 60;
    if (total % CYCLE !== 0) return null;
    return total / CYCLE;
  }

  function phaseAt(elapsedS) {
    var clamped = Math.max(0, elapsedS);
    var t = clamped % CYCLE;
    var effort = t < EFFORT;
    return {
      effort: effort,
      left: effort ? EFFORT - t : CYCLE - t,
      index: Math.floor(clamped / CYCLE) + 1,
    };
  }

  function buildJournal(input) {
    if (!input || !(input.elapsedS > 0)) return null;
    var rpe = input.rpe === "" || input.rpe == null ? null : Number(input.rpe);
    return {
      mode: "bike_8_12",
      prescribed: !!input.prescribed,
      stage_min: input.stageMin,
      elapsed_s: Math.round(input.elapsedS),
      cycles_completed: Math.floor(input.elapsedS / CYCLE),
      effort_s: EFFORT,
      recovery_s: RECOVERY,
      rpe: Number.isFinite(rpe) ? rpe : null,
    };
  }

  function currentElapsed() {
    if (!state.running) return state.elapsedS;
    return state.elapsedS + (Date.now() - state.runStart) / 1000;
  }

  function journal() {
    return buildJournal({
      elapsedS: currentElapsed(),
      prescribed: state.prescribed,
      stageMin: state.stageMin,
      rpe: state.rpe,
    });
  }

  function soundOn() {
    try { return localStorage.getItem("z2h_alarm_sound") !== "0"; }
    catch (_) { return true; }
  }

  function beep(freq) {
    if (!soundOn()) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!beep.ctx) beep.ctx = new AC();
      if (beep.ctx.state === "suspended") beep.ctx.resume();
      var now = beep.ctx.currentTime;
      var osc = beep.ctx.createOscillator();
      var gain = beep.ctx.createGain();
      osc.frequency.value = freq;
      osc.type = "square";
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.12, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      osc.connect(gain);
      gain.connect(beep.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    } catch (_) {}
  }

  function markup(cardio) {
    var prescribed = !!cardio.prescribed;
    var stages = (cardio.stages || []).map(function (stage) {
      return '<button type="button" class="timer-btn" data-stage="' + stage.min + '">' +
        stage.min + " min · " + stage.cycles + " cycles</button>";
    }).join("");
    var optional = (cardio.optional_stages || []).map(function (stage) {
      return '<button type="button" class="timer-btn optional" data-stage="' + stage.min + '">' +
        stage.min + " min · " + stage.cycles + " cycles — non prescrit</button>";
    }).join("");
    var banner = prescribed
      ? "Après les poids. Commencer par 6 min si la séance le permet."
      : "Aucun HIIT prescrit aujourd'hui. Le minuteur reste disponible, il ne fait pas partie du programme du mercredi.";
    var easy = (cardio.easy_min || [2, 3]).join("–");
    return '<section class="card" id="cardio-card">' +
      '<div class="exo-name">Vélo intermittent</div>' +
      '<p class="tiny">' + banner + '</p>' +
      '<div class="stage-row">' + stages + "</div>" +
      '<div class="stage-row">' + optional + "</div>" +
      '<div class="cardio-phase recovery" id="cardio-phase">PRÊT</div>' +
      '<div class="cardio-actions">' +
      '<button type="button" class="timer-btn" id="cardio-toggle">Démarrer</button>' +
      '<button type="button" class="timer-btn" id="cardio-stop">Arrêter</button>' +
      "</div>" +
      '<label class="check-row"><input type="checkbox" id="cardio-sound"' +
      (soundOn() ? " checked" : "") + "> Signal sonore</label>" +
      '<label>Effort perçu (1–10, facultatif)</label>' +
      '<input class="meta-input" id="cardio-rpe" inputmode="numeric" type="number" min="1" max="10" placeholder="—">' +
      '<p class="tiny">' + easy + " min faciles avant et après, hors des intervalles. " +
      "8 s plus vite, 12 s facile, sans sprint maximal. Si l'heure est atteinte, raccourcir ce bloc, pas les repos de musculation.</p>" +
      '<p class="tiny">' + (cardio.note || "") + "</p>" +
      "</section>";
  }

  function render() {
    var el = document.getElementById("cardio-phase");
    var toggle = document.getElementById("cardio-toggle");
    if (!el) return;
    var total = state.stageMin * 60;
    var elapsed = currentElapsed();
    if (elapsed >= total && state.running) {
      state.elapsedS = total;
      state.running = false;
      clearInterval(state.timer);
      elapsed = total;
      if (state.lastPhase !== "done") beep(660);
      state.lastPhase = "done";
    }
    var done = elapsed >= total && total > 0 && state.elapsedS > 0;
    if (done) {
      el.className = "cardio-phase recovery";
      el.textContent = "TERMINÉ · " + cyclesFor(state.stageMin) + " cycles";
    } else if (elapsed <= 0 && !state.running) {
      el.className = "cardio-phase recovery";
      el.textContent = "PRÊT · " + state.stageMin + " min";
    } else {
      var phase = phaseAt(Math.min(elapsed, total - 0.001));
      var name = phase.effort ? "effort" : "recovery";
      if (state.running && state.lastPhase && state.lastPhase !== name) beep(phase.effort ? 880 : 520);
      state.lastPhase = name;
      el.className = "cardio-phase " + name;
      el.textContent = (phase.effort ? "EFFORT" : "RÉCUPÉRATION") + " · " +
        Math.ceil(phase.left) + " s · cycle " + phase.index + "/" + cyclesFor(state.stageMin);
    }
    if (toggle) toggle.textContent = state.running ? "Pause" : (elapsed > 0 && !done ? "Reprendre" : "Démarrer");
  }

  function pause() {
    if (!state.running) return;
    state.elapsedS = currentElapsed();
    state.running = false;
    clearInterval(state.timer);
    render();
  }

  function resume() {
    var total = state.stageMin * 60;
    if (state.elapsedS >= total) state.elapsedS = 0;
    state.running = true;
    state.runStart = Date.now();
    state.lastPhase = "";
    clearInterval(state.timer);
    state.timer = setInterval(render, 200);
    render();
  }

  function stop() {
    pause();
    render();
  }

  function seek(seconds) {
    pause();
    state.elapsedS = Math.max(0, seconds);
    state.lastPhase = "";
    render();
  }

  function selectStage(minutes) {
    pause();
    state.stageMin = minutes;
    state.elapsedS = 0;
    state.lastPhase = "";
    render();
  }

  function mount(plan) {
    var root = document.getElementById("cardio");
    if (!root) return;
    if (!plan || !plan.cardio) { root.innerHTML = ""; return; }
    var cardio = plan.cardio;
    state.prescribed = !!cardio.prescribed;
    state.note = cardio.note || "";
    state.easy = cardio.easy_min || [2, 3];
    state.stageMin = cardio.default_stage_min || 6;
    state.elapsedS = 0;
    state.running = false;
    state.rpe = "";
    state.lastPhase = "";
    clearInterval(state.timer);
    root.innerHTML = markup(cardio);
    root.querySelectorAll("[data-stage]").forEach(function (btn) {
      btn.addEventListener("click", function () { selectStage(Number(btn.getAttribute("data-stage"))); });
    });
    var toggle = document.getElementById("cardio-toggle");
    var stopBtn = document.getElementById("cardio-stop");
    var rpe = document.getElementById("cardio-rpe");
    var sound = document.getElementById("cardio-sound");
    if (toggle) toggle.addEventListener("click", function () {
      if (state.running) pause(); else resume();
    });
    if (stopBtn) stopBtn.addEventListener("click", stop);
    if (rpe) rpe.addEventListener("input", function () { state.rpe = rpe.value; });
    if (sound) sound.addEventListener("change", function () {
      try { localStorage.setItem("z2h_alarm_sound", sound.checked ? "1" : "0"); }
      catch (_) {}
    });
    render();
  }

  return {
    cyclesFor: cyclesFor,
    phaseAt: phaseAt,
    buildJournal: buildJournal,
    markup: markup,
    mount: mount,
    journal: journal,
    seek: seek,
    pause: pause,
    stop: stop,
  };
})();
