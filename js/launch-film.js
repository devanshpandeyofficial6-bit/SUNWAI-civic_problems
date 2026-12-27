/* =========================================================================
   SUNWAI — 34-Second Director's Cut Continuous Short Film Engine
   Replaces slideshow crossfades with unbroken cinematic camera momentum:
     • Rack-focus pull + tilt pan (Street -> Desk)
     • Moving window-blind sunbeams + live pen handwriting stroke
     • Diagonal 3D paper-sweep wipe (Desk -> Municipal Counter)
     • Continuous 3D curved paper tracking + 14-sheet falling avalanche
     • Speed-ramped dolly pullback + desk impact recoil shake
     • Luminous phone awakening + orbiting 3D smartphone + live auto-scrolling feed
     • Camera zooms straight THROUGH the smartphone screen back onto the street
     • Live auto-typing 30s citizen filing flow + camera flash
     • Spiral golden particle convergence into official assets/logo.svg reveal
   ========================================================================= */
(function () {
  const DURATION = 34.0;

  const BEATS = [
    { start: 0.0,  end: 4.2,  en: "Every broken road starts as someone's daily risk.",                    hi: "हर टूटी सड़क किसी नागरिक की रोज़मर्रा की चुनौती है।" },
    { start: 4.2,  end: 7.4,  en: "Too often, citizens still write long letters just to be heard.",       hi: "सुने जाने के लिए नागरिक आज भी कागज़ पर पन्ने भरते हैं।" },
    { start: 7.4,  end: 10.2, en: "Handed across a counter with no way to know what happens next.",       hi: "काउंटर पर सौंपने के बाद अगली खबर तक नहीं मिलती।" },
    { start: 10.2, end: 15.8, en: "Complaints vanish into mountains of paperwork.",                       hi: "शिकायतें फाइलों के पहाड़ में खो जाती हैं।" },
    { start: 15.8, end: 19.2, en: "Until one screen brings everything into clear focus.",                 hi: "जब तक एक स्क्रीन सब कुछ साफ़ न कर दे।" },
    { start: 19.2, end: 24.4, en: "Chaos transforms into organized, trackable civic action.",             hi: "अव्यवस्थता अब स्पष्ट व ट्रैक करने योग्य कार्यवाही है।" },
    { start: 24.4, end: 29.6, en: "Filed from the street in 30 seconds. Tracked at every step.",          hi: "सड़क से 30 सेकंड में दर्ज। हर चरण लाइव ट्रैक।" },
    { start: 29.6, end: 34.0, en: "",                                                                     hi: "" },
  ];

  const SEG_BOUNDS = [
    { label: "Problem", start: 0, end: 4.2 },
    { label: "Write", start: 4.2, end: 7.4 },
    { label: "Hand-off", start: 7.4, end: 10.2 },
    { label: "Nightmare", start: 10.2, end: 15.8 },
    { label: "Awakening", start: 15.8, end: 19.2 },
    { label: "Sunwai UI", start: 19.2, end: 24.4 },
    { label: "30s & Logo", start: 24.4, end: 34.0 },
  ];

  const JOURNEY_STEPS = [
    { at: 24.8, en: "Open Sunwai (no login needed)",   hi: "सुनवाई खोलें (बिना लॉगिन)" },
    { at: 25.5, en: "Describe the pothole",            hi: "गड्ढे का विवरण लिखें" },
    { at: 26.2, en: "Select category (Pothole)",       hi: "श्रेणी चुनें (गड्ढा)" },
    { at: 26.9, en: "Attach photo & GPS pin",          hi: "फोटो व GPS स्थान जोड़ें" },
    { at: 27.6, en: "Submit → Ticket #SNW-4471",       hi: "दर्ज → टिकट #SNW-4471" },
    { at: 28.3, en: "Track progress live",             hi: "प्रगति लाइव ट्रैक करें" },
  ];

  const TYPED_DESC = "Large pothole near MG Road Gate 3";
  const TYPED_DESC_HI = "एमजी रोड गेट 3 के पास बड़ा गड्ढा";

  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const lerp = (a, b, p) => a + (b - a) * p;
  const easeOutCubic = p => 1 - Math.pow(1 - p, 3);
  const easeInCubic = p => p * p * p;
  const easeOutExpo = p => (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p));
  const easeInOutCubic = p => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  const easeInOutQuart = p => (p < 0.5 ? 8 * p * p * p * p : 1 - Math.pow(-2 * p + 2, 4) / 2);
  const easeOutBack = p => {
    const c1 = 1.6, c3 = c1 + 1;
    return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
  };

  function qBez(p0, p1, p2, t) {
    const u = 1 - t;
    return {
      x: u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
      y: u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1],
    };
  }
  function isHindi() {
    return typeof window.sunwaiGetLang === "function" && window.sunwaiGetLang() === "hi";
  }
  function fmtTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }

  function buildMarkup() {
    const segs = SEG_BOUNDS.map((s, i) =>
      `<div class="lf-seg" title="${s.label}"><i id="lf-seg-fill-${i}"></i></div>`
    ).join("");

    const avalancheHtml = Array.from({ length: 14 }, (_, i) =>
      `<div class="lf-avalanche-sheet" id="lf-av-${i}"><span></span><span></span><span></span></div>`
    ).join("");

    const stepsHtml = JOURNEY_STEPS.map((st, i) =>
      `<li id="lf-jstep-${i}"><span class="lf-step-dot">${i + 1}</span><span>${st.en}</span></li>`
    ).join("");

    const tickets = [
      { id: "#SNW-4471", cls: "",      badge: "In Progress", bcls: "",      title: "Pothole cluster, MG Road Gate 3", meta: "Pothole · Ward 12, Gomti Nagar" },
      { id: "#SNW-4468", cls: "amber", badge: "Routed",      bcls: "amber", title: "Streetlight outage, Lane 4",      meta: "Lighting · Ward 9, Charbagh" },
      { id: "#SNW-4459", cls: "teal",  badge: "Verified",    bcls: "teal",  title: "Overflowing bin, Sector 9 park",  meta: "Garbage · Ward 12, Gomti Nagar" },
      { id: "#SNW-4488", cls: "",      badge: "Assigned",    bcls: "",      title: "Broken footpath slab, Metro",     meta: "Infra · Ward 12, Gomti Nagar" },
      { id: "#SNW-4442", cls: "teal",  badge: "Verified",    bcls: "teal",  title: "Water leak near central market",  meta: "Water · Ward 7, Hazratganj" },
    ];
    const ticketsHtml = tickets.map(tk => `
      <div class="lf-ticket-row ${tk.cls}">
        <div class="lf-ticket-top"><span>${tk.id}</span><span class="lf-t-badge ${tk.bcls}">${tk.badge}</span></div>
        <div class="lf-ticket-title">${tk.title}</div>
        <div class="lf-ticket-meta">${tk.meta}</div>
      </div>`).join("");

    return `
      <div class="lf-stage" id="lf-stage">
        <div class="lf-bar-top" aria-hidden="true"></div>
        <div class="lf-bar-bot" aria-hidden="true"></div>

        <div class="lf-world" id="lf-world">
          <!-- Shot 1: Street & Pothole -->
          <div class="lf-layer" id="lf-s1">
            <img class="lf-photo" id="lf-img-1" src="assets/film/scene1-pothole.jpg" alt="Citizen noticing a pothole on an Indian avenue">
            <div class="lf-sun-sweep" id="lf-sun-1"></div>
          </div>

          <!-- Shot 2: Desk Writing with live shifting window-blind shadows & ink shimmer -->
          <div class="lf-layer" id="lf-s2a">
            <img class="lf-photo" id="lf-img-2a" src="assets/film/scene2-writing.jpg" alt="Hand writing a complaint letter on cotton paper">
            <div class="lf-blind-shadows" id="lf-blinds"></div>
            <div class="lf-sun-sweep" id="lf-sun-2"></div>
          </div>

          <!-- Shot 3: Municipal Counter Hand-Off -->
          <div class="lf-layer" id="lf-s2b">
            <img class="lf-photo" id="lf-img-2b" src="assets/film/scene3-handoff.jpg" alt="Citizen handing written complaint to a municipal officer">
            <div class="lf-sun-sweep" id="lf-sun-3"></div>
          </div>

          <!-- Shot 4: Overwhelmed Municipal Head buried in paperwork -->
          <div class="lf-layer" id="lf-s4">
            <img class="lf-photo" id="lf-img-4" src="assets/film/scene4-overload.jpg" alt="Municipal head buried beneath mountains of paper files">
            <div class="lf-sun-sweep" id="lf-sun-4" style="opacity:0.45;"></div>
          </div>

          <!-- Shot 5: Digital Awakening -->
          <div class="lf-layer" id="lf-s5">
            <img class="lf-photo" id="lf-img-5" src="assets/film/scene5-awakening.jpg" alt="Municipal head discovering the Sunwai platform on a smartphone">
            <div class="lf-sun-sweep" id="lf-sun-5"></div>
          </div>

          <!-- Shot 6: Street Citizen Filing Online in 30s -->
          <div class="lf-layer" id="lf-s6">
            <img class="lf-photo" id="lf-img-6" src="assets/film/scene6-citizen-phone.jpg" alt="Citizen filing online on Sunwai from the street">
            <div class="lf-sun-sweep" id="lf-sun-6"></div>
          </div>
        </div>

        <div class="lf-grade-overlay" aria-hidden="true"></div>
        <canvas class="lf-particles" id="lf-particles" aria-hidden="true"></canvas>

        <!-- Real-time 3D curved paper flight + 14-sheet falling avalanche -->
        <div class="lf-paper-layer" aria-hidden="true">
          ${avalancheHtml}
          <div class="lf-sheet" id="lf-fly-ghost2"><span></span><span></span><span></span></div>
          <div class="lf-sheet" id="lf-fly-ghost1"><span></span><span></span><span></span></div>
          <div class="lf-sheet" id="lf-fly-sheet"><span></span><span></span><span></span><span></span></div>
        </div>

        <!-- Diagonal paper-sweep transition wipe -->
        <div class="lf-wipe-sheet" id="lf-wipe" aria-hidden="true"></div>
        <div class="lf-flash-veil" id="lf-flash" aria-hidden="true"></div>

        <!-- Shot 5B: Orbiting 3D Smartphone + Live Scrolling Feed + 4 Real-UI Satellite Panels -->
        <div class="lf-product-layer" id="lf-product-layer" aria-hidden="true">
          <div class="lf-product-bg"></div>
          <div class="lf-product-rig" id="lf-product-rig">
            <div class="lf-ui-panel p-tl" id="lf-panel-1">
              <div class="lf-panel-kicker">Structured Filing</div>
              <div class="lf-panel-title">Every issue routed by category</div>
              <div class="lf-chip-row">
                <span class="lf-mini-chip active">Pothole</span>
                <span class="lf-mini-chip">Streetlight</span>
                <span class="lf-mini-chip">Water Leak</span>
                <span class="lf-mini-chip">Garbage</span>
                <span class="lf-mini-chip">Infra</span>
              </div>
            </div>
            <div class="lf-ui-panel p-tr" id="lf-panel-2">
              <div class="lf-panel-kicker">Evidence &amp; Location</div>
              <div class="lf-panel-title">Visual proof from the street</div>
              <div class="lf-mini-thumb">
                <img src="assets/film/scene1-pothole.jpg" alt="">
                <div><strong>Ward 12, Gomti Nagar</strong>Photo attached · Pin confirmed</div>
              </div>
            </div>
            <div class="lf-ui-panel p-bl" id="lf-panel-3">
              <div class="lf-panel-kicker">Ward Queue</div>
              <div class="lf-panel-title">Assigned to the right crew</div>
              <div style="font-size:0.69rem; color:#5D6973; line-height:1.45;">
                <strong style="color:#182128;">#SNW-4471</strong> · Pothole cluster, MG Road<br>
                <span style="color:#6A1F30; font-weight:700;">Grouped route · SLA tracked</span>
              </div>
            </div>
            <div class="lf-ui-panel p-br" id="lf-panel-4">
              <div class="lf-panel-kicker">Trust Loop</div>
              <div class="lf-panel-title">Verified by citizens before close</div>
              <div class="lf-mini-timeline"><span>Reported</span><span>Assigned</span><span>Fixing</span><span>Verified</span></div>
            </div>

            <div class="lf-phone" id="lf-phone">
              <div class="lf-phone-notch"></div>
              <div class="lf-phone-screen">
                <div class="lf-app-bar">
                  <span class="lf-app-brand"><img src="assets/logo.svg" alt="">Sunwai</span>
                  <span class="lf-app-live"><i></i>Live</span>
                </div>
                <div class="lf-feed-viewport">
                  <div class="lf-feed-track" id="lf-feed-track">${ticketsHtml}</div>
                </div>
                <div class="lf-phone-glare" id="lf-phone-glare"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- Shot 6: Live Auto-Typing 30s Citizen Journey Card -->
        <div class="lf-journey-layer" id="lf-journey-layer" aria-hidden="true">
          <div class="lf-journey-card" id="lf-journey-card">
            <div class="lf-journey-head">
              <div>
                <small>Sunwai Mobile</small>
                <h4>Report &amp; track in ~30 seconds</h4>
              </div>
              <div class="lf-timer-ring">
                <svg viewBox="0 0 48 48">
                  <circle cx="24" cy="24" r="20" fill="none" stroke="#DDD5C5" stroke-width="3.2"/>
                  <circle id="lf-timer-arc" cx="24" cy="24" r="20" fill="none" stroke="#215B57" stroke-width="3.2" stroke-linecap="round" stroke-dasharray="125.6" stroke-dashoffset="125.6"/>
                </svg>
                <span class="lf-timer-val" id="lf-timer-val">0s</span>
              </div>
            </div>
            <div class="lf-live-input"><span id="lf-typed"></span><span class="lf-cursor" id="lf-cursor"></span></div>
            <ul class="lf-steps-list">${stepsHtml}</ul>
          </div>
        </div>

        <!-- Shot 7: Official Sunwai Brand Reveal -->
        <div class="lf-finale-layer" id="lf-finale">
          <div class="lf-finale-ring" id="lf-fr-1"></div>
          <div class="lf-finale-ring" id="lf-fr-2"></div>
          <div class="lf-finale-ring" id="lf-fr-3"></div>
          <img class="lf-finale-logo" id="lf-finale-logo" src="assets/logo.svg" alt="Official Sunwai Logo">
          <h2 class="lf-finale-word" id="lf-finale-word">SUNWAI</h2>
          <div class="lf-finale-rule" id="lf-finale-rule"></div>
          <p class="lf-finale-tag" id="lf-finale-tag">Your Voice. Visible Action.</p>
          <p class="lf-finale-sub" id="lf-finale-sub">A better way to be heard.</p>
          <p class="lf-finale-line" id="lf-finale-line">Report in seconds. Track every step. Demand accountability.</p>
          <a href="#sunwai-platform-hero" class="lf-finale-cta" id="lf-finale-cta">Experience Sunwai</a>
        </div>

        <!-- Whisper-quiet single-line cinema subtitle -->
        <div class="lf-subtitle" id="lf-subtitle" aria-live="polite"></div>

        <!-- Minimalist Cinema Control Bar -->
        <div class="lf-controls">
          <button type="button" class="lf-btn" id="lf-play-btn" aria-pressed="true">Pause</button>
          <button type="button" class="lf-btn" id="lf-replay-btn">Replay</button>
          <div class="lf-timeline" id="lf-timeline" role="slider" aria-label="Launch film timeline" tabindex="0">${segs}</div>
          <span class="lf-timecode" id="lf-timecode">00:00 / 00:34</span>
          <a href="#sunwai-platform-hero" class="lf-btn" id="lf-skip-btn" style="text-decoration:none;">Skip</a>
        </div>
      </div>
    `;
  }

  function init() {
    const mount = document.getElementById("launch-film-mount");
    if (!mount) return;
    mount.innerHTML = buildMarkup();

    const $ = id => document.getElementById(id);
    const els = {
      stage: $("lf-stage"),
      world: $("lf-world"),
      s1: $("lf-s1"), img1: $("lf-img-1"), sun1: $("lf-sun-1"),
      s2a: $("lf-s2a"), img2a: $("lf-img-2a"), blinds: $("lf-blinds"), sun2: $("lf-sun-2"),
      s2b: $("lf-s2b"), img2b: $("lf-img-2b"), sun3: $("lf-sun-3"),
      s4: $("lf-s4"), img4: $("lf-img-4"), sun4: $("lf-sun-4"),
      s5: $("lf-s5"), img5: $("lf-img-5"), sun5: $("lf-sun-5"),
      s6: $("lf-s6"), img6: $("lf-img-6"), sun6: $("lf-sun-6"),
      canvas: $("lf-particles"),
      wipe: $("lf-wipe"),
      flash: $("lf-flash"),
      flySheet: $("lf-fly-sheet"),
      ghost1: $("lf-fly-ghost1"),
      ghost2: $("lf-fly-ghost2"),
      avalanche: Array.from({ length: 14 }, (_, i) => $(`lf-av-${i}`)),
      productLayer: $("lf-product-layer"),
      productRig: $("lf-product-rig"),
      phone: $("lf-phone"),
      phoneGlare: $("lf-phone-glare"),
      feedTrack: $("lf-feed-track"),
      panels: [$("lf-panel-1"), $("lf-panel-2"), $("lf-panel-3"), $("lf-panel-4")],
      journeyLayer: $("lf-journey-layer"),
      journeyCard: $("lf-journey-card"),
      timerArc: $("lf-timer-arc"),
      timerVal: $("lf-timer-val"),
      typed: $("lf-typed"),
      cursor: $("lf-cursor"),
      jsteps: JOURNEY_STEPS.map((_, i) => $(`lf-jstep-${i}`)),
      finale: $("lf-finale"),
      frings: [$("lf-fr-1"), $("lf-fr-2"), $("lf-fr-3")],
      fLogo: $("lf-finale-logo"),
      fWord: $("lf-finale-word"),
      fRule: $("lf-finale-rule"),
      fTag: $("lf-finale-tag"),
      fSub: $("lf-finale-sub"),
      fLine: $("lf-finale-line"),
      fCta: $("lf-finale-cta"),
      subtitle: $("lf-subtitle"),
      playBtn: $("lf-play-btn"),
      replayBtn: $("lf-replay-btn"),
      skipBtn: $("lf-skip-btn"),
      timeline: $("lf-timeline"),
      timecode: $("lf-timecode"),
      segFills: SEG_BOUNDS.map((_, i) => $(`lf-seg-fill-${i}`)),
    };

    // Deterministic avalanche parameters (14 fluttering falling sheets)
    const avSeeds = els.avalanche.map((_, i) => ({
      x: 0.08 + ((i * 0.137) % 0.84),
      delay: (i * 0.24),
      speed: 0.85 + (i % 4) * 0.22,
      sway: 35 + (i % 5) * 14,
      spin: (i % 2 === 0 ? 1 : -1) * (140 + (i % 3) * 70),
      scale: 0.58 + (i % 4) * 0.15,
    }));

    // Subtle pointer parallax for tactile depth
    let mx = 0, my = 0, smx = 0, smy = 0;
    els.stage.addEventListener("pointermove", (e) => {
      const r = els.stage.getBoundingClientRect();
      mx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      my = ((e.clientY - r.top) / r.height - 0.5) * 2;
    }, { passive: true });
    els.stage.addEventListener("pointerleave", () => { mx = 0; my = 0; });

    // Live Canvas Particle System (sun dust + street leaves + spiral logo convergence)
    const ctx = els.canvas.getContext("2d");
    const isMobile = window.innerWidth < 720;
    const pCount = isMobile ? 48 : 110;
    const particles = Array.from({ length: pCount }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      angle: Math.random() * Math.PI * 2,
      dist: 0.12 + Math.random() * 0.48,
      r: 0.9 + Math.random() * 2.1,
      sp: 0.4 + Math.random() * 1.1,
      ph: i * 0.37,
      kind: i < 12 ? "leaf" : "dust",
    }));

    function resizeCanvas() {
      const r = els.stage.getBoundingClientRect();
      els.canvas.width = Math.max(1, Math.floor(r.width));
      els.canvas.height = Math.max(1, Math.floor(r.height));
    }
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas, { passive: true });

    function drawFx(t) {
      if (!ctx) return;
      const w = els.canvas.width, h = els.canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Spiral convergence into official logo during finale (29.2 -> 31.8s)
      const finP = easeInOutQuart(seg(t, 29.2, 31.5));
      const streetLeaf = (t < 4.4 || (t > 24.4 && t < 29.8)) ? 1 : 0;

      for (const p of particles) {
        if (p.kind === "leaf" && streetLeaf && finP === 0) {
          const lx = ((p.x + t * 0.048 * p.sp) % 1.12 - 0.06) * w;
          const ly = ((p.y + Math.sin(t * 1.4 + p.ph) * 0.06 + t * 0.02) % 1.1 - 0.05) * h;
          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate(t * 1.8 * p.sp + p.ph);
          ctx.fillStyle = "rgba(176, 141, 80, 0.46)";
          ctx.beginPath();
          ctx.ellipse(0, 0, 5.2, 2.1, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          continue;
        }
        let px, py, alpha;
        if (finP > 0.01) {
          // Swirl straight toward logo center (0.5, 0.36)
          const spiralA = p.angle + finP * 4.2;
          const d = p.dist * lerp(1, 0.06, finP);
          px = w * 0.5 + Math.cos(spiralA) * w * d;
          py = h * 0.35 + Math.sin(spiralA) * h * d;
          alpha = (1 - seg(t, 31.2, 32.5)) * 0.72 + 0.16;
        } else {
          px = (((p.x + t * 0.01 * p.sp + Math.sin(t * 0.7 + p.ph) * 0.018) % 1) + 1) % 1 * w;
          py = (((p.y - t * 0.012 * p.sp) % 1) + 1) % 1 * h;
          alpha = (0.2 + 0.25 * Math.sin(t * 2.1 + p.ph));
        }
        ctx.fillStyle = `rgba(218, 189, 128, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let time = prefersReduced ? 32.6 : 0;
    let playing = !prefersReduced;
    let lastTs = null;
    let activeBeat = -1;

    function updateLang() {
      const hi = isHindi();
      els.playBtn.textContent = playing ? (hi ? "रोकें" : "Pause") : (hi ? "चलाएँ" : "Play");
      els.replayBtn.textContent = hi ? "दोबारा" : "Replay";
      els.skipBtn.textContent = hi ? "छोड़ें" : "Skip";
      els.fTag.textContent = hi ? "आपकी आवाज़। दृश्यमान कार्यवाही।" : "Your Voice. Visible Action.";
      els.fSub.textContent = hi ? "सुने जाने का एक बेहतर तरीका।" : "A better way to be heard.";
      els.fLine.textContent = hi ? "सेकंडों में रिपोर्ट करें। हर चरण ट्रैक करें। जवाबदेही माँगें।" : "Report in seconds. Track every step. Demand accountability.";
      els.fCta.textContent = hi ? "सुनवाई का अनुभव करें" : "Experience Sunwai";
      JOURNEY_STEPS.forEach((st, i) => {
        const sp = els.jsteps[i]?.querySelector("span:last-child");
        if (sp) sp.textContent = hi ? st.hi : st.en;
      });
      activeBeat = -1;
      updateSubtitles(time);
    }

    function updateSubtitles(t) {
      let bIdx = BEATS.findIndex(b => t >= b.start && t < b.end);
      if (bIdx === -1) bIdx = BEATS.length - 1;
      if (bIdx !== activeBeat) {
        activeBeat = bIdx;
        const hide = bIdx === 7;
        els.subtitle.classList.toggle("is-hidden", hide);
        els.subtitle.classList.toggle("is-top", bIdx === 5);
        if (!hide) els.subtitle.textContent = isHindi() ? BEATS[bIdx].hi : BEATS[bIdx].en;
      }
      SEG_BOUNDS.forEach((s, i) => {
        els.segFills[i].style.width = `${(clamp((t - s.start) / (s.end - s.start)) * 100).toFixed(1)}%`;
      });
      els.timecode.textContent = `${fmtTime(t)} / ${fmtTime(DURATION)}`;
    }

    function setShot(layer, opacity, scale, tx, ty, blurPx, brightness) {
      layer.style.opacity = opacity.toFixed(3);
      if (opacity > 0.004) {
        layer.style.transform = `translate3d(${tx.toFixed(2)}%, ${ty.toFixed(2)}%, 0) scale(${scale.toFixed(3)})`;
        layer.style.filter = blurPx > 0.2 || Math.abs(brightness - 1) > 0.02
          ? `blur(${blurPx.toFixed(1)}px) brightness(${brightness.toFixed(2)})`
          : "none";
      }
    }

    function render(t) {
      const w = els.stage.clientWidth || 1200;
      const h = els.stage.clientHeight || 600;

      // Smooth pointer parallax on the entire virtual camera rig
      smx += (mx - smx) * 0.08;
      smy += (my - smy) * 0.08;
      const bangShake = t > 13.7 && t < 14.35 ? Math.sin(t * 78) * 6 * (1 - seg(t, 13.7, 14.35)) : 0;
      els.world.style.transform = `translate3d(${(smx * -10).toFixed(1)}px, ${(smy * -7 + bangShake).toFixed(1)}px, 0)`;

      // Shot 1 (0 -> 4.6s): Continuous tracking push toward pothole + golden sun sweep
      const s1Out = seg(t, 3.85, 4.55);
      const s1p = easeInOutCubic(seg(t, 0, 4.55));
      setShot(els.s1, 1 - s1Out, lerp(1.0, 1.24, s1p), lerp(-2.2, 2.4, s1p), lerp(0, -3.2, s1p), s1Out * 14, 1);
      els.sun1.style.transform = `translate3d(${lerp(-28, 34, s1p).toFixed(1)}%, 0, 0)`;

      // Shot 2 (3.9 -> 7.6s): Rack-focus arrival into writing desk + drifting window blinds
      const s2In = seg(t, 3.85, 4.55);
      const s2Out = seg(t, 7.1, 7.6);
      const s2p = easeInOutCubic(seg(t, 3.85, 7.6));
      setShot(els.s2a, t >= 3.8 && t <= 7.7 ? s2In * (1 - s2Out) : 0, lerp(1.18, 1.06, s2p), lerp(2.5, -2.5, s2p), lerp(-1, 1.5, s2p), (1 - s2In) * 14, 1);
      els.blinds.style.transform = `translate3d(${(Math.sin(t * 0.65) * 14).toFixed(1)}px, 0, 0)`;
      els.sun2.style.transform = `translate3d(${lerp(-22, 28, s2p).toFixed(1)}%, 0, 0)`;

      // Diagonal real-paper wipe transition (Shot 2 -> Shot 3 at 6.9 -> 7.8s)
      const wp = seg(t, 6.85, 7.8);
      if (wp > 0 && wp < 1) {
        const wx = lerp(-125, 115, easeInOutQuart(wp));
        els.wipe.style.opacity = "0.96";
        els.wipe.style.transform = `translate3d(${wx.toFixed(1)}%, 0, 0) skewX(-14deg)`;
      } else {
        els.wipe.style.opacity = "0";
      }

      // Shot 3 (7.2 -> 11.2s): Municipal counter hand-off with steady push-in
      const s3In = seg(t, 7.2, 7.6);
      const s3Out = seg(t, 10.35, 11.15);
      const s3p = easeInOutCubic(seg(t, 7.2, 11.2));
      setShot(els.s2b, t >= 7.1 && t <= 11.3 ? s3In * (1 - s3Out) : 0, lerp(1.02, 1.18, s3p), lerp(-1.5, 2.2, s3p), 0, s3Out * 12, 1);
      els.sun3.style.transform = `translate3d(${lerp(-18, 24, s3p).toFixed(1)}%, 0, 0)`;

      // Curved 3D fluttering paper launch (9.5 -> 13.0s)
      const flyOp = t >= 9.4 && t <= 13.2 ? seg(t, 9.4, 9.75) * (1 - seg(t, 12.6, 13.15)) : 0;
      const placeFly = (el, pp, op) => {
        const pt = qBez([w * 0.45, h * 0.48], [w * 0.5, -h * 0.16], [w * 0.78, h * 0.44], pp);
        const rx = Math.sin(pp * Math.PI * 3.8) * 56;
        const ry = Math.cos(pp * Math.PI * 3.2) * 68;
        const rz = lerp(-20, 26, pp);
        const sc = lerp(1.02, 0.42, pp);
        el.style.opacity = op.toFixed(3);
        el.style.transform = `translate3d(${(pt.x - 68).toFixed(1)}px, ${(pt.y - 88).toFixed(1)}px, 0) scale(${sc.toFixed(3)}) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg) rotateZ(${rz.toFixed(1)}deg)`;
      };
      if (flyOp > 0.005) {
        const fp = easeInOutQuart(seg(t, 9.5, 12.8));
        placeFly(els.flySheet, fp, flyOp);
        placeFly(els.ghost1, clamp(fp - 0.05), flyOp * 0.34);
        placeFly(els.ghost2, clamp(fp - 0.10), flyOp * 0.18);
      } else {
        els.flySheet.style.opacity = "0";
        els.ghost1.style.opacity = "0";
        els.ghost2.style.opacity = "0";
      }

      // Shot 4 (10.3 -> 16.4s): Speed-ramped dolly pullback + 14-sheet falling paper avalanche
      const s4In = seg(t, 10.35, 11.15);
      const s4Out = seg(t, 15.65, 16.4);
      const s4Pull = easeOutExpo(seg(t, 10.5, 15.2));
      setShot(els.s4, t >= 10.3 && t <= 16.5 ? s4In * (1 - s4Out) : 0, lerp(1.42, 1.02, s4Pull), 0, lerp(-2, 0, s4Pull), s4Out * 10, lerp(0.96, 0.84, s4Out));

      // 14-sheet avalanche falling relentlessly during nightmare (10.6 -> 16.2s)
      const avVis = t >= 10.5 && t <= 16.4 ? seg(t, 10.5, 11.2) * (1 - seg(t, 15.6, 16.3)) : 0;
      els.avalanche.forEach((sh, i) => {
        if (avVis < 0.01) { sh.style.opacity = "0"; return; }
        const sd = avSeeds[i];
        const fall = (((t - 10.5 - sd.delay) * 0.32 * sd.speed) % 1 + 1) % 1;
        const px = sd.x * w + Math.sin(t * 2.2 + i) * sd.sway;
        const py = lerp(-120, h + 110, fall);
        sh.style.opacity = (avVis * Math.sin(fall * Math.PI) * 0.88).toFixed(3);
        sh.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) scale(${sd.scale}) rotate(${(fall * sd.spin + i * 18).toFixed(1)}deg) rotateY(${(Math.sin(t * 3 + i) * 58).toFixed(1)}deg)`;
      });

      // Shot 5 (15.6 -> 25.0s): Luminous awakening -> background softens behind 3D phone
      const s5In = seg(t, 15.65, 16.45);
      const s5Out = seg(t, 24.0, 24.8);
      const s5p = easeInOutCubic(seg(t, 15.65, 19.6));
      const blurPhone = t >= 18.8 ? lerp(0, 7, easeOutCubic(seg(t, 18.8, 19.8))) : 0;
      setShot(els.s5, t >= 15.6 && t <= 25.0 ? s5In * (1 - s5Out) : 0, lerp(1.16, 1.04, s5p), 0, lerp(1.5, -1, s5p), blurPhone, t >= 19 ? 0.65 : lerp(0.9, 1.06, s5p));
      els.sun5.style.transform = `translate3d(${lerp(-30, 35, seg(t, 15.8, 19.2)).toFixed(1)}%, 0, 0)`;

      // Shot 5B (18.9 -> 25.0s): Orbiting 3D Smartphone + Auto-Scrolling Real Ledger + Screen Dive!
      const pVis = t >= 18.8 && t <= 25.1;
      const pIn = seg(t, 18.9, 19.7);
      const dive = easeInCubic(seg(t, 23.6, 24.9)); // hyperspace plunge through the phone screen!
      els.productLayer.style.opacity = pVis ? (pIn * (1 - seg(t, 24.45, 25.05))).toFixed(3) : "0";
      if (pVis) {
        els.productRig.style.transform = `scale(${lerp(1, 3.3, dive).toFixed(3)}) translateZ(0)`;
        const orbY = lerp(-28, 6, easeOutCubic(seg(t, 19.0, 21.8))) + Math.sin(t * 1.1) * 5 * (1 - dive);
        const orbX = lerp(16, 0, easeOutCubic(seg(t, 19.0, 21.2)));
        els.phone.style.transform = `translateY(${lerp(60, 0, easeOutBack(seg(t, 18.9, 20.1))).toFixed(1)}px) rotateY(${orbY.toFixed(1)}deg) rotateX(${orbX.toFixed(1)}deg)`;
        els.phoneGlare.style.transform = `translateX(${lerp(-90, 120, seg(t, 19.4, 23.4)).toFixed(1)}%)`;

        // Live scrolling real ticket feed inside phone
        els.feedTrack.style.transform = `translate3d(0, ${lerp(0, -148, easeInOutCubic(seg(t, 20.0, 23.6))).toFixed(1)}px, 0)`;

        // 4 floating real-UI satellite panels sweep smoothly in
        const offsets = [[-36, 16], [36, 16], [-36, -16], [36, -16]];
        els.panels.forEach((pn, i) => {
          const pp = easeOutBack(seg(t, 19.5 + i * 0.42, 20.25 + i * 0.42));
          const po = seg(t, 19.5 + i * 0.42, 19.95 + i * 0.42) * (1 - seg(t, 23.4, 24.0));
          pn.style.opacity = po.toFixed(3);
          pn.style.transform = `translate3d(${lerp(offsets[i][0], 0, clamp(pp)).toFixed(1)}px, ${lerp(offsets[i][1], 0, clamp(pp)).toFixed(1)}px, 0) scale(${lerp(0.84, 1, clamp(pp, 0, 1.05)).toFixed(3)})`;
        });
      }

      // Luminous portal flash at screen dive (24.0 -> 25.0s) + shutter flash (26.9s)
      const portalFlash = t >= 23.9 && t <= 25.1 ? Math.sin(seg(t, 23.9, 25.1) * Math.PI) * 0.72 : 0;
      const shutterFlash = t >= 26.8 && t <= 27.3 ? Math.sin(seg(t, 26.8, 27.3) * Math.PI) * 0.52 : 0;
      els.flash.style.opacity = Math.max(portalFlash, shutterFlash).toFixed(3);

      // Shot 6 (24.1 -> 30.1s): Emerge onto sunlit street + live auto-typing 30s citizen workflow
      const s6In = seg(t, 24.2, 25.0);
      const s6Out = seg(t, 29.35, 30.1);
      const s6p = easeInOutCubic(seg(t, 24.2, 30.0));
      setShot(els.s6, t >= 24.1 && t <= 30.2 ? s6In * (1 - s6Out) : 0, lerp(1.18, 1.02, s6p), lerp(2, -1.6, s6p), 0, s6Out * 12, 1);
      els.sun6.style.transform = `translate3d(${lerp(-24, 30, s6p).toFixed(1)}%, 0, 0)`;

      const jVis = t >= 24.5 && t <= 29.7;
      els.journeyLayer.style.opacity = jVis ? (seg(t, 24.6, 25.15) * (1 - seg(t, 29.1, 29.65))).toFixed(3) : "0";
      if (jVis) {
        els.journeyCard.style.transform = `translate3d(${lerp(40, 0, easeOutCubic(seg(t, 24.5, 25.25))).toFixed(1)}px, 0, 0)`;
        const fullTxt = isHindi() ? TYPED_DESC_HI : TYPED_DESC;
        const typeP = clamp((t - 25.1) / 1.8);
        els.typed.textContent = fullTxt.slice(0, Math.floor(fullTxt.length * typeP));
        els.cursor.style.display = typeP < 1 ? "inline-block" : "none";
        const tp = clamp((t - 24.7) / 4.2);
        els.timerVal.textContent = `${Math.round(tp * 30)}s`;
        els.timerArc.setAttribute("stroke-dashoffset", (125.6 * (1 - tp)).toFixed(1));
        els.jsteps.forEach((li, i) => {
          const stAt = JOURNEY_STEPS[i].at;
          const nextAt = JOURNEY_STEPS[i + 1]?.at ?? 99;
          li.classList.toggle("done", t >= stAt + 0.52);
          li.classList.toggle("current", t >= stAt && t < nextAt);
        });
      }

      // Shot 7 (29.4 -> 34.0s): Spiral convergence into Official Sunwai Brand Reveal
      const fOp = t >= 29.3 ? seg(t, 29.45, 30.2) : 0;
      els.finale.style.opacity = fOp.toFixed(3);
      els.finale.classList.toggle("active", fOp > 0.5);
      if (fOp > 0.01) {
        const lP = easeOutBack(seg(t, 29.8, 30.85));
        els.fLogo.style.opacity = seg(t, 29.8, 30.2).toFixed(3);
        els.fLogo.style.transform = `scale(${lerp(0.6, 1, clamp(lP, 0, 1.08)).toFixed(3)})`;
        const wP = easeOutCubic(seg(t, 30.35, 31.15));
        els.fWord.style.opacity = wP.toFixed(3);
        els.fWord.style.transform = `translateY(${lerp(16, 0, wP).toFixed(1)}px)`;
        els.fRule.style.transform = `scaleX(${easeOutCubic(seg(t, 30.65, 31.45)).toFixed(3)})`;
        els.fTag.style.opacity = easeOutCubic(seg(t, 30.85, 31.6)).toFixed(3);
        els.fSub.style.opacity = easeOutCubic(seg(t, 31.15, 31.9)).toFixed(3);
        els.fLine.style.opacity = easeOutCubic(seg(t, 31.45, 32.2)).toFixed(3);
        els.fCta.style.opacity = easeOutCubic(seg(t, 31.75, 32.5)).toFixed(3);
        els.frings.forEach((r, i) => {
          const rp = ((t - 29.9 + i * 0.85) % 3.2) / 3.2;
          if (t < 29.9 || rp < 0) { r.style.opacity = "0"; return; }
          r.style.opacity = ((1 - rp) * 0.52).toFixed(3);
          r.style.transform = `scale(${lerp(0.6, 2.35, rp).toFixed(3)})`;
        });
      }

      drawFx(t);
      updateSubtitles(t);
    }

    function loop(ts) {
      if (lastTs == null) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      if (playing && !document.hidden) {
        time += dt;
        if (time >= DURATION) {
          time = DURATION;
          playing = false;
          updateLang();
        }
        render(time);
      }
      requestAnimationFrame(loop);
    }

    els.playBtn.addEventListener("click", () => {
      if (time >= DURATION - 0.1) time = 0;
      playing = !playing;
      lastTs = null;
      updateLang();
    });
    els.replayBtn.addEventListener("click", () => {
      time = 0;
      playing = true;
      lastTs = null;
      activeBeat = -1;
      updateLang();
      render(0);
    });
    els.timeline.addEventListener("click", (e) => {
      const r = els.timeline.getBoundingClientRect();
      time = clamp((e.clientX - r.left) / r.width) * DURATION;
      activeBeat = -1;
      render(time);
    });

    document.addEventListener("sunwai:langchange", updateLang);

    updateLang();
    render(time);
    requestAnimationFrame(loop);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
