/* =========================================================
   Pour Saba Ruth — logique de l'expérience
   ========================================================= */
(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const norm = (v, a, b) => clamp((v - a) / (b - a));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const params = new URLSearchParams(location.search);
  const PREVIEW = params.has("preview"); // ?preview : saute l'intro et révèle tout (tests)
  const body = document.body;

  /* ---------------------------------------------------------
     Musique : démarre à l'ouverture, sans réglage
     --------------------------------------------------------- */
  // Deux musiques : « intro » accueille, « audio » accompagne l'histoire après « Ouvrir »
  const introAudio = $("#musicIntro");
  const audio = $("#music");
  introAudio.volume = 1; audio.volume = 1;
  let current = null; // la musique qui doit être en train de jouer

  function play(track) {
    current = track;
    const p = track.play();
    if (p && p.catch) p.catch(() => armRetry(track));
    return p;
  }
  // Si le navigateur a refusé la lecture, on réessaie au prochain toucher
  function armRetry(track) {
    const retry = () => { if (current === track && track.paused) play(track); };
    ["pointerdown", "touchend", "keydown"].forEach((ev) => addEventListener(ev, retry, { once: true, passive: true }));
  }
  // Fondu de sortie (sur iPhone le volume n'est pas réglable : la musique s'arrête simplement à la fin du fondu)
  function fadeOut(track, ms) {
    const v0 = track.volume, t0 = performance.now();
    const stepFade = (now) => {
      const k = clamp((now - t0) / ms);
      try { track.volume = v0 * (1 - k); } catch (e) {}
      if (k < 1) requestAnimationFrame(stepFade); else { track.pause(); track.volume = 1; }
    };
    requestAnimationFrame(stepFade);
  }
  // Préchargement de la musique de l'histoire : une lecture muette d'un instant
  // (autorisée partout, même sur iPhone) force le navigateur à la télécharger dès maintenant.
  let primed = false;
  function primeMain() {
    if (primed || current === audio) return;
    primed = true;
    audio.muted = true;
    const p = audio.play();
    const stop = () => { if (current !== audio) { audio.pause(); audio.currentTime = 0; } audio.muted = false; };
    if (p && p.then) p.then(stop).catch(() => { primed = false; audio.muted = false; });
    else stop();
  }
  // Pause quand l'appli passe en arrière-plan, reprise au retour
  document.addEventListener("visibilitychange", () => {
    if (!current) return;
    if (document.hidden) current.pause(); else current.play().catch(() => {});
  });

  /* ---------------------------------------------------------
     Particules légères + gerbes de lumière
     --------------------------------------------------------- */
  const cv = $("#particles");
  const ctx = cv.getContext("2d", { alpha: true });
  let W = 0, H = 0, dots = [], sparks = [];
  const tints = { night: [255, 222, 180], ember: [255, 170, 140], dawn: [255, 205, 215], rose: [255, 196, 186], gold: [255, 218, 150] };
  let tint = tints.night.slice();

  function resize() {
    W = innerWidth; H = innerHeight;
    cv.width = W; cv.height = H; // résolution 1x : bien assez pour des points lumineux
    const n = W < 700 ? 26 : 44;
    dots = Array.from({ length: n }, () => newDot(true));
  }
  function newDot(anywhere) {
    return { x: Math.random() * W, y: anywhere ? Math.random() * H : H + 6, r: .7 + Math.random() * 1.6, vy: .12 + Math.random() * .3, ph: Math.random() * 6.28, a: .25 + Math.random() * .5 };
  }
  function burst(x, y, n = 50, power = 4) {
    if (reduced) return;
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * 6.28, sp = (.4 + Math.random()) * power;
      sparks.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 1.2, r: .8 + Math.random() * 1.8, life: 1, d: .012 + Math.random() * .014 });
    }
  }
  let last = performance.now(), running = true;
  function frame(now) {
    if (!running) return;
    const dt = Math.min(3, (now - last) / 16.67); last = now;
    const target = tints[body.dataset.phase] || tints.night;
    for (let i = 0; i < 3; i++) tint[i] += (target[i] - tint[i]) * .03 * dt;
    const rgb = tint.map(Math.round).join(",");
    ctx.clearRect(0, 0, W, H);
    for (const d of dots) {
      d.y -= d.vy * dt; d.ph += .012 * dt; d.x += Math.sin(d.ph) * .12 * dt;
      if (d.y < -6) Object.assign(d, newDot(false));
      ctx.globalAlpha = d.a * (.6 + .4 * Math.sin(d.ph * 3));
      ctx.fillStyle = `rgb(${rgb})`;
      ctx.fillRect(d.x, d.y, d.r * 1.6, d.r * 1.6);
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx * dt; s.y += s.vy * dt; s.vy += .04 * dt; s.vx *= .985; s.life -= s.d * dt;
      if (s.life <= 0) { sparks.splice(i, 1); continue; }
      ctx.globalAlpha = s.life; ctx.fillStyle = "#ffe0a0";
      const z = s.r * s.life + .6; ctx.fillRect(s.x, s.y, z, z);
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  }
  resize();
  addEventListener("resize", () => { clearTimeout(resize.t); resize.t = setTimeout(resize, 200); });
  document.addEventListener("visibilitychange", () => {
    running = !document.hidden;
    if (running) { last = performance.now(); requestAnimationFrame(frame); }
  });
  if (!reduced) requestAnimationFrame(frame);

  /* ---------------------------------------------------------
     Intro : un toucher → musique + expérience
     --------------------------------------------------------- */
  const intro = $("#intro");
  let started = false;

  // 1) Musique d'accueil : on tente de la lancer dès l'ouverture du lien.
  //    Si le navigateur l'interdit (cas habituel sur téléphone), un premier toucher la lance.
  let revealed = false;
  function revealIntro() { revealed = true; intro.classList.remove("pending", "waiting"); }
  function unlockIntro() {
    primeMain();
    if (!intro.classList.contains("waiting")) return;
    play(introAudio);
    revealIntro();
  }
  if (!PREVIEW) {
    primeMain();
    let blocked = false;
    const p = play(introAudio);
    if (p && p.catch) p.catch(() => { blocked = true; if (!revealed) { intro.classList.remove("pending"); intro.classList.add("waiting"); } });
    // un refus arrive presque aussitôt ; sans refus, on montre le texte (la musique démarre dès qu'elle est chargée)
    setTimeout(() => { if (!blocked) revealIntro(); }, 600);
  }
  intro.addEventListener("pointerdown", unlockIntro);

  // 2) « Ouvrir » : la musique d'accueil s'efface, la musique de l'histoire commence
  function start() {
    if (started) return;
    started = true;
    audio.muted = false;
    play(audio);
    // La musique d'accueil continue jusqu'à ce que celle de l'histoire joue vraiment : aucun blanc.
    let handed = false;
    const handOver = () => { if (handed) return; handed = true; fadeOut(introAudio, 1200); };
    if (!audio.paused && audio.readyState >= 3) handOver();
    else {
      audio.addEventListener("playing", handOver, { once: true });
      setTimeout(handOver, 10000); // filet de sécurité si la connexion est très lente
    }
    const r = $("#startBtn").getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, 60, 4);
    intro.classList.add("gone");
    body.classList.remove("locked");
    scrollTo(0, 0);
    setTimeout(() => intro.remove(), 800);
  }
  $("#startBtn").addEventListener("click", (e) => { e.stopPropagation(); if (!intro.classList.contains("waiting")) start(); });

  /* ---------------------------------------------------------
     Visuels générés
     --------------------------------------------------------- */
  const SVGNS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs = {}) => { const n = document.createElementNS(SVGNS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };

  // Constellation
  const stars = [
    { x: 60, y: 320, t: "Études" },
    { x: 150, y: 262, t: "Avenir" },
    { x: 92, y: 178, t: "Ambitions" },
    { x: 220, y: 128, t: "Opportunités" },
    { x: 300, y: 40, t: "Objectifs" },
  ];
  const cons = $("#constellation");
  const defs = el("defs");
  defs.innerHTML = '<radialGradient id="starGlow"><stop offset="0" stop-color="#ffe9c4" stop-opacity=".9"/><stop offset=".35" stop-color="#e8c78f" stop-opacity=".35"/><stop offset="1" stop-color="#e8c78f" stop-opacity="0"/></radialGradient>';
  cons.prepend(defs);
  for (let i = 0; i < 22; i++) {
    cons.prepend(el("circle", { cx: (Math.random() * 360).toFixed(1), cy: (Math.random() * 360).toFixed(1), r: (Math.random() * .9 + .3).toFixed(2), fill: "#fff", opacity: (Math.random() * .4 + .1).toFixed(2) }));
  }
  const cLines = $(".c-lines", cons), cStars = $(".c-stars", cons);
  const lineEls = [], starEls = [];
  stars.forEach((s, i) => {
    if (i > 0) {
      const p = stars[i - 1];
      const ln = el("line", { x1: p.x, y1: p.y, x2: s.x, y2: s.y, pathLength: 1 });
      cLines.appendChild(ln); lineEls.push(ln);
    }
    const g = el("g", { class: "c-star" });
    g.appendChild(el("circle", { class: "glow", cx: s.x, cy: s.y, r: i === stars.length - 1 ? 34 : 22 }));
    g.appendChild(el("circle", { class: "core", cx: s.x, cy: s.y, r: i === stars.length - 1 ? 3.6 : 2.6 }));
    const right = s.x < 200;
    const tx = el("text", { x: right ? s.x + 14 : s.x - 14, y: s.y + 5, "text-anchor": right ? "start" : "end" });
    tx.textContent = s.t;
    g.appendChild(tx);
    cStars.appendChild(g); starEls.push(g);
  });

  // Fleur
  const bloom = $("#bloom");
  const petals = [];
  const bDefs = el("defs");
  bDefs.innerHTML =
    '<linearGradient id="pOuter" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#7a2a3c"/><stop offset=".6" stop-color="#d9727f"/><stop offset="1" stop-color="#f6c1b9"/></linearGradient>' +
    '<linearGradient id="pInner" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#a8493f"/><stop offset="1" stop-color="#f3d39c"/></linearGradient>' +
    '<radialGradient id="bHeart"><stop offset="0" stop-color="#fff3d6"/><stop offset=".5" stop-color="#e8c78f"/><stop offset="1" stop-color="#e8c78f" stop-opacity="0"/></radialGradient>';
  bloom.appendChild(bDefs);
  const petalPath = (len, wid) => `M0 0 C ${wid} ${-len * .3}, ${wid * .8} ${-len * .85}, 0 ${-len} C ${-wid * .8} ${-len * .85}, ${-wid} ${-len * .3}, 0 0 Z`;
  const bloomG = el("g");
  bloom.appendChild(bloomG);
  [[10, 92, 30, "url(#pOuter)", 0, .88], [8, 64, 24, "url(#pInner)", 18, .95]].forEach(([n, len, wid, fill, off, op], layer) => {
    for (let i = 0; i < n; i++) {
      const path = el("path", { d: petalPath(len, wid), fill, opacity: op });
      bloomG.appendChild(path);
      const rot = (360 / n) * i + off;
      petals.push({ el: path, rot, layer, i, n, k: -1 });
      path.setAttribute("transform", `rotate(${rot}) scale(0)`);
    }
  });
  const heart = el("circle", { cx: 0, cy: 0, r: 0, fill: "url(#bHeart)" });
  bloomG.appendChild(heart);

  // Phrases animées : découpage en mots
  $$(".kin").forEach((p) => {
    let i = 0;
    const walk = (node) => {
      [...node.childNodes].forEach((c) => {
        if (c.nodeType === 3) {
          const frag = document.createDocumentFragment();
          c.textContent.split(/(\s+)/).forEach((w) => {
            if (!w) return;
            if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(w)); return; }
            const s = document.createElement("span"); s.className = "w"; s.style.setProperty("--i", i++); s.textContent = w; frag.appendChild(s);
          });
          c.replaceWith(frag);
        } else if (c.nodeType === 1) walk(c);
      });
    };
    walk(p);
  });

  /* ---------------------------------------------------------
     Scènes liées au défilement
     Les positions sont mesurées une fois (et au redimensionnement),
     puis chaque défilement ne fait que de simples calculs.
     --------------------------------------------------------- */
  const scrollies = $$(".scrolly").map((sec) => ({ sec, steps: $$("[data-at],[data-out]", sec).map((n) => ({ n, at: parseFloat(n.dataset.at || 0), out: n.dataset.out ? parseFloat(n.dataset.out) : 2, on: null, hint: n.classList.contains("scroll-hint") })), p: -1, top: 0, len: 1 }));
  const arcPath = $("#arcPath"), arcSun = $("#arcSun"), arcLen = arcPath.getTotalLength();
  const arcPts = Array.from({ length: 61 }, (_, i) => arcPath.getPointAtLength((arcLen * i) / 60));
  const thread = $("#thread"), tA = $(".thread__a", thread), tB = $(".thread__b", thread);
  const datecard = $("#datecard");
  const progressBar = $(".progress");
  let snapped = false, flipped = false, docLen = 1;

  function measure() {
    const vh = innerHeight;
    for (const s of scrollies) {
      const r = s.sec.getBoundingClientRect();
      s.top = r.top + scrollY;
      s.len = Math.max(1, r.height - vh);
      s.p = -1;
    }
    docLen = Math.max(1, document.documentElement.scrollHeight - vh);
    if (typeof relayoutLanterns === "function") relayoutLanterns();
  }

  const handlers = {
    "s-soir": (p) => {
      const f = p > .44;
      if (f !== flipped) { flipped = f; datecard.classList.toggle("flipped", f); }
      const pt = arcPts[Math.round(norm(p, .55, .95) * 60)];
      arcSun.setAttribute("transform", `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
    },
    "s-fil": (p) => {
      tA.style.strokeDashoffset = (1 - norm(p, .05, .36)).toFixed(3);
      tB.style.strokeDashoffset = (1 - norm(p, .36, .66)).toFixed(3);
      const s = p > .72;
      if (s !== snapped) {
        snapped = s; thread.classList.toggle("snap", s);
        if (s) { const r = thread.getBoundingClientRect(); burst(r.left + r.width * .475, r.top + r.height * .5, 20, 2); }
      }
    },
    "s-chemin": (p) => {
      const seg = .82 / (stars.length - 1);
      starEls.forEach((g, i) => g.classList.toggle("lit", p >= i * seg + .02));
      lineEls.forEach((ln, i) => (ln.style.strokeDashoffset = (1 - norm(p, i * seg + .02, (i + 1) * seg + .02)).toFixed(3)));
    },
    "s-grandir": (p) => {
      for (const pt of petals) {
        const start = (pt.layer ? .28 : .04) + (pt.i / pt.n) * .16;
        const k = norm(p, start, start + .4);
        if (Math.abs(k - pt.k) < .004) continue;
        pt.k = k;
        const e = 1 - Math.pow(1 - k, 3);
        pt.el.setAttribute("transform", `rotate(${(pt.rot + (1 - e) * 40).toFixed(1)}) scale(${e.toFixed(3)})`);
      }
      heart.setAttribute("r", (norm(p, .5, .9) * 30).toFixed(1));
      bloomG.setAttribute("transform", `rotate(${(p * 24).toFixed(1)})`);
    },
  };

  function update() {
    const y = scrollY, vh = innerHeight;
    progressBar.style.setProperty("--progress", (y / docLen).toFixed(4));
    for (const s of scrollies) {
      if (y + vh < s.top - vh || y > s.top + s.len + vh) continue; // scène loin de l'écran
      const p = PREVIEW ? (params.has("p") ? +params.get("p") : 1) : clamp((y - s.top) / s.len);
      if (Math.abs(p - s.p) < .001) continue;
      s.p = p;
      for (const st of s.steps) {
        const show = p >= st.at && p < st.out;
        if (show !== st.on) { st.on = show; st.n.classList.toggle("on", show); if (st.hint) st.n.classList.toggle("off", !show); }
      }
      const h = handlers[s.sec.id];
      if (h) h(p);
    }
  }
  let ticking = false;
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { update(); ticking = false; }); } }, { passive: true });
  addEventListener("resize", () => { clearTimeout(measure.t); measure.t = setTimeout(() => { measure(); update(); }, 150); });
  addEventListener("load", () => { measure(); update(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measure(); update(); });
  if ("ResizeObserver" in window) {
    let lastH = 0;
    new ResizeObserver(() => {
      const h = document.documentElement.scrollHeight;
      if (h !== lastH) { lastH = h; measure(); update(); }
    }).observe($("#story"));
  }

  /* ---------------------------------------------------------
     Phases du ciel + apparitions
     --------------------------------------------------------- */
  const phaseIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) body.dataset.phase = e.target.dataset.phase; });
  }, { rootMargin: "-45% 0px -45% 0px" });
  $$("[data-phase]", $("#story")).forEach((s) => phaseIO.observe(s));

  let finalBurstDone = false;
  const revealIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("in");
      revealIO.unobserve(e.target);
      if (e.target.id === "final" && !finalBurstDone) {
        finalBurstDone = true;
        setTimeout(() => {
          const r = e.target.getBoundingClientRect();
          burst(r.left + r.width / 2, r.top + r.height * .4, 90, 5.5);
          setTimeout(() => burst(r.left + r.width * .2, r.top + r.height * .3, 40, 3.5), 350);
          setTimeout(() => burst(r.left + r.width * .8, r.top + r.height * .3, 40, 3.5), 650);
        }, 500);
      }
    });
  }, { threshold: .12 });
  $$(".reveal, .portrait").forEach((n) => revealIO.observe(n));

  /* ---------------------------------------------------------
     Bougie
     --------------------------------------------------------- */
  const candle = $("#candle"), zone = $("#candleZone");
  candle.addEventListener("click", () => {
    if (candle.classList.contains("lit")) return;
    candle.classList.add("lit"); zone.classList.add("lit");
    const r = $(".candle__flame", candle).getBoundingClientRect();
    setTimeout(() => burst(r.left + r.width / 2, r.top + r.height / 2, 30, 2), 200);
  });

  /* ---------------------------------------------------------
     Lanternes : chacune change la lumière de la scène
     --------------------------------------------------------- */
  const released = new Set();
  const light = $("#prayerLight");
  const prayersSec = $("#s-prieres"), lanternSky = $("#lanternSky");
  // Distance de montée calculée sur la mise en page (sans les transformations en cours)
  function setRise(l) {
    const b = $(".lantern__body", l);
    const from = l.offsetTop + b.offsetTop + b.offsetHeight / 2;
    const to = lanternSky.offsetTop + lanternSky.offsetHeight / 2;
    l.style.setProperty("--rise", `${Math.round(to - from)}px`);
  }
  function relayoutLanterns() { $$(".lantern.up").forEach(setRise); }
  $$(".lantern").forEach((l) => {
    l.addEventListener("click", () => {
      const w = l.dataset.wish;
      if (released.has(w)) return;
      released.add(w);
      // La scène tient sur un écran : on la cale entièrement à l'écran
      const sr = prayersSec.getBoundingClientRect();
      if (Math.abs(sr.top) > 6 && !PREVIEW) prayersSec.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
      // La lanterne monte jusqu'à la zone « ciel », juste au-dessus des prières
      const body_ = $(".lantern__body", l).getBoundingClientRect();
      setRise(l);
      l.classList.add("up");
      l.addEventListener("animationend", (e) => { if (e.animationName === "rise") l.classList.add("landed"); });
      // la lumière de la scène prend la couleur de cette lanterne
      light.classList.remove("on");
      requestAnimationFrame(() => { light.style.setProperty("--glow", l.dataset.glow); light.classList.add("on"); });
      burst(body_.left + body_.width / 2, body_.top + 30, 18, 1.6);
      // sa prière apparaît juste sous elle, entre elle et les lanternes restantes
      $$(".prayers li.latest").forEach((li) => li.classList.remove("latest"));
      const li = $(`.prayers li[data-wish="${w}"]`);
      setTimeout(() => li.classList.add("on", "latest"), PREVIEW ? 0 : 900);
      if (released.size === 3) { $("#lanternHint").style.opacity = 0; setTimeout(scheduleNudge, 1500); }
    });
  });

  /* ---------------------------------------------------------
     Compte des années : 1 → 20
     --------------------------------------------------------- */
  const counter = $("#counter"), counterNum = $("#counterNum"), ring = $("#counterRing");
  const ticks = [], yrs = [];
  ring.appendChild(el("circle", { class: "halo", r: 97 }));
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 - Math.PI / 2 + Math.PI / 20;
    const c = Math.cos(a), s = Math.sin(a);
    const t = el("line", { class: "tick", x1: (c * 88).toFixed(2), y1: (s * 88).toFixed(2), x2: (c * 104).toFixed(2), y2: (s * 104).toFixed(2) });
    const y = el("text", { class: "yr", x: (c * 115).toFixed(2), y: (s * 115).toFixed(2) });
    y.textContent = i + 1;
    ring.appendChild(t); ring.appendChild(y); ticks.push(t); yrs.push(y);
  }
  let counting = false, counted = false;
  function setYear(n, animate = true) {
    counterNum.textContent = n;
    if (n > 0) { ticks[n - 1].classList.add("lit"); yrs[n - 1].classList.add("lit"); }
    if (animate && counterNum.animate && !reduced) counterNum.animate([{ transform: "scale(.72)", opacity: .25 }, { transform: "scale(1.06)", opacity: 1, offset: .6 }, { transform: "scale(1)", opacity: 1 }], { duration: 260, easing: "cubic-bezier(.22,.8,.24,1)" });
  }
  function finishCount() {
    counter.classList.add("done");
    counting = false;
    const r = counter.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, 110, 6);
    setTimeout(() => burst(r.left + r.width / 2, r.top + r.height / 2, 50, 3.5), 350);
    setTimeout(scheduleNudge, 1200);
  }
  function runCount() {
    if (counted) return;
    counted = counting = true;
    hideNudge();
    // rapide au début, puis les dernières années ralentissent : 18… 19… 20.
    const delays = [];
    for (let n = 1; n <= 20; n++) delays.push(n <= 14 ? 140 : [210, 260, 330, 430, 580, 820][n - 15]);
    let n = 0;
    const step = () => {
      n++;
      setYear(n);
      if (n === 20) { finishCount(); return; }
      setTimeout(step, delays[n]);
    };
    setTimeout(step, 350);
  }
  new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) runCount(); });
  }, { threshold: .6 }).observe(counter);

  /* ---------------------------------------------------------
     Lettre
     --------------------------------------------------------- */
  const letter = $("#letter"), envelope = $("#envelope"), sheet = $("#sheet");
  $("#openLetter").addEventListener("click", () => {
    letter.classList.remove("reading"); envelope.classList.remove("open", "gone");
    letter.classList.add("show"); letter.setAttribute("aria-hidden", "false");
    body.classList.add("locked");
  });
  $("#seal").addEventListener("click", () => {
    envelope.classList.add("open");
    setTimeout(() => envelope.classList.add("gone"), 1200);
    setTimeout(() => { letter.classList.add("reading"); sheet.scrollTop = 0; sheet.focus({ preventScroll: true }); }, 1400);
  });
  const closeLetter = () => { letter.classList.remove("show"); letter.setAttribute("aria-hidden", "true"); body.classList.remove("locked"); };

  /* ---------------------------------------------------------
     Indication « Fais défiler » : revient dès qu'on ne bouge plus
     --------------------------------------------------------- */
  const nudge = $("#nudge");
  const candleZoneEl = $("#candleZone");
  const seen = new Map();
  const visIO = new IntersectionObserver((entries) => entries.forEach((e) => seen.set(e.target, e.isIntersecting)), { threshold: .35 });
  visIO.observe(candleZoneEl); visIO.observe(prayersSec);
  let idleT = 0;
  function hideNudge() { nudge.classList.remove("show"); clearTimeout(idleT); }
  function scheduleNudge() { hideNudge(); idleT = setTimeout(maybeNudge, 2000); }
  function maybeNudge() {
    if (!started || counting || letter.classList.contains("show")) return;
    const y = scrollY;
    if (y < 60 || y > docLen - 60) return; // tout en haut, l'indication de la scène 1 suffit ; tout en bas, c'est fini
    // si une action est attendue à l'écran (bougie, lanternes), son propre conseil suffit
    if (seen.get(candleZoneEl) && !candle.classList.contains("lit")) return;
    if (seen.get(prayersSec) && released.size < 3) return;
    nudge.classList.add("show");
  }
  if (!(PREVIEW && params.has("nudge"))) addEventListener("scroll", scheduleNudge, { passive: true });
  candle.addEventListener("click", () => setTimeout(scheduleNudge, 1200));
  $("#closeLetter").addEventListener("click", scheduleNudge);
  $("#closeLetter").addEventListener("click", closeLetter);
  addEventListener("keydown", (e) => { if (e.key === "Escape" && letter.classList.contains("show")) closeLetter(); });
  $("#replay").addEventListener("click", () => scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" }));

  /* ---------------------------------------------------------
     Mode aperçu (tests)
     --------------------------------------------------------- */
  if (PREVIEW) {
    document.documentElement.classList.add("preview");
    intro.remove(); body.classList.remove("locked");
    counted = true; for (let n = 1; n <= 20; n++) setYear(n, false); counter.classList.add("done");
    if (params.has("nudge")) { started = true; nudge.classList.add("show"); }
    $$(".reveal, .portrait").forEach((n) => n.classList.add("in"));
    candle.click();
    $$(".lantern").slice(0, params.has("lanterns") ? +params.get("lanterns") : 3).forEach((l) => l.click());
    if (params.get("preview") === "letter") { $("#openLetter").click(); envelope.classList.add("open", "gone"); letter.classList.add("reading"); }
    if (params.get("preview") === "envelope") { $("#openLetter").click(); envelope.classList.add("open"); }  }

  measure();
  update();
})();
