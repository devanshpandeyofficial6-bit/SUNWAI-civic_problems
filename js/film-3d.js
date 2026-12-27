/* =========================================================================
   SUNWAI — Real-Time 3D Animated Short Story (Three.js r128, 100% Procedural)
   Art Direction: Hand-inked sepia-charcoal linework, flat watercolor cel
   shading, cold-press paper grain texture, muted sage sky & olive meadow.
     • Set A: Sunlit storybook street, grass tufts, inked heritage facades,
              pothole, articulated Citizen in cream shirt & brown cap
     • Set B: Warm plaster municipal office, Officer/Postman in slate-blue
              uniform & mail satchel, flying curling envelope, walnut desk,
              Municipal Head buried in vintage cream parchment stacks
     • Set C: Calm sunlit awakening, true-to-scale desk phone & 4 inked
              storybook UI panels emerging out of the screen
     • Return: Citizen filing online in 30s with both hands, live tracking
     • Finale: Calm paused sunlit frame behind a soft parchment veil with
               the official unaltered assets/logo.svg
   ========================================================================= */
(function () {
  const DURATION = 32.0;

  const BEATS = [
    { start: 0.0,  end: 4.6,  en: "Your morning walk stops at a pothole everyone keeps avoiding.",       hi: "आपकी सुबह की सैर एक ऐसे गड्ढे पर रुकती है जिसे सब अनदेखा करते हैं।" },
    { start: 4.6,  end: 8.2,  en: "You write a long letter by hand, hoping someone reads it.",            hi: "आप हाथ से लंबी अर्जी लिखते हैं, इस उम्मीद में कि कोई पढ़ ले।" },
    { start: 8.2,  end: 12.2, en: "Across the counter, your complaint disappears into thin air.",         hi: "काउंटर के उस पार आपकी शिकायत हवा में गायब हो जाती है।" },
    { start: 12.2, end: 17.0, en: "Buried beneath mountains of paper, even leadership hits a wall.",      hi: "कागज़ों के पहाड़ के नीचे हर व्यवस्था थक जाती है।" },
    { start: 17.0, end: 20.6, en: "Then one clear screen brings every report into neat order.",           hi: "तभी एक स्क्रीन हर शिकायत को साफ़ और व्यवस्थित कर देती है।" },
    { start: 20.6, end: 25.0, en: "Real Sunwai categories, photos, ward routing, and citizen proof.",     hi: "असली सुनवाई श्रेणियाँ, फोटो, वार्ड आवंटन और नागरिक पुष्टि।" },
    { start: 25.0, end: 28.4, en: "Your view now: 30 seconds online. Live tracking until verified.",      hi: "अब आपका अनुभव: 30 सेकंड ऑनलाइन। पुष्टि तक लाइव ट्रैकिंग।" },
    { start: 28.4, end: 32.0, en: "",                                                                     hi: "" },
  ];

  const SEG_BOUNDS = [
    { label: "Street", start: 0, end: 4.6 },
    { label: "Write", start: 4.6, end: 8.2 },
    { label: "Flight", start: 8.2, end: 12.2 },
    { label: "Overload", start: 12.2, end: 17.0 },
    { label: "Awakening", start: 17.0, end: 20.6 },
    { label: "Sunwai", start: 20.6, end: 25.0 },
    { label: "30s & Logo", start: 25.0, end: 32.0 },
  ];

  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const lerp = (a, b, p) => a + (b - a) * p;
  const smooth = p => p * p * (3 - 2 * p);
  const easeOutCubic = p => 1 - Math.pow(1 - p, 3);
  const easeInOutCubic = p => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  const easeOutBack = p => {
    const c1 = 1.65, c3 = c1 + 1;
    return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
  };
  const isHindi = () => typeof window.sunwaiGetLang === "function" && window.sunwaiGetLang() === "hi";
  const fmtTime = s => `00:${String(Math.max(0, Math.floor(s))).padStart(2, "0")}`;

  // Muted Hand-Inked Watercolor Storybook Palette (matched to reference art)
  const PAL = {
    ink: 0x26221e,
    sky: 0xaabdb0,
    skyLight: 0xbacbc0,
    grass: 0x899866,
    grassDark: 0x6c7c4e,
    grassLight: 0x99a774,
    sidewalk: 0xb6ac94,
    asphalt: 0x5f5d54,
    plaster: 0xc9bfa8,
    plasterWarm: 0xbcb097,
    officeWall: 0xbfc2b0,
    officeFloor: 0x737762,
    wood: 0x73553b,
    woodDark: 0x543c28,
    leather: 0x6d4b32,
    leatherDark: 0x4d3321,
    capBrown: 0x7e5f40,
    shirtCream: 0xd8cebb,
    pantsOlive: 0x6d6947,
    postBlue: 0x516a79,
    postBlueDark: 0x3e525f,
    bossCoat: 0x584f49,
    paper: 0xeae0c9,
    paperWarm: 0xdccdb0,
    paperEdge: 0xc2b08d,
    skin: 0xd4a27f,
    skinWarm: 0xc6906c,
    hair: 0x23201c,
    grayHair: 0x625f58,
    burgundy: 0x7f3a40,
    champagne: 0xc1a066,
    teal: 0x497168,
    tealHi: 0x5c8c81,
  };

  function buildOverlayMarkup() {
    const segs = SEG_BOUNDS.map((s, i) =>
      `<div class="lf-seg" title="${s.label}"><i id="lf3-seg-${i}"></i></div>`
    ).join("");
    return `
      <div class="lf-stage lf3-stage lf3-storybook" id="lf3-stage">
        <canvas id="lf3-canvas" class="lf3-canvas" aria-label="Animated Sunwai short story"></canvas>
        <!-- Cold-press watercolor paper grain & gentle ink-wash edge overlay -->
        <div class="lf3-paper-grain" aria-hidden="true"></div>
        <div class="lf3-vignette" aria-hidden="true"></div>
        <div class="lf-bar-top lf3-ink-bar" aria-hidden="true"></div>
        <div class="lf-bar-bot lf3-ink-bar" aria-hidden="true"></div>

        <!-- Restrained storybook stamp -->
        <div class="lf3-live-badge" id="lf3-live-badge"><i></i>SUNWAI · SHORT STORY</div>

        <!-- Old-system contrast note (Beats 2 to 4) -->
        <div class="lf3-contrast-pill" id="lf3-contrast-pill" aria-hidden="true">OLD SYSTEM · ~15 MINS HANDWRITTEN</div>

        <!-- Scene 6 compact floating 30s pill -->
        <div class="lf3-timer-pill" id="lf3-timer-pill" aria-hidden="true">
          <div class="lf3-tp-ring"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" fill="none" stroke="rgba(38,34,30,0.18)" stroke-width="3"/><circle id="lf3-tp-arc" cx="20" cy="20" r="16" fill="none" stroke="#4B746C" stroke-width="3" stroke-linecap="round" stroke-dasharray="100.5" stroke-dashoffset="100.5"/></svg><span id="lf3-tp-val">0s</span></div>
          <div><strong id="lf3-tp-title">#SNW-4471 Filed · Verified</strong><span id="lf3-tp-sub">Photo · Location · Tracked live</span></div>
        </div>

        <!-- Calm Sunlit Parchment Finale Overlay -->
        <div class="lf-finale-layer lf3-finale" id="lf3-finale">
          <img class="lf-finale-logo" id="lf3-f-logo" src="assets/logo.svg" alt="Official Sunwai Logo">
          <h2 class="lf-finale-word" id="lf3-f-word">SUNWAI</h2>
          <div class="lf-finale-rule" id="lf3-f-rule"></div>
          <p class="lf-finale-tag" id="lf3-f-tag">Your Voice. Visible Action.</p>
          <p class="lf-finale-sub" id="lf3-f-sub">A better way to be heard.</p>
          <p class="lf-finale-line" id="lf3-f-line">Report in seconds. Track every step. Demand accountability.</p>
          <a href="#sunwai-platform-hero" class="lf-finale-cta" id="lf3-f-cta">Experience Sunwai</a>
        </div>

        <!-- Whisper Storybook Subtitle -->
        <div class="lf-subtitle" id="lf3-sub" aria-live="polite"></div>

        <!-- Minimalist Storybook Control Bar -->
        <div class="lf-controls">
          <button type="button" class="lf-btn" id="lf3-play" aria-pressed="true">Pause</button>
          <button type="button" class="lf-btn" id="lf3-replay">Replay</button>
          <div class="lf-timeline" id="lf3-timeline" role="slider" aria-label="Story timeline" tabindex="0">${segs}</div>
          <span class="lf-timecode" id="lf3-tc">00:00 / 00:32</span>
          <a href="#sunwai-platform-hero" class="lf-btn" id="lf3-skip" style="text-decoration:none;">Skip</a>
        </div>
      </div>
    `;
  }

  // Create stepped 3-band watercolor gradient map for MeshToonMaterial
  function makeToonGradient(THREE) {
    // Soft painterly shadow -> warm midtone -> sunlit highlight (4-pixel DataTexture)
    const data = new Uint8Array([
      118, 118, 118, 255,
      174, 174, 174, 255,
      228, 228, 228, 255,
      252, 252, 252, 255,
    ]);
    const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  }

  // Smooth organic cold-press watercolor wash (soft broad pigment + fine paper fibers, no polka dots!)
  function makeWatercolorTex(THREE, baseHex, speckDark, speckLight, size = 256, repeatX = 1, repeatY = 1) {
    const c = document.createElement("canvas");
    c.width = size; c.height = size;
    const ctx = c.getContext("2d");
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);
    // Broad subtle washes
    for (let i = 0; i < 6; i++) {
      const bx = Math.random() * size, by = Math.random() * size, br = 90 + Math.random() * 80;
      const g = ctx.createRadialGradient(bx, by, 10, bx, by, br);
      const col = i % 2 === 0 ? speckDark : speckLight;
      g.addColorStop(0, col);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    }
    // Fine subtle cold-press speckles & tiny paper fibers
    for (let i = 0; i < 750; i++) {
      const px = Math.random() * size, py = Math.random() * size;
      ctx.fillStyle = i % 3 === 0 ? speckDark : speckLight;
      ctx.fillRect(px, py, 1 + Math.random() * 1.5, 1 + Math.random() * 1.2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    return tex;
  }

  // Build crisp vintage hand-inked character (Citizen / Postman Officer / Municipal Head)
  function makeCharacter(THREE, toonMat, inkMat, {
    coatColor, pantsColor, accentColor, hairColor, shoeColor,
    hasBag, bagColor, hasEnvelopes, hasCap, capColor, hasGlasses, hasTie,
    hasRolledSleeves, isShortCap,
  }) {
    const root = new THREE.Group();
    const matCoat = toonMat(coatColor);
    const matPants = toonMat(pantsColor || PAL.pantsOlive);
    const matShoe = toonMat(shoeColor || 0x4b3b2c);
    const matSkin = toonMat(hasGlasses ? PAL.skinWarm : PAL.skin);
    const matHair = toonMat(hairColor);
    const matAccent = toonMat(accentColor);
    const matWhite = toonMat(PAL.shirtCream);
    const matBag = toonMat(bagColor || PAL.leather);

    const outlineMesh = (geom, mat, sx = 1.06, sy = 1.045, sz = 1.06, cast = true) => {
      const m = new THREE.Mesh(geom, mat);
      m.castShadow = cast;
      m.receiveShadow = true;
      const ol = new THREE.Mesh(geom, inkMat);
      ol.scale.set(sx, sy, sz);
      m.add(ol);
      return m;
    };

    // Legs pivoted at hip y = 0.88
    const makeLeg = x => {
      const hip = new THREE.Group();
      hip.position.set(x, 0.88, 0);
      const thigh = outlineMesh(new THREE.CylinderGeometry(0.11, 0.092, 0.44, 12), matPants, 1.1, 1.03, 1.1);
      thigh.position.y = -0.22;
      hip.add(thigh);
      const knee = new THREE.Group();
      knee.position.y = -0.44;
      const shin = outlineMesh(new THREE.CylinderGeometry(0.09, 0.075, 0.38, 12), matPants, 1.11, 1.03, 1.11);
      shin.position.y = -0.19;
      knee.add(shin);
      const shoe = outlineMesh(new THREE.BoxGeometry(0.16, 0.1, 0.28), matShoe, 1.12, 1.16, 1.08);
      shoe.position.set(0, -0.39, 0.05);
      knee.add(shoe);
      hip.add(knee);
      return { hip, knee };
    };
    const legL = makeLeg(-0.14);
    const legR = makeLeg(0.14);
    root.add(legL.hip, legR.hip);

    // Torso group (bob/lean pivot)
    const torsoGrp = new THREE.Group();
    torsoGrp.position.y = 0.88;
    const pelvis = outlineMesh(new THREE.BoxGeometry(0.45, 0.2, 0.26), matPants, 1.06, 1.08, 1.08);
    pelvis.position.y = 0.06;
    torsoGrp.add(pelvis);

    const chest = outlineMesh(new THREE.BoxGeometry(0.53, 0.67, 0.29), matCoat, 1.055, 1.045, 1.07);
    chest.position.y = 0.48;
    torsoGrp.add(chest);

    const collar = outlineMesh(new THREE.BoxGeometry(0.19, 0.15, 0.14), matWhite, 1.08, 1.08, 1.08, false);
    collar.position.set(0, 0.73, 0.088);
    torsoGrp.add(collar);

    // Subtle coat buttons (ink dots down the front)
    [0.58, 0.45, 0.32].forEach(by => {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.017, 6, 6), inkMat);
      btn.position.set(0, by, 0.155);
      torsoGrp.add(btn);
    });

    if (hasTie) {
      const tie = outlineMesh(new THREE.BoxGeometry(0.065, 0.34, 0.03), matAccent, 1.12, 1.05, 1.25, false);
      tie.position.set(0, 0.56, 0.16);
      torsoGrp.add(tie);
    }

    // Vintage brown leather satchel (with optional cream envelopes peeking out like Postman art!)
    if (hasBag) {
      const strap = outlineMesh(new THREE.BoxGeometry(0.055, 0.79, 0.32), matBag, 1.14, 1.03, 1.06, false);
      strap.position.set(0.02, 0.46, 0.0);
      strap.rotation.z = 0.58;
      torsoGrp.add(strap);
      const bag = outlineMesh(new THREE.BoxGeometry(0.16, 0.28, 0.34), matBag, 1.1, 1.08, 1.08);
      bag.position.set(0.32, 0.14, -0.02);
      const flap = outlineMesh(new THREE.BoxGeometry(0.17, 0.11, 0.35), toonMat(PAL.leatherDark), 1.08, 1.1, 1.06, false);
      flap.position.set(0.32, 0.23, -0.02);
      const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.05), toonMat(PAL.champagne));
      clasp.position.set(0.41, 0.17, -0.02);
      torsoGrp.add(bag, flap, clasp);

      if (hasEnvelopes) {
        const envMat = toonMat(PAL.paper);
        [
          [0.31, 0.33, -0.08, 0.2, 0.12],
          [0.33, 0.34, 0.04, -0.15, -0.08],
          [0.29, 0.32, 0.11, 0.3, 0.06],
        ].forEach(([ex, ey, ez, rx, rz]) => {
          const env = outlineMesh(new THREE.BoxGeometry(0.02, 0.14, 0.18), envMat, 1.25, 1.08, 1.08, false);
          env.position.set(ex, ey, ez);
          env.rotation.set(rx, 0, rz);
          torsoGrp.add(env);
        });
      }
    }

    // Arms pivoted at shoulder
    const makeArm = x => {
      const sh = new THREE.Group();
      sh.position.set(x, 0.76, 0);
      const upper = outlineMesh(new THREE.CylinderGeometry(0.075, 0.066, 0.34, 10), matCoat, 1.13, 1.03, 1.13);
      upper.position.y = -0.17;
      sh.add(upper);
      const el = new THREE.Group();
      el.position.y = -0.34;
      const foreMat = hasRolledSleeves ? matSkin : (hasTie ? matWhite : matCoat);
      const fore = outlineMesh(new THREE.CylinderGeometry(0.064, 0.054, 0.3, 10), foreMat, 1.14, 1.03, 1.14);
      fore.position.y = -0.15;
      el.add(fore);
      if (hasRolledSleeves) {
        const cuff = outlineMesh(new THREE.CylinderGeometry(0.076, 0.072, 0.07, 10), matCoat, 1.12, 1.12, 1.12, false);
        cuff.position.y = -0.02;
        el.add(cuff);
      }
      const hand = outlineMesh(new THREE.SphereGeometry(0.068, 10, 10), matSkin, 1.16, 1.16, 1.16);
      hand.position.y = -0.32;
      el.add(hand);
      sh.add(el);
      return { sh, el, hand };
    };
    const armL = makeArm(-0.33);
    const armR = makeArm(0.33);
    torsoGrp.add(armL.sh, armR.sh);

    // Head pivoted at neck
    const headGrp = new THREE.Group();
    headGrp.position.y = 0.88;
    const neck = outlineMesh(new THREE.CylinderGeometry(0.075, 0.085, 0.16, 10), matSkin, 1.12, 1.05, 1.12);
    neck.position.y = 0.05;
    headGrp.add(neck);
    const cranium = outlineMesh(new THREE.SphereGeometry(0.22, 18, 16), matSkin, 1.06, 1.06, 1.06);
    cranium.scale.set(0.95, 1.05, 1.0);
    cranium.position.y = 0.28;
    headGrp.add(cranium);

    // Tousled storybook hair cap + little side tufts (smooth lower fit on nape)
    const hair = outlineMesh(new THREE.SphereGeometry(0.228, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), matHair, 1.04, 1.04, 1.04);
    hair.position.set(0, 0.286, -0.02);
    headGrp.add(hair);
    [[-0.16, 0.25, 0.09, 0.3], [0.16, 0.25, 0.09, -0.3], [-0.05, 0.34, 0.18, 0.2]].forEach(([tx, ty, tz, rz]) => {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.12, 6), matHair);
      tuft.position.set(tx, ty, tz);
      tuft.rotation.set(0.45, 0, rz);
      headGrp.add(tuft);
    });

    // Small nose + crisp ink eyes + subtle brows
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), matSkin);
    nose.scale.set(0.8, 1.1, 1.4);
    nose.position.set(0, 0.24, 0.21);
    headGrp.add(nose);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.023, 8, 8), inkMat);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.023, 8, 8), inkMat);
    eyeL.position.set(-0.072, 0.28, 0.2);
    eyeR.position.set(0.072, 0.28, 0.2);
    headGrp.add(eyeL, eyeR);

    if (hasGlasses) {
      const gMat = toonMat(PAL.woodDark);
      const gL = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.009, 8, 18), gMat);
      const gR = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.009, 8, 18), gMat);
      gL.position.set(-0.072, 0.28, 0.215);
      gR.position.set(0.072, 0.28, 0.215);
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.011, 0.011), gMat);
      br.position.set(0, 0.285, 0.215);
      headGrp.add(gL, gR, br);
    }

    if (hasCap) {
      const cMat = toonMat(capColor || PAL.capBrown);
      if (isShortCap) {
        // Citizen casual cap (inspired by reference image 1!)
        const crown = outlineMesh(new THREE.SphereGeometry(0.23, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), cMat, 1.055, 1.055, 1.055);
        crown.position.set(0, 0.34, -0.01);
        const brim = outlineMesh(new THREE.BoxGeometry(0.28, 0.024, 0.2), cMat, 1.06, 1.28, 1.06);
        brim.position.set(0, 0.38, 0.22);
        brim.rotation.x = 0.08;
        headGrp.add(crown, brim);
      } else {
        // Vintage peaked postman / officer cap (inspired by reference image 2!)
        const band = outlineMesh(new THREE.CylinderGeometry(0.235, 0.215, 0.09, 16), toonMat(PAL.postBlueDark), 1.05, 1.08, 1.05);
        band.position.y = 0.42;
        const crown = outlineMesh(new THREE.CylinderGeometry(0.275, 0.22, 0.11, 16), cMat, 1.05, 1.08, 1.05);
        crown.position.set(0, 0.49, -0.02);
        crown.rotation.x = -0.08;
        const visor = outlineMesh(new THREE.BoxGeometry(0.32, 0.024, 0.19), inkMat, 1.02, 1.1, 1.02);
        visor.position.set(0, 0.39, 0.22);
        visor.rotation.x = 0.12;
        const badge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.02), toonMat(PAL.champagne));
        badge.position.set(0, 0.46, 0.235);
        headGrp.add(band, crown, visor, badge);
      }
    }
    torsoGrp.add(headGrp);
    root.add(torsoGrp);
    return { root, torsoGrp, headGrp, legL, legR, armL, armR, eyeL, eyeR };
  }

  // Storybook hand-inked CanvasTexture for the 3D Smartphone Screen
  function createPhoneScreenTexture(THREE) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 1024;
    const ctx = c.getContext("2d");
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;

    const tickets = [
      { id: "#SNW-4471", title: "Pothole cluster, MG Road", meta: "Road · Ward 12, Gomti Nagar", badge: "IN PROGRESS", color: "#7F3A40" },
      { id: "#SNW-4468", title: "Streetlight outage, Lane 4", meta: "Lighting · Ward 9, Charbagh", badge: "ROUTED", color: "#A28249" },
      { id: "#SNW-4459", title: "Overflowing bin, Sector 9", meta: "Waste · Ward 12, Gomti Nagar", badge: "VERIFIED", color: "#4B746C" },
      { id: "#SNW-4488", title: "Broken footpath, Metro gate", meta: "Infra · Ward 12, Gomti Nagar", badge: "ASSIGNED", color: "#49606E" },
      { id: "#SNW-4442", title: "Water leak, Central market", meta: "Water · Ward 7, Hazratganj", badge: "VERIFIED", color: "#4B746C" },
    ];

    function draw(scrollY, modeText) {
      ctx.fillStyle = "#ECE2CC";
      ctx.fillRect(0, 0, c.width, c.height);

      // Inked header bar
      ctx.fillStyle = "#49606E";
      ctx.fillRect(0, 0, c.width, 136);
      ctx.fillStyle = "#26221E";
      ctx.fillRect(0, 132, c.width, 5);
      ctx.fillStyle = "#F5ECDA";
      ctx.font = "700 44px Georgia, serif";
      ctx.fillText("Sunwai", 42, 88);
      ctx.fillStyle = "#92A06F";
      ctx.beginPath(); ctx.arc(430, 74, 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#26221E"; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = "#F5ECDA";
      ctx.font = "700 20px sans-serif";
      ctx.fillText("LIVE", 450, 81);

      ctx.fillStyle = "#7F3A40";
      ctx.font = "700 21px sans-serif";
      ctx.fillText(modeText || "PUBLIC LEDGER · LUCKNOW", 36, 182);

      // Scrolling inked parchment cards
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 200, c.width, 720);
      ctx.clip();
      tickets.forEach((tk, i) => {
        const y = 216 + i * 168 - scrollY;
        ctx.fillStyle = "#F6EFE0";
        ctx.fillRect(32, y, 448, 142);
        ctx.fillStyle = tk.color;
        ctx.fillRect(32, y, 12, 142);
        ctx.strokeStyle = "#26221E";
        ctx.lineWidth = 4;
        ctx.strokeRect(32, y, 448, 142);

        ctx.fillStyle = "#5C544B";
        ctx.font = "700 22px sans-serif";
        ctx.fillText(tk.id, 62, y + 40);
        ctx.fillStyle = tk.color;
        ctx.font = "700 18px sans-serif";
        ctx.fillText(tk.badge, 326, y + 40);
        ctx.fillStyle = "#26221E";
        ctx.font = "700 27px Georgia, serif";
        ctx.fillText(tk.title, 62, y + 84);
        ctx.fillStyle = "#5C544B";
        ctx.font = "500 20px sans-serif";
        ctx.fillText(tk.meta, 62, y + 118);
      });
      ctx.restore();

      // Bottom ink stamp strip
      ctx.fillStyle = "#26221E";
      ctx.fillRect(32, 932, 448, 62);
      ctx.fillStyle = "#ECE2CC";
      ctx.font = "700 22px sans-serif";
      ctx.fillText("ZERO PAPER LOST  ·  100% TRACKED", 68, 971);
      tex.needsUpdate = true;
    }
    draw(0);
    return { tex, draw };
  }

  // Create hand-inked parchment UI card panel
  function makePanelMesh(THREE, kicker, title, line, accentHex) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#F4ECE0";
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, 512, 18);
    // Double hand-inked border
    ctx.strokeStyle = "#26221E";
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 504, 248);
    ctx.strokeStyle = "rgba(38,34,30,0.35)";
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, 484, 228);

    ctx.fillStyle = accentHex;
    ctx.font = "700 24px sans-serif";
    ctx.fillText(kicker.toUpperCase(), 34, 66);
    ctx.fillStyle = "#26221E";
    ctx.font = "700 40px Georgia, serif";
    ctx.fillText(title, 34, 128);
    ctx.fillStyle = "#564E44";
    ctx.font = "600 26px sans-serif";
    ctx.fillText(line, 34, 184);
    ctx.fillStyle = accentHex;
    ctx.fillRect(34, 210, 124, 6);

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0 });
    return new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.25), mat);
  }

  function init() {
    const mount = document.getElementById("launch-film-mount");
    if (!mount || typeof window.THREE === "undefined") return;
    mount.innerHTML = buildOverlayMarkup();

    const THREE = window.THREE;
    const stage = document.getElementById("lf3-stage");
    const canvas = document.getElementById("lf3-canvas");
    const els = {
      sub: document.getElementById("lf3-sub"),
      play: document.getElementById("lf3-play"),
      replay: document.getElementById("lf3-replay"),
      skip: document.getElementById("lf3-skip"),
      timeline: document.getElementById("lf3-timeline"),
      tc: document.getElementById("lf3-tc"),
      segFills: SEG_BOUNDS.map((_, i) => document.getElementById(`lf3-seg-${i}`)),
      liveBadge: document.getElementById("lf3-live-badge"),
      timerPill: document.getElementById("lf3-timer-pill"),
      contrastPill: document.getElementById("lf3-contrast-pill"),
      tpArc: document.getElementById("lf3-tp-arc"),
      tpVal: document.getElementById("lf3-tp-val"),
      tpTitle: document.getElementById("lf3-tp-title"),
      tpSub: document.getElementById("lf3-tp-sub"),
      finale: document.getElementById("lf3-finale"),
      fLogo: document.getElementById("lf3-f-logo"),
      fWord: document.getElementById("lf3-f-word"),
      fRule: document.getElementById("lf3-f-rule"),
      fTag: document.getElementById("lf3-f-tag"),
      fSub: document.getElementById("lf3-f-sub"),
      fLine: document.getElementById("lf3-f-line"),
      fCta: document.getElementById("lf3-f-cta"),
    };

    // Renderer configured for true muted watercolor tones (no glossy ACES crush!)
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.NoToneMapping;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(PAL.sky);
    scene.fog = new THREE.FogExp2(PAL.sky, 0.017);

    const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 140);

    function resize() {
      const r = stage.getBoundingClientRect();
      const w = Math.max(1, r.width), h = Math.max(1, r.height);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    resize();
    window.addEventListener("resize", resize, { passive: true });

    // Shared cel-toon gradient map & sepia ink outline material
    const toonGrad = makeToonGradient(THREE);
    const inkMat = new THREE.MeshBasicMaterial({ color: PAL.ink, side: THREE.BackSide });
    const inkSolid = new THREE.MeshBasicMaterial({ color: PAL.ink });
    const toonMat = (color, opts = {}) => new THREE.MeshToonMaterial({ color, gradientMap: toonGrad, ...opts });
    const addInk = (geom, mat, sx = 1.04, sy = 1.04, sz = 1.04, cast = true) => {
      const m = new THREE.Mesh(geom, mat);
      m.castShadow = cast;
      m.receiveShadow = true;
      const ol = new THREE.Mesh(geom, inkMat);
      ol.scale.set(sx, sy, sz);
      m.add(ol);
      return m;
    };

    // Gentle storybook daylight rig (calibrated for rich muted pigments, no washed-out glare)
    const hemi = new THREE.HemisphereLight(0xf3eee0, 0x6f745f, 0.84);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff0d4, 0.68);
    sun.position.set(12, 22, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 70;
    sun.shadow.camera.left = -22;
    sun.shadow.camera.right = 44;
    sun.shadow.camera.top = 20;
    sun.shadow.camera.bottom = -16;
    sun.shadow.bias = -0.0005;
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0xc8d9cd, 0.25);
    rim.position.set(-10, 8, -12);
    scene.add(rim);
    const phoneLight = new THREE.PointLight(0xfff0cc, 0, 10);
    phoneLight.position.set(24, 2.5, 1.2);
    scene.add(phoneLight);

    // ==================== SET A: HAND-INKED STORYBOOK STREET (x = 0) ====================
    const grassTex = makeWatercolorTex(THREE, "#8A9966", "rgba(74,86,48,0.08)", "rgba(182,194,142,0.07)", 256, 12, 2);

    // Painted asphalt road with ink borders & subtle cracks
    const roadC = document.createElement("canvas");
    roadC.width = 512; roadC.height = 256;
    const rctx = roadC.getContext("2d");
    rctx.fillStyle = "#5F5D54"; rctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 1800; i++) {
      rctx.fillStyle = i % 2 ? "rgba(235,226,204,0.06)" : "rgba(38,34,30,0.12)";
      rctx.fillRect(Math.random() * 512, Math.random() * 256, 2 + Math.random() * 2, 1.5);
    }
    // Hand-inked edge lines
    rctx.fillStyle = "#26221E"; rctx.fillRect(0, 0, 512, 4); rctx.fillRect(0, 252, 512, 4);
    // Soft chalk dashed center line
    rctx.fillStyle = "rgba(236,226,204,0.62)";
    for (let d = 18; d < 512; d += 96) {
      rctx.fillRect(d, 124, 48, 6);
      rctx.strokeStyle = "rgba(38,34,30,0.45)"; rctx.lineWidth = 1.5;
      rctx.strokeRect(d, 124, 48, 6);
    }
    const roadTex = new THREE.CanvasTexture(roadC);
    roadTex.wrapS = THREE.RepeatWrapping; roadTex.repeat.set(8, 1);

    // Hand-inked sandstone paving slab texture
    const walkC = document.createElement("canvas");
    walkC.width = 256; walkC.height = 128;
    const wctx = walkC.getContext("2d");
    wctx.fillStyle = "#B6AC94"; wctx.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 420; i++) {
      wctx.fillStyle = i % 2 ? "rgba(92,80,62,0.14)" : "rgba(246,238,220,0.12)";
      wctx.fillRect(Math.random() * 256, Math.random() * 128, 2, 2);
    }
    wctx.strokeStyle = "rgba(38,34,30,0.42)"; wctx.lineWidth = 2;
    for (let gx = 0; gx < 256; gx += 64) { wctx.beginPath(); wctx.moveTo(gx, 0); wctx.lineTo(gx, 128); wctx.stroke(); }
    for (let gy = 0; gy < 128; gy += 64) { wctx.beginPath(); wctx.moveTo(0, gy); wctx.lineTo(256, gy); wctx.stroke(); }
    const walkTex = new THREE.CanvasTexture(walkC);
    walkTex.wrapS = THREE.RepeatWrapping; walkTex.repeat.set(14, 1);

    const streetGrp = new THREE.Group();
    const road = new THREE.Mesh(new THREE.PlaneGeometry(56, 7), toonMat(0xffffff, { map: roadTex }));
    road.rotation.x = -Math.PI / 2;
    road.receiveShadow = true;
    streetGrp.add(road);

    // Wide muted olive-moss meadow beyond sidewalks (just like the horizon in both reference images!)
    const meadow = new THREE.Mesh(new THREE.PlaneGeometry(110, 80), toonMat(0xffffff, { map: grassTex }));
    meadow.rotation.x = -Math.PI / 2;
    meadow.position.set(0, -0.02, -16);
    meadow.receiveShadow = true;
    streetGrp.add(meadow);

    const makeWalk = z => {
      const w = addInk(new THREE.BoxGeometry(56, 0.24, 4.2), toonMat(0xffffff, { map: walkTex }), 1.004, 1.08, 1.03, false);
      w.position.set(0, 0.12, z);
      w.receiveShadow = true;
      return w;
    };
    streetGrp.add(makeWalk(-5.5), makeWalk(5.5));

    // Delicate olive grass tufts along sidewalk verge (subtle reference art detail!)
    const tuftMat = toonMat(PAL.grassDark);
    for (let i = -24; i <= 24; i += 2.2) {
      if (Math.random() < 0.35) continue;
      const g = new THREE.Group();
      const tz = i % 2 === 0 ? -3.45 : 3.45;
      g.position.set(i + (Math.random() - 0.5) * 0.6, 0.2, tz);
      for (let b = -1; b <= 1; b++) {
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.16 + Math.random() * 0.12, 4), tuftMat);
        blade.position.set(b * 0.04, 0.08, 0);
        blade.rotation.z = b * 0.26;
        g.add(blade);
      }
      streetGrp.add(g);
    }

    // Hand-inked Pothole with crisp cracked rim & calm alert ring
    const potholeGrp = new THREE.Group();
    potholeGrp.position.set(1.6, 0.018, 1.2);
    const rimMesh = new THREE.Mesh(new THREE.RingGeometry(0.68, 1.06, 14), inkSolid);
    rimMesh.rotation.x = -Math.PI / 2;
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.7, 14), toonMat(0x4b4a42));
    hole.rotation.x = -Math.PI / 2;
    hole.position.y = 0.005;
    const alertRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.11, 32),
      new THREE.MeshBasicMaterial({ color: PAL.burgundy, transparent: true, opacity: 0, side: THREE.DoubleSide })
    );
    alertRing.rotation.x = -Math.PI / 2;
    alertRing.position.y = 0.04;
    potholeGrp.add(rimMesh, hole, alertRing);
    streetGrp.add(potholeGrp);

    // Storybook watercolor heritage buildings & dome skyline
    const plasterTex = makeWatercolorTex(THREE, "#CCC2AC", "rgba(104,90,68,0.07)", "rgba(240,234,216,0.07)", 256, 2, 1);
    const matSand = toonMat(0xffffff, { map: plasterTex });
    const matTrim = toonMat(PAL.wood);
    const matWin = toonMat(PAL.postBlue);
    const matShutter = toonMat(PAL.grassDark);
    for (let i = -3; i <= 3; i++) {
      const h = 4.4 + Math.abs(i % 2) * 1.25;
      const b = addInk(new THREE.BoxGeometry(5.6, h, 3.8), matSand, 1.022, 1.022, 1.025);
      b.position.set(i * 6.4, h / 2, -9.4);
      streetGrp.add(b);
      const cornice = addInk(new THREE.BoxGeometry(5.95, 0.26, 4.1), matTrim, 1.02, 1.14, 1.02, false);
      cornice.position.set(i * 6.4, h + 0.13, -9.4);
      streetGrp.add(cornice);
      for (let w = -1; w <= 1; w++) {
        const win = addInk(new THREE.BoxGeometry(0.88, 1.5, 0.14), matWin, 1.09, 1.06, 1.2, false);
        win.position.set(i * 6.4 + w * 1.6, 2.25, -7.45);
        streetGrp.add(win);
        if (w !== 0) {
          const sh = addInk(new THREE.BoxGeometry(0.28, 1.5, 0.1), matShutter, 1.12, 1.05, 1.2, false);
          sh.position.set(i * 6.4 + w * 1.6 + (w < 0 ? -0.58 : 0.58), 2.25, -7.42);
          streetGrp.add(sh);
        }
      }
    }
    // Iconic storybook dome silhouette fading softly into sage fog
    const dome = addInk(new THREE.SphereGeometry(2.6, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), matSand, 1.025, 1.025, 1.025, false);
    dome.position.set(-2.5, 6.0, -13.5);
    const spire = addInk(new THREE.CylinderGeometry(0.08, 0.22, 1.5, 10), matTrim, 1.12, 1.04, 1.12, false);
    spire.position.set(-2.5, 8.9, -13.5);
    streetGrp.add(dome, spire);

    // Hand-inked olive-sage swaying trees & vintage streetlamps
    const trees = [];
    [-8.5, -2.2, 5.2, 10.6].forEach((tx, idx) => {
      const tGrp = new THREE.Group();
      tGrp.position.set(tx, 0.24, -4.4);
      const trunk = addInk(new THREE.CylinderGeometry(0.16, 0.24, 2.4, 8), toonMat(PAL.wood), 1.1, 1.02, 1.1);
      trunk.position.y = 1.2;
      const crown = new THREE.Group();
      crown.position.y = 2.9;
      const leafMat = toonMat(idx % 2 === 0 ? PAL.grassDark : PAL.grass);
      const c1 = addInk(new THREE.IcosahedronGeometry(1.18, 1), leafMat, 1.045, 1.045, 1.045);
      const c2 = addInk(new THREE.IcosahedronGeometry(0.84, 1), toonMat(PAL.grassLight), 1.05, 1.05, 1.05);
      c2.position.set(0.65, -0.25, 0.35);
      crown.add(c1, c2);
      tGrp.add(trunk, crown);
      trees.push(crown);
      streetGrp.add(tGrp);
    });
    [-5.5, 3.8].forEach(lx => {
      const pole = addInk(new THREE.CylinderGeometry(0.065, 0.095, 4.4, 8), toonMat(PAL.postBlueDark), 1.16, 1.01, 1.16);
      pole.position.set(lx, 2.4, -3.7);
      const bulb = addInk(new THREE.SphereGeometry(0.24, 10, 10), new THREE.MeshBasicMaterial({ color: 0xf8eed2 }), 1.12, 1.12, 1.12, false);
      bulb.position.set(lx, 4.68, -3.7);
      streetGrp.add(pole, bulb);
    });

    // Articulated 3D Citizen (inspired directly by Image 1: cream shirt, olive pants, brown cap, satchel!)
    const citizen = makeCharacter(THREE, toonMat, inkMat, {
      coatColor: PAL.shirtCream,
      pantsColor: PAL.pantsOlive,
      accentColor: PAL.burgundy,
      hairColor: PAL.hair,
      shoeColor: PAL.leatherDark,
      hasBag: true,
      bagColor: PAL.leather,
      hasCap: true,
      capColor: PAL.capBrown,
      isShortCap: true,
      hasRolledSleeves: true,
    });
    citizen.root.position.set(-4.2, 0.24, 2.6);
    citizen.root.rotation.y = Math.PI / 2;
    streetGrp.add(citizen.root);

    // Citizen handheld live-writing pad (hand-inked parchment letter)
    const padC = document.createElement("canvas");
    padC.width = 256; padC.height = 320;
    const pctx = padC.getContext("2d");
    const padTex = new THREE.CanvasTexture(padC);
    function drawWritePad(prog) {
      pctx.fillStyle = "#F5ECDA"; pctx.fillRect(0, 0, 256, 320);
      pctx.strokeStyle = "#26221E"; pctx.lineWidth = 6; pctx.strokeRect(3, 3, 250, 314);
      pctx.fillStyle = "#7F3A40"; pctx.fillRect(6, 6, 244, 34);
      pctx.fillStyle = "#F5ECDA"; pctx.font = "700 16px sans-serif"; pctx.fillText("COMPLAINT LETTER", 26, 28);
      pctx.strokeStyle = "#26221E"; pctx.lineWidth = 4; pctx.lineCap = "round";
      const lines = 7;
      for (let i = 0; i < lines; i++) {
        const lp = clamp(prog * lines - i);
        if (lp <= 0) break;
        const y = 74 + i * 32;
        pctx.beginPath(); pctx.moveTo(24, y); pctx.lineTo(24 + lp * (i === lines - 1 ? 120 : 202), y); pctx.stroke();
      }
      padTex.needsUpdate = true;
    }
    drawWritePad(0);
    const writePadGrp = new THREE.Group();
    const padBoard = addInk(new THREE.BoxGeometry(0.32, 0.4, 0.02), toonMat(PAL.paperWarm), 1.07, 1.06, 1.4, false);
    const padFace = new THREE.Mesh(new THREE.PlaneGeometry(0.31, 0.39), new THREE.MeshBasicMaterial({ map: padTex }));
    padFace.position.z = -0.012;
    padFace.rotation.y = Math.PI;
    writePadGrp.add(padBoard, padFace);
    writePadGrp.position.set(0, 0.56, 0.44);
    writePadGrp.rotation.x = 0.62;
    writePadGrp.visible = false;
    citizen.torsoGrp.add(writePadGrp);

    // Handheld inked smartphone cradled cleanly in both raised citizen hands
    const citizenPhoneGrp = new THREE.Group();
    const cPhoneBody = addInk(new THREE.BoxGeometry(0.145, 0.275, 0.02), toonMat(PAL.postBlueDark), 1.12, 1.08, 1.35, false);
    const cPhoneScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.125, 0.245),
      new THREE.MeshBasicMaterial({ color: PAL.tealHi })
    );
    cPhoneScreen.position.z = -0.013;
    cPhoneScreen.rotation.y = Math.PI;
    citizenPhoneGrp.add(cPhoneBody, cPhoneScreen);
    citizenPhoneGrp.position.set(0, 0.56, 0.46);
    citizenPhoneGrp.rotation.x = 0.48;
    citizenPhoneGrp.visible = false;
    citizen.torsoGrp.add(citizenPhoneGrp);

    scene.add(streetGrp);

    // ==================== SET B: WARM STORYBOOK MUNICIPAL OFFICE (x = 24) ====================
    const officeGrp = new THREE.Group();
    officeGrp.position.set(24, 0, 0);

    const wallTex = makeWatercolorTex(THREE, "#C2C3B2", "rgba(96,98,82,0.06)", "rgba(235,232,218,0.06)", 256, 3, 2);
    const floorTex = makeWatercolorTex(THREE, "#767A65", "rgba(56,58,46,0.08)", "rgba(164,166,142,0.06)", 256, 4, 3);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 20), toonMat(0xffffff, { map: floorTex }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    officeGrp.add(floor);
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(24, 10, 0.5), toonMat(0xffffff, { map: wallTex }));
    backWall.position.set(0, 5, -5.4);
    officeGrp.add(backWall);

    // Arched storybook window showing muted sage sky outside
    const winGrp = new THREE.Group();
    winGrp.position.set(0, 3.8, -5.08);
    const winGlass = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), new THREE.MeshBasicMaterial({ color: 0xd6e1d3 }));
    const winArch = new THREE.Mesh(new THREE.CircleGeometry(2.1, 24, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0xd6e1d3 }));
    winArch.position.y = 2.1;
    const mulMat = toonMat(PAL.woodDark);
    const mullV = addInk(new THREE.BoxGeometry(0.14, 6.2, 0.1), mulMat, 1.16, 1.02, 1.2, false);
    mullV.position.y = 1.0;
    const mullH1 = addInk(new THREE.BoxGeometry(4.3, 0.14, 0.1), mulMat, 1.02, 1.16, 1.2, false);
    mullH1.position.y = 0.6;
    const mullH2 = addInk(new THREE.BoxGeometry(4.3, 0.14, 0.1), mulMat, 1.02, 1.16, 1.2, false);
    mullH2.position.y = 2.1;
    const frameL = addInk(new THREE.BoxGeometry(0.22, 4.4, 0.16), mulMat, 1.1, 1.02, 1.15, false);
    frameL.position.x = -2.15;
    const frameR = addInk(new THREE.BoxGeometry(0.22, 4.4, 0.16), mulMat, 1.1, 1.02, 1.15, false);
    frameR.position.x = 2.15;
    winGrp.add(winGlass, winArch, mullV, mullH1, mullH2, frameL, frameR);
    officeGrp.add(winGrp);

    // Vintage wooden walnut desk
    const deskTop = addInk(new THREE.BoxGeometry(7.2, 0.24, 2.6), toonMat(PAL.wood), 1.015, 1.12, 1.03);
    deskTop.position.set(0, 1.32, 0);
    const deskFront = addInk(new THREE.BoxGeometry(6.8, 1.24, 2.2), toonMat(PAL.woodDark), 1.015, 1.02, 1.025);
    deskFront.position.set(0, 0.62, 0);
    const deskTrim = addInk(new THREE.BoxGeometry(6.88, 0.09, 2.28), toonMat(PAL.champagne), 1.012, 1.18, 1.02, false);
    deskTrim.position.set(0, 1.22, 0);
    officeGrp.add(deskTop, deskFront, deskTrim);

    // Officer / Postman (inspired directly by Image 2: slate-blue coat, peaked cap, overflowing mail satchel!)
    const officer = makeCharacter(THREE, toonMat, inkMat, {
      coatColor: PAL.postBlue,
      pantsColor: PAL.postBlueDark,
      accentColor: PAL.champagne,
      hairColor: PAL.hair,
      shoeColor: PAL.leatherDark,
      hasBag: true,
      bagColor: PAL.leather,
      hasEnvelopes: true,
      hasCap: true,
      capColor: PAL.postBlue,
      isShortCap: false,
    });
    officer.root.position.set(-3.4, 0, 2.2);
    officer.root.rotation.y = Math.PI * 0.35;
    officeGrp.add(officer.root);

    // Municipal Head sitting behind desk
    const boss = makeCharacter(THREE, toonMat, inkMat, {
      coatColor: PAL.bossCoat,
      pantsColor: PAL.postBlueDark,
      accentColor: PAL.burgundy,
      hairColor: PAL.grayHair,
      shoeColor: PAL.ink,
      hasGlasses: true,
      hasTie: true,
    });
    boss.root.position.set(0, 0.28, -1.05);
    boss.legL.hip.rotation.x = -Math.PI / 2;
    boss.legR.hip.rotation.x = -Math.PI / 2;
    boss.armL.sh.rotation.x = -1.1; boss.armL.el.rotation.x = -0.35;
    boss.armR.sh.rotation.x = -1.1; boss.armR.el.rotation.x = -0.35;
    officeGrp.add(boss.root);

    // Hand-drawn dust puff ring on head bang
    const puffRing = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.44, 18),
      new THREE.MeshBasicMaterial({ color: 0xf4ecdc, transparent: true, opacity: 0, side: THREE.DoubleSide })
    );
    puffRing.rotation.x = -Math.PI / 2;
    puffRing.position.set(0, 1.46, 0.25);
    officeGrp.add(puffRing);

    // Towering hand-inked vintage parchment stacks
    const stacks = [];
    const stackCoords = [
      [-2.8, 1.44, 0.2, 24], [-2.1, 1.44, -0.45, 20], [-3.2, 1.44, -0.6, 28],
      [2.8, 1.44, 0.2, 26], [2.1, 1.44, -0.4, 22], [3.1, 1.44, -0.7, 30],
      [-1.55, 1.44, 0.72, 10], [1.65, 1.44, 0.68, 12],
      [-4.2, 0, -1.4, 32], [4.2, 0, -1.4, 34], [-3.5, 0, -2.5, 38], [3.6, 0, -2.6, 36],
    ];
    const matPaperA = toonMat(PAL.paper);
    const matPaperB = toonMat(PAL.paperWarm);
    const matPaperC = toonMat(PAL.paperEdge);
    const sheetGeo = new THREE.BoxGeometry(0.72, 0.058, 0.92);
    stackCoords.forEach(([sx, sy, sz, count], si) => {
      const grp = new THREE.Group();
      grp.position.set(sx, sy, sz);
      for (let i = 0; i < count; i++) {
        const pm = i % 5 === 0 ? matPaperC : i % 3 === 0 ? matPaperB : matPaperA;
        // Outline every 3rd sheet + top sheet for crisp hand-drawn stack lines without clutter
        const sh = (i % 3 === 0 || i === count - 1)
          ? addInk(sheetGeo, pm, 1.035, 1.24, 1.03, i > count - 4)
          : new THREE.Mesh(sheetGeo, pm);
        sh.position.set(Math.sin(i * 1.4 + si) * 0.04, i * 0.062, Math.cos(i * 1.9 + si) * 0.04);
        sh.rotation.y = Math.sin(i * 2.1 + si) * 0.14;
        grp.add(sh);
      }
      grp.userData.baseY = sy;
      stacks.push(grp);
      officeGrp.add(grp);
    });

    // Dynamic curling hand-inked envelope flying across the office!
    const envFlyC = document.createElement("canvas");
    envFlyC.width = 256; envFlyC.height = 320;
    const ectx = envFlyC.getContext("2d");
    ectx.fillStyle = "#F4ECDC"; ectx.fillRect(0, 0, 256, 320);
    ectx.strokeStyle = "#26221E"; ectx.lineWidth = 10; ectx.strokeRect(5, 5, 246, 310);
    ectx.lineWidth = 6;
    ectx.beginPath(); ectx.moveTo(6, 6); ectx.lineTo(128, 130); ectx.lineTo(250, 6); ectx.stroke();
    ectx.fillStyle = "#7F3A40"; ectx.beginPath(); ectx.arc(128, 130, 18, 0, Math.PI * 2); ectx.fill();
    ectx.stroke();
    const flyGeo = new THREE.PlaneGeometry(0.95, 1.2, 10, 10);
    const flyMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(envFlyC), side: THREE.DoubleSide });
    const flyPaper = new THREE.Mesh(flyGeo, flyMat);
    flyPaper.visible = false;
    scene.add(flyPaper);
    const flyBasePos = flyGeo.attributes.position.array.slice();

    // Falling vintage paper sheets (outlined with sepia canvas edge)
    const fallingTex = new THREE.CanvasTexture(envFlyC);
    const falling = [];
    for (let i = 0; i < 22; i++) {
      const p = new THREE.Mesh(
        new THREE.PlaneGeometry(0.42, 0.54),
        new THREE.MeshBasicMaterial({ map: fallingTex, side: THREE.DoubleSide })
      );
      p.userData = {
        x: (Math.random() - 0.5) * 9,
        z: (Math.random() - 0.5) * 4,
        sp: 0.65 + Math.random() * 1.0,
        ph: Math.random() * Math.PI * 2,
      };
      p.visible = false;
      falling.push(p);
      officeGrp.add(p);
    }

    // True-to-scale storybook Desk Smartphone
    const phoneGrp = new THREE.Group();
    phoneGrp.position.set(0, 1.48, 0.62);
    const phoneBody = addInk(new THREE.BoxGeometry(0.42, 0.84, 0.048), toonMat(PAL.postBlueDark), 1.06, 1.04, 1.28, false);
    const phoneRim = addInk(new THREE.BoxGeometry(0.44, 0.86, 0.036), toonMat(PAL.champagne), 1.05, 1.04, 1.25, false);
    const screenObj = createPhoneScreenTexture(THREE);
    const screenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.385, 0.77),
      new THREE.MeshBasicMaterial({ map: screenObj.tex })
    );
    screenMesh.position.z = 0.028;
    phoneGrp.add(phoneRim, phoneBody, screenMesh);
    phoneGrp.visible = false;
    officeGrp.add(phoneGrp);

    // 4 Proportionally Scaled Inked Parchment UI Panels around the phone
    const panels = [
      makePanelMesh(THREE, "Simple Filing", "Categories & Ward", "Road · Water · Light · Waste", "#7F3A40"),
      makePanelMesh(THREE, "Clear Proof", "Photo & Map Pin", "Pinned to the exact street", "#A28249"),
      makePanelMesh(THREE, "Ward Queue", "#SNW-4471 Active", "Grouped dispatch · On schedule", "#49606E"),
      makePanelMesh(THREE, "Verified Fix", "Citizen Sign-Off", "Confirmed before closing", "#4B746C"),
    ];
    const pTargets = [
      [-0.78, 2.12, 0.72, 0.2],
      [0.78, 2.12, 0.72, -0.2],
      [-0.78, 1.66, 0.76, 0.18],
      [0.78, 1.66, 0.76, -0.18],
    ];
    panels.forEach((pn, i) => {
      pn.scale.set(0.28, 0.28, 0.28);
      pn.position.set(pTargets[i][0], pTargets[i][1], pTargets[i][2]);
      pn.rotation.y = pTargets[i][3];
      officeGrp.add(pn);
    });

    scene.add(officeGrp);

    // Calm floating cream paper specks / pollen motes (very subtle, storybook atmosphere)
    const pCount = 90;
    const pPos = new Float32Array(pCount * 3);
    const pSeeds = [];
    for (let i = 0; i < pCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 2.0 + Math.random() * 6.0;
      pSeeds.push({ a, r, y: (Math.random() - 0.5) * 4.5, sp: 0.25 + Math.random() * 0.45 });
      pPos[i * 3] = Math.cos(a) * r;
      pPos[i * 3 + 1] = pSeeds[i].y;
      pPos[i * 3 + 2] = Math.sin(a) * r;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({ color: 0xf4ecd8, size: 0.08, transparent: true, opacity: 0.45, depthWrite: false });
    const particlePts = new THREE.Points(pGeo, pMat);
    scene.add(particlePts);

    // Interactive pointer parallax
    let mx = 0, my = 0, smx = 0, smy = 0;
    stage.addEventListener("pointermove", e => {
      const r = stage.getBoundingClientRect();
      mx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      my = ((e.clientY - r.top) / r.height - 0.5) * 2;
    }, { passive: true });
    stage.addEventListener("pointerleave", () => { mx = 0; my = 0; });

    const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let time = prefersReduced ? 30.8 : 0;
    let playing = !prefersReduced;
    let lastTs = null;
    let activeBeat = -1;

    function updateLang() {
      const hi = isHindi();
      els.play.textContent = playing ? (hi ? "रोकें" : "Pause") : (hi ? "चलाएँ" : "Play");
      els.replay.textContent = hi ? "दोबारा" : "Replay";
      els.skip.textContent = hi ? "छोड़ें" : "Skip";
      els.liveBadge.lastChild.textContent = hi ? "सुनवाई · लघु कथा" : "SUNWAI · SHORT STORY";
      els.tpTitle.textContent = hi ? "#SNW-4471 दर्ज · सत्यापित" : "#SNW-4471 Filed · Verified";
      els.tpSub.textContent = hi ? "फोटो · स्थान · लाइव ट्रैकिंग" : "Photo · Location · Tracked live";
      els.fTag.textContent = hi ? "आपकी आवाज़। दृश्यमान कार्यवाही।" : "Your Voice. Visible Action.";
      els.fSub.textContent = hi ? "सुने जाने का एक बेहतर तरीका।" : "A better way to be heard.";
      els.fLine.textContent = hi ? "सेकंडों में रिपोर्ट करें। हर चरण ट्रैक करें। जवाबदेही माँगें।" : "Report in seconds. Track every step. Demand accountability.";
      els.fCta.textContent = hi ? "सुनवाई का अनुभव करें" : "Experience Sunwai";
      activeBeat = -1;
      updateUi(time);
    }

    function updateUi(t) {
      let bi = BEATS.findIndex(b => t >= b.start && t < b.end);
      if (bi === -1) bi = BEATS.length - 1;
      if (bi !== activeBeat) {
        activeBeat = bi;
        const hide = bi === 7;
        els.sub.classList.toggle("is-hidden", hide);
        if (!hide) els.sub.textContent = isHindi() ? BEATS[bi].hi : BEATS[bi].en;
      }
      SEG_BOUNDS.forEach((s, i) => {
        els.segFills[i].style.width = `${(clamp((t - s.start) / (s.end - s.start)) * 100).toFixed(1)}%`;
      });
      els.tc.textContent = `${fmtTime(t)} / ${fmtTime(DURATION)}`;
    }

    function updateFlyCurl(t) {
      const pos = flyGeo.attributes.position.array;
      for (let i = 0; i < pos.length; i += 3) {
        const bx = flyBasePos[i];
        const by = flyBasePos[i + 1];
        pos[i + 2] = Math.sin(by * 3.2 + t * 9.5) * 0.14 + Math.cos(bx * 2.8 + t * 7.2) * 0.08;
      }
      flyGeo.attributes.position.needsUpdate = true;
      flyGeo.computeVertexNormals();
    }

    const bgStreet = new THREE.Color(PAL.sky);
    const bgOffice = new THREE.Color(0xc2c3b2);
    const bgCalmUI = new THREE.Color(0xb1c3b7);

    function animateScene(t) {
      smx += (mx - smx) * 0.07;
      smy += (my - smy) * 0.07;

      // Gentle breeze tree sway
      trees.forEach((cr, i) => { cr.rotation.z = Math.sin(t * 1.1 + i) * 0.04; });

      // Smooth citizen eye blink
      const blink = (t % 3.8) > 3.65 ? 0.15 : 1;
      citizen.eyeL.scale.y = blink; citizen.eyeR.scale.y = blink;

      // ============== BEAT 1 & 2 (0..8.2s): WALK -> POTHOLE -> HANDWRITTEN PAD ==============
      if (t < 8.4) {
        scene.background.copy(bgStreet);
        scene.fog.color.copy(bgStreet);
        scene.fog.density = 0.017;
        sun.intensity = 0.72;
        hemi.intensity = 0.86;
        phoneLight.intensity = 0;

        const walkP = easeOutCubic(seg(t, 0, 3.1));
        const walking = t < 3.05;
        const cx = lerp(-4.8, 0.25, walkP);
        citizen.root.position.set(cx, 0.24, 2.55);
        citizen.root.rotation.y = lerp(Math.PI / 2, Math.PI * 0.62, seg(t, 2.6, 3.4));
        const stride = walking ? Math.sin(t * 7.5) : 0;
        citizen.torsoGrp.position.y = 0.88 + (walking ? Math.abs(stride) * 0.045 : Math.sin(t * 2) * 0.012);
        citizen.legL.hip.rotation.x = stride * 0.52;
        citizen.legR.hip.rotation.x = -stride * 0.52;
        citizen.legL.knee.rotation.x = Math.max(0, -stride * 0.45);
        citizen.legR.knee.rotation.x = Math.max(0, stride * 0.45);
        citizen.armL.sh.rotation.x = -stride * 0.42;
        citizen.armR.sh.rotation.x = stride * 0.42;
        citizen.armL.el.rotation.set(0, 0, 0);
        citizen.armR.el.rotation.set(0, 0, 0);

        const lookP = smooth(seg(t, 2.6, 3.5));
        citizen.headGrp.rotation.x = lookP * 0.42;
        alertRing.material.color.setHex(PAL.burgundy);
        alertRing.material.opacity = lookP * (0.45 + 0.35 * Math.sin(t * 7));
        const sRing = 0.85 + ((t * 1.4) % 1) * 0.65;
        alertRing.scale.set(sRing, sRing, 1);

        const writeP = smooth(seg(t, 4.6, 5.4));
        writePadGrp.visible = t >= 4.7;
        citizenPhoneGrp.visible = false;
        if (writeP > 0) {
          drawWritePad(seg(t, 4.85, 7.9));
          citizen.armL.sh.rotation.x = lerp(0, -0.88, writeP);
          citizen.armL.sh.rotation.z = lerp(0, 0.34, writeP);
          citizen.armL.el.rotation.x = lerp(0, -0.62, writeP);
          citizen.armR.sh.rotation.x = lerp(0, -0.88, writeP);
          citizen.armR.sh.rotation.z = lerp(0, -0.34, writeP);
          citizen.armR.el.rotation.x = lerp(0, -0.62, writeP);
          citizen.armR.sh.rotation.y = Math.sin(t * 11) * 0.08 * writeP;
        } else {
          citizen.armL.sh.rotation.z = 0;
          citizen.armR.sh.rotation.z = 0;
          citizen.armR.sh.rotation.y = 0;
        }

        if (t < 4.6) {
          const cp = smooth(seg(t, 0, 4.6));
          const glance = smooth(seg(t, 2.5, 4.2));
          camera.position.set(
            cx + lerp(-2.3, -1.0, cp) + smx * 0.45,
            lerp(2.25, 1.85, glance) + smy * 0.2,
            lerp(4.9, 4.1, cp) + glance * 0.4
          );
          camera.lookAt(lerp(cx + 2.2, 1.55, glance), lerp(1.75, 0.25, glance), lerp(1.6, 1.25, glance));
        } else {
          const op = smooth(seg(t, 4.6, 8.2));
          camera.position.set(lerp(-0.42, -0.32, op) + smx * 0.18, lerp(2.58, 2.48, op) + smy * 0.12, lerp(3.82, 3.68, op));
          camera.lookAt(0.62, 1.52, 2.42);
        }
        streetGrp.visible = true;
        officeGrp.visible = false;
        flyPaper.visible = false;
        phoneGrp.visible = false;
        panels.forEach(p => (p.material.opacity = 0));
      }

      // ============== BEAT 3 (8.2..12.2s): POSTMAN HAND-OFF -> CURLING ENVELOPE ==============
      else if (t < 12.2) {
        streetGrp.visible = false;
        officeGrp.visible = true;
        officer.root.visible = true;
        const bp = smooth(seg(t, 8.2, 12.2));
        scene.background.copy(bgOffice).lerp(bgStreet, 1 - smooth(seg(t, 8.2, 9.4)));
        scene.fog.color.copy(scene.background);
        scene.fog.density = 0.018;
        sun.intensity = lerp(0.9, 0.82, bp);
        hemi.intensity = 0.96;

        officer.armR.sh.rotation.x = -0.8 - Math.sin(seg(t, 8.4, 9.4) * Math.PI) * 0.5;
        flyPaper.visible = true;
        const fp = easeInOutCubic(seg(t, 8.8, 12.0));
        const fx = lerp(20.8, 26.8, fp);
        const fy = 1.95 + Math.sin(fp * Math.PI) * 2.0 + lerp(0, 1.15, fp);
        const fz = lerp(2.2, 0.3, fp) + Math.sin(fp * Math.PI * 2) * 0.55;
        flyPaper.position.set(fx, fy, fz);
        flyPaper.rotation.set(fp * Math.PI * 2.2, fp * Math.PI * 1.4, Math.sin(fp * Math.PI * 3) * 0.5);
        updateFlyCurl(t);

        camera.position.set(lerp(19.6, 23.6, bp) + smx * 0.5, lerp(2.3, 3.1, bp) + smy * 0.3, lerp(9.2, 9.6, bp));
        camera.lookAt(lerp(21.2, fx, 0.55), lerp(1.7, 2.25, bp), 0.6);
        phoneGrp.visible = false;
        panels.forEach(p => (p.material.opacity = 0));
      }

      // ============== BEAT 4 (12.2..17.0s): ZOOM-OUT OVERLOAD + HEAD BANG! ==============
      else if (t < 17.0) {
        streetGrp.visible = false;
        officeGrp.visible = true;
        officer.root.visible = false;
        scene.background.copy(bgOffice);
        scene.fog.color.copy(bgOffice);
        scene.fog.density = 0.02;
        sun.intensity = 0.82;
        hemi.intensity = 0.92;
        phoneLight.intensity = 0;

        flyPaper.visible = t < 12.9;
        stacks.forEach(st => { st.position.y = st.userData.baseY; });

        falling.forEach(p => {
          p.visible = true;
          const d = p.userData;
          const fall = ((t * d.sp * 0.48 + d.ph) % 1);
          p.position.set(d.x + Math.sin(t * 2 + d.ph) * 0.45, lerp(7.2, 1.5, fall), d.z);
          p.rotation.set(t * 1.8 + d.ph, t * 2.4 + d.ph, d.ph);
        });

        const b1 = Math.sin(seg(t, 13.5, 14.2) * Math.PI);
        const b2 = Math.sin(seg(t, 14.5, 15.3) * Math.PI);
        const bang = Math.max(b1, b2 * 1.15);
        boss.torsoGrp.rotation.x = 0.14 + bang * 0.68;
        boss.headGrp.rotation.x = 0.25 + bang * 0.48;
        boss.armL.sh.rotation.z = 0.28; boss.armR.sh.rotation.z = -0.28;

        const puffP = Math.max(seg(t, 13.8, 14.25), seg(t, 14.85, 15.35));
        puffRing.material.opacity = Math.sin(clamp(puffP) * Math.PI) * 0.72;
        const ps = 0.7 + puffP * 2.1;
        puffRing.scale.set(ps, ps, 1);

        const pull = easeOutCubic(seg(t, 12.2, 15.8));
        const shake = ((t > 13.78 && t < 14.08) || (t > 14.82 && t < 15.12)) ? Math.sin(t * 85) * 0.14 : 0;
        camera.position.set(24 + smx * 0.7 + shake, lerp(2.8, 4.1, pull) + smy * 0.35 + shake * 0.8, lerp(4.2, 10.6, pull));
        camera.lookAt(24, 1.9, -0.4);
        phoneGrp.visible = false;
        panels.forEach(p => (p.material.opacity = 0));
      }

      // ============== BEAT 5 & 6 (17.0..25.0s): CALM AWAKENING + PHONE + PARCHMENT CARDS ==============
      else if (t < 25.0) {
        streetGrp.visible = false;
        officeGrp.visible = true;
        officer.root.visible = false;
        const wakeP = smooth(seg(t, 17.0, 18.8));
        const uiP = smooth(seg(t, 19.6, 21.4));
        const dive = easeInOutCubic(seg(t, 23.6, 25.0));

        scene.background.copy(bgOffice).lerp(bgCalmUI, uiP);
        scene.fog.color.copy(scene.background);
        scene.fog.density = 0.018;
        sun.intensity = lerp(0.75, 0.94, wakeP);
        hemi.intensity = lerp(0.88, 1.05, wakeP);
        phoneLight.intensity = lerp(0, 0.65, wakeP) * (1 - dive * 0.3);

        boss.torsoGrp.rotation.x = lerp(0.32, 0.0, wakeP);
        boss.headGrp.rotation.x = lerp(0.35, -0.04, wakeP);
        puffRing.material.opacity = 0;

        const sinkP = easeInOutCubic(seg(t, 19.2, 21.4));
        stacks.forEach(st => { st.position.y = st.userData.baseY - sinkP * 7.5; });
        falling.forEach(p => (p.visible = false));

        phoneGrp.visible = true;
        const pRise = easeOutBack(seg(t, 17.8, 19.6));
        phoneGrp.position.set(0, lerp(1.46, 1.9, clamp(pRise, 0, 1.04)), lerp(0.55, 0.72, uiP));
        phoneGrp.rotation.x = lerp(-Math.PI / 2, 0.04, smooth(seg(t, 17.8, 20.0)));
        phoneGrp.rotation.y = Math.sin(t * 0.9) * 0.14 * (1 - dive);
        const scrollY = lerp(0, 330, easeInOutCubic(seg(t, 19.6, 24.0)));
        screenObj.draw(scrollY, t > 22.8 ? "VERIFIED & TRACKED LIVE" : "PUBLIC LEDGER · LUCKNOW");

        panels.forEach((pn, i) => {
          const pp = smooth(seg(t, 20.4 + i * 0.32, 21.2 + i * 0.32));
          pn.material.opacity = pp * (1 - seg(t, 23.6, 24.3));
          const drift = Math.sin(t * 1.4 + i) * 0.025;
          pn.position.y = pTargets[i][1] + drift + (1 - pp) * -0.14;
        });

        const orbX = lerp(24.0, 24.0 + Math.sin(t * 0.7) * 0.25, uiP);
        const camZ = lerp(6.2, 2.55, uiP) * (1 - dive) + 0.9 * dive;
        camera.position.set(lerp(24, orbX, 1 - dive) + smx * 0.16 * (1 - dive), lerp(2.85, 1.92, uiP) + smy * 0.08 * (1 - dive), camZ);
        camera.lookAt(24, lerp(1.9, 1.88, uiP), 0.7);
      }

      // ============== BEAT 7 (25.0..28.4s): RETURN TO STREET, 30S ONLINE FILING ==============
      else if (t < 28.4) {
        streetGrp.visible = true;
        officeGrp.visible = false;
        scene.background.copy(bgStreet);
        scene.fog.color.copy(bgStreet);
        scene.fog.density = 0.015;
        sun.intensity = 0.76;
        hemi.intensity = 0.88;
        phoneLight.intensity = 0;

        citizen.root.position.set(0.25, 0.24, 2.55);
        citizen.root.rotation.y = Math.PI * 0.36;
        citizen.headGrp.rotation.x = 0.2;
        writePadGrp.visible = false;
        citizenPhoneGrp.visible = true;
        citizen.armL.sh.rotation.set(-0.88, 0, 0.36);
        citizen.armL.el.rotation.set(-0.56, 0, 0);
        citizen.armR.sh.rotation.set(-0.88, 0, -0.36);
        citizen.armR.el.rotation.set(-0.56, 0, 0);

        alertRing.material.color.setHex(PAL.teal);
        alertRing.material.opacity = 0.7;
        alertRing.scale.set(1.15, 1.15, 1);

        const cp = smooth(seg(t, 25.0, 28.4));
        camera.position.set(lerp(-1.55, -1.0, cp) + smx * 0.4, lerp(2.3, 2.25, cp), lerp(6.1, 6.7, cp));
        camera.lookAt(0.95, 1.25, 1.55);

        const tp = clamp((t - 25.1) / 2.6);
        els.tpVal.textContent = `${Math.round(tp * 30)}s`;
        els.tpArc.setAttribute("stroke-dashoffset", (100.5 * (1 - tp)).toFixed(1));
      }

      // ============== BEAT 8 (28.4..32.0s): CALM PAUSED STORYBOOK FINALE ==============
      else {
        streetGrp.visible = true;
        officeGrp.visible = false;
        scene.background.copy(bgStreet);
        scene.fog.color.copy(bgStreet);
        scene.fog.density = 0.015;
        sun.intensity = 0.76;
        hemi.intensity = 0.88;
        phoneLight.intensity = 0;

        citizen.root.position.set(0.25, 0.24, 2.55);
        citizen.root.rotation.y = Math.PI * 0.36;
        citizen.headGrp.rotation.x = 0.2;
        writePadGrp.visible = false;
        citizenPhoneGrp.visible = true;
        citizen.armL.sh.rotation.set(-0.88, 0, 0.36);
        citizen.armL.el.rotation.set(-0.56, 0, 0);
        citizen.armR.sh.rotation.set(-0.88, 0, -0.36);
        citizen.armR.el.rotation.set(-0.56, 0, 0);
        alertRing.material.color.setHex(PAL.teal);
        alertRing.material.opacity = 0.7;
        alertRing.scale.set(1.15, 1.15, 1);

        camera.position.set(-1.0 + smx * 0.15, 2.25 + smy * 0.08, 6.7);
        camera.lookAt(0.95, 1.25, 1.55);
      }

      // Gentle storybook dust/pollen motes
      const isFin = t >= 28.4;
      const arr = pGeo.attributes.position.array;
      const centerX = (t >= 8.2 && t < 25.0) ? 24 : 0;
      for (let i = 0; i < pCount; i++) {
        const s = pSeeds[i];
        const ang = s.a + (isFin ? 28.4 : t) * s.sp * 0.22;
        arr[i * 3] = centerX + Math.cos(ang) * s.r;
        arr[i * 3 + 1] = 2.6 + Math.sin((isFin ? 28.4 : t) * 0.65 + s.a) * 1.1 + s.y;
        arr[i * 3 + 2] = Math.sin(ang) * s.r;
      }
      pGeo.attributes.position.needsUpdate = true;
      pMat.opacity = isFin ? 0 : 0.32;

      const oldShow = (t >= 4.8 && t < 16.8);
      els.contrastPill.classList.toggle("show", oldShow);
      if (oldShow) {
        els.contrastPill.textContent = t < 8.2
          ? (isHindi() ? "पुरानी व्यवस्था · ~15 मिनट व लंबी अर्जी" : "OLD SYSTEM · ~15 MINS HANDWRITTEN")
          : (isHindi() ? "कागज़ी ढेर · कोई ट्रैकिंग नहीं" : "OLD SYSTEM · BURIED & UNTRACKED");
      }
      els.timerPill.classList.toggle("show", t >= 25.0 && t < 28.4);
      els.liveBadge.style.opacity = t >= 28.4 ? "0" : "1";

      const finOp = t >= 28.3 ? seg(t, 28.45, 29.2) : 0;
      els.finale.style.opacity = finOp.toFixed(3);
      els.finale.classList.toggle("active", finOp > 0.5);
      if (finOp > 0.01) {
        const lP = easeOutBack(seg(t, 28.7, 29.6));
        els.fLogo.style.opacity = seg(t, 28.7, 29.1).toFixed(3);
        els.fLogo.style.transform = `scale(${lerp(0.75, 1, clamp(lP, 0, 1.06)).toFixed(3)})`;
        els.fWord.style.opacity = easeOutCubic(seg(t, 29.1, 29.9)).toFixed(3);
        els.fRule.style.transform = `scaleX(${easeOutCubic(seg(t, 29.4, 30.2)).toFixed(3)})`;
        els.fTag.style.opacity = easeOutCubic(seg(t, 29.6, 30.4)).toFixed(3);
        els.fSub.style.opacity = easeOutCubic(seg(t, 29.8, 30.6)).toFixed(3);
        els.fLine.style.opacity = easeOutCubic(seg(t, 30.0, 30.8)).toFixed(3);
        els.fCta.style.opacity = easeOutCubic(seg(t, 30.2, 31.0)).toFixed(3);
      }

      updateUi(t);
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
        animateScene(time);
      } else if (document.visibilityState === "visible") {
        animateScene(time);
      }
      renderer.render(scene, camera);
      requestAnimationFrame(loop);
    }

    els.play.addEventListener("click", () => {
      if (time >= DURATION - 0.1) time = 0;
      playing = !playing;
      lastTs = null;
      updateLang();
    });
    els.replay.addEventListener("click", () => {
      time = 0;
      playing = true;
      lastTs = null;
      activeBeat = -1;
      updateLang();
    });
    els.timeline.addEventListener("click", e => {
      const r = els.timeline.getBoundingClientRect();
      time = clamp((e.clientX - r.left) / r.width) * DURATION;
      activeBeat = -1;
      animateScene(time);
    });
    document.addEventListener("sunwai:langchange", updateLang);

    updateLang();
    animateScene(time);
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
