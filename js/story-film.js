/* =========================================================================
   SUNWAI Hero Story Film v2 ("From Paper Pile to 30-Second Proof")
   A 28-second cinematic vector motion film with articulated illustrated
   characters, 3-layer parallax depth, volumetric sunbeams, 3D fluttering
   paper flight with motion ghosts, camera shake recoil, epiphany glow,
   connector curves, shutter flash, and dual-pearl Sunwai logo reveal.
   ========================================================================= */
(function () {
  const DURATION = 28.0;
  const SCENES = [
    { start: 0.0,  end: 3.6,  key: "film_scene_1", shortEn: "Pothole",      shortHi: "गड्ढा" },
    { start: 3.6,  end: 7.0,  key: "film_scene_2", shortEn: "Paper Note",   shortHi: "कागज़ी अर्जी" },
    { start: 7.0,  end: 10.6, key: "film_scene_3", shortEn: "Lost Flight",  shortHi: "गुम होती अर्जी" },
    { start: 10.6, end: 15.0, key: "film_scene_4", shortEn: "Overload",     shortHi: "कागज़ों का ढेर" },
    { start: 15.0, end: 18.6, key: "film_scene_5", shortEn: "Mobile Site",  shortHi: "मोबाइल पोर्टल" },
    { start: 18.6, end: 22.2, key: "film_scene_6", shortEn: "Features",     shortHi: "सुविधाएँ" },
    { start: 22.2, end: 28.0, key: "film_scene_7", shortEn: "30s & Sunwai", shortHi: "30 सेकंड व सुनवाई" },
  ];

  // Smooth cinema easing library
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const lerp = (a, b, p) => a + (b - a) * p;
  const easeOutCubic = p => 1 - Math.pow(1 - p, 3);
  const easeOutExpo = p => p >= 1 ? 1 : 1 - Math.pow(2, -10 * p);
  const easeInOutCubic = p => p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  const easeInOutQuart = p => p < 0.5 ? 8 * p * p * p * p : 1 - Math.pow(-2 * p + 2, 4) / 2;
  const easeOutBack = p => {
    const c1 = 1.65, c3 = c1 + 1;
    return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
  };

  function qBez(p0, p1, p2, t) {
    const u = 1 - t;
    return {
      x: u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
      y: u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1],
    };
  }

  function tText(key, fallback) {
    return typeof window.sunwaiT === "function" ? window.sunwaiT(key) : fallback;
  }
  function isHindi() {
    return typeof window.sunwaiGetLang === "function" && window.sunwaiGetLang() === "hi";
  }

  function buildPaperStack(x, y, count, maxW, seed, accentEvery) {
    let out = "";
    for (let i = 0; i < count; i++) {
      const w = maxW - ((i * 5 + seed * 3) % 11);
      const drift = Math.sin(i * 1.7 + seed) * 4.2;
      const rot = Math.sin(i * 2.1 + seed) * 3.8;
      const py = y - i * 4.9;
      const fill = accentEvery && i % accentEvery === 0 ? "#F5E9D6" : i % 3 === 0 ? "#FBF8F1" : i % 3 === 1 ? "#EFE9DC" : "#E5DCC8";
      const stroke = accentEvery && i % accentEvery === 0 ? "#B08D50" : "#8A806E";
      out += `<g transform="translate(${(x + drift).toFixed(1)}, ${py.toFixed(1)}) rotate(${rot.toFixed(1)})">
        <rect x="${(-w / 2).toFixed(1)}" y="-4" width="${w.toFixed(1)}" height="6.8" rx="1.1" fill="${fill}" stroke="${stroke}" stroke-width="0.65"/>
        <line x1="${(-w / 2 + 5).toFixed(1)}" y1="-0.8" x2="${(w / 2 - 7).toFixed(1)}" y2="-0.8" stroke="#B6AB95" stroke-width="0.6" opacity="0.7"/>
      </g>`;
    }
    return out;
  }

  function buildDustMotes() {
    const pts = [
      [52, 46, 1.4], [118, 72, 1.1], [174, 38, 1.6], [244, 62, 1.2],
      [308, 44, 1.5], [372, 78, 1.2], [430, 52, 1.3], [92, 118, 1.0],
      [216, 108, 1.3], [344, 124, 1.1], [412, 114, 1.4],
    ];
    return pts.map(([x, y, r], i) =>
      `<circle class="hf-mote" data-bx="${x}" data-by="${y}" data-sp="${(0.5 + (i % 4) * 0.25).toFixed(2)}" data-ph="${(i * 0.9).toFixed(2)}" cx="${x}" cy="${y}" r="${r}" fill="#CEB178" opacity="0.38"/>`
    ).join("");
  }

  function buildSceneMarkup() {
    const stackLBack = buildPaperStack(72, 212, 16, 52, 3, 6);
    const stackRBack = buildPaperStack(418, 212, 17, 54, 5, 5);
    const stackL = buildPaperStack(126, 208, 20, 60, 1, 7);
    const stackR = buildPaperStack(364, 208, 21, 62, 2, 6);
    const stackMidL = buildPaperStack(174, 216, 9, 44, 4, 0);
    const stackMidR = buildPaperStack(308, 216, 11, 48, 8, 5);
    const motes = buildDustMotes();

    return `
      <svg id="hf-svg" class="hf-svg" viewBox="0 0 480 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Cinematic story of Sunwai turning paper reports into 30-second tracked civic action">
        <defs>
          <linearGradient id="hfSkyStreet" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--hf-sky-top)"/>
            <stop offset="68%" stop-color="var(--hf-sky-bot)"/>
            <stop offset="100%" stop-color="var(--hf-sidewalk)"/>
          </linearGradient>
          <linearGradient id="hfOfficeBg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--hf-office-top)"/>
            <stop offset="100%" stop-color="var(--hf-office-bot)"/>
          </linearGradient>
          <linearGradient id="hfSunBeam" x1="0" y1="0" x2="0.4" y2="1">
            <stop offset="0%" stop-color="#E5C88B" stop-opacity="0.28"/>
            <stop offset="100%" stop-color="#E5C88B" stop-opacity="0"/>
          </linearGradient>
          <linearGradient id="hfWindowBeam" x1="0.5" y1="0" x2="0.5" y2="1">
            <stop offset="0%" stop-color="#FAF6EE" stop-opacity="0.24"/>
            <stop offset="100%" stop-color="#CEB178" stop-opacity="0"/>
          </linearGradient>
          <linearGradient id="hfTealJacket" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#2B726D"/>
            <stop offset="100%" stop-color="#194643"/>
          </linearGradient>
          <linearGradient id="hfBurgundyCoat" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#84283D"/>
            <stop offset="100%" stop-color="#531725"/>
          </linearGradient>
          <linearGradient id="hfHeroGlow" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#6A1F30" stop-opacity="0.16"/>
            <stop offset="50%" stop-color="#B08D50" stop-opacity="0.16"/>
            <stop offset="100%" stop-color="#215B57" stop-opacity="0.22"/>
          </linearGradient>
          <linearGradient id="hfPhoneSheen" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0"/>
            <stop offset="48%" stop-color="#FFFFFF" stop-opacity="0.32"/>
            <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
          </linearGradient>
          <radialGradient id="hfVignette" cx="50%" cy="48%" r="72%">
            <stop offset="68%" stop-color="#182128" stop-opacity="0"/>
            <stop offset="100%" stop-color="#182128" stop-opacity="0.18"/>
          </radialGradient>
          <radialGradient id="hfEpiphanyGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#CEB178" stop-opacity="0.62"/>
            <stop offset="55%" stop-color="#5AA29D" stop-opacity="0.25"/>
            <stop offset="100%" stop-color="#5AA29D" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="hfPearlGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#FAF6EE" stop-opacity="1"/>
            <stop offset="55%" stop-color="#CEB178" stop-opacity="0.72"/>
            <stop offset="100%" stop-color="#CEB178" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="hfTealGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#FAF6EE" stop-opacity="1"/>
            <stop offset="55%" stop-color="#5AA29D" stop-opacity="0.78"/>
            <stop offset="100%" stop-color="#5AA29D" stop-opacity="0"/>
          </radialGradient>
          <clipPath id="hfClip"><rect x="0" y="0" width="480" height="280"/></clipPath>
          <clipPath id="hfScreenClip"><rect x="-35" y="-54" width="70" height="110" rx="6"/></clipPath>
          <filter id="hfSoftShadow" x="-25%" y="-25%" width="150%" height="150%">
            <feDropShadow dx="0" dy="8" stdDeviation="7" flood-color="#182128" flood-opacity="0.2"/>
          </filter>
          <filter id="hfDeepShadow" x="-25%" y="-25%" width="150%" height="150%">
            <feDropShadow dx="0" dy="12" stdDeviation="10" flood-color="#182128" flood-opacity="0.26"/>
          </filter>
        </defs>

        <g clip-path="url(#hfClip)">
          <!-- =================== ACT 1: STREET CINEMA (Beats 1 to 3) =================== -->
          <g id="hf-act-street">
            <rect x="0" y="0" width="480" height="280" fill="url(#hfSkyStreet)"/>

            <!-- Warm sun glow & volumetric rays -->
            <circle cx="388" cy="52" r="46" fill="#CEB178" opacity="0.16"/>
            <circle cx="388" cy="52" r="24" fill="#CEB178" opacity="0.34"/>
            <circle cx="388" cy="52" r="13" fill="#FAF0D7" opacity="0.65"/>
            <polygon points="370,0 448,0 260,280 148,280" fill="url(#hfSunBeam)"/>
            <polygon points="290,0 342,0 130,280 62,280" fill="url(#hfSunBeam)" opacity="0.55"/>

            <!-- Parallax Far Skyline (civic dome inspired by Lucknow heritage) -->
            <g id="hf-bg-far" fill="var(--hf-city)" opacity="0.48">
              <rect x="-10" y="138" width="52" height="68"/>
              <path d="M 48 206 L 48 148 Q 74 128 100 148 L 100 206 Z"/>
              <rect x="112" y="124" width="46" height="82"/>
              <path d="M 168 206 L 168 142 C 168 102, 238 102, 238 142 L 238 206 Z"/>
              <rect x="200" y="96" width="6" height="18"/>
              <circle cx="203" cy="94" r="3"/>
              <rect x="252" y="132" width="52" height="74"/>
              <rect x="314" y="116" width="44" height="90"/>
              <path d="M 368 206 L 368 140 Q 396 116 424 140 L 424 206 Z"/>
              <rect x="434" y="126" width="64" height="80"/>
            </g>

            <!-- Parallax Mid-ground Trees & Streetlamp -->
            <g id="hf-bg-mid">
              <g transform="translate(88, 198)">
                <rect x="-3" y="-44" width="6" height="44" fill="#5D5144"/>
                <circle cx="-12" cy="-54" r="18" fill="#2B5B53" opacity="0.65"/>
                <circle cx="10" cy="-50" r="15" fill="#214D46" opacity="0.72"/>
                <circle cx="0" cy="-64" r="16" fill="#3B6E64" opacity="0.65"/>
              </g>
              <g transform="translate(306, 198)">
                <rect x="-2.8" y="-40" width="5.6" height="40" fill="#5D5144"/>
                <circle cx="-10" cy="-48" r="16" fill="#2B5B53" opacity="0.6"/>
                <circle cx="11" cy="-46" r="14" fill="#214D46" opacity="0.65"/>
                <circle cx="1" cy="-58" r="15" fill="#3B6E64" opacity="0.6"/>
              </g>
              <!-- Heritage Streetlamp -->
              <g transform="translate(46, 84)">
                <rect x="-2.4" y="0" width="4.8" height="118" fill="var(--hf-ink)"/>
                <rect x="-6" y="108" width="12" height="10" rx="2" fill="var(--hf-ink)"/>
                <path d="M 0 2 Q 12 -14 28 -8" fill="none" stroke="var(--hf-ink)" stroke-width="3.6" stroke-linecap="round"/>
                <circle cx="29" cy="-4" r="12" fill="#CEB178" opacity="0.24"/>
                <ellipse cx="29" cy="-4" rx="6.5" ry="3.5" fill="#F2DCAA"/>
              </g>
              <g transform="translate(432, 84)">
                <rect x="-2.4" y="0" width="4.8" height="118" fill="var(--hf-ink)"/>
                <path d="M 0 2 Q -12 -14 -28 -8" fill="none" stroke="var(--hf-ink)" stroke-width="3.6" stroke-linecap="round"/>
                <circle cx="-29" cy="-4" r="11" fill="#CEB178" opacity="0.2"/>
                <ellipse cx="-29" cy="-4" rx="6" ry="3.2" fill="#F2DCAA"/>
              </g>
            </g>

            <!-- Street camera group (gentle tracking & close-up push) -->
            <g id="hf-street-cam" transform="translate(240, 150) scale(1) translate(-240, -150)">
              <!-- Sidewalk & Road with curb perspective -->
              <rect x="-40" y="198" width="560" height="22" fill="var(--hf-sidewalk)"/>
              <line x1="-40" y1="198" x2="520" y2="198" stroke="var(--rule-strong)" stroke-width="1.1"/>
              <line x1="60" y1="198" x2="48" y2="220" stroke="var(--rule-strong)" stroke-width="0.9" opacity="0.5"/>
              <line x1="180" y1="198" x2="176" y2="220" stroke="var(--rule-strong)" stroke-width="0.9" opacity="0.5"/>
              <line x1="300" y1="198" x2="306" y2="220" stroke="var(--rule-strong)" stroke-width="0.9" opacity="0.5"/>
              <line x1="420" y1="198" x2="434" y2="220" stroke="var(--rule-strong)" stroke-width="0.9" opacity="0.5"/>
              <rect x="-40" y="218" width="560" height="72" fill="var(--hf-road)"/>
              <rect x="-40" y="218" width="560" height="4" fill="#B6AB95" opacity="0.55"/>

              <!-- Pothole with cracked rim & animated puddle shimmer -->
              <g id="hf-pothole" transform="translate(226, 244)">
                <ellipse cx="0" cy="4" rx="40" ry="13" fill="#182128" opacity="0.28"/>
                <path d="M -36 1 C -31 -11, -10 -14, 10 -11 C 30 -8, 40 -1, 33 8 C 25 16, -20 17, -34 7 Z" fill="#1C252C" stroke="#534F47" stroke-width="1.5"/>
                <path d="M -24 2 C -14 -4, 8 -4, 21 2 C 10 8, -12 9, -24 2 Z" fill="#324652"/>
                <!-- Subtle crack lines -->
                <path d="M -32 0 L -46 -4 M 31 5 L 44 9 M 8 -10 L 14 -17" stroke="#3D3831" stroke-width="1.1" opacity="0.7"/>
                <ellipse id="hf-puddle-ring" cx="-2" cy="2" rx="10" ry="3.5" fill="none" stroke="#85C7C2" stroke-width="1" opacity="0.55"/>
                <!-- Alert badge -->
                <g id="hf-alert" transform="translate(0, -38)" opacity="0">
                  <circle r="13.5" fill="#6A1F30" stroke="#FAF6EE" stroke-width="2"/>
                  <rect x="-1.9" y="-7" width="3.8" height="8.5" rx="1.6" fill="#FAF6EE"/>
                  <circle cx="0" cy="5.4" r="2.1" fill="#FAF6EE"/>
                </g>
              </g>

              <!-- ===== ARTICULATED MUNICIPAL OFFICER ===== -->
              <g id="hf-officer" transform="translate(362, 206)" opacity="0">
                <ellipse cx="0" cy="14" rx="24" ry="5.2" fill="#182128" opacity="0.24"/>
                <!-- Back leg & shoe -->
                <g id="hf-off-legL" transform="translate(-7, -32)">
                  <rect x="-4.5" y="0" width="9" height="39" rx="4" fill="#182128"/>
                  <path d="M -6 37 L 7 37 C 11 37, 11 43, 6 43 L -7 43 Z" fill="#0E1419"/>
                </g>
                <!-- Front leg & shoe -->
                <g id="hf-off-legR" transform="translate(6, -32)">
                  <rect x="-4.5" y="0" width="9" height="39" rx="4" fill="#24303A"/>
                  <path d="M -6 37 L 7 37 C 11 37, 11 43, 6 43 L -7 43 Z" fill="#0E1419"/>
                </g>
                <!-- Tailored Burgundy Service Coat -->
                <path d="M -18 -78 C -18 -84, 18 -84, 18 -78 L 21 -28 C 21 -24, -21 -24, -21 -28 Z" fill="url(#hfBurgundyCoat)"/>
                <!-- Crisp shirt & lapels -->
                <path d="M -7 -82 L 0 -64 L 7 -82 Z" fill="#FAF6EE"/>
                <path d="M -2 -76 L 2 -76 L 3 -62 L 0 -58 L -3 -62 Z" fill="#182128"/>
                <!-- Brass shoulder epaulets & buttons -->
                <rect x="-18" y="-81" width="9" height="3.2" rx="1.2" fill="#CEB178"/>
                <rect x="9" y="-81" width="9" height="3.2" rx="1.2" fill="#CEB178"/>
                <circle cx="0" cy="-48" r="1.8" fill="#CEB178"/>
                <circle cx="0" cy="-38" r="1.8" fill="#CEB178"/>
                <!-- Clipboard tucked under right side -->
                <g transform="translate(15, -56) rotate(8)">
                  <rect x="-6" y="-10" width="13" height="20" rx="1.5" fill="#FAF6EE" stroke="#7B7364" stroke-width="1"/>
                  <rect x="-3" y="-11.5" width="7" height="3" rx="1" fill="#B08D50"/>
                </g>
                <!-- Articulated reaching left arm -->
                <g id="hf-officer-arm" transform="translate(-14, -72)">
                  <path d="M 0 0 Q -12 8 -22 14 L -34 10" fill="none" stroke="#6A1F30" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round"/>
                  <path d="M -33 10 C -37 8, -40 12, -37 15 C -35 17, -30 15, -31 11 Z" fill="#D4A07A"/>
                </g>
                <!-- Officer Head & Peaked Cap -->
                <g id="hf-off-head" transform="translate(0, -98)">
                  <rect x="-5" y="10" width="10" height="10" rx="3" fill="#C9946E"/>
                  <circle cx="13" cy="2" r="3.4" fill="#C9946E"/>
                  <circle cx="0" cy="0" r="14.5" fill="#D4A07A"/>
                  <!-- Side hair & peaked service cap -->
                  <path d="M -14 -4 C -14 -16, 14 -16, 14 -4 L -14 -4 Z" fill="#182128"/>
                  <path d="M -16 -5 C -14 -20, 14 -20, 16 -5 Z" fill="#24303A"/>
                  <rect x="-19" y="-6.5" width="24" height="4" rx="2" fill="#141C23"/>
                  <rect x="-5" y="-13" width="9" height="4" rx="1.2" fill="#CEB178"/>
                  <!-- Glasses + mustache + eye -->
                  <circle cx="-5" cy="1" r="3.8" fill="none" stroke="#182128" stroke-width="1.2"/>
                  <circle cx="-5" cy="1" r="1.4" fill="#182128"/>
                  <path d="M -10 -4.5 Q -5 -6.5 -1 -4.5" fill="none" stroke="#182128" stroke-width="1.3" stroke-linecap="round"/>
                  <path d="M -9 7.5 Q -4 5.2 0 7.5" fill="none" stroke="#24303A" stroke-width="2" stroke-linecap="round"/>
                </g>
              </g>

              <!-- ===== ARTICULATED CITIZEN CHARACTER ===== -->
              <g id="hf-citizen" transform="translate(120, 206)">
                <ellipse cx="0" cy="14" rx="24" ry="5.2" fill="#182128" opacity="0.24"/>
                <!-- Back arm -->
                <g id="hf-cit-armL" transform="translate(-11, -72)">
                  <path d="M 0 0 L -8 24 L -2 36" fill="none" stroke="#1B4D4A" stroke-width="7.2" stroke-linecap="round" stroke-linejoin="round"/>
                  <circle cx="-2" cy="36" r="3.9" fill="#E3B38F"/>
                </g>
                <!-- Articulated legs with crisp shoes -->
                <g id="hf-cit-legL" transform="translate(-6, -32)">
                  <rect x="-4.4" y="0" width="8.8" height="38" rx="4" fill="#1B252E"/>
                  <path d="M -5 36 L 8 36 C 12 36, 12 42, 7 42 L -6 42 Z" fill="#3D3129"/>
                </g>
                <g id="hf-cit-legR" transform="translate(6, -32)">
                  <rect x="-4.4" y="0" width="8.8" height="38" rx="4" fill="#2A3844"/>
                  <path d="M -5 36 L 8 36 C 12 36, 12 42, 7 42 L -6 42 Z" fill="#3D3129"/>
                </g>
                <!-- Crossbody satchel strap -->
                <path d="M -10 -78 L 12 -36" stroke="#B08D50" stroke-width="2.4" opacity="0.9"/>
                <!-- Tailored Forest Teal Jacket -->
                <path d="M -16 -78 C -16 -84, 16 -84, 16 -78 L 18 -30 C 18 -26, -18 -26, -18 -30 Z" fill="url(#hfTealJacket)"/>
                <!-- Warm champagne collar scarf -->
                <path d="M -9 -82 Q 0 -72 9 -82 L 7 -75 Q 0 -67 -7 -75 Z" fill="#E6CFA0"/>
                <!-- Satchel pouch at hip -->
                <g id="hf-cit-bag" transform="translate(10, -34)">
                  <rect x="-8" y="-4" width="16" height="14" rx="3" fill="#6A1F30" stroke="#B08D50" stroke-width="0.9"/>
                  <line x1="-8" y1="2" x2="8" y2="2" stroke="#CEB178" stroke-width="0.9"/>
                </g>
                <!-- Expressive Citizen Head -->
                <g id="hf-cit-head" transform="translate(0, -98)">
                  <rect x="-4.5" y="10" width="9" height="11" rx="3" fill="#D4A07A"/>
                  <circle cx="-12.5" cy="1" r="3.4" fill="#D4A07A"/>
                  <circle cx="0" cy="0" r="14.5" fill="#E3B38F"/>
                  <!-- Natural layered hair silhouette -->
                  <path d="M -14.8 -1 C -15.5 -17, 15.5 -17, 14.5 -2 C 11 -11, 2 -12, -5 -9 C -10 -7, -12 -3, -14.8 -1 Z" fill="#182128"/>
                  <path d="M -10 -10 C -4 -18, 9 -18, 12 -9" fill="none" stroke="#303E4A" stroke-width="1.4" opacity="0.6"/>
                  <!-- Expressive brow, blinking eye, rosy cheek, mouth -->
                  <path id="hf-cit-brow" d="M 2 -5.5 Q 6 -7.2 9.5 -5.2" fill="none" stroke="#182128" stroke-width="1.4" stroke-linecap="round"/>
                  <ellipse id="hf-cit-eye" cx="6" cy="-1" rx="1.8" ry="2" fill="#182128"/>
                  <circle cx="9.2" cy="3.5" r="2.6" fill="#C96F6F" opacity="0.22"/>
                  <path id="hf-cit-mouth" d="M 2 6.5 Q 6 8.2 9.2 6" fill="none" stroke="#6A1F30" stroke-width="1.6" stroke-linecap="round"/>
                </g>
                <!-- Front writing / hand-off arm -->
                <g id="hf-cit-write-arm" transform="translate(10, -70)">
                  <path d="M 0 0 Q 12 10 22 12 L 32 6" fill="none" stroke="#2B726D" stroke-width="7.8" stroke-linecap="round" stroke-linejoin="round"/>
                  <circle cx="33" cy="5.5" r="4.3" fill="#E3B38F"/>
                  <g id="hf-cit-pad" transform="translate(30, -8)" opacity="0">
                    <rect x="-13" y="-14" width="26" height="32" rx="2" fill="#FAF6EE" stroke="#6A1F30" stroke-width="1.2"/>
                    <line x1="-9" y1="-8" x2="9" y2="-8" stroke="#182128" stroke-width="1.3" stroke-linecap="round"/>
                    <line x1="-9" y1="-3" x2="9" y2="-3" stroke="#182128" stroke-width="1.3" stroke-linecap="round"/>
                    <line x1="-9" y1="2" x2="9" y2="2" stroke="#182128" stroke-width="1.3" stroke-linecap="round"/>
                    <line x1="-9" y1="7" x2="5" y2="7" stroke="#6A1F30" stroke-width="1.3" stroke-linecap="round"/>
                    <g id="hf-pen" transform="translate(-8, -8)">
                      <rect x="-1.6" y="-14" width="3.4" height="15" rx="1" fill="#6A1F30" transform="rotate(28)"/>
                      <polygon points="-1,0 1.4,0 0.2,3.4" fill="#CEB178" transform="rotate(28)"/>
                    </g>
                  </g>
                </g>
              </g>

              <!-- Focus magnifying sheet during Beat 2 writing -->
              <g id="hf-write-bubble" transform="translate(212, 82)" opacity="0" filter="url(#hfDeepShadow)">
                <rect x="-60" y="-41" width="120" height="82" rx="7" fill="#FAF6EE" stroke="#B08D50" stroke-width="1.5"/>
                <rect x="-60" y="-41" width="120" height="16" rx="7" fill="#6A1F30"/>
                <rect x="-60" y="-31" width="120" height="6" fill="#6A1F30"/>
                <text x="-48" y="-29.5" font-family="'Noto Sans', sans-serif" font-size="7.5" font-weight="700" fill="#FAF6EE" letter-spacing="0.9">LONG PAPER REPORT</text>
                <line id="hf-b-line1" x1="-48" y1="-12" x2="44" y2="-12" stroke="#24303A" stroke-width="2" stroke-linecap="round"/>
                <line id="hf-b-line2" x1="-48" y1="-1" x2="39" y2="-1" stroke="#24303A" stroke-width="2" stroke-linecap="round"/>
                <line id="hf-b-line3" x1="-48" y1="10" x2="46" y2="10" stroke="#24303A" stroke-width="2" stroke-linecap="round"/>
                <line id="hf-b-line4" x1="-48" y1="21" x2="22" y2="21" stroke="#B08D50" stroke-width="2" stroke-linecap="round"/>
                <text x="-48" y="34" font-family="'Noto Sans', sans-serif" font-size="6.4" font-weight="700" fill="#6A1F30">No tracking number</text>
                <path d="M -38 41 L -54 54 L -24 41 Z" fill="#FAF6EE" stroke="#B08D50" stroke-width="1.3"/>
                <line x1="-38" y1="41" x2="-24" y2="41" stroke="#FAF6EE" stroke-width="2.2"/>
              </g>
            </g>
          </g>

          <!-- =================== ACT 2: MUNICIPAL OFFICE ZOOM-OUT (Beats 4 to 6) =================== -->
          <g id="hf-act-office" opacity="0">
            <rect x="0" y="0" width="480" height="280" fill="url(#hfOfficeBg)"/>
            <!-- Tall arched municipal window & volumetric sun shaft -->
            <g opacity="0.65">
              <path d="M 168 112 L 168 58 C 168 18, 312 18, 312 58 L 312 112 Z" fill="var(--hf-window)" stroke="var(--rule-strong)" stroke-width="1.6"/>
              <line x1="240" y1="28" x2="240" y2="112" stroke="var(--rule-strong)" stroke-width="1.2"/>
              <line x1="168" y1="68" x2="312" y2="68" stroke="var(--rule-strong)" stroke-width="1.2"/>
            </g>
            <polygon points="168,68 312,68 394,280 86,280" fill="url(#hfWindowBeam)"/>

            <!-- Camera group with zoom-out + screen-shake impact -->
            <g id="hf-office-cam" transform="translate(240, 150) scale(1) translate(-240, -150)">
              <!-- Back towering paper stacks -->
              <g>${stackLBack}${stackRBack}</g>

              <!-- Epiphany warm halo behind boss when waking up -->
              <circle id="hf-epiphany" cx="240" cy="136" r="95" fill="url(#hfEpiphanyGlow)" opacity="0"/>

              <!-- ===== ARTICULATED MUNICIPAL HEAD (BUREAU CHIEF) ===== -->
              <g id="hf-head-char" transform="translate(240, 180)">
                <!-- Tall executive chair -->
                <rect x="-38" y="-70" width="76" height="76" rx="14" fill="#182128" stroke="#2D3944" stroke-width="1.5"/>
                <rect x="-32" y="-64" width="64" height="64" rx="10" fill="#202B35"/>
                <!-- Tailored slate waistcoat & crisp shirt -->
                <path d="M -42 26 C -42 -16, 42 -16, 42 26 Z" fill="#2B3945"/>
                <path d="M -12 -8 L 0 18 L 12 -8 Z" fill="#FAF6EE"/>
                <path d="M -3 -2 L 3 -2 L 5 18 L 0 24 L -5 18 Z" fill="#6A1F30"/>
                <!-- Rolled sleeves on desk -->
                <ellipse id="hf-boss-sleeveL" cx="-34" cy="16" rx="11" ry="8" fill="#FAF6EE" stroke="#2B3945" stroke-width="1.5"/>
                <ellipse id="hf-boss-sleeveR" cx="34" cy="16" rx="11" ry="8" fill="#FAF6EE" stroke="#2B3945" stroke-width="1.5"/>

                <!-- Articulated Head Group (drops onto desk with squash & recoil!) -->
                <g id="hf-boss-head-wrap" transform="translate(0, -22)">
                  <rect x="-7.5" y="6" width="15" height="15" rx="4" fill="#C9946E"/>
                  <circle cx="-22" cy="-12" r="4.2" fill="#C9946E"/>
                  <circle cx="22" cy="-12" r="4.2" fill="#C9946E"/>
                  <circle cx="0" cy="-14" r="22.5" fill="#D9A883"/>
                  <!-- Distinguished graying hair -->
                  <path d="M -22.5 -16 C -23 -40, 23 -40, 22.5 -16 C 17 -30, -17 -30, -22.5 -16 Z" fill="#25303A"/>
                  <path d="M -18 -20 C -14 -32, 14 -32, 18 -20" fill="none" stroke="#8F98A0" stroke-width="1.6" opacity="0.55"/>
                  <!-- Animated Eyebrows -->
                  <path id="hf-boss-browL" d="M -13 -19 Q -8 -22 -4 -18" fill="none" stroke="#182128" stroke-width="2" stroke-linecap="round"/>
                  <path id="hf-boss-browR" d="M 4 -18 Q 8 -22 13 -19" fill="none" stroke="#182128" stroke-width="2" stroke-linecap="round"/>
                  <!-- Reading Glasses (slip askew on bang!) -->
                  <g id="hf-boss-glasses" transform="translate(0, 0)">
                    <circle cx="-8.5" cy="-11" r="6" fill="#FAF6EE" fill-opacity="0.16" stroke="#182128" stroke-width="1.6"/>
                    <circle cx="8.5" cy="-11" r="6" fill="#FAF6EE" fill-opacity="0.16" stroke="#182128" stroke-width="1.6"/>
                    <line x1="-2.5" y1="-11" x2="2.5" y2="-11" stroke="#182128" stroke-width="1.5"/>
                  </g>
                  <!-- Eyes & Mouth -->
                  <ellipse id="hf-boss-eyeL" cx="-8.5" cy="-11" rx="2" ry="2.2" fill="#182128"/>
                  <ellipse id="hf-boss-eyeR" cx="8.5" cy="-11" rx="2" ry="2.2" fill="#182128"/>
                  <path d="M -11 -2 C -4 -4, 4 -4, 11 -2" fill="none" stroke="#2D3740" stroke-width="2.2" stroke-linecap="round"/>
                  <path id="hf-boss-mouth" d="M -6 3 Q 0 -1 6 3" fill="none" stroke="#6A1F30" stroke-width="2" stroke-linecap="round"/>
                  <!-- Hands clutching head during overload -->
                  <g id="hf-boss-hands" opacity="0">
                    <path d="M -27 -2 C -32 -14, -22 -26, -18 -14 Z" fill="#D9A883" stroke="#C08962" stroke-width="0.9"/>
                    <path d="M 27 -2 C 32 -14, 22 -26, 18 -14 Z" fill="#D9A883" stroke="#C08962" stroke-width="0.9"/>
                  </g>
                </g>

                <!-- Impact sparks & epiphany rays -->
                <g id="hf-head-impact" transform="translate(0, -54)" opacity="0">
                  <circle cx="-26" cy="4" r="3.4" fill="#B08D50"/>
                  <circle cx="26" cy="2" r="3.6" fill="#6A1F30"/>
                  <circle cx="0" cy="-12" r="4" fill="#215B57"/>
                  <path d="M -18 -2 L -28 -10 M 18 -2 L 28 -10 M 0 -18 L 0 -28" stroke="#CEB178" stroke-width="2.2" stroke-linecap="round"/>
                </g>
              </g>

              <!-- Executive Desk -->
              <g>
                <rect x="54" y="206" width="372" height="15" rx="2.5" fill="#2A3640"/>
                <rect x="68" y="221" width="344" height="66" fill="#182128"/>
                <rect x="68" y="221" width="344" height="3.2" fill="#B08D50" opacity="0.72"/>
                <rect x="206" y="236" width="68" height="20" rx="2" fill="#202B35" stroke="#B08D50" stroke-width="0.9"/>
                <text x="240" y="249" text-anchor="middle" font-family="'Noto Serif', Georgia, serif" font-size="7.5" fill="#E6CFA0" letter-spacing="0.8">WARD DESK</text>
                <!-- Impact dust puffs -->
                <g id="hf-desk-puff" transform="translate(240, 206)" opacity="0">
                  <circle cx="-34" cy="-5" r="9" fill="#EAE2D2" opacity="0.75"/>
                  <circle cx="34" cy="-5" r="9" fill="#EAE2D2" opacity="0.75"/>
                  <circle cx="-14" cy="-10" r="6" fill="#FAF6EE" opacity="0.85"/>
                  <circle cx="14" cy="-10" r="6" fill="#FAF6EE" opacity="0.85"/>
                </g>
              </g>

              <!-- Foreground towering paper stacks -->
              <g>${stackL}${stackR}${stackMidL}${stackMidR}</g>

              <!-- Landed report on top of the right stack -->
              <g id="hf-landed-sheet" transform="translate(364, 102) rotate(6)" opacity="0">
                <rect x="-25" y="-11" width="50" height="9" rx="1.2" fill="#FAF6EE" stroke="#6A1F30" stroke-width="1.4"/>
              </g>

              <!-- Slow drifting papers -->
              <g id="hf-falling-papers" opacity="0">
                <rect x="148" y="42" width="24" height="17" rx="1.2" fill="#FAF6EE" stroke="#7B7364" stroke-width="0.9" transform="rotate(-18 160 50)"/>
                <rect x="314" y="34" width="21" height="15" rx="1.2" fill="#EFE9DC" stroke="#7B7364" stroke-width="0.9" transform="rotate(24 324 42)"/>
                <rect x="196" y="24" width="19" height="14" rx="1.2" fill="#FAF6EE" stroke="#6A1F30" stroke-width="0.9" transform="rotate(14 205 31)"/>
              </g>

              <!-- Delicate brass connector curves (Beat 6) -->
              <g id="hf-connectors" fill="none" stroke="#B08D50" stroke-width="1.35" opacity="0">
                <path d="M 196 112 Q 172 96 156 84"/>
                <path d="M 284 112 Q 308 96 324 84"/>
                <path d="M 196 162 Q 172 174 156 186"/>
                <path d="M 284 162 Q 308 174 324 186"/>
              </g>

              <!-- Organized Smartphone (Beats 5 & 6) -->
              <g id="hf-phone" transform="translate(240, 136) scale(0.01)" opacity="0" filter="url(#hfDeepShadow)">
                <circle r="72" fill="none" stroke="#215B57" stroke-width="1.4" opacity="0.28"/>
                <circle r="86" fill="none" stroke="#B08D50" stroke-width="1" opacity="0.22"/>
                <rect x="-41" y="-66" width="82" height="132" rx="13" fill="#182128" stroke="#B08D50" stroke-width="2.1"/>
                <rect x="-14" y="-60" width="28" height="3.2" rx="1.6" fill="#2F3B45"/>
                <rect x="-35" y="-54" width="70" height="110" rx="6" fill="#F6F2EA"/>
                <g clip-path="url(#hfScreenClip)">
                  <rect x="-35" y="-54" width="70" height="18" fill="#6A1F30"/>
                  <text x="-28" y="-42" font-family="'Noto Serif', Georgia, serif" font-size="8.6" font-weight="700" fill="#FAF6EE">Sunwai</text>
                  <circle cx="26" cy="-45" r="2.6" fill="#5AA29D"/>
                  <g id="hf-row-1" transform="translate(0, -28)">
                    <rect x="-30" y="0" width="60" height="19" rx="3" fill="#FFFFFF" stroke="#DCD5C6" stroke-width="0.8"/>
                    <rect x="-26" y="4" width="11" height="11" rx="2" fill="#6A1F30" opacity="0.88"/>
                    <rect x="-11" y="5" width="28" height="3.5" rx="1.5" fill="#182128"/>
                    <rect x="-11" y="11" width="18" height="2.6" rx="1.3" fill="#7B7364"/>
                    <circle cx="22" cy="9.5" r="3" fill="#215B57"/>
                  </g>
                  <g id="hf-row-2" transform="translate(0, -5)">
                    <rect x="-30" y="0" width="60" height="19" rx="3" fill="#FFFFFF" stroke="#DCD5C6" stroke-width="0.8"/>
                    <rect x="-26" y="4" width="11" height="11" rx="2" fill="#B08D50" opacity="0.92"/>
                    <rect x="-11" y="5" width="30" height="3.5" rx="1.5" fill="#182128"/>
                    <rect x="-11" y="11" width="22" height="2.6" rx="1.3" fill="#7B7364"/>
                    <circle cx="22" cy="9.5" r="3" fill="#B08D50"/>
                  </g>
                  <g id="hf-row-3" transform="translate(0, 18)">
                    <rect x="-30" y="0" width="60" height="19" rx="3" fill="#FFFFFF" stroke="#DCD5C6" stroke-width="0.8"/>
                    <rect x="-26" y="4" width="11" height="11" rx="2" fill="#215B57" opacity="0.92"/>
                    <rect x="-11" y="5" width="26" height="3.5" rx="1.5" fill="#182128"/>
                    <rect x="-11" y="11" width="20" height="2.6" rx="1.3" fill="#7B7364"/>
                    <circle cx="22" cy="9.5" r="3" fill="#215B57"/>
                  </g>
                  <rect x="-30" y="42" width="60" height="9" rx="2" fill="#215B57" opacity="0.14"/>
                  <text x="0" y="48.5" text-anchor="middle" font-family="'Noto Sans', sans-serif" font-size="5.5" font-weight="700" fill="#215B57">ALL WARDS SORTED</text>
                  <!-- Subtle glass sheen sweep -->
                  <rect id="hf-phone-sheen" x="-80" y="-60" width="34" height="130" fill="url(#hfPhoneSheen)" transform="skewX(-18)"/>
                </g>
              </g>

              <!-- 4 Generously Spaced Pop-out Feature Cards (Beat 6) -->
              <g id="hf-pop-1" transform="translate(94, 84)" opacity="0" filter="url(#hfSoftShadow)">
                <rect x="-60" y="-20" width="120" height="40" rx="6" fill="#FAF6EE" stroke="#6A1F30" stroke-width="1.3"/>
                <circle cx="-42" cy="0" r="10.5" fill="#6A1F30"/>
                <circle cx="-42" cy="0" r="3.6" fill="#FAF6EE"/>
                <text x="-25" y="-3" font-family="'Noto Sans', sans-serif" font-size="8.6" font-weight="700" fill="#182128">Photo &amp; GPS</text>
                <text x="-25" y="9" font-family="'Noto Sans', sans-serif" font-size="7" fill="#5D6973">Exact pothole pin</text>
              </g>
              <g id="hf-pop-2" transform="translate(386, 84)" opacity="0" filter="url(#hfSoftShadow)">
                <rect x="-60" y="-20" width="120" height="40" rx="6" fill="#FAF6EE" stroke="#B08D50" stroke-width="1.3"/>
                <circle cx="-42" cy="0" r="10.5" fill="#B08D50"/>
                <path d="M -46 0 L -38 0 M -41 -3 L -38 0 L -41 3" fill="none" stroke="#FAF6EE" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
                <text x="-25" y="-3" font-family="'Noto Sans', sans-serif" font-size="8.6" font-weight="700" fill="#182128">Ward Routing</text>
                <text x="-25" y="9" font-family="'Noto Sans', sans-serif" font-size="7" fill="#5D6973">Right officer fast</text>
              </g>
              <g id="hf-pop-3" transform="translate(94, 186)" opacity="0" filter="url(#hfSoftShadow)">
                <rect x="-60" y="-20" width="120" height="40" rx="6" fill="#FAF6EE" stroke="#24303A" stroke-width="1.3"/>
                <circle cx="-42" cy="0" r="10.5" fill="#24303A"/>
                <rect x="-46" y="-4" width="8" height="2" rx="1" fill="#FAF6EE"/>
                <rect x="-46" y="0" width="8" height="2" rx="1" fill="#CEB178"/>
                <rect x="-46" y="4" width="5" height="2" rx="1" fill="#5AA29D"/>
                <text x="-25" y="-3" font-family="'Noto Sans', sans-serif" font-size="8.6" font-weight="700" fill="#182128">Live Queue</text>
                <text x="-25" y="9" font-family="'Noto Sans', sans-serif" font-size="7" fill="#5D6973">Zero lost reports</text>
              </g>
              <g id="hf-pop-4" transform="translate(386, 186)" opacity="0" filter="url(#hfSoftShadow)">
                <rect x="-60" y="-20" width="120" height="40" rx="6" fill="#FAF6EE" stroke="#215B57" stroke-width="1.3"/>
                <circle cx="-42" cy="0" r="10.5" fill="#215B57"/>
                <path d="M -46 0 L -43 3 L -38 -3" fill="none" stroke="#FAF6EE" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
                <text x="-25" y="-3" font-family="'Noto Sans', sans-serif" font-size="8.6" font-weight="700" fill="#182128">Citizen Proof</text>
                <text x="-25" y="9" font-family="'Noto Sans', sans-serif" font-size="7" fill="#5D6973">Verified closure</text>
              </g>
            </g>
          </g>

          <!-- ========= CURVED 3D FLUTTERING PAPER FLIGHT + MOTION GHOSTS ========= -->
          <path id="hf-flight-trail" d="M 314 132 Q 248 -14 364 102" fill="none" stroke="#CEB178" stroke-width="2" stroke-linecap="round" opacity="0"/>
          <g id="hf-ghost-2" opacity="0"><rect x="-17" y="-21" width="34" height="42" rx="2" fill="#FAF6EE" stroke="#B08D50" stroke-width="1"/></g>
          <g id="hf-ghost-1" opacity="0"><rect x="-17" y="-21" width="34" height="42" rx="2" fill="#FAF6EE" stroke="#B08D50" stroke-width="1"/></g>
          <g id="hf-flying-paper" transform="translate(188, 128)" opacity="0" filter="url(#hfDeepShadow)">
            <rect x="-18" y="-22" width="36" height="44" rx="2" fill="#FAF6EE" stroke="#6A1F30" stroke-width="1.5"/>
            <line x1="-11" y1="-12" x2="11" y2="-12" stroke="#182128" stroke-width="1.8"/>
            <line x1="-11" y1="-5" x2="11" y2="-5" stroke="#182128" stroke-width="1.6"/>
            <line x1="-11" y1="2" x2="11" y2="2" stroke="#182128" stroke-width="1.6"/>
            <line x1="-11" y1="9" x2="4" y2="9" stroke="#6A1F30" stroke-width="1.6"/>
          </g>

          <!-- =================== ACT 3: SLIDE TO CITIZEN + 30S ONLINE (Beat 7a) =================== -->
          <g id="hf-act-citizen-online" transform="translate(480, 0)" opacity="0">
            <rect x="0" y="0" width="480" height="280" fill="url(#hfSkyStreet)"/>
            <polygon points="340,0 430,0 240,280 120,280" fill="url(#hfSunBeam)"/>
            <rect x="0" y="198" width="480" height="22" fill="var(--hf-sidewalk)"/>
            <rect x="0" y="218" width="480" height="62" fill="var(--hf-road)"/>
            <!-- Fresh smooth repaired road patch with subtle verified sheen -->
            <ellipse cx="144" cy="242" rx="36" ry="12" fill="#215B57" opacity="0.22"/>
            <ellipse cx="144" cy="242" rx="24" ry="7.5" fill="#46525C"/>

            <!-- Happy Citizen snapping & tracking online -->
            <g transform="translate(122, 206)">
              <ellipse cx="0" cy="14" rx="24" ry="5.2" fill="#182128" opacity="0.22"/>
              <g transform="translate(-6, -32)"><rect x="-4.4" y="0" width="8.8" height="38" rx="4" fill="#1B252E"/><path d="M -5 36 L 8 36 C 12 36, 12 42, 7 42 L -6 42 Z" fill="#3D3129"/></g>
              <g transform="translate(6, -32)"><rect x="-4.4" y="0" width="8.8" height="38" rx="4" fill="#2A3844"/><path d="M -5 36 L 8 36 C 12 36, 12 42, 7 42 L -6 42 Z" fill="#3D3129"/></g>
              <path d="M -16 -78 C -16 -84, 16 -84, 16 -78 L 18 -30 C 18 -26, -18 -26, -18 -30 Z" fill="url(#hfTealJacket)"/>
              <path d="M -9 -82 Q 0 -72 9 -82 L 7 -75 Q 0 -67 -7 -75 Z" fill="#E6CFA0"/>
              <g transform="translate(0, -98)">
                <rect x="-4.5" y="10" width="9" height="11" rx="3" fill="#D4A07A"/>
                <circle cx="-12.5" cy="1" r="3.4" fill="#D4A07A"/>
                <circle cx="0" cy="0" r="14.5" fill="#E3B38F"/>
                <path d="M -14.8 -1 C -15.5 -17, 15.5 -17, 14.5 -2 C 11 -11, 2 -12, -5 -9 C -10 -7, -12 -3, -14.8 -1 Z" fill="#182128"/>
                <path d="M 2 -5.8 Q 6 -8 9.5 -5.8" fill="none" stroke="#182128" stroke-width="1.4" stroke-linecap="round"/>
                <ellipse cx="6" cy="-1" rx="1.8" ry="2" fill="#182128"/>
                <path d="M 1 5 Q 6 10 10.5 5" fill="none" stroke="#6A1F30" stroke-width="1.8" stroke-linecap="round"/>
              </g>
              <path d="M 10 -70 L 30 -60 L 40 -70" fill="none" stroke="#2B726D" stroke-width="7.8" stroke-linecap="round" stroke-linejoin="round"/>
              <circle cx="41" cy="-70" r="4.2" fill="#E3B38F"/>
              <rect x="37" y="-88" width="15" height="26" rx="3.2" fill="#182128" stroke="#B08D50" stroke-width="1.3"/>
              <rect x="39" y="-85" width="11" height="19" rx="1.6" fill="#5AA29D"/>
              <!-- Camera shutter flash burst -->
              <circle id="hf-shutter-flash" cx="44" cy="-78" r="24" fill="#FAF6EE" opacity="0"/>
            </g>

            <!-- Live 30s submission & tracking card -->
            <g transform="translate(310, 134)" filter="url(#hfDeepShadow)">
              <rect x="-112" y="-66" width="224" height="132" rx="8" fill="#FAF6EE" stroke="#215B57" stroke-width="1.6"/>
              <rect x="-112" y="-66" width="224" height="26" rx="8" fill="#215B57"/>
              <rect x="-112" y="-48" width="224" height="8" fill="#215B57"/>
              <text x="-98" y="-49" font-family="'Noto Sans', sans-serif" font-size="9" font-weight="700" fill="#FAF6EE" letter-spacing="0.8">ONLINE REPORT · 30 SECONDS</text>
              <circle cx="96" cy="-53" r="4" fill="#CEB178"/>
              <text x="-98" y="-22" font-family="'Noto Serif', Georgia, serif" font-size="14" font-weight="700" fill="#182128">Ticket #SNW-4490</text>
              <text x="-98" y="-6" font-family="'Noto Sans', sans-serif" font-size="9.5" fill="#5D6973">Pothole pinned · Ward 12, Gomti Nagar</text>
              <rect x="-98" y="12" width="196" height="6" rx="3" fill="#E3DACB"/>
              <rect id="hf-30s-fill" x="-98" y="12" width="196" height="6" rx="3" fill="#215B57"/>
              <g font-family="'Noto Sans', sans-serif" font-size="8" font-weight="700" fill="#182128">
                <text x="-98" y="34">Filed</text>
                <text x="-38" y="34">Routed</text>
                <text x="26" y="34">Fixing</text>
                <text x="98" y="34" text-anchor="end" fill="#215B57">Verified</text>
              </g>
              <rect x="-98" y="44" width="102" height="15" rx="3" fill="#6A1F30" opacity="0.1"/>
              <text x="-47" y="54.5" text-anchor="middle" font-family="'Noto Sans', sans-serif" font-size="7.5" font-weight="700" fill="#6A1F30">No paper lost</text>
              <rect x="12" y="44" width="86" height="15" rx="3" fill="#215B57" opacity="0.14"/>
              <text x="55" y="54.5" text-anchor="middle" font-family="'Noto Sans', sans-serif" font-size="7.5" font-weight="700" fill="#215B57">Live tracking</text>
            </g>
          </g>

          <!-- Floating atmospheric dust motes -->
          <g id="hf-motes" pointer-events="none">${motes}</g>

          <!-- =================== FINALE: SUNWAI LOGO POP-OUT (Beat 7b) =================== -->
          <g id="hf-act-logo" opacity="0">
            <rect x="0" y="0" width="480" height="280" fill="var(--surface)"/>
            <rect x="0" y="0" width="480" height="280" fill="url(#hfHeroGlow)"/>
            <circle id="hf-fin-ring1" cx="240" cy="112" r="56" fill="none" stroke="#B08D50" stroke-width="1.4" opacity="0"/>
            <circle id="hf-fin-ring2" cx="240" cy="112" r="56" fill="none" stroke="#215B57" stroke-width="1.4" opacity="0"/>
            <circle id="hf-fin-ring3" cx="240" cy="112" r="56" fill="none" stroke="#6A1F30" stroke-width="1.4" opacity="0"/>

            <g id="hf-fin-seal" transform="translate(240, 112) scale(0.1)" filter="url(#hfDeepShadow)">
              <g transform="translate(-48, -48)">
                <rect x="4" y="4" width="88" height="88" rx="22" fill="#182128" stroke="#B08D50" stroke-width="2.5"/>
                <rect x="9.5" y="9.5" width="77" height="77" rx="17" fill="none" stroke="#FAF6EE" stroke-width="0.9" opacity="0.18"/>
                <path d="M 22 39 A 27 27 0 0 1 48 20" fill="none" stroke="#CEB178" stroke-width="3.2" stroke-linecap="round"/>
                <path d="M 74 57 A 27 27 0 0 1 48 76" fill="none" stroke="#CEB178" stroke-width="3.2" stroke-linecap="round"/>
                <path id="hf-fin-arc-top" d="M 65 32 C 56 21, 33 21, 31.5 36 C 30.5 46, 42 47, 48 48" fill="none" stroke="#B84B62" stroke-width="11" stroke-linecap="round"/>
                <path id="hf-fin-arc-bot" d="M 31 64 C 40 75, 63 75, 64.5 60 C 65.5 50, 54 49, 48 48" fill="none" stroke="#5AA29D" stroke-width="11" stroke-linecap="round"/>
                <g>
                  <circle r="7" fill="url(#hfPearlGlow)"/><circle r="2.4" fill="#FAF6EE"/>
                  <animateMotion dur="3.6s" repeatCount="indefinite" path="M 65 32 C 56 21, 33 21, 31.5 36 C 30.5 46, 42 47, 48 48 C 54 49, 65.5 50, 64.5 60 C 63 75, 40 75, 31 64"/>
                </g>
                <g>
                  <circle r="6.4" fill="url(#hfTealGlow)"/><circle r="2.2" fill="#FAF6EE"/>
                  <animateMotion dur="3.6s" begin="-1.8s" repeatCount="indefinite" path="M 31 64 C 40 75, 63 75, 64.5 60 C 65.5 50, 54 49, 48 48 C 42 47, 30.5 46, 31.5 36 C 33 21, 56 21, 65 32"/>
                </g>
                <circle cx="48" cy="48" r="8.2" fill="#182128" stroke="#CEB178" stroke-width="2.4"/>
                <path d="M 44.5 48.2 L 47 50.6 L 51.8 45.6" fill="none" stroke="#FAF6EE" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
              </g>
            </g>

            <g id="hf-fin-text" opacity="0" transform="translate(240, 198)">
              <text text-anchor="middle" font-family="'Noto Serif', Georgia, serif" font-size="38" font-weight="700" fill="var(--slate-strong)">Sunwai</text>
              <line id="hf-fin-line" x1="-88" y1="14" x2="88" y2="14" stroke="#B08D50" stroke-width="1.8"/>
              <text y="34" text-anchor="middle" font-family="'Noto Serif', Georgia, serif" font-style="italic" font-size="13.5" fill="var(--teal)">Because you deserve an answer.</text>
              <text y="52" text-anchor="middle" font-family="'Noto Sans', sans-serif" font-size="8.5" font-weight="700" letter-spacing="2" fill="var(--slate-muted)">CIVIC HEARING · CITIZEN TO WARD</text>
            </g>
          </g>

          <!-- Subtle Cinema Vignette -->
          <rect x="0" y="0" width="480" height="280" fill="url(#hfVignette)" pointer-events="none"/>
        </g>
      </svg>
    `;
  }

  function init() {
    const mount = document.getElementById("hf-mount");
    if (!mount) return;
    mount.innerHTML = buildSceneMarkup();

    const $ = id => document.getElementById(id);
    const els = {
      actStreet: $("hf-act-street"),
      streetCam: $("hf-street-cam"),
      bgFar: $("hf-bg-far"),
      bgMid: $("hf-bg-mid"),
      puddleRing: $("hf-puddle-ring"),
      potholeAlert: $("hf-alert"),
      officer: $("hf-officer"),
      officerArm: $("hf-officer-arm"),
      offHead: $("hf-off-head"),
      citizen: $("hf-citizen"),
      citLegL: $("hf-cit-legL"),
      citLegR: $("hf-cit-legR"),
      citArmL: $("hf-cit-armL"),
      citBag: $("hf-cit-bag"),
      citHead: $("hf-cit-head"),
      citEye: $("hf-cit-eye"),
      citBrow: $("hf-cit-brow"),
      citMouth: $("hf-cit-mouth"),
      citPad: $("hf-cit-pad"),
      pen: $("hf-pen"),
      writeBubble: $("hf-write-bubble"),
      bLines: [$("hf-b-line1"), $("hf-b-line2"), $("hf-b-line3"), $("hf-b-line4")],
      flightTrail: $("hf-flight-trail"),
      flyingPaper: $("hf-flying-paper"),
      ghost1: $("hf-ghost-1"),
      ghost2: $("hf-ghost-2"),
      actOffice: $("hf-act-office"),
      officeCam: $("hf-office-cam"),
      epiphany: $("hf-epiphany"),
      bossHead: $("hf-boss-head-wrap"),
      bossBrowL: $("hf-boss-browL"),
      bossBrowR: $("hf-boss-browR"),
      bossGlasses: $("hf-boss-glasses"),
      bossEyeL: $("hf-boss-eyeL"),
      bossEyeR: $("hf-boss-eyeR"),
      bossMouth: $("hf-boss-mouth"),
      bossHands: $("hf-boss-hands"),
      headImpact: $("hf-head-impact"),
      deskPuff: $("hf-desk-puff"),
      landedSheet: $("hf-landed-sheet"),
      fallingPapers: $("hf-falling-papers"),
      connectors: $("hf-connectors"),
      phone: $("hf-phone"),
      phoneSheen: $("hf-phone-sheen"),
      rows: [$("hf-row-1"), $("hf-row-2"), $("hf-row-3")],
      pops: [$("hf-pop-1"), $("hf-pop-2"), $("hf-pop-3"), $("hf-pop-4")],
      actCitizenOnline: $("hf-act-citizen-online"),
      shutterFlash: $("hf-shutter-flash"),
      fill30: $("hf-30s-fill"),
      actLogo: $("hf-act-logo"),
      finSeal: $("hf-fin-seal"),
      finText: $("hf-fin-text"),
      finLine: $("hf-fin-line"),
      finRings: [$("hf-fin-ring1"), $("hf-fin-ring2"), $("hf-fin-ring3")],
      motes: Array.from(document.querySelectorAll(".hf-mote")),
      caption: $("hf-caption"),
      sceneTag: $("hf-scene-tag"),
      progress: $("hf-progress-fill"),
      scrubber: $("hf-scrubber"),
      playBtn: $("hf-play-btn"),
      replayBtn: $("hf-replay-btn"),
      dotsWrap: $("hf-scene-dots"),
    };

    const renderDots = () => {
      if (!els.dotsWrap) return;
      els.dotsWrap.innerHTML = SCENES.map((s, i) =>
        `<button type="button" class="hf-dot" data-idx="${i}" title="${isHindi() ? s.shortHi : s.shortEn}" aria-label="Jump to scene ${i + 1}: ${s.shortEn}"></button>`
      ).join("");
      els.dotsWrap.querySelectorAll(".hf-dot").forEach(btn => {
        btn.addEventListener("click", () => {
          time = SCENES[Number(btn.getAttribute("data-idx"))].start + 0.12;
          render(time);
        });
      });
    };
    renderDots();

    const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let time = prefersReduced ? 26.2 : 0;
    let playing = !prefersReduced;
    let lastTs = null;
    let activeScene = -1;

    function updatePlayLabel() {
      if (!els.playBtn) return;
      els.playBtn.textContent = playing ? tText("film_pause", "Pause") : tText("film_play", "Play");
      els.playBtn.setAttribute("aria-pressed", String(playing));
    }

    function updateCaption(t) {
      let idx = SCENES.findIndex(s => t >= s.start && t < s.end);
      if (idx === -1) idx = SCENES.length - 1;
      if (idx !== activeScene) {
        activeScene = idx;
        if (els.caption) {
          els.caption.textContent = tText(SCENES[idx].key, SCENES[idx].shortEn);
          els.caption.style.animation = "none";
          void els.caption.offsetWidth;
          els.caption.style.animation = "pageEnter 0.32s var(--ease) both";
        }
        if (els.sceneTag) {
          els.sceneTag.textContent = `${String(idx + 1).padStart(2, "0")} / 07 · ${isHindi() ? SCENES[idx].shortHi : SCENES[idx].shortEn}`;
        }
        els.dotsWrap?.querySelectorAll(".hf-dot").forEach((d, i) => d.classList.toggle("active", i === idx));
      }
      if (els.progress) {
        els.progress.style.width = `${(clamp(t / DURATION) * 100).toFixed(2)}%`;
      }
    }

    function placePaperFlutter(el, pos, angleDeg, scaleX, baseScale, opacity) {
      el.setAttribute("opacity", String(opacity));
      el.setAttribute("transform", `translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)}) rotate(${angleDeg.toFixed(1)}) scale(${(scaleX * baseScale).toFixed(2)}, ${baseScale.toFixed(2)})`);
    }

    function render(t) {
      // Gentle atmospheric dust motes drifting across all scenes
      els.motes.forEach(m => {
        const bx = Number(m.getAttribute("data-bx"));
        const by = Number(m.getAttribute("data-by"));
        const sp = Number(m.getAttribute("data-sp"));
        const ph = Number(m.getAttribute("data-ph"));
        m.setAttribute("cx", (bx + Math.sin(t * sp + ph) * 8).toFixed(1));
        m.setAttribute("cy", (by + Math.cos(t * sp * 0.7 + ph) * 5).toFixed(1));
      });

      // === ACT 1: STREET CINEMA (0..10.6s) ===
      const streetVisible = t < 10.7;
      els.actStreet.setAttribute("opacity", streetVisible ? String(1 - seg(t, 9.8, 10.6)) : "0");

      if (streetVisible) {
        // Gentle tracking & writing close-up camera
        const trackIn = easeInOutCubic(seg(t, 0, 2.3));
        const writePush = easeInOutCubic(seg(t, 3.3, 4.2)) - easeInOutCubic(seg(t, 6.4, 7.2));
        const sCamScale = 1 + trackIn * 0.05 + writePush * 0.08;
        const sCamX = lerp(-12, 8, trackIn) + writePush * 16;
        els.streetCam.setAttribute("transform", `translate(${(240 + sCamX).toFixed(1)}, 150) scale(${sCamScale.toFixed(3)}) translate(-240, -150)`);
        els.bgFar.setAttribute("transform", `translate(${(lerp(8, -10, trackIn)).toFixed(1)}, 0)`);
        els.bgMid.setAttribute("transform", `translate(${(lerp(16, -20, trackIn)).toFixed(1)}, 0)`);

        // Pothole puddle shimmer
        const rip = (t * 0.9) % 1;
        els.puddleRing.setAttribute("rx", (6 + rip * 18).toFixed(1));
        els.puddleRing.setAttribute("ry", (2 + rip * 5.2).toFixed(1));
        els.puddleRing.setAttribute("opacity", ((1 - rip) * 0.55).toFixed(2));

        // Citizen articulated walk cycle (0..2.2s)
        const walkP = easeOutCubic(seg(t, 0, 2.2));
        const isWalking = t < 2.15;
        const citX = lerp(38, 138, walkP);
        const stride = isWalking ? Math.sin(t * 9.5) : 0;
        const bob = isWalking ? Math.abs(Math.sin(t * 9.5)) * 4.2 : Math.sin(t * 2.2) * 0.8;
        els.citizen.setAttribute("transform", `translate(${citX.toFixed(1)}, ${(206 - bob).toFixed(1)})`);
        els.citLegL.setAttribute("transform", `translate(-6, -32) rotate(${(stride * 22).toFixed(1)})`);
        els.citLegR.setAttribute("transform", `translate(6, -32) rotate(${(-stride * 22).toFixed(1)})`);
        els.citArmL.setAttribute("transform", `translate(-11, -72) rotate(${(-stride * 24).toFixed(1)})`);
        els.citBag.setAttribute("transform", `translate(10, -34) rotate(${(stride * 6).toFixed(1)})`);

        // Natural eye blink & expressive head tilt
        const blinking = (t % 3.7) > 3.55;
        els.citEye.setAttribute("ry", blinking ? "0.25" : "2.0");
        const lookDown = easeInOutCubic(seg(t, 1.9, 2.6)) - easeInOutCubic(seg(t, 6.8, 7.5));
        els.citHead.setAttribute("transform", `translate(0, -98) rotate(${(lookDown * 18).toFixed(1)})`);
        els.citBrow.setAttribute("d", t >= 1.9 && t < 3.6 ? "M 2 -8 Q 6 -10.5 9.5 -7.5" : "M 2 -5.5 Q 6 -7.2 9.5 -5.2");
        els.citMouth.setAttribute("d", t >= 1.9 && t < 7.2 ? "M 2 7 Q 6 4.6 9.2 7" : "M 2 6.5 Q 6 8.2 9.2 6");

        // Alert badge pop
        const alertIn = easeOutBack(seg(t, 2.0, 2.55));
        const alertOut = 1 - seg(t, 3.6, 4.1);
        els.potholeAlert.setAttribute("opacity", String(clamp(alertIn * alertOut)));
        els.potholeAlert.setAttribute("transform", `translate(0, -38) scale(${clamp(alertIn, 0.01, 1.2).toFixed(2)})`);

        // Beat 2: Writing long report with fountain pen & magnifying bubble
        const padOp = seg(t, 3.5, 3.9) * (1 - seg(t, 7.2, 7.6));
        els.citPad.setAttribute("opacity", String(padOp));
        const bubIn = easeOutBack(seg(t, 3.6, 4.2));
        const bubOut = 1 - seg(t, 6.9, 7.35);
        els.writeBubble.setAttribute("opacity", String(clamp(bubIn * bubOut)));
        els.writeBubble.setAttribute("transform", `translate(212, 82) scale(${lerp(0.55, 1, clamp(bubIn, 0, 1.12)).toFixed(2)})`);
        els.bLines.forEach((line, i) => {
          const p = easeOutCubic(seg(t, 3.85 + i * 0.6, 4.4 + i * 0.6));
          const maxX = [44, 39, 46, 22][i];
          line.setAttribute("x2", String(lerp(-48, maxX, p).toFixed(1)));
        });
        const penX = lerp(-8, 8, (t * 2.4) % 1);
        const penY = -8 + Math.floor(clamp((t - 3.7) / 0.72, 0, 3)) * 5;
        els.pen.setAttribute("transform", `translate(${penX.toFixed(1)}, ${penY.toFixed(1)})`);

        // Beat 3: Officer enters gracefully and reaches for paper
        const offIn = easeOutCubic(seg(t, 6.6, 7.55));
        els.officer.setAttribute("opacity", String(seg(t, 6.6, 7.0)));
        els.officer.setAttribute("transform", `translate(${lerp(436, 356, offIn).toFixed(1)}, 206)`);
        const armReach = Math.sin(seg(t, 7.5, 8.4) * Math.PI) * 16;
        els.officerArm.setAttribute("transform", `translate(-14, -72) rotate(${armReach.toFixed(1)})`);
        els.offHead.setAttribute("transform", `translate(0, -98) rotate(${(Math.sin(seg(t, 7.8, 9.1) * Math.PI) * -9).toFixed(1)})`);
      }

      // === CURVED 3D FLUTTERING PAPER FLIGHT + MOTION GHOSTS (7.6..10.8s) ===
      const flyOp = t >= 7.6 && t <= 10.9 ? 1 - seg(t, 10.5, 10.9) : 0;
      els.flightTrail.setAttribute("opacity", String(flyOp * (1 - seg(t, 9.8, 10.4)) * 0.65));
      if (flyOp > 0) {
        if (t < 8.15) {
          const hp = easeInOutCubic(seg(t, 7.6, 8.15));
          const pos = { x: lerp(180, 314, hp), y: lerp(142, 132, hp) - Math.sin(hp * Math.PI) * 18 };
          placePaperFlutter(els.flyingPaper, pos, hp * 10, 1, 0.94, flyOp);
          els.ghost1.setAttribute("opacity", "0");
          els.ghost2.setAttribute("opacity", "0");
        } else {
          const fp = easeInOutQuart(seg(t, 8.15, 10.5));
          const pt = qBez([314, 132], [248, -14], [364, 102], fp);
          const tumble = Math.cos(fp * Math.PI * 3.5);
          const scaleX = Math.abs(tumble) * 0.72 + 0.28;
          const sc = lerp(0.95, 0.74, fp);
          placePaperFlutter(els.flyingPaper, pt, lerp(10, 385, fp), scaleX, sc, flyOp);

          // Trailing motion ghosts for buttery cinema feel
          const g1p = clamp(fp - 0.055);
          const g2p = clamp(fp - 0.11);
          placePaperFlutter(els.ghost1, qBez([314, 132], [248, -14], [364, 102], g1p), lerp(10, 385, g1p), 0.75, sc * 0.94, flyOp * 0.34);
          placePaperFlutter(els.ghost2, qBez([314, 132], [248, -14], [364, 102], g2p), lerp(10, 385, g2p), 0.65, sc * 0.88, flyOp * 0.18);
        }
      } else {
        els.flyingPaper.setAttribute("opacity", "0");
        els.ghost1.setAttribute("opacity", "0");
        els.ghost2.setAttribute("opacity", "0");
      }

      // === ACT 2: MUNICIPAL OFFICE ZOOM-OUT, HEAD BANG, MOBILE, POP-OUTS (9.8..22.8s) ===
      const offVis = t >= 9.7 && t < 23.0;
      const offFadeIn = seg(t, 9.8, 10.5);
      const slideOut = easeInOutCubic(seg(t, 22.0, 22.95));
      els.actOffice.setAttribute("opacity", offVis ? String(offFadeIn * (1 - seg(t, 22.5, 22.98))) : "0");

      if (offVis) {
        // Dramatic dolly zoom-out + micro screen shake on head bang impacts
        const zoomOutP = easeOutExpo(seg(t, 10.2, 12.6));
        const phoneZoomIn = easeInOutCubic(seg(t, 15.2, 16.8));
        const camScale = lerp(1.58, 0.96, zoomOutP) + phoneZoomIn * 0.08;

        let shakeX = 0, shakeY = 0;
        if ((t > 12.7 && t < 13.0) || (t > 13.55 && t < 13.85)) {
          shakeX = Math.sin(t * 78) * 3.2;
          shakeY = Math.cos(t * 92) * 3.8;
        }
        const camX = lerp(-96, 0, zoomOutP) - slideOut * 480 + shakeX;
        const camY = lerp(22, 0, zoomOutP) + shakeY;
        els.officeCam.setAttribute("transform", `translate(${(240 + camX).toFixed(1)}, ${(150 + camY).toFixed(1)}) scale(${camScale.toFixed(3)}) translate(-240, -150)`);

        els.landedSheet.setAttribute("opacity", String(seg(t, 10.4, 10.7)));
        els.fallingPapers.setAttribute("opacity", String(seg(t, 11.0, 11.8) * (1 - seg(t, 14.9, 15.5))));
        els.fallingPapers.setAttribute("transform", `translate(${(Math.sin(t * 2) * 6).toFixed(1)}, ${(seg(t, 11.0, 14.9) * 105).toFixed(1)})`);

        // Beat 4: Overwhelmed -> two expressive head bangs with squash & glasses slip
        const holdHead = seg(t, 11.4, 12.2) * (1 - seg(t, 14.8, 15.3));
        els.bossHands.setAttribute("opacity", String(holdHead));

        let headDropY = 0, headTilt = 0, sqY = 1, sqX = 1, glassTilt = 0, puffOp = 0, impactOp = 0;
        if (t >= 12.3 && t < 14.8) {
          const b1 = Math.sin(seg(t, 12.35, 13.0) * Math.PI);
          const b2 = Math.sin(seg(t, 13.2, 13.95) * Math.PI);
          const bang = Math.max(b1, b2 * 1.15);
          headDropY = bang * 44;
          headTilt = bang * 22;
          sqY = 1 - Math.max(0, bang - 0.72) * 0.35;
          sqX = 1 + Math.max(0, bang - 0.72) * 0.25;
          glassTilt = bang * 14;
          puffOp = clamp((seg(t, 12.68, 12.88) * (1 - seg(t, 13.0, 13.35))) + (seg(t, 13.52, 13.72) * (1 - seg(t, 13.92, 14.32))));
          impactOp = clamp(seg(t, 12.6, 12.9) * (1 - seg(t, 14.5, 14.9)));
        } else if (t >= 14.8) {
          const wake = easeOutBack(seg(t, 14.8, 15.45));
          headDropY = lerp(28, -5, wake);
          glassTilt = lerp(12, 0, wake);
          impactOp = seg(t, 15.0, 15.35) * (1 - seg(t, 16.0, 16.5));
        }
        els.bossHead.setAttribute("transform", `translate(0, ${(-22 + headDropY).toFixed(1)}) rotate(${headTilt.toFixed(1)}) scale(${sqX.toFixed(2)}, ${sqY.toFixed(2)})`);
        els.bossGlasses.setAttribute("transform", `rotate(${glassTilt.toFixed(1)}) translate(0, ${(glassTilt * 0.22).toFixed(1)})`);
        els.deskPuff.setAttribute("opacity", String(puffOp));
        els.deskPuff.setAttribute("transform", `translate(240, 206) scale(${(0.75 + puffOp * 0.55).toFixed(2)})`);
        els.headImpact.setAttribute("opacity", String(impactOp));
        els.epiphany.setAttribute("opacity", String(seg(t, 14.9, 15.5) * (1 - seg(t, 18.0, 19.2))));

        // Expressive brows & smile flip when epiphany hits
        if (t >= 15.1) {
          els.bossMouth.setAttribute("d", "M -6 1 Q 0 7 6 1");
          els.bossBrowL.setAttribute("d", "M -13 -21 Q -8 -25 -4 -20");
          els.bossBrowR.setAttribute("d", "M 4 -20 Q 8 -25 13 -21");
          els.bossEyeL.setAttribute("ry", "2.6");
          els.bossEyeR.setAttribute("ry", "2.6");
        } else {
          els.bossMouth.setAttribute("d", "M -6 3 Q 0 -2 6 3");
          els.bossBrowL.setAttribute("d", "M -13 -19 Q -8 -17 -4 -20");
          els.bossBrowR.setAttribute("d", "M 4 -20 Q 8 -17 13 -19");
          els.bossEyeL.setAttribute("ry", "1.9");
          els.bossEyeR.setAttribute("ry", "1.9");
        }

        // Beat 5: Mobile portal glides smoothly into frame with sheen sweep
        const phonePop = easeOutBack(seg(t, 15.6, 16.5));
        els.phone.setAttribute("opacity", String(seg(t, 15.6, 16.0)));
        els.phone.setAttribute("transform", `translate(240, ${lerp(186, 136, clamp(phonePop, 0, 1.06)).toFixed(1)}) scale(${clamp(phonePop, 0.01, 1.04).toFixed(2)})`);
        const sheenX = lerp(-85, 85, seg(t, 16.5, 18.0));
        els.phoneSheen.setAttribute("x", sheenX.toFixed(1));

        els.rows.forEach((row, i) => {
          const rp = easeOutCubic(seg(t, 16.4 + i * 0.3, 16.95 + i * 0.3));
          row.setAttribute("opacity", String(rp));
          row.setAttribute("transform", `translate(${lerp(-24, 0, rp).toFixed(1)}, ${[-28, -5, 18][i]})`);
        });

        // Beat 6: Brass hairline connectors & 4 feature cards pop out radially
        els.connectors.setAttribute("opacity", String(seg(t, 18.8, 19.6) * 0.72));
        const popTargets = [[94, 84], [386, 84], [94, 186], [386, 186]];
        els.pops.forEach((card, i) => {
          const pp = easeOutBack(seg(t, 18.6 + i * 0.25, 19.25 + i * 0.25));
          const op = seg(t, 18.6 + i * 0.25, 18.9 + i * 0.25);
          const x = lerp(240, popTargets[i][0], clamp(pp, 0, 1.08));
          const y = lerp(136, popTargets[i][1], clamp(pp, 0, 1.08));
          card.setAttribute("opacity", String(op));
          card.setAttribute("transform", `translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${lerp(0.28, 1, clamp(pp, 0, 1.08)).toFixed(2)})`);
        });
      }

      // === ACT 3: SLIDE PERSPECTIVE TO CITIZEN + 30S ONLINE (22.0..25.4s) ===
      const citActVis = t >= 21.9 && t < 25.8;
      els.actCitizenOnline.setAttribute("opacity", citActVis ? String(1 - seg(t, 24.9, 25.55)) : "0");
      if (citActVis) {
        const slideIn = easeOutExpo(seg(t, 22.0, 23.0));
        els.actCitizenOnline.setAttribute("transform", `translate(${lerp(480, 0, slideIn).toFixed(1)}, 0)`);
        // Crisp camera shutter flash when citizen taps phone
        const flashP = seg(t, 22.8, 23.25);
        els.shutterFlash.setAttribute("opacity", String(Math.sin(flashP * Math.PI) * 0.72));
        const fillP = easeOutCubic(seg(t, 22.9, 24.5));
        els.fill30.setAttribute("width", String((196 * fillP).toFixed(1)));
      }

      // === FINALE: SUNWAI LOGO POP-OUT (24.7..28.0s) ===
      const finVis = t >= 24.6;
      els.actLogo.setAttribute("opacity", finVis ? String(seg(t, 24.75, 25.3)) : "0");
      if (finVis) {
        const sPop = easeOutBack(seg(t, 24.9, 25.8));
        els.finSeal.setAttribute("transform", `translate(240, 112) scale(${clamp(sPop, 0.01, 1.1).toFixed(3)})`);
        const tPop = easeOutCubic(seg(t, 25.35, 26.05));
        els.finText.setAttribute("opacity", String(tPop));
        els.finText.setAttribute("transform", `translate(240, ${lerp(214, 196, tPop).toFixed(1)})`);
        const lineW = easeOutCubic(seg(t, 25.55, 26.3)) * 88;
        els.finLine.setAttribute("x1", (-lineW).toFixed(1));
        els.finLine.setAttribute("x2", lineW.toFixed(1));
        els.finRings.forEach((ring, i) => {
          const rp = seg(t, 25.0 + i * 0.3, 27.1 + i * 0.3);
          ring.setAttribute("opacity", String((1 - rp) * 0.62));
          ring.setAttribute("transform", `translate(240, 112) scale(${lerp(0.8, 2.38, easeOutCubic(rp)).toFixed(2)}) translate(-240, -112)`);
        });
      }

      updateCaption(t);
    }

    function loop(ts) {
      if (lastTs == null) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      if (playing && !document.hidden) {
        time += dt;
        if (time >= DURATION) time = 0;
        render(time);
      }
      requestAnimationFrame(loop);
    }

    els.playBtn?.addEventListener("click", () => {
      playing = !playing;
      lastTs = null;
      updatePlayLabel();
    });
    els.replayBtn?.addEventListener("click", () => {
      time = 0;
      playing = true;
      lastTs = null;
      activeScene = -1;
      updatePlayLabel();
      render(0);
    });
    els.scrubber?.addEventListener("click", (e) => {
      const r = els.scrubber.getBoundingClientRect();
      time = clamp((e.clientX - r.left) / r.width) * DURATION;
      activeScene = -1;
      render(time);
    });

    document.addEventListener("sunwai:langchange", () => {
      activeScene = -1;
      renderDots();
      updatePlayLabel();
      updateCaption(time);
    });

    updatePlayLabel();
    render(time);
    requestAnimationFrame(loop);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
