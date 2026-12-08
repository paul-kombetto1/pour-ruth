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
     Musique (Web Audio pour un vrai contrôle du volume sur iOS)
     --------------------------------------------------------- */
  const audio = $("#music");
  const sound = $("#sound");
  const toggle = $("#soundToggle");
  const vol = $("#soundVol");
  let actx = null, gain = null, playing = false, wantPlay = false;
  let volume = vol.value / 100;

  function setupAudioGraph() {
    if (actx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      actx = new AC();
      const src = actx.createMediaElementSource(audio);
      gain = actx.createGain();
      gain.gain.value = 0;
      src.connect(gain);
      gain.connect(actx.destination);
    } catch (e) { actx = null; gain = null; }
  }
  function ramp(target, secs) {
    if (gain && actx) {
      const t = actx.currentTime;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setValueAtTime(gain.gain.value, t);
      gain.gain.linearRampToValueAtTime(target, t + secs);
    } else {
      audio.volume = clamp(target);
    }
  }
  function playMusic(fade = 4) {
    wantPlay = true;
    setupAudioGraph();
    if (actx && actx.state === "suspended") actx.resume();
    if (!gain) audio.volume = 0;
    const p = audio.play();
    const ok = () => { playing = true; ramp(volume, fade); updateSoundUI(); };
    if (p && p.then) p.then(ok).catch(() => { playing = false; wantPlay = false; updateSoundUI(); });
    else ok();
  }
  function pauseMusic() {
    wantPlay = false;
    ramp(0, .5);
    setTimeout(() => { if (!wantPlay) { audio.pause(); playing = false; updateSoundUI(); } }, 520);
    playing = false; updateSoundUI();
  }
  function updateSoundUI() {
    sound.classList.toggle("off", !playing);
    toggle.setAttribute("aria-pressed", String(playing));
    toggle.setAttribute("aria-label", playing ? "Couper la musique" : "Activer la musique");
  }
  toggle.addEventListener("click", () => (playing ? pauseMusic() : playMusic(1.5)));
  vol.addEventListener("input", () => {
    volume = vol.value / 100;
    if (!playing && volume > 0) playMusic(.6);
    else ramp(volume, .15);
  });
  // Met la musique en pause quand l'appli passe en arrière-plan, la reprend au retour
  let resumeOnShow = false;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { resumeOnShow = playing; if (playing) { audio.pause(); } }
    else if (resumeOnShow) { playMusic(1.5); }
  });

  /* ---------------------------------------------------------
     Particules + gerbes de lumière
     --------------------------------------------------------- */
  const cv = $("#particles");
  const ctx = cv.getContext("2d");
  let W = 0, H = 0, DPR = 1, dots = [], sparks = [];
  const tints = {
    night: [255, 222, 180], ember: [255, 170, 140], dawn: [255, 205, 215], rose: [255, 196, 186], gold: [255, 218, 150],
  };
  let tint = tints.night.slice();

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = W * DPR; cv.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const n = W < 700 ? 42 : 80;
    dots = Array.from({ length: n }, () => newDot(true));
  }
  function newDot(anywhere) {
    return {
      x: Math.random() * W,
      y: anywhere ? Math.random() * H : H + 10,
      r: .5 + Math.random() * 1.7,
      vy: .08 + Math.random() * .28,
      ph: Math.random() * Math.PI * 2,
      sw: .2 + Math.random() * .5,
      a: .15 + Math.random() * .55,
    };
  }
  function burst(x, y, n = 70, power = 4) {
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = (.4 + Math.random()) * power;
      sparks.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 1.2, r: .8 + Math.random() * 2, life: 1, d: .008 + Math.random() * .012 });
    }
  }
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(3, (now - last) / 16.67); last = now;
    const target = tints[body.dataset.phase] || tints.night;
    for (let i = 0; i < 3; i++) tint[i] += (target[i] - tint[i]) * .02 * dt;
    const [r, g, b] = tint.map(Math.round);
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";
    for (const d of dots) {
      d.y -= d.vy * dt; d.ph += .01 * dt;
      d.x += Math.sin(d.ph) * d.sw * .3 * dt;
      if (d.y < -10) Object.assign(d, newDot(false));
      const tw = .6 + .4 * Math.sin(d.ph * 3);
      ctx.fillStyle = `rgba(${r},${g},${b},${d.a * tw * .25})`;
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r * 3.2, 0, 7); ctx.fill();
      ctx.fillStyle = `rgba(${r},${g},${b},${d.a * tw})`;
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 7); ctx.fill();
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx * dt; s.y += s.vy * dt; s.vy += .035 * dt; s.vx *= .985; s.life -= s.d * dt;
      if (s.life <= 0) { sparks.splice(i, 1); continue; }
      ctx.fillStyle = `rgba(255,${200 + Math.round(40 * s.life)},150,${s.life})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r * s.life + .3, 0, 7); ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    if (!document.hidden) requestAnimationFrame(frame);
  }
  resize();
  addEventListener("resize", () => { clearTimeout(resize.t); resize.t = setTimeout(resize, 150); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { last = performance.now(); requestAnimationFrame(frame); } });
  requestAnimationFrame(frame);

  /* ---------------------------------------------------------
     Intro
     --------------------------------------------------------- */
  const intro = $("#intro");
  function start() {
    playMusic(5);
    const r = $("#startBtn").getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, 90, 4.5);
    intro.classList.add("gone");
    body.classList.remove("locked");
    sound.hidden = false;
    scrollTo(0, 0);
    setTimeout(() => intro.remove(), 1700);
  }
  $("#startBtn").addEventListener("click", start, { once: true });

  /* ---------------------------------------------------------
     Préparation des visuels générés
     --------------------------------------------------------- */
  const SVGNS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs = {}) => { const n = document.createElementNS(SVGNS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };

  // Constellation : un chemin d'étoiles qui monte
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
  // petites étoiles d'ambiance
  for (let i = 0; i < 28; i++) {
    cons.prepend(el("circle", { cx: Math.random() * 360, cy: Math.random() * 360, r: (Math.random() * .9 + .3).toFixed(2), fill: "#fff", opacity: (Math.random() * .4 + .1).toFixed(2) }));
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
    g.appendChild(el("circle", { class: "core", cx: s.x, cy: s.y, r: 1.6 }));
    const right = s.x < 200;
    const tx = el("text", { x: right ? s.x + 14 : s.x - 14, y: s.y + 5, "text-anchor": right ? "start" : "end" });
    tx.textContent = s.t;
    g.appendChild(tx);
    cStars.appendChild(g); starEls.push(g);
  });

  // Fleur qui s'ouvre
  const bloom = $("#bloom");
  const petals = [];
  const bDefs = el("defs");
  bDefs.innerHTML =
    '<linearGradient id="pOuter" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#7a2a3c"/><stop offset=".6" stop-color="#d9727f"/><stop offset="1" stop-color="#f6c1b9"/></linearGradient>' +
    '<linearGradient id="pInner" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#a8493f"/><stop offset="1" stop-color="#f3d39c"/></linearGradient>' +
    '<radialGradient id="bHeart"><stop offset="0" stop-color="#fff3d6"/><stop offset=".5" stop-color="#e8c78f"/><stop offset="1" stop-color="#e8c78f" stop-opacity="0"/></radialGradient>';
  bloom.appendChild(bDefs);
  const petalPath = (len, wid) => `M0 0 C ${wid} ${-len * .3}, ${wid * .8} ${-len * .85}, 0 ${-len} C ${-wid * .8} ${-len * .85}, ${-wid} ${-len * .3}, 0 0 Z`;
  [[10, 92, 30, "url(#pOuter)", 0, .85], [8, 64, 24, "url(#pInner)", 18, .95]].forEach(([n, len, wid, fill, off, op], layer) => {
    for (let i = 0; i < n; i++) {
      const g = el("g"); const inner = el("path", { d: petalPath(len, wid), fill, opacity: op, stroke: "rgba(255,230,200,.25)", "stroke-width": .6 });
      g.appendChild(inner); bloom.appendChild(g);
      petals.push({ g: inner, rot: (360 / n) * i + off, layer, i, n });
      inner.setAttribute("transform", `rotate(${(360 / n) * i + off}) scale(0)`);
    }
  });
  const heart = el("circle", { cx: 0, cy: 0, r: 0, fill: "url(#bHeart)" });
  bloom.appendChild(heart);

  // Phrases cinétiques : découpage en mots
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
     --------------------------------------------------------- */
  const scrollies = $$(".scrolly").map((sec) => ({ sec, steps: $$("[data-at],[data-out]", sec), p: -1 }));
  const arcPath = $("#arcPath"), arcSun = $("#arcSun"), arcLen = arcPath.getTotalLength();
  const thread = $("#thread"), tA = $(".thread__a", thread), tB = $(".thread__b", thread);
  const datecard = $("#datecard");
  const progressBar = $(".progress");
  let snapped = false;

  const handlers = {
    "s-soir": (p) => {
      datecard.classList.toggle("flipped", p > .44);
      const k = norm(p, .55, .95);
      const pt = arcPath.getPointAtLength(arcLen * k);
      arcSun.setAttribute("cx", pt.x); arcSun.setAttribute("cy", pt.y);
    },
    "s-fil": (p) => {
      tA.style.strokeDashoffset = 1 - norm(p, .05, .36);
      tB.style.strokeDashoffset = 1 - norm(p, .36, .66);
      const s = p > .72;
      if (s !== snapped) {
        snapped = s; thread.classList.toggle("snap", s);
        if (s) { const r = thread.getBoundingClientRect(); burst(r.left + r.width * .475, r.top + r.height * .5, 26, 2); }
      }
    },
    "s-chemin": (p) => {
      const seg = .82 / (stars.length - 1);
      starEls.forEach((g, i) => g.classList.toggle("lit", p >= i * seg + .02));
      lineEls.forEach((ln, i) => (ln.style.strokeDashoffset = 1 - norm(p, i * seg + .02, (i + 1) * seg + .02)));
    },
    "s-grandir": (p) => {
      petals.forEach((pt) => {
        const start = (pt.layer ? .3 : .05) + (pt.i / pt.n) * .18;
        const k = norm(p, start, start + .42);
        const e = 1 - Math.pow(1 - k, 3);
        pt.g.setAttribute("transform", `rotate(${pt.rot + (1 - e) * 40}) scale(${e.toFixed(3)})`);
      });
      heart.setAttribute("r", (norm(p, .55, .95) * 30).toFixed(2));
      bloom.style.transform = `rotate(${(p * 24).toFixed(2)}deg)`;
    },
  };

  function update() {
    const vh = innerHeight;
    const docH = document.documentElement.scrollHeight - vh;
    progressBar.style.setProperty("--progress", docH > 0 ? (scrollY / docH).toFixed(4) : 0);
    for (const s of scrollies) {
      const r = s.sec.getBoundingClientRect();
      if (r.bottom < -vh || r.top > vh * 2) continue;
      const p = PREVIEW ? (params.has("p") ? +params.get("p") : 1) : clamp(-r.top / (r.height - vh));
      if (Math.abs(p - s.p) < .0005) continue;
      s.p = p;
      for (const n of s.steps) {
        const at = parseFloat(n.dataset.at || 0), out = n.dataset.out ? parseFloat(n.dataset.out) : 2;
        const show = p >= at && p < out;
        n.classList.toggle("on", show);
        if (n.classList.contains("scroll-hint")) n.classList.toggle("off", !show);
      }
      const h = handlers[s.sec.id];
      if (h) h(p);
    }
  }
  let ticking = false;
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { update(); ticking = false; }); } }, { passive: true });
  addEventListener("resize", update);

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
          burst(r.left + r.width / 2, r.top + r.height * .4, 140, 6);
          setTimeout(() => burst(r.left + r.width * .2, r.top + r.height * .3, 60, 4), 500);
          setTimeout(() => burst(r.left + r.width * .8, r.top + r.height * .3, 60, 4), 900);
        }, 900);
      }
    });
  }, { threshold: .25, rootMargin: "0px 0px -8% 0px" });
  $$(".reveal, .portrait").forEach((n) => revealIO.observe(n));

  /* ---------------------------------------------------------
     Bougie
     --------------------------------------------------------- */
  const candle = $("#candle"), zone = $("#candleZone");
  candle.addEventListener("click", () => {
    if (candle.classList.contains("lit")) return;
    candle.classList.add("lit"); zone.classList.add("lit");
    const r = $(".candle__flame", candle).getBoundingClientRect();
    setTimeout(() => burst(r.left + r.width / 2, r.top + r.height / 2, 40, 2.2), 300);
    setTimeout(() => { body.dataset.phase = "dawn"; }, 1400);
    setTimeout(() => { body.dataset.phase = "ember"; }, 2600);
  });

  /* ---------------------------------------------------------
     Lanternes de prière
     --------------------------------------------------------- */
  const released = new Set();
  $$(".lantern").forEach((l) => {
    l.addEventListener("click", () => {
      const w = l.dataset.wish;
      if (released.has(w)) return;
      released.add(w);
      l.classList.add("up");
      const r = l.getBoundingClientRect();
      burst(r.left + r.width / 2, r.top + 30, 22, 1.6);
      const li = $(`.prayers li[data-wish="${w}"]`);
      setTimeout(() => li.classList.add("on"), 500);
      if (released.size === 3) $("#lanternHint").style.opacity = 0;
    });
  });

  /* ---------------------------------------------------------
     Portrait : légère profondeur au toucher / à la souris
     --------------------------------------------------------- */
  const portrait = $("#portrait"), frameEl = $(".portrait__frame", portrait);
  if (!reduced) {
    const tilt = (x, y) => { frameEl.style.setProperty("--ry", `${(x * 7).toFixed(2)}deg`); frameEl.style.setProperty("--rx", `${(-y * 7).toFixed(2)}deg`); };
    portrait.addEventListener("pointermove", (e) => {
      const r = portrait.getBoundingClientRect();
      tilt((e.clientX - r.left) / r.width - .5, (e.clientY - r.top) / r.height - .5);
    });
    portrait.addEventListener("pointerleave", () => tilt(0, 0));
    addEventListener("scroll", () => {
      const r = portrait.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      const k = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
      portrait.style.setProperty("--py", `${(k * 60).toFixed(1)}px`);
    }, { passive: true });
  }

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
    setTimeout(() => envelope.classList.add("gone"), 2100);
    setTimeout(() => { letter.classList.add("reading"); sheet.scrollTop = 0; sheet.focus({ preventScroll: true }); }, 2400);
  });
  const closeLetter = () => {
    letter.classList.remove("show"); letter.setAttribute("aria-hidden", "true"); body.classList.remove("locked");
  };
  $("#closeLetter").addEventListener("click", closeLetter);
  addEventListener("keydown", (e) => { if (e.key === "Escape" && letter.classList.contains("show")) closeLetter(); });

  $("#replay").addEventListener("click", () => {
    scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  });

  /* ---------------------------------------------------------
     Mode aperçu (tests)
     --------------------------------------------------------- */
  if (PREVIEW) {
    document.documentElement.classList.add("preview");
    intro.remove(); body.classList.remove("locked"); sound.hidden = false;
    $$(".reveal, .portrait").forEach((n) => n.classList.add("in"));
    candle.click();
    $$(".lantern").forEach((l) => l.click());
    if (params.get("preview") === "letter") { $("#openLetter").click(); envelope.classList.add("open", "gone"); letter.classList.add("reading"); }
    if (params.get("preview") === "envelope") { $("#openLetter").click(); envelope.classList.add("open"); }
  }

  update();
})();
