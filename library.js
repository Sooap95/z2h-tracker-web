// Fiches visuelles par exercise_id. Module d'affichage : il ne lit pas
// l'historique et ne change aucun identifiant. SVG original, embarqué
// dans ce fichier (aucun téléchargement à l'ouverture d'une fiche).
//
// Sources techniques, paraphrasées, sans média tiers :
// - NSCA, Essentials of Strength Training and Conditioning : charnière de
//   hanche, squat, développés et tirages (colonne neutre, barre proche,
//   genoux dans l'axe du pied).
// - Consignes usuelles de musculation pour les isolations (coude stable,
//   amplitude confortable, pas d'élan).
// - Le RIR et la double progression viennent de program.json, pas d'une
//   mesure faite par l'animation.
// Licence : illustrations originales, mêmes conditions que le dépôt.
// Aucun GIF, aucune vidéo, aucune image ExRx ou autre banque.
var Z2HLibrary = (function () {
  var L = { shin: 52, thigh: 54, torso: 60, arm: 34, fore: 30, neck: 14 };
  var SOURCES = [
    "Illustrations SVG originales. Aucun GIF, aucune vidéo, aucune image tierce.",
    "Repères : NSCA, Essentials of Strength Training and Conditioning (squat, charnière, développés, tirages). Isolations : coude ou genou stable, amplitude sans douleur.",
    "Le RIR affiché est celui du programme. L'animation ne mesure pas l'effort.",
  ];

  function pol(x, y, len, deg) {
    var r = deg * Math.PI / 180;
    return [x + len * Math.cos(r), y + len * Math.sin(r)];
  }

  function fromFoot(spec) {
    var foot = spec.foot;
    var knee = pol(foot[0], foot[1], L.shin, spec.shin);
    var hip = pol(knee[0], knee[1], L.thigh, spec.thigh);
    var shoulder = pol(hip[0], hip[1], L.torso, spec.torso);
    var head = pol(shoulder[0], shoulder[1], L.neck, spec.head);
    var elbow = pol(shoulder[0], shoulder[1], L.arm, spec.arm);
    var wrist = pol(elbow[0], elbow[1], L.fore, spec.fore);
    var rear = null;
    if (spec.rearThigh != null) {
      var rk = pol(hip[0], hip[1], L.thigh, spec.rearThigh);
      rear = { knee: rk, foot: pol(rk[0], rk[1], L.shin, spec.rearShin) };
    }
    return { foot: foot, knee: knee, hip: hip, shoulder: shoulder, head: head, elbow: elbow, wrist: wrist, rear: rear };
  }

  function fromHip(spec) {
    var hip = spec.hip;
    var shoulder = pol(hip[0], hip[1], L.torso, spec.torso);
    var head = pol(shoulder[0], shoulder[1], L.neck, spec.head);
    var elbow = pol(shoulder[0], shoulder[1], L.arm, spec.arm);
    var wrist = pol(elbow[0], elbow[1], L.fore, spec.fore);
    var knee = pol(hip[0], hip[1], L.thigh, spec.thigh);
    var foot = pol(knee[0], knee[1], L.shin, spec.shin);
    return { foot: foot, knee: knee, hip: hip, shoulder: shoulder, head: head, elbow: elbow, wrist: wrist, rear: null };
  }

  function hang(spec) {
    var wrist = spec.hand;
    var elbow = pol(wrist[0], wrist[1], L.fore, spec.fore);
    var shoulder = pol(elbow[0], elbow[1], L.arm, spec.arm);
    var head = pol(shoulder[0], shoulder[1], L.neck, spec.head);
    var hip = pol(shoulder[0], shoulder[1], L.torso, spec.torso);
    var knee = pol(hip[0], hip[1], L.thigh, spec.thigh);
    var foot = pol(knee[0], knee[1], L.shin, spec.shin);
    return { foot: foot, knee: knee, hip: hip, shoulder: shoulder, head: head, elbow: elbow, wrist: wrist, rear: null };
  }

  function skeleton(spec) {
    if (spec.anchor === "bar") return hang(spec);
    if (spec.anchor === "hip") return fromHip(spec);
    return fromFoot(spec);
  }

  function lerpPose(a, b, t) {
    var out = {};
    Object.keys(a).forEach(function (key) {
      var av = a[key], bv = b[key];
      if (Array.isArray(av) && Array.isArray(bv)) {
        out[key] = av.map(function (n, i) { return n + (bv[i] - n) * t; });
      } else if (typeof av === "number" && typeof bv === "number") {
        out[key] = av + (bv - av) * t;
      } else {
        out[key] = av;
      }
    });
    return out;
  }

  function poseAt(card, t) {
    return skeleton(lerpPose(card.start, card.end, t));
  }

  function pointsOf(sk) {
    var pts = [sk.foot, sk.knee, sk.hip, sk.shoulder, sk.head, sk.elbow, sk.wrist];
    if (sk.rear) pts.push(sk.rear.knee, sk.rear.foot);
    return pts;
  }

  function metrics(id, t) {
    var sk = poseAt(CARDS[id], t);
    return {
      foot: sk.foot, knee: sk.knee, hip: sk.hip, shoulder: sk.shoulder,
      head: sk.head, elbow: sk.elbow, wrist: sk.wrist,
      rearFoot: sk.rear ? sk.rear.foot : null,
      rearKnee: sk.rear ? sk.rear.knee : null,
      points: pointsOf(sk),
    };
  }

  function line(a, b, color, width) {
    return '<line x1="' + a[0].toFixed(1) + '" y1="' + a[1].toFixed(1) +
      '" x2="' + b[0].toFixed(1) + '" y2="' + b[1].toFixed(1) +
      '" stroke="' + color + '" stroke-width="' + (width || 6) +
      '" stroke-linecap="round"/>';
  }

  function colorFor(card, name) {
    if (card.primary.indexOf(name) >= 0) return "#D9A13B";
    if (card.secondary.indexOf(name) >= 0) return "#7FA5F5";
    return "#E6E4DE";
  }

  function gear(card, sk) {
    var parts = [];
    (card.gear || []).forEach(function (item) {
      if (item === "bench" && card.bench) {
        var bench = card.bench;
        parts.push('<rect x="' + bench.x + '" y="' + bench.y + '" width="' + bench.w +
          '" height="' + bench.h + '" rx="3" fill="#1B1F25" stroke="#565B63"/>');
      }
      if (item === "wedge" && card.bench) {
        var w = card.bench;
        parts.push('<polygon points="' + w.x + "," + (w.y + w.h) + " " + (w.x + w.w) + "," +
          (w.y + w.h) + " " + (w.x + w.w) + "," + w.y + '" fill="#1B1F25" stroke="#565B63"/>');
      }
      if (item === "bar-shoulders") {
        parts.push(line([sk.shoulder[0] - 42, sk.shoulder[1] + 10], [sk.shoulder[0] + 16, sk.shoulder[1] + 10], "#8A8F98", 5));
      }
      if (item === "bar-hands") {
        parts.push(line([sk.wrist[0] - 26, sk.wrist[1]], [sk.wrist[0] + 26, sk.wrist[1]], "#8A8F98", 5));
      }
      if (item === "dumbbell") {
        parts.push(line([sk.wrist[0] - 12, sk.wrist[1]], [sk.wrist[0] + 12, sk.wrist[1]], "#8A8F98", 7));
      }
      if (item === "cable" && card.pulley) {
        parts.push('<rect x="' + (card.pulley[0] - 8) + '" y="' + card.pulley[1] +
          '" width="16" height="10" fill="#565B63"/>');
        parts.push(line(card.pulley, sk.wrist, "#8A8F98", 2));
      }
      if (item === "pad") {
        parts.push(line(sk.shoulder, sk.elbow, "#262A30", 14));
      }
    });
    return parts.join("");
  }

  function draw(card, t) {
    var sk = poseAt(card, t);
    var body = [
      '<line x1="16" y1="286" x2="344" y2="286" stroke="#262A30" stroke-width="2"/>',
      gear(card, sk),
      line(sk.foot, sk.knee, colorFor(card, "shin")),
      line(sk.knee, sk.hip, colorFor(card, "thigh")),
      line(sk.hip, sk.shoulder, colorFor(card, "torso")),
      line(sk.shoulder, sk.head, colorFor(card, "torso"), 4),
      line(sk.shoulder, sk.elbow, colorFor(card, "arm")),
      line(sk.elbow, sk.wrist, colorFor(card, "fore")),
    ];
    if (sk.rear) {
      body.push(line(sk.hip, sk.rear.knee, colorFor(card, "rear")));
      body.push(line(sk.rear.knee, sk.rear.foot, colorFor(card, "rear")));
    }
    body.push('<circle cx="' + sk.head[0].toFixed(1) + '" cy="' + sk.head[1].toFixed(1) +
      '" r="11" fill="none" stroke="#E6E4DE" stroke-width="3"/>');
    [sk.foot, sk.knee, sk.hip, sk.shoulder, sk.elbow, sk.wrist].forEach(function (p) {
      body.push('<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.5" fill="#E6E4DE"/>');
    });
    if (card.toeLine) {
      body.push(line(sk.foot, [sk.foot[0] + 18, 286], "#E6E4DE", 4));
    }
    if (card.gear && card.gear.indexOf("bar-hang") >= 0) {
      body.push(line([sk.wrist[0] - 46, sk.wrist[1]], [sk.wrist[0] + 46, sk.wrist[1]], "#8A8F98", 6));
    }
    return '<svg viewBox="0 0 360 300" width="100%" role="img" aria-label="' + card.name + '">' +
      body.join("") + "</svg>";
  }

  function list(items) {
    return "<ul>" + items.map(function (item) { return "<li>" + item + "</li>"; }).join("") + "</ul>";
  }

  function sheetHtml(id) {
    var card = CARDS[id];
    if (!card) return "<p>Pas de fiche pour cet identifiant.</p>";
    return "<h2>" + card.name + "</h2>" +
      '<div id="exo-anim">' + draw(card, 0) + "</div>" +
      '<button type="button" class="timer-btn" id="exo-play">Lecture</button>' +
      '<div class="sheet-still"><div><h3>Départ</h3>' + draw(card, 0) +
      '</div><div><h3>Fin</h3>' + draw(card, 1) + "</div></div>" +
      "<h3>Muscles principaux</h3><p class=\"muscle-p\">" + card.muscles.primary.join(", ") + "</p>" +
      "<h3>Muscles secondaires</h3><p class=\"muscle-s\">" + card.muscles.secondary.join(", ") + "</p>" +
      "<h3>Exécution</h3>" + list(card.cues) +
      "<h3>Fautes fréquentes</h3>" + list(card.faults) +
      "<h3>Variante</h3><p class=\"tiny\">" + card.variant + "</p>" +
      "<h3>Sources</h3>" + list(SOURCES);
  }

  var raf = 0;
  var playing = false;
  var phase = 0;
  var lastTs = 0;
  var openId = null;

  function reducedMotion() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function paint() {
    var slot = document.getElementById("exo-anim");
    if (!slot || !openId) return;
    var shaped = Math.sin(phase * Math.PI);
    slot.innerHTML = draw(CARDS[openId], shaped);
  }

  function tick(now) {
    if (!playing) return;
    var dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    phase = (phase + dt / 2.4) % 1;
    paint();
    raf = requestAnimationFrame(tick);
  }

  function setPlaying(next) {
    playing = next && !reducedMotion();
    var btn = document.getElementById("exo-play");
    if (btn) {
      btn.hidden = reducedMotion();
      btn.textContent = playing ? "Pause" : "Lecture";
    }
    if (!playing) {
      cancelAnimationFrame(raf);
      return;
    }
    lastTs = performance.now();
    raf = requestAnimationFrame(tick);
  }

  function open(id) {
    var dlg = document.getElementById("exo-sheet");
    var body = document.getElementById("exo-sheet-body");
    if (!dlg || !body || !CARDS[id]) return;
    openId = id;
    phase = 0;
    body.innerHTML = sheetHtml(id);
    var play = document.getElementById("exo-play");
    if (play) play.addEventListener("click", function () { setPlaying(!playing); });
    var closeBtn = document.getElementById("exo-sheet-close");
    if (closeBtn) closeBtn.onclick = function () { setPlaying(false); if (dlg.close) dlg.close(); };
    if (reducedMotion()) setPlaying(false);
    if (dlg.showModal) dlg.showModal();
  }

  var stand = { anchor: "foot", foot: [168, 280], shin: -88, thigh: -92, torso: -86, head: -84, arm: 70, fore: 80 };
  function pose(base, patch) {
    var out = {};
    Object.keys(base).forEach(function (key) { out[key] = base[key]; });
    Object.keys(patch).forEach(function (key) { out[key] = patch[key]; });
    return out;
  }

  var CARDS = {
    incline_bench: {
      name: "Développé incliné",
      primary: ["arm", "fore"], secondary: ["torso"],
      gear: ["wedge", "bar-hands"], bench: { x: 100, y: 210, w: 160, h: 50 },
      muscles: { primary: ["faisceau claviculaire du grand pectoral", "triceps", "deltoïde antérieur"], secondary: ["grand dentelé"] },
      cues: ["Banc à environ 30°. Pieds au sol, fessiers sur le banc.", "Descendre la barre vers le haut de la poitrine, coudes vers 45°.", "Pousser sans décoller les épaules du banc. 1 à 3 RIR."],
      faults: ["Banc trop redressé, qui devient un développé militaire.", "Rebond sur la poitrine.", "Épaules qui roulent vers l'avant en bas du mouvement."],
      variant: "Haltères si la barre gêne l'épaule. Garder la même convention de charge une fois choisie.",
      start: { anchor: "hip", hip: [140, 248], torso: -30, head: -26, thigh: 12, shin: 34, arm: 24, fore: -16 },
      end: { anchor: "hip", hip: [140, 248], torso: -30, head: -26, thigh: 12, shin: 34, arm: -70, fore: -80 },
    },
    weighted_pullup: {
      name: "Tractions lestées",
      primary: ["arm", "torso"], secondary: ["fore"],
      gear: ["bar-hang"],
      muscles: { primary: ["grand dorsal", "biceps", "grand rond"], secondary: ["trapèze inférieur", "brachial"] },
      cues: ["Suspension complète, omoplates relâchées puis abaissées.", "Tirer les coudes vers les hanches jusqu'au menton au-dessus de la barre.", "Le lest saisi est le lest, pas le poids de corps. 1 à 3 RIR."],
      faults: ["Kipping ou genoux qui donnent l'élan.", "Cou qui cherche la barre à la place des coudes.", "Amplitude courte, sans suspension."],
      variant: "Élastique ou machine assistée si le lest n'est pas encore pertinent. Ne pas mélanger les conventions.",
      start: { anchor: "bar", hand: [180, 36], fore: 92, arm: 90, head: -90, torso: 92, thigh: 88, shin: 90 },
      end: { anchor: "bar", hand: [180, 36], fore: 145, arm: 28, head: -80, torso: 84, thigh: 70, shin: 80 },
    },
    bulgarian_split_squat: {
      name: "Fente bulgare",
      primary: ["thigh", "rear"], secondary: ["shin"],
      gear: ["dumbbell", "bench"], bench: { x: 108, y: 236, w: 84, h: 14 },
      muscles: { primary: ["quadriceps", "grand fessier"], secondary: ["ischio-jambiers", "stabilisateurs de hanche"] },
      cues: ["Pied arrière sur le banc, pied avant assez loin pour laisser le genou suivre le pied.", "Descendre le genou arrière, torse légèrement penché.", "La charge notée est un haltère par main. Repos après les deux jambes. 1 à 3 RIR."],
      faults: ["Genou avant qui s'effondre vers l'intérieur.", "Buste trop enroulé.", "Pas trop court, qui force le genou loin devant sans contrôle."],
      variant: "Fente arrière au sol si le banc irrite le genou. Même identifiant seulement si la charge reste un haltère par main.",
      start: pose(stand, { foot: [250, 280], shin: -84, thigh: -96, torso: -76, head: -72, arm: 68, fore: 76, rearThigh: 120, rearShin: 155 }),
      end: pose(stand, { foot: [250, 280], shin: -50, thigh: -160, torso: -68, head: -64, arm: 64, fore: 74, rearThigh: 180, rearShin: 155 }),
    },
    lateral_raise: {
      name: "Élévations latérales à la poulie basse",
      primary: ["arm"], secondary: ["fore"],
      gear: ["cable", "dumbbell"], pulley: [64, 250],
      muscles: { primary: ["deltoïde moyen"], secondary: ["deltoïde antérieur", "trapèze supérieur"] },
      cues: ["Poulie basse, bras légèrement en arrière du corps si l'épaule le tolère.", "Monter jusqu'à hauteur d'épaule, coude souple, sans hausser le trapèze.", "1 à 2 RIR, sans élan."],
      faults: ["Balancer le tronc.", "Monter au-dessus de l'épaule en tournant le pouce vers le bas jusqu'à la douleur.", "Coude verrouillé."],
      variant: "Haltères si la poulie n'est pas libre. Ne pas reprendre une charge de poulie sur des haltères sans essai.",
      start: pose(stand, { arm: 62, fore: 48 }),
      end: pose(stand, { arm: -8, fore: -18 }),
    },
    cable_crunch: {
      name: "Crunch à la poulie",
      primary: ["torso"], secondary: ["arm"],
      gear: ["cable"], pulley: [214, 28],
      muscles: { primary: ["grand droit de l'abdomen"], secondary: ["obliques", "fléchisseurs de la hanche si le bassin bouge"] },
      cues: ["À genoux, poulie haute, mains près de la tête.", "Enrouler les côtes vers le bassin. Le bassin reste posé.", "1 à 2 RIR. Charge de départ libre : pas d'historique."],
      faults: ["Tirer avec les hanches en s'asseyant sur les talons.", "Tirer avec les bras en gardant le dos droit.", "Cou trop fléchi."],
      variant: "Crunch au sol si la poulie gêne le cou. Nouvelle charge, autre contexte.",
      start: { anchor: "foot", foot: [150, 280], shin: -8, thigh: -70, torso: -82, head: -70, arm: -150, fore: -120 },
      end: { anchor: "foot", foot: [150, 280], shin: -8, thigh: -70, torso: -24, head: -16, arm: -50, fore: -20 },
    },
    high_bar_squat: {
      name: "High bar squat",
      primary: ["thigh"], secondary: ["shin", "torso"],
      gear: ["bar-shoulders"],
      muscles: { primary: ["quadriceps", "grand fessier"], secondary: ["ischio-jambiers", "spinaux, en gainage"] },
      cues: ["Barre sur les trapèzes hauts, pieds stables, genoux dans l'axe des pieds.", "Descendre au moins vers la parallèle si le genou et le dos restent neutres.", "Remonter en poussant le sol. 1 à 3 RIR. Échauffement non compté."],
      faults: ["Talons qui décollent.", "Genoux qui rentrent.", "Arrondi lombaire en bas, ou rebond."],
      variant: "Amplitude plus haute si le genou proteste. Ne pas passer au low bar sans le noter : la charge n'est plus comparable.",
      start: pose(stand, { foot: [158, 280], shin: -86, thigh: -94, torso: -82, head: -78, arm: 42, fore: 200 }),
      end: pose(stand, { foot: [158, 280], shin: -56, thigh: -168, torso: -50, head: -46, arm: 48, fore: 200 }),
    },
    romanian_deadlift: {
      name: "Romanian deadlift",
      primary: ["thigh", "torso"], secondary: ["shin"],
      gear: ["bar-hands"],
      muscles: { primary: ["ischio-jambiers", "grand fessier"], secondary: ["spinaux, en maintien", "adducteurs"] },
      cues: ["Départ debout, genoux légèrement fléchis, barre contre les cuisses.", "Envoyer les hanches vers l'arrière. Le genou ne fait pas un squat.", "Dos et tête sur la même ligne. Descendre selon la mobilité, souvent vers le genou ou le tibia. 1 à 3 RIR."],
      faults: ["Jambes tendues à bloc, ou au contraire squat déguisé.", "Barre qui s'éloigne des jambes.", "Dos qui s'arrondit pour aller plus bas."],
      variant: "Haltères le long des cuisses si la barre gêne. Garder la convention choisie.",
      start: pose(stand, { foot: [200, 280], shin: -80, thigh: -98, torso: -88, head: -86, arm: 82, fore: 88 }),
      end: pose(stand, { foot: [200, 280], shin: -74, thigh: -152, torso: -8, head: -8, arm: 92, fore: 94 }),
    },
    leg_extension: {
      name: "Leg extension",
      primary: ["shin", "thigh"], secondary: [],
      gear: ["bench"], bench: { x: 130, y: 228, w: 110, h: 14 },
      muscles: { primary: ["quadriceps"], secondary: ["aucun moteur majeur : les hanches restent au banc"] },
      cues: ["Dos contre le dossier, cheville sous le boudin.", "Tendre le genou sans le verrouiller violemment, dans une amplitude indolore.", "1 à 2 RIR. Repos 90 s."],
      faults: ["Fessiers qui décollent pour balancer.", "Amplitude qui pince le genou.", "Descente lâchée."],
      variant: "Limiter l'extension si le genou est sensible. Ne pas changer de machine sans repartir d'une charge d'essai.",
      start: { anchor: "hip", hip: [160, 236], torso: -108, head: -102, thigh: 6, shin: 62, arm: 16, fore: -12 },
      end: { anchor: "hip", hip: [160, 236], torso: -108, head: -102, thigh: 6, shin: -12, arm: 16, fore: -12 },
    },
    standing_calf_raise: {
      name: "Mollets debout",
      primary: ["shin"], secondary: ["thigh"],
      gear: [], toeLine: true,
      muscles: { primary: ["gastrocnémiens"], secondary: ["soléaire"] },
      cues: ["Genoux presque tendus. Machine debout, haltères ou presse.", "Monter sur l'avant-pied, marquer une seconde, redescendre jusqu'à l'étirement toléré.", "Ne pas utiliser les charges des mollets assis. 1 à 2 RIR."],
      faults: ["Rebond en bas.", "Genoux qui se plient pour aider.", "Amplitude minuscule."],
      variant: "À la presse, jambes presque tendues, si la machine debout n'existe pas. Même identifiant seulement pour cette variante genoux tendus.",
      start: pose(stand, { shin: -88, thigh: -90, torso: -88, head: -88, arm: 16, fore: 10 }),
      end: pose(stand, { foot: [168, 258], shin: -86, thigh: -90, torso: -88, head: -88, arm: 16, fore: 10 }),
    },
    preacher_curl_machine: {
      name: "Curl Larry Scott machine",
      primary: ["fore", "arm"], secondary: [],
      gear: ["pad"],
      muscles: { primary: ["biceps brachial", "brachial"], secondary: ["brachio-radial"] },
      cues: ["Aisselles sur le haut du pupitre, bras appuyés.", "Monter sans décoller les coudes, redescendre presque tendu sans claquer l'articulation.", "Charge propre à la machine, pas celle du curl incliné. 1 à 2 RIR."],
      faults: ["Épaules qui avancent pour finir la répétition.", "Pupitre trop haut, qui force les épaules.", "Balancement du tronc."],
      variant: "Curl au pupitre avec une barre si la machine est prise. Nouvelle charge de départ.",
      start: { anchor: "hip", hip: [188, 246], torso: -100, head: -96, thigh: 8, shin: 36, arm: 46, fore: 20 },
      end: { anchor: "hip", hip: [188, 246], torso: -100, head: -96, thigh: 8, shin: 36, arm: 46, fore: -120 },
    },
    seated_rear_delt: {
      name: "Oiseau assis prise neutre",
      primary: ["arm"], secondary: ["torso"],
      gear: ["bench", "dumbbell"], bench: { x: 130, y: 246, w: 90, h: 14 },
      muscles: { primary: ["deltoïde postérieur"], secondary: ["rhomboïdes", "trapèze moyen"] },
      cues: ["Buste penché, prise neutre, coudes ouverts selon l'épaule.", "Écarter les bras sans monter les haltères par l'élan.", "1 à 2 RIR. Même mouvement que l'historique."],
      faults: ["Tirer en rowing, coudes le long du corps.", "Dos qui s'arrondit à chaque répétition.", "Charges qui tapent en bas."],
      variant: "Oiseau à la machine si les haltères irritent l'épaule. Ne pas recopier la charge des haltères.",
      start: { anchor: "hip", hip: [186, 250], torso: -38, head: -32, thigh: 10, shin: 22, arm: -16, fore: 4 },
      end: { anchor: "hip", hip: [186, 250], torso: -38, head: -32, thigh: 10, shin: 22, arm: 30, fore: 20 },
    },
    bench_press: {
      name: "Développé couché",
      primary: ["arm", "fore"], secondary: ["torso"],
      gear: ["bench", "bar-hands"], bench: { x: 120, y: 242, w: 150, h: 14 },
      muscles: { primary: ["grand pectoral", "triceps", "deltoïde antérieur"], secondary: ["grand dentelé"] },
      cues: ["Omoplates serrées, pieds au sol, barre au-dessus des épaules au départ.", "Descendre vers le milieu de la poitrine, coudes ni collés ni à 90°.", "1 à 3 RIR. La troisième série se fait seule après le superset."],
      faults: ["Fessiers décollés.", "Rebond sur le sternum.", "Poignets cassés en arrière."],
      variant: "Haltères si l'épaule ou l'amplitude l'exigent. Charge non interchangeable avec la barre.",
      start: { anchor: "hip", hip: [150, 250], torso: -4, head: -4, thigh: 8, shin: 40, arm: 18, fore: -20 },
      end: { anchor: "hip", hip: [150, 250], torso: -4, head: -4, thigh: 8, shin: 40, arm: -84, fore: -88 },
    },
    neutral_pullup: {
      name: "Tractions neutres",
      primary: ["arm", "fore"], secondary: ["torso"],
      gear: ["bar-hang"],
      muscles: { primary: ["grand dorsal", "biceps", "brachial"], secondary: ["brachio-radial", "trapèze"] },
      cues: ["Prise neutre, paumes face à face.", "Tirer sans élan jusqu'à la poitrine vers les poignées.", "Charge = lest, 0 kg au poids de corps. 1 à 3 RIR."],
      faults: ["Kipping.", "Épaules qui restent haussées.", "Amplitude qui s'arrête dès que les coudes plient un peu."],
      variant: "Poulie prise neutre si les tractions complètes ne passent pas. Ne pas hériter du lest des tractions pronation.",
      start: { anchor: "bar", hand: [188, 40], fore: 88, arm: 86, head: -88, torso: 90, thigh: 86, shin: 90 },
      end: { anchor: "bar", hand: [188, 40], fore: 130, arm: 36, head: -78, torso: 82, thigh: 68, shin: 78 },
    },
    overhead_press: {
      name: "Overhead press",
      primary: ["arm", "torso"], secondary: ["fore"],
      gear: ["bar-hands"],
      muscles: { primary: ["deltoïde antérieur", "triceps"], secondary: ["trapèze supérieur", "gainage du tronc"] },
      cues: ["Barre sous le menton, avant-bras proches de la verticale.", "Pousser, laisser la tête passer, finir bras dans l'axe des épaules.", "Jamais en superset. 1 à 3 RIR. Amplitude d'épaule confortable."],
      faults: ["Cambrure lombaire excessive.", "Barre qui part loin devant.", "Coudes qui passent très bas derrière la barre."],
      variant: "Développé assis au dossier si le gainage limite avant l'épaule. Le noter : la charge change de sens.",
      start: pose(stand, { arm: -146, fore: -58, head: -70 }),
      end: pose(stand, { arm: -92, fore: -90, head: -100 }),
    },
    chest_supported_row: {
      name: "Rowing poitrine appuyée",
      primary: ["arm", "torso"], secondary: ["fore"],
      gear: ["wedge"], bench: { x: 140, y: 168, w: 150, h: 70 },
      muscles: { primary: ["grand dorsal", "rhomboïdes", "trapèze moyen"], secondary: ["biceps", "deltoïde postérieur"] },
      cues: ["Poitrine collée au support pendant toute la série.", "Tirer les coudes vers les hanches, sans décoller le buste.", "1 à 3 RIR. Pas d'historique : charge d'essai sur cette machine."],
      faults: ["Décoller la poitrine pour finir.", "Tirer en haussant les épaules vers les oreilles.", "À-coups du bas du dos."],
      variant: "Rowing assis à la poulie, buste fixe, si le banc n'est pas libre. Charge propre à la poulie.",
      start: { anchor: "hip", hip: [236, 250], torso: 198, head: 198, thigh: 40, shin: 0, arm: 74, fore: 88 },
      end: { anchor: "hip", hip: [236, 250], torso: 198, head: 198, thigh: 40, shin: 0, arm: 160, fore: 120 },
    },
    leg_curl: {
      name: "Leg curl",
      primary: ["thigh"], secondary: ["shin"],
      gear: ["bench"], bench: { x: 108, y: 210, w: 130, h: 16 },
      muscles: { primary: ["ischio-jambiers"], secondary: ["gastrocnémiens"] },
      cues: ["Assis de préférence, dos calé, cheville sur le boudin.", "Fléchir le genou sans décoller le bassin, remonter contrôlé.", "Si la machine n'est pas celle des anciennes séances, ne pas garder la charge proposée. 1 à 2 RIR."],
      faults: ["Bassin qui recule en fin de flexion.", "À-coup en bas.", "Amplitude arrêtée trop tôt par un réglage du boudin."],
      variant: "Leg curl allongé seulement si l'assis n'existe pas. Dans ce cas, effacer la cible : autre machine.",
      start: { anchor: "hip", hip: [156, 206], torso: -112, head: -106, thigh: 12, shin: -6, arm: 8, fore: -16 },
      end: { anchor: "hip", hip: [156, 206], torso: -112, head: -106, thigh: 12, shin: 74, arm: 8, fore: -16 },
    },
    overhead_cable_triceps: {
      name: "Extension triceps poulie au-dessus de la tête",
      primary: ["fore", "arm"], secondary: [],
      gear: ["cable"], pulley: [108, 24],
      muscles: { primary: ["triceps, longue portion"], secondary: ["deltoïde, en maintien du bras"] },
      cues: ["Poulie haute derrière le corps, bras le long de la tête.", "Seul l'avant-bras bouge. Le coude reste haut et stable.", "Amplitude confortable pour l'épaule. 1 à 2 RIR. Charge de départ libre."],
      faults: ["Coudes qui s'ouvrent vers l'avant pour alléger.", "Cambrure pour passer la charge.", "Coudes qui descendent au niveau des oreilles."],
      variant: "Haltère à deux mains au-dessus de la tête si la poulie n'est pas libre. Autre charge de départ.",
      start: pose(stand, { foot: [210, 280], arm: -108, fore: 70, head: -84 }),
      end: pose(stand, { foot: [210, 280], arm: -108, fore: -108, head: -84 }),
    },
  };

  return {
    cards: CARDS,
    sources: SOURCES,
    metrics: metrics,
    draw: draw,
    sheetHtml: sheetHtml,
    open: open,
    reducedMotion: reducedMotion,
  };
})();
