/* ===========================================================================
   <otarie-mascot> — the Otarie IA brand character
   A premium, soft-gradient vector sea lion with expressive states.
   Usage:  <otarie-mascot state="idle" size="160"></otarie-mascot>
   States: idle · thinking · working · generating · success · error
   Requires assets/mascot/otarie.css for the animation classes.
   =========================================================================== */
(function () {
  const VB_W = 240, VB_H = 280;

  /* ---- Shared <defs>: gradients give the soft volume ------------------- */
  function defs() {
    return `
    <defs>
      <linearGradient id="otaBody" x1="58" y1="28" x2="186" y2="250" gradientUnits="userSpaceOnUse">
        <stop stop-color="#4A78B6"/>
        <stop offset="0.42" stop-color="#1E4275"/>
        <stop offset="1" stop-color="#102649"/>
      </linearGradient>
      <radialGradient id="otaHeadHi" cx="0.36" cy="0.26" r="0.5">
        <stop stop-color="#6E97CF" stop-opacity="0.85"/>
        <stop offset="1" stop-color="#6E97CF" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="otaBodyShade" cx="0.5" cy="0.92" r="0.6">
        <stop stop-color="#081B38" stop-opacity="0"/>
        <stop offset="0.6" stop-color="#081B38" stop-opacity="0"/>
        <stop offset="1" stop-color="#081B38" stop-opacity="0.45"/>
      </radialGradient>
      <linearGradient id="otaBelly" x1="120" y1="118" x2="120" y2="248" gradientUnits="userSpaceOnUse">
        <stop stop-color="#FBFCFF"/>
        <stop offset="1" stop-color="#D6E0F1"/>
      </linearGradient>
      <linearGradient id="otaMuzzle" x1="120" y1="84" x2="120" y2="138" gradientUnits="userSpaceOnUse">
        <stop stop-color="#FBFCFF"/>
        <stop offset="1" stop-color="#E3EAF7"/>
      </linearGradient>
      <linearGradient id="otaFlip" x1="60" y1="150" x2="90" y2="232" gradientUnits="userSpaceOnUse">
        <stop stop-color="#1E3E6F"/>
        <stop offset="1" stop-color="#0E2347"/>
      </linearGradient>
      <linearGradient id="otaFlipR" x1="180" y1="150" x2="150" y2="232" gradientUnits="userSpaceOnUse">
        <stop stop-color="#1E3E6F"/>
        <stop offset="1" stop-color="#0E2347"/>
      </linearGradient>
      <radialGradient id="otaNose" cx="0.38" cy="0.3" r="0.7">
        <stop stop-color="#23344F"/>
        <stop offset="1" stop-color="#0B1730"/>
      </radialGradient>
      <linearGradient id="otaBuild" x1="0" y1="0" x2="1" y2="1">
        <stop stop-color="#5288FF"/>
        <stop offset="1" stop-color="#2E6BFF"/>
      </linearGradient>
    </defs>`;
  }

  /* ---- Body, belly, flippers, ears, whiskers (shared base) ------------- */
  function bodyBase(state) {
    const typing = state === "working";
    const flipperLClass = typing ? "ota-type-l" : "";
    const flipperRClass = typing ? "ota-type-r" : "";
    return `
      <!-- ground shadow -->
      <ellipse cx="120" cy="262" rx="66" ry="11" fill="#0E1F3D" opacity="0.13"/>

      <!-- hind/tail flippers peeking at the base -->
      <path d="M96 244 C84 256 78 264 92 266 C104 268 112 260 112 250 Z" fill="#13294F"/>
      <path d="M144 244 C156 256 162 264 148 266 C136 268 128 260 128 250 Z" fill="#13294F"/>

      <!-- BODY -->
      <path d="M120 20 C152 20 176 44 178 76 C179 92 175 104 173 116
               C186 132 196 158 195 190 C193 222 172 251 120 251
               C68 251 47 222 45 190 C44 158 54 132 67 116
               C65 104 61 92 62 76 C64 44 88 20 120 20 Z" fill="url(#otaBody)"/>
      <!-- head sheen -->
      <path d="M120 20 C152 20 176 44 178 76 C179 92 175 104 173 116
               C186 132 196 158 195 190 C193 222 172 251 120 251
               C68 251 47 222 45 190 C44 158 54 132 67 116
               C65 104 61 92 62 76 C64 44 88 20 120 20 Z" fill="url(#otaHeadHi)"/>
      <!-- bottom volume shade -->
      <path d="M120 20 C152 20 176 44 178 76 C179 92 175 104 173 116
               C186 132 196 158 195 190 C193 222 172 251 120 251
               C68 251 47 222 45 190 C44 158 54 132 67 116
               C65 104 61 92 62 76 C64 44 88 20 120 20 Z" fill="url(#otaBodyShade)"/>

      <!-- BELLY -->
      <path d="M120 120 C151 120 164 154 162 188 C160 220 144 244 120 244
               C96 244 80 220 78 188 C76 154 89 120 120 120 Z" fill="url(#otaBelly)"/>

      ${flippers(flipperLClass, flipperRClass)}
    `;
  }

  function flippers(lClass, rClass) {
    return `
      <!-- front flippers (propped forward) -->
      <g class="${lClass}">
        <path d="M68 150 C50 160 43 192 53 218 C59 233 80 236 90 227
                 C84 211 83 189 89 172 C94 158 82 142 68 150 Z" fill="url(#otaFlip)"/>
        <g stroke="#0C2142" stroke-width="1.6" stroke-linecap="round" opacity="0.5">
          <path d="M66 214 L62 224"/><path d="M74 216 L72 227"/><path d="M82 215 L82 226"/>
        </g>
      </g>
      <g class="${rClass}">
        <path d="M172 150 C190 160 197 192 187 218 C181 233 160 236 150 227
                 C156 211 157 189 151 172 C146 158 158 142 172 150 Z" fill="url(#otaFlipR)"/>
        <g stroke="#0C2142" stroke-width="1.6" stroke-linecap="round" opacity="0.5">
          <path d="M174 214 L178 224"/><path d="M166 216 L168 227"/><path d="M158 215 L158 226"/>
        </g>
      </g>`;
  }

  function ears() {
    return `
      <path d="M62 68 C50 60 45 73 51 83 C57 91 68 88 69 78 Z" fill="#16305A"/>
      <path d="M178 68 C190 60 195 73 189 83 C183 91 172 88 171 78 Z" fill="#16305A"/>`;
  }

  function muzzleWhiskers() {
    return `
      <!-- muzzle pad -->
      <path d="M120 86 C143 86 154 100 153 114 C152 128 138 136 120 136
               C102 136 88 128 87 114 C86 100 97 86 120 86 Z" fill="url(#otaMuzzle)"/>
      <!-- whisker dots -->
      <g fill="#9FB0CC">
        <circle cx="101" cy="118" r="1.4"/><circle cx="97" cy="124" r="1.4"/>
        <circle cx="139" cy="118" r="1.4"/><circle cx="143" cy="124" r="1.4"/>
      </g>
      <!-- whiskers -->
      <g stroke="var(--ota-whisker, #B9C6DD)" stroke-width="1.5" stroke-linecap="round" opacity="0.9">
        <path d="M99 116 L70 109"/><path d="M98 122 L71 124"/>
        <path d="M141 116 L170 109"/><path d="M142 122 L169 124"/>
      </g>`;
  }

  function nose() {
    return `<path d="M120 100 C130 100 135 107 130 113 C126 118 114 118 110 113 C105 107 110 100 120 100 Z" fill="url(#otaNose)"/>
      <ellipse cx="116" cy="105" rx="2.6" ry="1.8" fill="#3A4D6B" opacity="0.8"/>`;
  }

  function rimLight() {
    return `<path d="M60 92 C63 60 84 40 110 37" stroke="#2E6BFF" stroke-width="3.6" stroke-linecap="round" fill="none" opacity="0.55"/>
      <path d="M150 226 C168 222 180 208 184 190" stroke="#2E6BFF" stroke-width="3" stroke-linecap="round" fill="none" opacity="0.22"/>`;
  }

  /* ---- Expressions: eyes ---------------------------------------------- */
  function eyes(state) {
    if (state === "success") {
      // happy closed arcs
      return `<g class="ota-eyes-static">
        <path d="M88 78 C94 70 106 70 112 78" stroke="#0B1730" stroke-width="4.5" stroke-linecap="round" fill="none"/>
        <path d="M128 78 C134 70 146 70 152 78" stroke="#0B1730" stroke-width="4.5" stroke-linecap="round" fill="none"/>
      </g>`;
    }
    if (state === "error") {
      // puzzled: left open, right squint + raised brow
      return `<g class="ota-eyes-static">
        <ellipse cx="99" cy="78" rx="10.5" ry="12.5" fill="#0B1730"/>
        <circle cx="95" cy="72" r="3.6" fill="#fff"/>
        <circle cx="102" cy="82" r="1.6" fill="#fff" opacity="0.55"/>
        <path d="M130 80 C136 75 147 75 152 79" stroke="#0B1730" stroke-width="4.2" stroke-linecap="round" fill="none"/>
        <path d="M129 64 C136 60 146 61 151 66" stroke="#34619E" stroke-width="2.6" stroke-linecap="round" fill="none" opacity="0.8"/>
      </g>`;
    }
    // open eyes (idle/thinking/working/generating). Pupils nudge up for thinking.
    const dy = state === "thinking" ? -2.5 : 0;
    return `<g class="ota-eyes">
      <ellipse cx="99" cy="78" rx="10.5" ry="12.5" fill="#0B1730"/>
      <ellipse cx="141" cy="78" rx="10.5" ry="12.5" fill="#0B1730"/>
      <circle cx="${95}" cy="${72 + dy}" r="3.8" fill="#fff"/>
      <circle cx="${137}" cy="${72 + dy}" r="3.8" fill="#fff"/>
      <circle cx="102" cy="83" r="1.7" fill="#fff" opacity="0.55"/>
      <circle cx="144" cy="83" r="1.7" fill="#fff" opacity="0.55"/>
    </g>`;
  }

  /* ---- Expressions: mouth --------------------------------------------- */
  function mouth(state) {
    if (state === "success") {
      return `<path d="M104 122 C112 134 128 134 136 122 C132 130 108 130 104 122 Z" fill="#0B1730"/>
        <path d="M114 129 C117 133 123 133 126 129 Z" fill="#FF7E92"/>`;
    }
    if (state === "thinking" || state === "working" || state === "generating") {
      return `<ellipse cx="120" cy="125" rx="4.5" ry="5.5" fill="#0B1730"/>`;
    }
    if (state === "error") {
      return `<path d="M108 126 C113 122 118 130 123 126 C128 122 132 129 132 129" stroke="#0B1730" stroke-width="3" stroke-linecap="round" fill="none"/>`;
    }
    // idle smile
    return `<path d="M120 120 L120 124" stroke="#0B1730" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M120 124 C120 132 111 135 104 131" stroke="#0B1730" stroke-width="2.8" stroke-linecap="round" fill="none"/>
      <path d="M120 124 C120 132 129 135 136 131" stroke="#0B1730" stroke-width="2.8" stroke-linecap="round" fill="none"/>`;
  }

  function cheeks(state) {
    if (state === "idle" || state === "success") {
      return `<ellipse cx="84" cy="108" rx="7" ry="4.5" fill="#FF8FA3" opacity="0.28"/>
        <ellipse cx="156" cy="108" rx="7" ry="4.5" fill="#FF8FA3" opacity="0.28"/>`;
    }
    return "";
  }

  /* ---- Props ----------------------------------------------------------- */
  function props(state) {
    if (state === "thinking") {
      return `<g class="ota-think">
        <circle cx="183" cy="74" r="4.5" fill="#fff" stroke="#C7D2E4" stroke-width="1.5"/>
        <circle cx="196" cy="58" r="8" fill="#fff" stroke="#C7D2E4" stroke-width="1.5"/>
        <g transform="translate(196,58)" fill="#2E6BFF">
          <circle class="ota-think-dot" cx="-4" cy="0" r="1.8"/>
          <circle class="ota-think-dot" cx="0" cy="0" r="1.8"/>
          <circle class="ota-think-dot" cx="4" cy="0" r="1.8"/>
        </g>
      </g>`;
    }
    if (state === "working") {
      return `<g>
        <!-- laptop -->
        <rect x="78" y="206" width="84" height="50" rx="6" fill="#0E2347"/>
        <rect x="84" y="212" width="72" height="38" rx="3" fill="#0B1730"/>
        <rect class="ota-screenglow" x="84" y="212" width="72" height="38" rx="3" fill="url(#otaBuild)" opacity="0.6"/>
        <g stroke="#9FC0FF" stroke-width="2.4" stroke-linecap="round" opacity="0.85">
          <path class="ota-screenglow" d="M92 222 L120 222"/>
          <path class="ota-screenglow" d="M92 230 L138 230"/>
          <path class="ota-screenglow" d="M92 238 L112 238"/>
        </g>
        <rect x="70" y="254" width="100" height="6" rx="3" fill="#16305A"/>
      </g>`;
    }
    if (state === "generating") {
      return `<g>
        <!-- build core held in front -->
        <g class="ota-build-core" transform="translate(120,196)">
          <rect x="-19" y="-19" width="38" height="38" rx="9" fill="url(#otaBuild)"/>
          <rect x="-19" y="-19" width="38" height="38" rx="9" fill="#fff" opacity="0.12"/>
          <g stroke="#fff" stroke-width="3" stroke-linecap="round">
            <path d="M0 -8 L0 8"/><path d="M-8 0 L8 0"/>
          </g>
        </g>
        <g fill="#5288FF">
          <path class="ota-spark" d="M150 176 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 Z"/>
          <path class="ota-spark" d="M92 188 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5 Z"/>
          <path class="ota-spark" d="M150 214 l1.2 3.2 3.2 1.2 -3.2 1.2 -1.2 3.2 -1.2 -3.2 -3.2 -1.2 3.2 -1.2 Z"/>
        </g>
        <!-- integrated progress bar -->
        <rect x="74" y="246" width="92" height="9" rx="4.5" fill="#16305A" opacity="0.35"/>
        <rect class="ota-prog-fill" x="74" y="246" width="92" height="9" rx="4.5" fill="url(#otaBuild)"/>
      </g>`;
    }
    if (state === "success") {
      return `<g fill="#5288FF">
        <path class="ota-star" d="M70 64 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 Z"/>
        <path class="ota-star" d="M172 70 l2.5 6.5 6.5 2.5 -6.5 2.5 -2.5 6.5 -2.5 -6.5 -6.5 -2.5 6.5 -2.5 Z"/>
        <path class="ota-star" d="M188 120 l2 5.5 5.5 2 -5.5 2 -2 5.5 -2 -5.5 -5.5 -2 5.5 -2 Z" fill="#39A9FF"/>
        <path class="ota-star" d="M52 116 l1.8 5 5 1.8 -5 1.8 -1.8 5 -1.8 -5 -5 -1.8 5 -1.8 Z" fill="#39A9FF"/>
      </g>`;
    }
    if (state === "error") {
      return `<g class="ota-q" transform="translate(182,66)">
        <circle r="13" fill="#fff" stroke="#C7D2E4" stroke-width="1.5"/>
        <path d="M-4 -4 C-4 -9 8 -9 5 -2 C3 1 0 1 0 4" stroke="#2E6BFF" stroke-width="3" stroke-linecap="round" fill="none"/>
        <circle cx="0" cy="9" r="1.8" fill="#2E6BFF"/>
      </g>`;
    }
    return "";
  }

  /* ---- Assemble -------------------------------------------------------- */
  function buildSVG(state) {
    return `<svg viewBox="0 0 ${VB_W} ${VB_H}" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Otarie IA — ${state}">
      ${defs()}
      <g class="ota-bob">
        ${bodyBase(state)}
        ${ears()}
        <g class="ota-head-tilt">
          ${muzzleWhiskers()}
          ${cheeks(state)}
          ${eyes(state)}
          ${nose()}
          ${mouth(state)}
        </g>
        ${rimLight()}
      </g>
      ${props(state)}
    </svg>`;
  }

  /* =====================================================================
     HEAD / BUST variant — just the head + shoulders, optional waving paw.
     Own coordinate space (200x200), own gradient ids (…H) so it can live on
     the same page as the full body.
     ===================================================================== */
  function defsH() {
    return `
    <defs>
      <linearGradient id="otaBodyH" x1="40" y1="22" x2="160" y2="170" gradientUnits="userSpaceOnUse">
        <stop stop-color="#4A78B6"/><stop offset="0.42" stop-color="#1E4275"/><stop offset="1" stop-color="#102649"/>
      </linearGradient>
      <radialGradient id="otaHeadHiH" cx="0.36" cy="0.24" r="0.52">
        <stop stop-color="#6E97CF" stop-opacity="0.9"/><stop offset="1" stop-color="#6E97CF" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="otaBellyH" x1="100" y1="150" x2="100" y2="208" gradientUnits="userSpaceOnUse">
        <stop stop-color="#FBFCFF"/><stop offset="1" stop-color="#DBE5F4"/>
      </linearGradient>
      <linearGradient id="otaMuzzleH" x1="100" y1="86" x2="100" y2="150" gradientUnits="userSpaceOnUse">
        <stop stop-color="#FBFCFF"/><stop offset="1" stop-color="#E3EAF7"/>
      </linearGradient>
      <linearGradient id="otaPawH" x1="150" y1="150" x2="190" y2="96" gradientUnits="userSpaceOnUse">
        <stop stop-color="#23508C"/><stop offset="1" stop-color="#123160"/>
      </linearGradient>
      <radialGradient id="otaNoseH" cx="0.38" cy="0.3" r="0.7">
        <stop stop-color="#23344F"/><stop offset="1" stop-color="#0B1730"/>
      </radialGradient>
      <linearGradient id="otaBuildH" x1="0" y1="0" x2="1" y2="1">
        <stop stop-color="#5288FF"/><stop offset="1" stop-color="#2E6BFF"/>
      </linearGradient>
    </defs>`;
  }

  function eyesH(state) {
    if (state === "success") {
      return `<g>
        <path d="M64 90 C71 81 85 81 92 90" stroke="#0B1730" stroke-width="5" stroke-linecap="round" fill="none"/>
        <path d="M108 90 C115 81 129 81 136 90" stroke="#0B1730" stroke-width="5" stroke-linecap="round" fill="none"/>
      </g>`;
    }
    if (state === "error") {
      return `<g>
        <ellipse cx="79" cy="88" rx="12" ry="14.5" fill="#0B1730"/>
        <circle cx="74" cy="81" r="4.2" fill="#fff"/><circle cx="83" cy="93" r="1.9" fill="#fff" opacity="0.55"/>
        <path d="M110 91 C117 85 130 85 136 90" stroke="#0B1730" stroke-width="5" stroke-linecap="round" fill="none"/>
        <path d="M108 71 C116 66 128 67 134 73" stroke="#34619E" stroke-width="3" stroke-linecap="round" fill="none" opacity="0.85"/>
      </g>`;
    }
    const dy = state === "thinking" ? -3 : 0;
    return `<g class="ota-eyes">
      <ellipse cx="79" cy="88" rx="12" ry="14.5" fill="#0B1730"/>
      <ellipse cx="121" cy="88" rx="12" ry="14.5" fill="#0B1730"/>
      <circle cx="74" cy="${81 + dy}" r="4.4" fill="#fff"/>
      <circle cx="116" cy="${81 + dy}" r="4.4" fill="#fff"/>
      <circle cx="83" cy="94" r="2" fill="#fff" opacity="0.55"/>
      <circle cx="125" cy="94" r="2" fill="#fff" opacity="0.55"/>
    </g>`;
  }

  function mouthH(state) {
    if (state === "success") {
      return `<path d="M84 132 C92 146 108 146 116 132 C112 141 88 141 84 132 Z" fill="#0B1730"/>
        <path d="M95 139 C98 143 102 143 105 139 Z" fill="#FF7E92"/>`;
    }
    if (state === "thinking" || state === "working" || state === "generating") {
      return `<ellipse cx="100" cy="135" rx="5" ry="6.2" fill="#0B1730"/>`;
    }
    if (state === "error") {
      return `<path d="M86 136 C91 132 96 140 101 136 C106 132 110 139 110 139" stroke="#0B1730" stroke-width="3.4" stroke-linecap="round" fill="none"/>`;
    }
    return `<path d="M100 130 L100 134" stroke="#0B1730" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M100 134 C100 143 90 146 82 142" stroke="#0B1730" stroke-width="3" stroke-linecap="round" fill="none"/>
      <path d="M100 134 C100 143 110 146 118 142" stroke="#0B1730" stroke-width="3" stroke-linecap="round" fill="none"/>`;
  }

  function cheeksH(state) {
    if (state === "idle" || state === "success") {
      return `<ellipse cx="62" cy="118" rx="8" ry="5" fill="#FF8FA3" opacity="0.26"/>
        <ellipse cx="138" cy="118" rx="8" ry="5" fill="#FF8FA3" opacity="0.26"/>`;
    }
    return "";
  }

  function propsH(state) {
    if (state === "thinking") {
      return `<g class="ota-think">
        <circle cx="166" cy="58" r="5" fill="#fff" stroke="#C7D2E4" stroke-width="1.6"/>
        <circle cx="182" cy="40" r="9" fill="#fff" stroke="#C7D2E4" stroke-width="1.6"/>
        <g transform="translate(182,40)" fill="#2E6BFF">
          <circle class="ota-think-dot" cx="-4.5" cy="0" r="2"/>
          <circle class="ota-think-dot" cx="0" cy="0" r="2"/>
          <circle class="ota-think-dot" cx="4.5" cy="0" r="2"/>
        </g>
      </g>`;
    }
    if (state === "working") {
      return `<g>
        <rect x="66" y="170" width="68" height="34" rx="5" fill="#0E2347"/>
        <rect x="71" y="175" width="58" height="24" rx="3" fill="#0B1730"/>
        <rect class="ota-screenglow" x="71" y="175" width="58" height="24" rx="3" fill="url(#otaBuildH)" opacity="0.6"/>
        <g stroke="#9FC0FF" stroke-width="2.4" stroke-linecap="round" opacity="0.9">
          <path class="ota-screenglow" d="M78 183 L104 183"/>
          <path class="ota-screenglow" d="M78 191 L118 191"/>
        </g>
      </g>`;
    }
    if (state === "generating") {
      return `<g>
        <g class="ota-build-core" transform="translate(100,176)">
          <rect x="-16" y="-16" width="32" height="32" rx="8" fill="url(#otaBuildH)"/>
          <rect x="-16" y="-16" width="32" height="32" rx="8" fill="#fff" opacity="0.12"/>
          <g stroke="#fff" stroke-width="2.6" stroke-linecap="round"><path d="M0 -7 L0 7"/><path d="M-7 0 L7 0"/></g>
        </g>
        <g fill="#5288FF">
          <path class="ota-spark" d="M138 162 l1.8 4.6 4.6 1.8 -4.6 1.8 -1.8 4.6 -1.8 -4.6 -4.6 -1.8 4.6 -1.8 Z"/>
          <path class="ota-spark" d="M60 168 l1.4 3.6 3.6 1.4 -3.6 1.4 -1.4 3.6 -1.4 -3.6 -3.6 -1.4 3.6 -1.4 Z"/>
        </g>
        <rect x="62" y="196" width="76" height="8" rx="4" fill="#16305A" opacity="0.35"/>
        <rect class="ota-prog-fill" x="62" y="196" width="76" height="8" rx="4" fill="url(#otaBuildH)"/>
      </g>`;
    }
    if (state === "success") {
      return `<g fill="#5288FF">
        <path class="ota-star" d="M44 56 l2.6 7 7 2.6 -7 2.6 -2.6 7 -2.6 -7 -7 -2.6 7 -2.6 Z"/>
        <path class="ota-star" d="M156 52 l2.2 6 6 2.2 -6 2.2 -2.2 6 -2.2 -6 -6 -2.2 6 -2.2 Z"/>
        <path class="ota-star" d="M170 104 l1.8 5 5 1.8 -5 1.8 -1.8 5 -1.8 -5 -5 -1.8 5 -1.8 Z" fill="#39A9FF"/>
        <path class="ota-star" d="M30 100 l1.6 4.4 4.4 1.6 -4.4 1.6 -1.6 4.4 -1.6 -4.4 -4.4 -1.6 4.4 -1.6 Z" fill="#39A9FF"/>
      </g>`;
    }
    if (state === "error") {
      return `<g class="ota-q" transform="translate(170,48)">
        <circle r="13" fill="#fff" stroke="#C7D2E4" stroke-width="1.6"/>
        <path d="M-4 -4 C-4 -9 8 -9 5 -2 C3 1 0 1 0 4" stroke="#2E6BFF" stroke-width="3.2" stroke-linecap="round" fill="none"/>
        <circle cx="0" cy="9" r="2" fill="#2E6BFF"/>
      </g>`;
    }
    return "";
  }

  function wavingPaw() {
    return `<g class="ota-wave-paw">
      <path d="M146 150 C148 128 155 110 167 100 C176 92 188 97 187 110 C186 127 175 142 162 151 C156 155 146 160 146 150 Z" fill="url(#otaPawH)"/>
      <g stroke="#0C2142" stroke-width="1.8" stroke-linecap="round" opacity="0.45">
        <path d="M176 108 L182 104"/><path d="M179 117 L185 114"/><path d="M178 126 L184 124"/>
      </g>
    </g>`;
  }

  function buildHeadSVG(state, wave) {
    return `<svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Otarie IA — ${state}">
      ${defsH()}
      <g class="ota-bob">
        <ellipse cx="100" cy="193" rx="58" ry="8" fill="#0E1F3D" opacity="0.12"/>
        <!-- shoulders / chest -->
        <path d="M36 200 C34 166 56 150 100 150 C144 150 166 166 164 200 Z" fill="url(#otaBodyH)"/>
        <path d="M100 158 C122 158 132 178 130 200 L70 200 C68 178 78 158 100 158 Z" fill="url(#otaBellyH)"/>
        ${wave ? wavingPaw() : ""}
        <!-- ears -->
        <circle cx="50" cy="56" r="15" fill="#16305A"/>
        <circle cx="150" cy="56" r="15" fill="#16305A"/>
        <!-- head -->
        <path d="M100 18 C140 18 168 46 168 86 C168 116 150 140 120 150 C120 150 112 154 100 154 C88 154 80 150 80 150 C50 140 32 116 32 86 C32 46 60 18 100 18 Z" fill="url(#otaBodyH)"/>
        <path d="M100 18 C140 18 168 46 168 86 C168 116 150 140 120 150 C120 150 112 154 100 154 C88 154 80 150 80 150 C50 140 32 116 32 86 C32 46 60 18 100 18 Z" fill="url(#otaHeadHiH)"/>
        <g class="ota-head-tilt">
          <!-- muzzle -->
          <path d="M100 88 C126 88 140 104 139 120 C138 138 120 148 100 148 C80 148 62 138 61 120 C60 104 74 88 100 88 Z" fill="url(#otaMuzzleH)"/>
          <g fill="#9FB0CC">
            <circle cx="82" cy="128" r="1.6"/><circle cx="77" cy="135" r="1.6"/>
            <circle cx="118" cy="128" r="1.6"/><circle cx="123" cy="135" r="1.6"/>
          </g>
          <g stroke="var(--ota-whisker, #B9C6DD)" stroke-width="1.7" stroke-linecap="round" opacity="0.9">
            <path d="M80 126 L46 118"/><path d="M79 133 L47 136"/>
            <path d="M120 126 L154 118"/><path d="M121 133 L153 136"/>
          </g>
          ${cheeksH(state)}
          ${eyesH(state)}
          <path d="M100 104 C112 104 118 113 112 120 C107 126 93 126 88 120 C82 113 88 104 100 104 Z" fill="url(#otaNoseH)"/>
          <ellipse cx="95" cy="110" rx="2.8" ry="1.9" fill="#3A4D6B" opacity="0.8"/>
          ${mouthH(state)}
        </g>
        <path d="M34 92 C37 58 60 36 90 33" stroke="#2E6BFF" stroke-width="4" stroke-linecap="round" fill="none" opacity="0.5"/>
      </g>
      ${propsH(state)}
    </svg>`;
  }

  class OtarieMascot extends HTMLElement {
    static get observedAttributes() { return ["state", "size", "variant", "wave"]; }
    connectedCallback() { this.render(); }
    attributeChangedCallback() { if (this.isConnected) this.render(); }
    render() {
      const state = (this.getAttribute("state") || "idle").toLowerCase();
      const size = this.getAttribute("size");
      const variant = (this.getAttribute("variant") || "full").toLowerCase();
      const wave = this.hasAttribute("wave");
      this.classList.add("otarie");
      this.setAttribute("data-state", state);
      if (size) {
        this.style.width = (/^\d+$/.test(size) ? size + "px" : size);
        this.style.height = "auto";
      }
      this.innerHTML = (variant === "head" || variant === "bust")
        ? buildHeadSVG(state, wave)
        : buildSVG(state);
    }
  }
  if (!customElements.get("otarie-mascot")) {
    customElements.define("otarie-mascot", OtarieMascot);
  }
  window.buildOtarieSVG = buildSVG;
  window.buildOtarieHeadSVG = buildHeadSVG;
})();
