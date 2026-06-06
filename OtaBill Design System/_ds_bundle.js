/* @ds-bundle: {"format":3,"namespace":"OtaBillDesignSystem_6d1178","components":[{"name":"Avatar","sourcePath":"components/display/Avatar.jsx"},{"name":"Badge","sourcePath":"components/display/Badge.jsx"},{"name":"Card","sourcePath":"components/display/Card.jsx"},{"name":"StatCard","sourcePath":"components/display/StatCard.jsx"},{"name":"Tag","sourcePath":"components/display/Tag.jsx"},{"name":"Dialog","sourcePath":"components/feedback/Dialog.jsx"},{"name":"ProgressBar","sourcePath":"components/feedback/ProgressBar.jsx"},{"name":"Toast","sourcePath":"components/feedback/Toast.jsx"},{"name":"Tooltip","sourcePath":"components/feedback/Tooltip.jsx"},{"name":"Button","sourcePath":"components/forms/Button.jsx"},{"name":"Checkbox","sourcePath":"components/forms/Checkbox.jsx"},{"name":"IconButton","sourcePath":"components/forms/IconButton.jsx"},{"name":"Input","sourcePath":"components/forms/Input.jsx"},{"name":"Select","sourcePath":"components/forms/Select.jsx"},{"name":"Switch","sourcePath":"components/forms/Switch.jsx"},{"name":"Textarea","sourcePath":"components/forms/Textarea.jsx"},{"name":"Tabs","sourcePath":"components/navigation/Tabs.jsx"},{"name":"AiPromptBar","sourcePath":"components/otarie/AiPromptBar.jsx"},{"name":"OtarieMascot","sourcePath":"components/otarie/OtarieMascot.jsx"},{"name":"OtarieOrb","sourcePath":"components/otarie/OtarieOrb.jsx"}],"sourceHashes":{"assets/mascot/otarie-mascot.js":"41784fa0f1fe","components/display/Avatar.jsx":"cd9ea5efc6f6","components/display/Badge.jsx":"f6331c0f2e11","components/display/Card.jsx":"d1dd66337373","components/display/StatCard.jsx":"79dbe21c945f","components/display/Tag.jsx":"5dbab024988f","components/feedback/Dialog.jsx":"bdd30fedbc40","components/feedback/ProgressBar.jsx":"6d345ed76e16","components/feedback/Toast.jsx":"7dfd18634277","components/feedback/Tooltip.jsx":"5e497604658c","components/forms/Button.jsx":"ee8365bb1e33","components/forms/Checkbox.jsx":"11bc7feb1142","components/forms/IconButton.jsx":"d6218a39ca05","components/forms/Input.jsx":"d2ce11b1c0a9","components/forms/Select.jsx":"f1157bdc9208","components/forms/Switch.jsx":"ac7758cc26fa","components/forms/Textarea.jsx":"47a97d324842","components/navigation/Tabs.jsx":"65e7d950829d","components/otarie/AiPromptBar.jsx":"58c8501401b4","components/otarie/OtarieMascot.jsx":"4a22c4a54480","components/otarie/OtarieOrb.jsx":"06228f82b831","ui_kits/assistant/AssistantWorkspace.jsx":"def83ffb9ac9","ui_kits/dashboard/Dashboard.jsx":"a5dfc27bb388","ui_kits/invoicing/InvoiceEditor.jsx":"857d02cd70aa","ui_kits/shared/AppShell.jsx":"e18783c4b028"},"inlinedExternals":[],"unexposedExports":[]} */

(() => {

const __ds_ns = (window.OtaBillDesignSystem_6d1178 = window.OtaBillDesignSystem_6d1178 || {});

const __ds_scope = {};

(__ds_ns.__errors = __ds_ns.__errors || []);

// assets/mascot/otarie-mascot.js
try { (() => {
/* ===========================================================================
   <otarie-mascot> — the Otarie IA brand character
   A premium, soft-gradient vector sea lion with expressive states.
   Usage:  <otarie-mascot state="idle" size="160"></otarie-mascot>
   States: idle · thinking · working · generating · success · error
   Requires assets/mascot/otarie.css for the animation classes.
   =========================================================================== */
(function () {
  const VB_W = 240,
    VB_H = 280;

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
    static get observedAttributes() {
      return ["state", "size", "variant", "wave"];
    }
    connectedCallback() {
      this.render();
    }
    attributeChangedCallback() {
      if (this.isConnected) this.render();
    }
    render() {
      const state = (this.getAttribute("state") || "idle").toLowerCase();
      const size = this.getAttribute("size");
      const variant = (this.getAttribute("variant") || "full").toLowerCase();
      const wave = this.hasAttribute("wave");
      this.classList.add("otarie");
      this.setAttribute("data-state", state);
      if (size) {
        this.style.width = /^\d+$/.test(size) ? size + "px" : size;
        this.style.height = "auto";
      }
      this.innerHTML = variant === "head" || variant === "bust" ? buildHeadSVG(state, wave) : buildSVG(state);
    }
  }
  if (!customElements.get("otarie-mascot")) {
    customElements.define("otarie-mascot", OtarieMascot);
  }
  window.buildOtarieSVG = buildSVG;
  window.buildOtarieHeadSVG = buildHeadSVG;
})();
})(); } catch (e) { __ds_ns.__errors.push({ path: "assets/mascot/otarie-mascot.js", error: String((e && e.message) || e) }); }

// components/display/Avatar.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const CSS_ID = "otb-avatar-css";
const CSS = `
.otb-avatar{
  --_s:36px; position:relative; flex:none; width:var(--_s); height:var(--_s);
  border-radius:var(--radius-pill); display:inline-grid; place-items:center; overflow:visible;
  font-family:var(--font-sans); font-weight:var(--fw-semibold); color:#fff; user-select:none;
}
.otb-avatar__inner{ width:100%; height:100%; border-radius:inherit; overflow:hidden; display:grid; place-items:center; }
.otb-avatar img{ width:100%; height:100%; object-fit:cover; }
.otb-avatar--xs{ --_s:22px; font-size:9px; }
.otb-avatar--sm{ --_s:28px; font-size:11px; }
.otb-avatar--md{ --_s:36px; font-size:13px; }
.otb-avatar--lg{ --_s:48px; font-size:17px; }
.otb-avatar--xl{ --_s:64px; font-size:22px; }
.otb-avatar__status{ position:absolute; right:-1px; bottom:-1px; width:30%; height:30%;
  min-width:8px; min-height:8px; border-radius:50%; border:2px solid var(--surface); }
.otb-avatar__status--online{ background:var(--success); }
.otb-avatar__status--busy{ background:var(--danger); }
.otb-avatar__status--away{ background:var(--warning); }
`;
const PALETTE = [["#0E9C8A", "#0A6A61"], ["#3B82F6", "#1D4FCB"], ["#FF7A5C", "#ED3F63"], ["#7C6BF5", "#5B49D6"], ["#F0A413", "#C97A06"], ["#22B8E6", "#0E8FBA"]];
function hashHue(str = "") {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = h * 31 + str.charCodeAt(i) >>> 0;
  return PALETTE[h % PALETTE.length];
}
function initials(name = "") {
  const p = name.trim().split(/\s+/);
  return ((p[0]?.[0] || "") + (p[1]?.[0] || "")).toUpperCase() || "?";
}
function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
  }, []);
}
function Avatar({
  name = "",
  src,
  size = "md",
  status,
  className = "",
  style,
  ...rest
}) {
  useCss();
  const [a, b] = hashHue(name || src);
  return /*#__PURE__*/React.createElement("span", _extends({
    className: ["otb-avatar", `otb-avatar--${size}`, className].filter(Boolean).join(" "),
    style: {
      background: src ? undefined : `linear-gradient(135deg, ${a}, ${b})`,
      ...style
    },
    title: name || undefined
  }, rest), /*#__PURE__*/React.createElement("span", {
    className: "otb-avatar__inner"
  }, src ? /*#__PURE__*/React.createElement("img", {
    src: src,
    alt: name
  }) : initials(name)), status && /*#__PURE__*/React.createElement("span", {
    className: `otb-avatar__status otb-avatar__status--${status}`
  }));
}
Object.assign(__ds_scope, { Avatar });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/display/Avatar.jsx", error: String((e && e.message) || e) }); }

// components/display/Badge.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const CSS_ID = "otb-badge-css";
const CSS = `
.otb-badge{
  display:inline-flex; align-items:center; gap:5px; box-sizing:border-box;
  height:22px; padding:0 9px; border-radius:var(--radius-pill);
  font-size:var(--fs-caption); font-weight:var(--fw-medium); line-height:1; white-space:nowrap;
  border:1px solid transparent;
}
.otb-badge svg{ width:12px; height:12px; }
.otb-badge__dot{ width:6px; height:6px; border-radius:50%; background:currentColor; }
.otb-badge--sm{ height:18px; padding:0 7px; font-size:11px; }

.otb-badge--neutral{ background:var(--gray-100); color:var(--text-body); }
.otb-badge--brand{ background:var(--brand-subtle); color:var(--brand-fg); }
.otb-badge--success{ background:var(--success-subtle); color:var(--success-fg); }
.otb-badge--warning{ background:var(--warning-subtle); color:var(--warning-fg); }
.otb-badge--danger{ background:var(--danger-subtle); color:var(--danger-fg); }
.otb-badge--info{ background:var(--info-subtle); color:var(--info-fg); }
.otb-badge--ai{ background:var(--ai-grad-soft); color:var(--ai-fg); border-color:rgba(255,122,92,.22); }

.otb-badge--outline{ background:transparent; border-color:var(--border-strong); color:var(--text-body); }
`;
function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
  }, []);
}
function Badge({
  children,
  variant = "neutral",
  // neutral | brand | success | warning | danger | info | ai | outline
  size = "md",
  // sm | md
  dot = false,
  icon,
  className = "",
  ...rest
}) {
  useCss();
  const cls = ["otb-badge", `otb-badge--${variant}`, size === "sm" && "otb-badge--sm", className].filter(Boolean).join(" ");
  return /*#__PURE__*/React.createElement("span", _extends({
    className: cls
  }, rest), dot && /*#__PURE__*/React.createElement("span", {
    className: "otb-badge__dot"
  }), icon, children);
}
Object.assign(__ds_scope, { Badge });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/display/Badge.jsx", error: String((e && e.message) || e) }); }

// components/display/Card.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const CSS_ID = "otb-card-css";
const CSS = `
.otb-card{
  background:var(--surface); border:1px solid var(--border); border-radius:var(--radius-lg);
  box-shadow:var(--shadow-sm); color:var(--text-body); overflow:clip;
  transition:box-shadow var(--dur-base) var(--ease-out), border-color var(--dur-base) var(--ease-out), transform var(--dur-base) var(--ease-out);
}
.otb-card--flat{ box-shadow:none; }
.otb-card--raised{ box-shadow:var(--shadow-md); }
.otb-card--interactive{ cursor:pointer; }
.otb-card--interactive:hover{ box-shadow:var(--shadow-lg); border-color:var(--border-strong); transform:translateY(-2px); }
.otb-card__body{ padding:var(--_pad, 20px); }
.otb-card--p-sm{ --_pad:14px; }
.otb-card--p-lg{ --_pad:24px; }
.otb-card--p-none .otb-card__body{ padding:0; }
.otb-card__header{ display:flex; align-items:center; justify-content:space-between; gap:12px;
  padding:16px 20px; border-bottom:1px solid var(--divider); }
.otb-card__title{ font-size:var(--fs-h3); font-weight:var(--fw-semibold); color:var(--text-strong); letter-spacing:-0.01em; }
.otb-card__footer{ padding:14px 20px; border-top:1px solid var(--divider); background:var(--surface-sunken); }
`;
function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
  }, []);
}
function Card({
  children,
  title,
  actions,
  footer,
  elevation = "sm",
  // flat | sm | raised
  padding = "md",
  // none | sm | md | lg
  interactive = false,
  as: Tag = "div",
  className = "",
  ...rest
}) {
  useCss();
  const cls = ["otb-card", elevation === "flat" && "otb-card--flat", elevation === "raised" && "otb-card--raised", interactive && "otb-card--interactive", padding === "sm" && "otb-card--p-sm", padding === "lg" && "otb-card--p-lg", padding === "none" && "otb-card--p-none", className].filter(Boolean).join(" ");
  return /*#__PURE__*/React.createElement(Tag, _extends({
    className: cls
  }, rest), (title || actions) && /*#__PURE__*/React.createElement("div", {
    className: "otb-card__header"
  }, typeof title === "string" ? /*#__PURE__*/React.createElement("div", {
    className: "otb-card__title"
  }, title) : title, actions && /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8,
      alignItems: "center"
    }
  }, actions)), /*#__PURE__*/React.createElement("div", {
    className: "otb-card__body"
  }, children), footer && /*#__PURE__*/React.createElement("div", {
    className: "otb-card__footer"
  }, footer));
}
Object.assign(__ds_scope, { Card });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/display/Card.jsx", error: String((e && e.message) || e) }); }

// components/display/StatCard.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const CSS_ID = "otb-statcard-css";
const CSS = `
.otb-stat{ background:var(--surface); border:1px solid var(--border); border-radius:var(--radius-lg);
  box-shadow:var(--shadow-sm); padding:18px 20px; display:flex; flex-direction:column; gap:10px; min-width:0; }
.otb-stat__value{ overflow:hidden; text-overflow:ellipsis; }
.otb-stat__top{ display:flex; align-items:center; justify-content:space-between; gap:8px; }
.otb-stat__label{ font-size:var(--fs-body-sm); font-weight:var(--fw-medium); color:var(--text-muted); }
.otb-stat__icon{ width:32px; height:32px; border-radius:var(--radius-md); display:grid; place-items:center;
  background:var(--brand-subtle); color:var(--brand-fg); }
.otb-stat__icon svg{ width:17px; height:17px; }
.otb-stat__value{ font-family:var(--font-mono); font-variant-numeric:tabular-nums;
  font-size:var(--fs-metric); line-height:var(--lh-metric); letter-spacing:var(--ls-metric);
  font-weight:var(--fw-semibold); color:var(--text-strong); }
.otb-stat__foot{ display:flex; align-items:center; gap:8px; }
.otb-stat__delta{ display:inline-flex; align-items:center; gap:3px; font-size:var(--fs-caption);
  font-weight:var(--fw-semibold); padding:2px 6px; border-radius:var(--radius-sm); }
.otb-stat__delta svg{ width:12px; height:12px; }
.otb-stat__delta--up{ color:var(--success-fg); background:var(--success-subtle); }
.otb-stat__delta--down{ color:var(--danger-fg); background:var(--danger-subtle); }
.otb-stat__delta--flat{ color:var(--text-muted); background:var(--gray-100); }
.otb-stat__sub{ font-size:var(--fs-caption); color:var(--text-subtle); }
`;
function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
  }, []);
}
function Arrow({
  dir
}) {
  if (dir === "up") return /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 12 12",
    fill: "none"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M6 9.5V2.5M6 2.5L3 5.5M6 2.5l3 3",
    stroke: "currentColor",
    strokeWidth: "1.6",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }));
  if (dir === "down") return /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 12 12",
    fill: "none"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M6 2.5v7M6 9.5L3 6.5M6 9.5l3-3",
    stroke: "currentColor",
    strokeWidth: "1.6",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }));
  return null;
}
function StatCard({
  label,
  value,
  delta,
  trend,
  icon,
  sub,
  className = "",
  ...rest
}) {
  useCss();
  const dir = trend || (delta == null ? "flat" : String(delta).trim().startsWith("-") ? "down" : "up");
  return /*#__PURE__*/React.createElement("div", _extends({
    className: ["otb-stat", className].filter(Boolean).join(" ")
  }, rest), /*#__PURE__*/React.createElement("div", {
    className: "otb-stat__top"
  }, /*#__PURE__*/React.createElement("span", {
    className: "otb-stat__label"
  }, label), icon && /*#__PURE__*/React.createElement("span", {
    className: "otb-stat__icon"
  }, icon)), /*#__PURE__*/React.createElement("div", {
    className: "otb-stat__value"
  }, value), /*#__PURE__*/React.createElement("div", {
    className: "otb-stat__foot"
  }, delta != null && /*#__PURE__*/React.createElement("span", {
    className: `otb-stat__delta otb-stat__delta--${dir}`
  }, /*#__PURE__*/React.createElement(Arrow, {
    dir: dir
  }), delta), sub && /*#__PURE__*/React.createElement("span", {
    className: "otb-stat__sub"
  }, sub)));
}
Object.assign(__ds_scope, { StatCard });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/display/StatCard.jsx", error: String((e && e.message) || e) }); }

// components/display/Tag.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const CSS_ID = "otb-tag-css";
const CSS = `
.otb-tag{ display:inline-flex; align-items:center; gap:6px; height:26px; padding:0 4px 0 10px;
  border-radius:var(--radius-pill); background:var(--surface); border:1px solid var(--border-strong);
  font-size:var(--fs-body-sm); color:var(--text-body); }
.otb-tag--plain{ padding-right:10px; }
.otb-tag__remove{ display:grid; place-items:center; width:18px; height:18px; border:none; background:transparent;
  color:var(--text-subtle); border-radius:50%; cursor:pointer; transition:var(--transition-colors); }
.otb-tag__remove:hover{ background:var(--surface-active); color:var(--text-strong); }
.otb-tag__remove svg{ width:12px; height:12px; }
.otb-tag__swatch{ width:8px; height:8px; border-radius:50%; }
`;
function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
  }, []);
}
function Tag({
  children,
  color,
  onRemove,
  className = "",
  ...rest
}) {
  useCss();
  return /*#__PURE__*/React.createElement("span", _extends({
    className: ["otb-tag", !onRemove && "otb-tag--plain", className].filter(Boolean).join(" ")
  }, rest), color && /*#__PURE__*/React.createElement("span", {
    className: "otb-tag__swatch",
    style: {
      background: color
    }
  }), children, onRemove && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "otb-tag__remove",
    "aria-label": "Remove",
    onClick: onRemove
  }, /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 12 12",
    fill: "none"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M3 3l6 6M9 3l-6 6",
    stroke: "currentColor",
    strokeWidth: "1.6",
    strokeLinecap: "round"
  }))));
}
Object.assign(__ds_scope, { Tag });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/display/Tag.jsx", error: String((e && e.message) || e) }); }

// components/feedback/Dialog.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const CSS_ID = "otb-dialog-css";
const CSS = `
.otb-dialog__overlay{ position:fixed; inset:0; z-index:80; background:var(--overlay);
  backdrop-filter:blur(2px); display:grid; place-items:center; padding:24px;
  animation:otb-dialog-fade var(--dur-base) var(--ease-out); }
.otb-dialog{ width:100%; max-width:var(--_w,480px); background:var(--surface);
  border:1px solid var(--border); border-radius:var(--radius-xl); box-shadow:var(--shadow-xl);
  overflow:clip; animation:otb-dialog-pop var(--dur-base) var(--ease-out); }
.otb-dialog__head{ display:flex; align-items:flex-start; gap:12px; padding:20px 20px 0; }
.otb-dialog__titles{ flex:1; min-width:0; }
.otb-dialog__title{ font-size:var(--fs-h3); font-weight:var(--fw-semibold); color:var(--text-strong); letter-spacing:-0.01em; }
.otb-dialog__desc{ margin-top:4px; font-size:var(--fs-body-sm); color:var(--text-muted); line-height:1.5; }
.otb-dialog__close{ flex:none; display:grid; place-items:center; width:30px; height:30px; border:none;
  background:transparent; color:var(--text-muted); border-radius:var(--radius-sm); cursor:pointer; }
.otb-dialog__close:hover{ background:var(--surface-hover); color:var(--text-strong); }
.otb-dialog__close svg{ width:16px; height:16px; }
.otb-dialog__body{ padding:16px 20px; color:var(--text-body); font-size:var(--fs-body); line-height:var(--lh-body); }
.otb-dialog__foot{ display:flex; justify-content:flex-end; gap:10px; padding:14px 20px;
  border-top:1px solid var(--divider); background:var(--surface-sunken); }
@keyframes otb-dialog-fade{ from{ opacity:0; } to{ opacity:1; } }
@keyframes otb-dialog-pop{ from{ opacity:0; transform:translateY(8px) scale(.98); } to{ opacity:1; transform:none; } }
`;
function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
  }, []);
}
function Dialog({
  open = true,
  onClose,
  title,
  description,
  children,
  footer,
  width = 480,
  ...rest
}) {
  useCss();
  if (!open) return null;
  return /*#__PURE__*/React.createElement("div", {
    className: "otb-dialog__overlay",
    onClick: onClose
  }, /*#__PURE__*/React.createElement("div", _extends({
    className: "otb-dialog",
    role: "dialog",
    "aria-modal": "true",
    style: {
      "--_w": typeof width === "number" ? `${width}px` : width
    },
    onClick: e => e.stopPropagation()
  }, rest), (title || onClose) && /*#__PURE__*/React.createElement("div", {
    className: "otb-dialog__head"
  }, /*#__PURE__*/React.createElement("div", {
    className: "otb-dialog__titles"
  }, title && /*#__PURE__*/React.createElement("div", {
    className: "otb-dialog__title"
  }, title), description && /*#__PURE__*/React.createElement("div", {
    className: "otb-dialog__desc"
  }, description)), onClose && /*#__PURE__*/React.createElement("button", {
    className: "otb-dialog__close",
    "aria-label": "Close",
    onClick: onClose
  }, /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 16 16",
    fill: "none"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M4 4l8 8M12 4l-8 8",
    stroke: "currentColor",
    strokeWidth: "1.6",
    strokeLinecap: "round"
  })))), /*#__PURE__*/React.createElement("div", {
    className: "otb-dialog__body"
  }, children), footer && /*#__PURE__*/React.createElement("div", {
    className: "otb-dialog__foot"
  }, footer)));
}
Object.assign(__ds_scope, { Dialog });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/feedback/Dialog.jsx", error: String((e && e.message) || e) }); }

// components/feedback/ProgressBar.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const CSS_ID = "otb-progress-css";
const CSS = `
.otb-progress{ width:100%; height:var(--_h,8px); border-radius:var(--radius-pill);
  background:var(--chart-track); overflow:hidden; }
.otb-progress--sm{ --_h:6px; }
.otb-progress--lg{ --_h:12px; }
.otb-progress__bar{ height:100%; border-radius:inherit; background:var(--brand);
  transition:width var(--dur-slow) var(--ease-out); }
.otb-progress__bar--ai{ background:var(--ai-grad); }
.otb-progress__bar--success{ background:var(--success); }
.otb-progress__bar--warning{ background:var(--warning); }
.otb-progress__bar--indeterminate{ width:35% !important; animation:otb-prog-indet 1.2s var(--ease-standard) infinite; }
@keyframes otb-prog-indet{ 0%{ margin-left:-35%; } 100%{ margin-left:100%; } }
`;
function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
  }, []);
}
function ProgressBar({
  value,
  tone = "brand",
  size = "md",
  indeterminate = false,
  className = "",
  ...rest
}) {
  useCss();
  const pct = Math.max(0, Math.min(100, value ?? 0));
  return /*#__PURE__*/React.createElement("div", _extends({
    className: ["otb-progress", size !== "md" && `otb-progress--${size}`, className].filter(Boolean).join(" "),
    role: "progressbar",
    "aria-valuenow": indeterminate ? undefined : pct,
    "aria-valuemin": 0,
    "aria-valuemax": 100
  }, rest), /*#__PURE__*/React.createElement("div", {
    className: ["otb-progress__bar", tone !== "brand" && `otb-progress__bar--${tone}`, indeterminate && "otb-progress__bar--indeterminate"].filter(Boolean).join(" "),
    style: {
      width: indeterminate ? undefined : `${pct}%`
    }
  }));
}
Object.assign(__ds_scope, { ProgressBar });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/feedback/ProgressBar.jsx", error: String((e && e.message) || e) }); }

// components/feedback/Toast.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const CSS_ID = "otb-toast-css";
const CSS = `
.otb-toast{ display:flex; align-items:flex-start; gap:12px; width:340px; box-sizing:border-box;
  padding:13px 14px; background:var(--surface); border:1px solid var(--border);
  border-radius:var(--radius-lg); box-shadow:var(--shadow-lg);
  animation:otb-toast-in var(--dur-base) var(--ease-out); }
.otb-toast__icon{ flex:none; width:26px; height:26px; border-radius:var(--radius-sm); display:grid; place-items:center; }
.otb-toast__icon svg{ width:16px; height:16px; }
.otb-toast--success .otb-toast__icon{ background:var(--success-subtle); color:var(--success-fg); }
.otb-toast--danger  .otb-toast__icon{ background:var(--danger-subtle);  color:var(--danger-fg); }
.otb-toast--info    .otb-toast__icon{ background:var(--info-subtle);    color:var(--info-fg); }
.otb-toast--ai      .otb-toast__icon{ background:var(--ai-grad-soft);   color:var(--ai-fg); }
.otb-toast__body{ flex:1; min-width:0; }
.otb-toast__title{ font-size:var(--fs-body-sm); font-weight:var(--fw-semibold); color:var(--text-strong); }
.otb-toast__msg{ margin-top:2px; font-size:var(--fs-caption); color:var(--text-muted); line-height:1.5; }
.otb-toast__close{ flex:none; width:22px; height:22px; display:grid; place-items:center; border:none;
  background:transparent; color:var(--text-subtle); border-radius:var(--radius-sm); cursor:pointer; }
.otb-toast__close:hover{ background:var(--surface-hover); color:var(--text-strong); }
.otb-toast__close svg{ width:13px; height:13px; }
@keyframes otb-toast-in{ from{ opacity:0; transform:translateY(8px); } to{ opacity:1; transform:none; } }
`;
const ICONS = {
  success: /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 16 16",
    fill: "none"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M3.5 8.5l3 3 6-6.5",
    stroke: "currentColor",
    strokeWidth: "1.8",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  })),
  danger: /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 16 16",
    fill: "none"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M8 4.5v4M8 11h.01",
    stroke: "currentColor",
    strokeWidth: "1.8",
    strokeLinecap: "round"
  })),
  info: /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 16 16",
    fill: "none"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M8 7.5v4M8 5h.01",
    stroke: "currentColor",
    strokeWidth: "1.8",
    strokeLinecap: "round"
  }))
};
function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
  }, []);
}
function Toast({
  tone = "success",
  title,
  message,
  icon,
  onClose,
  className = "",
  ...rest
}) {
  useCss();
  return /*#__PURE__*/React.createElement("div", _extends({
    className: ["otb-toast", `otb-toast--${tone}`, className].filter(Boolean).join(" "),
    role: "status"
  }, rest), /*#__PURE__*/React.createElement("span", {
    className: "otb-toast__icon"
  }, icon ?? ICONS[tone] ?? ICONS.info), /*#__PURE__*/React.createElement("div", {
    className: "otb-toast__body"
  }, title && /*#__PURE__*/React.createElement("div", {
    className: "otb-toast__title"
  }, title), message && /*#__PURE__*/React.createElement("div", {
    className: "otb-toast__msg"
  }, message)), onClose && /*#__PURE__*/React.createElement("button", {
    className: "otb-toast__close",
    "aria-label": "Dismiss",
    onClick: onClose
  }, /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 14 14",
    fill: "none"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M3.5 3.5l7 7M10.5 3.5l-7 7",
    stroke: "currentColor",
    strokeWidth: "1.6",
    strokeLinecap: "round"
  }))));
}
Object.assign(__ds_scope, { Toast });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/feedback/Toast.jsx", error: String((e && e.message) || e) }); }

// components/feedback/Tooltip.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const CSS_ID = "otb-tooltip-css";
const CSS = `
.otb-tip{ position:relative; display:inline-flex; }
.otb-tip__pop{
  position:absolute; z-index:60; left:50%; transform:translateX(-50%) translateY(4px);
  background:var(--surface-inverse); color:var(--text-on-inverse);
  font-size:var(--fs-caption); line-height:1.4; font-weight:var(--fw-medium);
  padding:6px 9px; border-radius:var(--radius-sm); white-space:nowrap; box-shadow:var(--shadow-lg);
  opacity:0; pointer-events:none; transition:opacity var(--dur-fast) var(--ease-out), transform var(--dur-fast) var(--ease-out);
}
.otb-tip__pop--top{ bottom:calc(100% + 8px); }
.otb-tip__pop--bottom{ top:calc(100% + 8px); }
.otb-tip:hover .otb-tip__pop, .otb-tip:focus-within .otb-tip__pop{ opacity:1; transform:translateX(-50%) translateY(0); }
.otb-tip__arrow{ position:absolute; left:50%; width:8px; height:8px; transform:translateX(-50%) rotate(45deg);
  background:var(--surface-inverse); }
.otb-tip__pop--top .otb-tip__arrow{ bottom:-4px; }
.otb-tip__pop--bottom .otb-tip__arrow{ top:-4px; }
`;
function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
  }, []);
}
function Tooltip({
  children,
  content,
  side = "top",
  className = "",
  ...rest
}) {
  useCss();
  return /*#__PURE__*/React.createElement("span", _extends({
    className: ["otb-tip", className].filter(Boolean).join(" ")
  }, rest), children, /*#__PURE__*/React.createElement("span", {
    className: `otb-tip__pop otb-tip__pop--${side}`,
    role: "tooltip"
  }, content, /*#__PURE__*/React.createElement("span", {
    className: "otb-tip__arrow"
  })));
}
Object.assign(__ds_scope, { Tooltip });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/feedback/Tooltip.jsx", error: String((e && e.message) || e) }); }

// components/forms/Button.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const CSS_ID = "otb-button-css";
const CSS = `
.otb-btn{
  --_h: var(--control-h);
  display:inline-flex; align-items:center; justify-content:center; gap:8px;
  height:var(--_h); padding:0 14px; box-sizing:border-box;
  font-family:var(--font-sans); font-size:var(--fs-body); font-weight:var(--fw-medium);
  line-height:1; letter-spacing:-0.005em; white-space:nowrap;
  border-radius:var(--radius-md); border:1px solid transparent; cursor:pointer;
  transition:var(--transition-colors), transform var(--dur-fast) var(--ease-out);
  user-select:none; text-decoration:none;
}
.otb-btn:focus-visible{ outline:none; box-shadow:var(--focus-ring); }
.otb-btn:active:not(:disabled){ transform:translateY(0.5px); }
.otb-btn:disabled{ opacity:.5; cursor:not-allowed; }
.otb-btn--sm{ --_h:var(--control-h-sm); padding:0 10px; font-size:var(--fs-body-sm); border-radius:var(--radius-sm); }
.otb-btn--lg{ --_h:var(--control-h-lg); padding:0 18px; font-size:var(--fs-body-lg); }
.otb-btn--full{ width:100%; }

.otb-btn--primary{ background:var(--brand); color:var(--on-brand); box-shadow:var(--shadow-xs); }
.otb-btn--primary:hover:not(:disabled){ background:var(--brand-hover); }
.otb-btn--primary:active:not(:disabled){ background:var(--brand-active); }

.otb-btn--secondary{ background:var(--surface); color:var(--text-strong); border-color:var(--border-strong); box-shadow:var(--shadow-xs); }
.otb-btn--secondary:hover:not(:disabled){ background:var(--surface-hover); border-color:var(--gray-300); }
.otb-btn--secondary:active:not(:disabled){ background:var(--surface-active); }

.otb-btn--ghost{ background:transparent; color:var(--text-body); }
.otb-btn--ghost:hover:not(:disabled){ background:var(--surface-hover); color:var(--text-strong); }
.otb-btn--ghost:active:not(:disabled){ background:var(--surface-active); }

.otb-btn--danger{ background:var(--danger); color:#fff; box-shadow:var(--shadow-xs); }
.otb-btn--danger:hover:not(:disabled){ background:var(--red-600); }

.otb-btn--ai{ color:#fff; border:none; background:var(--ai-grad); box-shadow:var(--ai-glow); }
.otb-btn--ai:hover:not(:disabled){ filter:brightness(1.05); }
.otb-btn--ai:active:not(:disabled){ filter:brightness(.97); }

.otb-btn__spin{ width:15px; height:15px; border-radius:50%;
  border:2px solid currentColor; border-right-color:transparent;
  animation:otb-btn-spin .6s linear infinite; opacity:.9; }
@keyframes otb-btn-spin{ to{ transform:rotate(360deg); } }
.otb-btn__icon{ display:inline-flex; }
.otb-btn__icon svg{ width:16px; height:16px; display:block; }
`;
function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
  }, []);
}
function Button({
  children,
  variant = "primary",
  // primary | secondary | ghost | danger | ai
  size = "md",
  // sm | md | lg
  iconLeft,
  iconRight,
  loading = false,
  fullWidth = false,
  as: Tag = "button",
  className = "",
  disabled,
  ...rest
}) {
  useCss();
  const cls = ["otb-btn", `otb-btn--${variant}`, size !== "md" && `otb-btn--${size}`, fullWidth && "otb-btn--full", className].filter(Boolean).join(" ");
  return /*#__PURE__*/React.createElement(Tag, _extends({
    className: cls,
    disabled: Tag === "button" ? disabled || loading : undefined
  }, rest), loading && /*#__PURE__*/React.createElement("span", {
    className: "otb-btn__spin",
    "aria-hidden": "true"
  }), !loading && iconLeft && /*#__PURE__*/React.createElement("span", {
    className: "otb-btn__icon"
  }, iconLeft), children && /*#__PURE__*/React.createElement("span", null, children), !loading && iconRight && /*#__PURE__*/React.createElement("span", {
    className: "otb-btn__icon"
  }, iconRight));
}
Object.assign(__ds_scope, { Button });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/Button.jsx", error: String((e && e.message) || e) }); }

// components/forms/Checkbox.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const CSS_ID = "otb-checkbox-css";
const CSS = `
.otb-check{ display:inline-flex; align-items:flex-start; gap:9px; cursor:pointer; user-select:none; }
.otb-check input{ position:absolute; opacity:0; width:0; height:0; }
.otb-check__box{
  flex:none; width:18px; height:18px; margin-top:1px; border-radius:var(--radius-sm);
  border:1.5px solid var(--gray-300); background:var(--surface);
  display:grid; place-items:center; color:#fff;
  transition:var(--transition-colors);
}
.otb-check__box svg{ width:13px; height:13px; opacity:0; transform:scale(.6); transition:opacity var(--dur-fast) var(--ease-out), transform var(--dur-fast) var(--ease-out); }
.otb-check input:checked + .otb-check__box{ background:var(--brand); border-color:var(--brand); }
.otb-check input:checked + .otb-check__box svg{ opacity:1; transform:scale(1); }
.otb-check input:focus-visible + .otb-check__box{ box-shadow:var(--focus-ring); }
.otb-check input:disabled + .otb-check__box{ opacity:.5; }
.otb-check__label{ font-size:var(--fs-body); color:var(--text-body); line-height:20px; }
`;
function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
  }, []);
}
function Checkbox({
  checked,
  defaultChecked,
  onChange,
  label,
  disabled,
  className = "",
  ...rest
}) {
  useCss();
  return /*#__PURE__*/React.createElement("label", {
    className: ["otb-check", className].filter(Boolean).join(" ")
  }, /*#__PURE__*/React.createElement("input", _extends({
    type: "checkbox",
    checked: checked,
    defaultChecked: defaultChecked,
    onChange: onChange,
    disabled: disabled
  }, rest)), /*#__PURE__*/React.createElement("span", {
    className: "otb-check__box",
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 16 16",
    fill: "none"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M3.5 8.5l3 3 6-6.5",
    stroke: "currentColor",
    "stroke-width": "2.2",
    "stroke-linecap": "round",
    "stroke-linejoin": "round"
  }))), label && /*#__PURE__*/React.createElement("span", {
    className: "otb-check__label"
  }, label));
}
Object.assign(__ds_scope, { Checkbox });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/Checkbox.jsx", error: String((e && e.message) || e) }); }

// components/forms/IconButton.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const CSS_ID = "otb-iconbutton-css";
const CSS = `
.otb-iconbtn{
  --_s: 36px;
  display:inline-grid; place-items:center; width:var(--_s); height:var(--_s);
  border-radius:var(--radius-md); border:1px solid transparent; background:transparent;
  color:var(--text-muted); cursor:pointer; transition:var(--transition-colors);
}
.otb-iconbtn:hover:not(:disabled){ background:var(--surface-hover); color:var(--text-strong); }
.otb-iconbtn:active:not(:disabled){ background:var(--surface-active); }
.otb-iconbtn:focus-visible{ outline:none; box-shadow:var(--focus-ring); }
.otb-iconbtn:disabled{ opacity:.45; cursor:not-allowed; }
.otb-iconbtn--sm{ --_s:30px; border-radius:var(--radius-sm); }
.otb-iconbtn--lg{ --_s:44px; }
.otb-iconbtn--solid{ background:var(--brand); color:var(--on-brand); }
.otb-iconbtn--solid:hover:not(:disabled){ background:var(--brand-hover); color:var(--on-brand); }
.otb-iconbtn--outline{ border-color:var(--border-strong); color:var(--text-body); background:var(--surface); }
.otb-iconbtn--outline:hover:not(:disabled){ background:var(--surface-hover); border-color:var(--gray-300); }
.otb-iconbtn svg{ width:18px; height:18px; display:block; }
.otb-iconbtn--sm svg{ width:16px; height:16px; }
`;
function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
  }, []);
}
function IconButton({
  children,
  variant = "ghost",
  // ghost | solid | outline
  size = "md",
  // sm | md | lg
  className = "",
  "aria-label": ariaLabel,
  ...rest
}) {
  useCss();
  const cls = ["otb-iconbtn", variant !== "ghost" && `otb-iconbtn--${variant}`, size !== "md" && `otb-iconbtn--${size}`, className].filter(Boolean).join(" ");
  return /*#__PURE__*/React.createElement("button", _extends({
    className: cls,
    "aria-label": ariaLabel
  }, rest), children);
}
Object.assign(__ds_scope, { IconButton });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/IconButton.jsx", error: String((e && e.message) || e) }); }

// components/forms/Input.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const CSS_ID = "otb-input-css";
const CSS = `
.otb-field{ display:flex; flex-direction:column; gap:6px; }
.otb-field__label{ font-size:var(--fs-body-sm); font-weight:var(--fw-medium); color:var(--text-body); }
.otb-field__label .otb-req{ color:var(--danger); margin-left:2px; }
.otb-field__hint{ font-size:var(--fs-caption); color:var(--text-muted); }
.otb-field__hint--error{ color:var(--danger-fg); }

.otb-input-wrap{ position:relative; display:flex; align-items:center; }
.otb-input{
  width:100%; height:var(--control-h); box-sizing:border-box;
  padding:0 12px; font-family:var(--font-sans); font-size:var(--fs-body); color:var(--text-strong);
  background:var(--surface); border:1px solid var(--border-strong); border-radius:var(--radius-md);
  transition:var(--transition-colors); outline:none;
}
.otb-input::placeholder{ color:var(--text-subtle); }
.otb-input:hover:not(:disabled){ border-color:var(--gray-300); }
.otb-input:focus{ border-color:var(--brand); box-shadow:var(--focus-ring); }
.otb-input:disabled{ background:var(--surface-sunken); color:var(--text-muted); cursor:not-allowed; }
.otb-input--invalid{ border-color:var(--danger); }
.otb-input--invalid:focus{ box-shadow:0 0 0 3px var(--danger-subtle); }
.otb-input--has-left{ padding-left:38px; }
.otb-input--has-right{ padding-right:38px; }
.otb-input--lg{ height:var(--control-h-lg); font-size:var(--fs-body-lg); }
.otb-input--sm{ height:var(--control-h-sm); font-size:var(--fs-body-sm); }

.otb-input-affix{ position:absolute; display:grid; place-items:center; color:var(--text-subtle); pointer-events:none; }
.otb-input-affix svg{ width:16px; height:16px; display:block; }
.otb-input-affix--left{ left:12px; }
.otb-input-affix--right{ right:12px; }
`;
function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
  }, []);
}
function Input({
  label,
  hint,
  error,
  required,
  iconLeft,
  iconRight,
  size = "md",
  // sm | md | lg
  id,
  className = "",
  ...rest
}) {
  useCss();
  const autoId = React.useId();
  const fieldId = id || autoId;
  const invalid = Boolean(error);
  const inputCls = ["otb-input", size !== "md" && `otb-input--${size}`, iconLeft && "otb-input--has-left", iconRight && "otb-input--has-right", invalid && "otb-input--invalid", className].filter(Boolean).join(" ");
  const field = /*#__PURE__*/React.createElement("div", {
    className: "otb-input-wrap"
  }, iconLeft && /*#__PURE__*/React.createElement("span", {
    className: "otb-input-affix otb-input-affix--left"
  }, iconLeft), /*#__PURE__*/React.createElement("input", _extends({
    id: fieldId,
    className: inputCls,
    "aria-invalid": invalid || undefined
  }, rest)), iconRight && /*#__PURE__*/React.createElement("span", {
    className: "otb-input-affix otb-input-affix--right"
  }, iconRight));
  if (!label && !hint && !error) return field;
  return /*#__PURE__*/React.createElement("div", {
    className: "otb-field"
  }, label && /*#__PURE__*/React.createElement("label", {
    className: "otb-field__label",
    htmlFor: fieldId
  }, label, required && /*#__PURE__*/React.createElement("span", {
    className: "otb-req"
  }, "*")), field, (error || hint) && /*#__PURE__*/React.createElement("span", {
    className: "otb-field__hint" + (error ? " otb-field__hint--error" : "")
  }, error || hint));
}
Object.assign(__ds_scope, { Input });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/Input.jsx", error: String((e && e.message) || e) }); }

// components/forms/Select.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const CSS_ID = "otb-select-css";
const CSS = `
.otb-select-wrap{ position:relative; display:inline-flex; width:100%; }
.otb-select{
  width:100%; height:var(--control-h); box-sizing:border-box;
  padding:0 36px 0 12px; font-family:var(--font-sans); font-size:var(--fs-body); color:var(--text-strong);
  background:var(--surface); border:1px solid var(--border-strong); border-radius:var(--radius-md);
  appearance:none; -webkit-appearance:none; cursor:pointer; outline:none;
  transition:var(--transition-colors);
}
.otb-select:hover{ border-color:var(--gray-300); }
.otb-select:focus{ border-color:var(--brand); box-shadow:var(--focus-ring); }
.otb-select:disabled{ background:var(--surface-sunken); color:var(--text-muted); cursor:not-allowed; }
.otb-select--sm{ height:var(--control-h-sm); font-size:var(--fs-body-sm); }
.otb-select__chevron{ position:absolute; right:12px; top:50%; transform:translateY(-50%); pointer-events:none; color:var(--text-subtle); display:grid; }
.otb-select__chevron svg{ width:16px; height:16px; display:block; }
`;
function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
  }, []);
}
function Select({
  children,
  size = "md",
  className = "",
  ...rest
}) {
  useCss();
  return /*#__PURE__*/React.createElement("span", {
    className: "otb-select-wrap"
  }, /*#__PURE__*/React.createElement("select", _extends({
    className: ["otb-select", size === "sm" && "otb-select--sm", className].filter(Boolean).join(" ")
  }, rest), children), /*#__PURE__*/React.createElement("span", {
    className: "otb-select__chevron",
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 16 16",
    fill: "none"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M4 6l4 4 4-4",
    stroke: "currentColor",
    "stroke-width": "1.6",
    "stroke-linecap": "round",
    "stroke-linejoin": "round"
  }))));
}
Object.assign(__ds_scope, { Select });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/Select.jsx", error: String((e && e.message) || e) }); }

// components/forms/Switch.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const CSS_ID = "otb-switch-css";
const CSS = `
.otb-switch{ display:inline-flex; align-items:center; gap:10px; cursor:pointer; user-select:none; }
.otb-switch__track{
  --_w:40px; --_h:24px; position:relative; flex:none; width:var(--_w); height:var(--_h);
  border-radius:var(--radius-pill); background:var(--gray-300);
  transition:background var(--dur-base) var(--ease-standard);
}
.otb-switch__thumb{
  position:absolute; top:2px; left:2px; width:20px; height:20px; border-radius:50%;
  background:#fff; box-shadow:var(--shadow-sm);
  transition:transform var(--dur-base) var(--ease-out);
}
.otb-switch input{ position:absolute; opacity:0; width:0; height:0; }
.otb-switch input:checked + .otb-switch__track{ background:var(--brand); }
.otb-switch input:checked + .otb-switch__track .otb-switch__thumb{ transform:translateX(16px); }
.otb-switch input:focus-visible + .otb-switch__track{ box-shadow:var(--focus-ring); }
.otb-switch input:disabled + .otb-switch__track{ opacity:.5; cursor:not-allowed; }
.otb-switch--sm .otb-switch__track{ --_w:32px; --_h:18px; }
.otb-switch--sm .otb-switch__thumb{ width:14px; height:14px; }
.otb-switch--sm input:checked + .otb-switch__track .otb-switch__thumb{ transform:translateX(14px); }
.otb-switch__label{ font-size:var(--fs-body); color:var(--text-body); }
`;
function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
  }, []);
}
function Switch({
  checked,
  defaultChecked,
  onChange,
  label,
  size = "md",
  disabled,
  className = "",
  ...rest
}) {
  useCss();
  return /*#__PURE__*/React.createElement("label", {
    className: ["otb-switch", size === "sm" && "otb-switch--sm", className].filter(Boolean).join(" ")
  }, /*#__PURE__*/React.createElement("input", _extends({
    type: "checkbox",
    checked: checked,
    defaultChecked: defaultChecked,
    onChange: onChange,
    disabled: disabled
  }, rest)), /*#__PURE__*/React.createElement("span", {
    className: "otb-switch__track"
  }, /*#__PURE__*/React.createElement("span", {
    className: "otb-switch__thumb"
  })), label && /*#__PURE__*/React.createElement("span", {
    className: "otb-switch__label"
  }, label));
}
Object.assign(__ds_scope, { Switch });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/Switch.jsx", error: String((e && e.message) || e) }); }

// components/forms/Textarea.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const CSS_ID = "otb-textarea-css";
const CSS = `
.otb-textarea{
  width:100%; box-sizing:border-box; min-height:88px; padding:10px 12px;
  font-family:var(--font-sans); font-size:var(--fs-body); line-height:var(--lh-body); color:var(--text-strong);
  background:var(--surface); border:1px solid var(--border-strong); border-radius:var(--radius-md);
  resize:vertical; outline:none; transition:var(--transition-colors);
}
.otb-textarea::placeholder{ color:var(--text-subtle); }
.otb-textarea:hover{ border-color:var(--gray-300); }
.otb-textarea:focus{ border-color:var(--brand); box-shadow:var(--focus-ring); }
.otb-textarea:disabled{ background:var(--surface-sunken); color:var(--text-muted); }
`;
function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
  }, []);
}
function Textarea({
  className = "",
  ...rest
}) {
  useCss();
  return /*#__PURE__*/React.createElement("textarea", _extends({
    className: ["otb-textarea", className].filter(Boolean).join(" ")
  }, rest));
}
Object.assign(__ds_scope, { Textarea });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/Textarea.jsx", error: String((e && e.message) || e) }); }

// components/navigation/Tabs.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const CSS_ID = "otb-tabs-css";
const CSS = `
.otb-tabs{ display:inline-flex; align-items:center; gap:2px; }
.otb-tabs--line{ gap:18px; border-bottom:1px solid var(--border); width:100%; }
.otb-tabs--pill{ background:var(--surface-sunken); padding:3px; border-radius:var(--radius-md); border:1px solid var(--border); }

.otb-tab{ position:relative; display:inline-flex; align-items:center; gap:7px; border:none; background:transparent;
  font-family:var(--font-sans); font-size:var(--fs-body); font-weight:var(--fw-medium); color:var(--text-muted);
  cursor:pointer; transition:var(--transition-colors); white-space:nowrap; }
.otb-tab svg{ width:16px; height:16px; }
.otb-tab:hover{ color:var(--text-strong); }

.otb-tabs--line .otb-tab{ padding:10px 2px; margin-bottom:-1px; border-bottom:2px solid transparent; }
.otb-tabs--line .otb-tab[aria-selected="true"]{ color:var(--text-strong); border-bottom-color:var(--brand); }

.otb-tabs--pill .otb-tab{ padding:6px 12px; border-radius:var(--radius-sm); }
.otb-tabs--pill .otb-tab[aria-selected="true"]{ color:var(--text-strong); background:var(--surface);
  box-shadow:var(--shadow-xs); }

.otb-tab__count{ font-family:var(--font-mono); font-size:11px; padding:1px 6px; border-radius:var(--radius-pill);
  background:var(--gray-100); color:var(--text-muted); font-variant-numeric:tabular-nums; }
.otb-tab[aria-selected="true"] .otb-tab__count{ background:var(--brand-subtle); color:var(--brand-fg); }
`;
function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
  }, []);
}
function Tabs({
  items = [],
  value,
  defaultValue,
  onChange,
  variant = "line",
  className = "",
  ...rest
}) {
  useCss();
  const isControlled = value !== undefined;
  const [internal, setInternal] = React.useState(defaultValue ?? items[0]?.value);
  const active = isControlled ? value : internal;
  const select = v => {
    if (!isControlled) setInternal(v);
    onChange?.(v);
  };
  return /*#__PURE__*/React.createElement("div", _extends({
    role: "tablist",
    className: ["otb-tabs", `otb-tabs--${variant}`, className].filter(Boolean).join(" ")
  }, rest), items.map(it => /*#__PURE__*/React.createElement("button", {
    key: it.value,
    role: "tab",
    "aria-selected": active === it.value,
    className: "otb-tab",
    onClick: () => select(it.value)
  }, it.icon, it.label, it.count != null && /*#__PURE__*/React.createElement("span", {
    className: "otb-tab__count"
  }, it.count))));
}
Object.assign(__ds_scope, { Tabs });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/navigation/Tabs.jsx", error: String((e && e.message) || e) }); }

// components/otarie/AiPromptBar.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const CSS_ID = "otb-aipromptbar-css";
const CSS = `
.otb-aibar{ position:relative; display:flex; align-items:center; gap:10px;
  padding:8px 8px 8px 14px; background:var(--surface); border:1px solid var(--border-strong);
  border-radius:var(--radius-xl); box-shadow:var(--shadow-sm);
  transition:border-color var(--dur-base) var(--ease-out), box-shadow var(--dur-base) var(--ease-out); }
.otb-aibar:focus-within{ border-color:transparent; box-shadow:var(--ai-glow); }
.otb-aibar::before{ content:""; position:absolute; inset:-1px; border-radius:inherit; padding:1px;
  background:var(--ai-grad); -webkit-mask:linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite:xor; mask-composite:exclude; opacity:0; transition:opacity var(--dur-base) var(--ease-out); pointer-events:none; }
.otb-aibar:focus-within::before{ opacity:1; }
.otb-aibar__input{ flex:1; min-width:0; border:none; outline:none; background:transparent;
  font-family:var(--font-sans); font-size:var(--fs-body-lg); color:var(--text-strong); resize:none; line-height:1.5; padding:6px 0; }
.otb-aibar__input::placeholder{ color:var(--text-subtle); }
.otb-aibar__send{ flex:none; width:38px; height:38px; border:none; border-radius:var(--radius-lg);
  background:var(--ai-grad); color:#fff; display:grid; place-items:center; cursor:pointer;
  box-shadow:var(--shadow-xs); transition:filter var(--dur-fast) var(--ease-out), opacity var(--dur-fast) var(--ease-out); }
.otb-aibar__send:hover:not(:disabled){ filter:brightness(1.06); }
.otb-aibar__send:disabled{ opacity:.45; cursor:not-allowed; }
.otb-aibar__send svg{ width:18px; height:18px; }
`;
function useCss() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(CSS_ID)) return;
    const s = document.createElement("style");
    s.id = CSS_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
  }, []);
}
function AiPromptBar({
  value,
  onChange,
  onSubmit,
  placeholder = "Ask Otarie to draft a quote, add a client, summarize…",
  orb,
  // pass an <OtarieOrb/> node
  disabled = false,
  className = "",
  ...rest
}) {
  useCss();
  const submit = () => {
    if (!disabled && value?.trim()) onSubmit?.(value);
  };
  return /*#__PURE__*/React.createElement("div", _extends({
    className: ["otb-aibar", className].filter(Boolean).join(" ")
  }, rest), orb, /*#__PURE__*/React.createElement("textarea", {
    rows: 1,
    className: "otb-aibar__input",
    placeholder: placeholder,
    value: value,
    disabled: disabled,
    onChange: e => onChange?.(e.target.value),
    onKeyDown: e => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        submit();
      }
    }
  }), /*#__PURE__*/React.createElement("button", {
    className: "otb-aibar__send",
    "aria-label": "Send to Otarie",
    disabled: disabled || !value?.trim(),
    onClick: submit
  }, /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 18 18",
    fill: "none"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M3 9h11M9.5 4.5L14 9l-4.5 4.5",
    stroke: "currentColor",
    strokeWidth: "1.8",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }))));
}
Object.assign(__ds_scope, { AiPromptBar });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/otarie/AiPromptBar.jsx", error: String((e && e.message) || e) }); }

// components/otarie/OtarieMascot.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/**
 * OtarieMascot — the Otarie IA brand character.
 * Self-contained: injects its own keyframes, builds the SVG art. Full figure
 * or head/bust, six expressive states, optional hello wave (head variant).
 */

const KEYFRAME_ID = "otabill-otarie-mascot-keyframes";
const KEYFRAMES = `
.otarie-m{ display:inline-block; line-height:0; --breathe-dur:4.2s; }
.otarie-m svg{ display:block; width:100%; height:100%; overflow:visible; }
.otarie-m .ota-bob{ transform-box:fill-box; transform-origin:50% 100%; animation:otam-breathe var(--breathe-dur) cubic-bezier(.45,0,.55,1) infinite; }
@keyframes otam-breathe{ 0%,100%{ transform:translateY(0) scale(1);} 50%{ transform:translateY(-1.5px) scale(1.018);} }
.otarie-m .ota-eyes{ transform-box:fill-box; transform-origin:50% 42%; animation:otam-blink 6.5s steps(1,end) infinite; }
@keyframes otam-blink{ 0%,92%,100%{ transform:scaleY(1);} 94%,97%{ transform:scaleY(.12);} }
.otarie-m[data-state="thinking"] .ota-head-tilt{ transform-box:fill-box; transform-origin:50% 80%; animation:otam-tilt 4s ease-in-out infinite; }
@keyframes otam-tilt{ 0%,100%{ transform:rotate(0);} 50%{ transform:rotate(-4deg);} }
.otarie-m .ota-think-dot{ animation:otam-think 1.6s ease-in-out infinite; }
.otarie-m .ota-think-dot:nth-child(2){ animation-delay:.2s; }
.otarie-m .ota-think-dot:nth-child(3){ animation-delay:.4s; }
@keyframes otam-think{ 0%,100%{ opacity:.25; transform:translateY(1px);} 50%{ opacity:1; transform:translateY(-1px);} }
.otarie-m[data-state="working"] .ota-bob{ animation-duration:3s; }
.otarie-m .ota-type-l{ animation:otam-type .9s ease-in-out infinite; transform-box:fill-box; transform-origin:50% 0%; }
.otarie-m .ota-type-r{ animation:otam-type .9s ease-in-out infinite .45s; transform-box:fill-box; transform-origin:50% 0%; }
@keyframes otam-type{ 0%,100%{ transform:translateY(0);} 50%{ transform:translateY(1.6px);} }
.otarie-m .ota-screenglow{ animation:otam-screen 2.4s ease-in-out infinite; }
@keyframes otam-screen{ 0%,100%{ opacity:.55 } 50%{ opacity:.9 } }
.otarie-m .ota-build-core{ animation:otam-corepulse 1.5s cubic-bezier(.45,0,.55,1) infinite; transform-box:fill-box; transform-origin:50% 50%; }
@keyframes otam-corepulse{ 0%,100%{ transform:scale(.92); opacity:.85 } 50%{ transform:scale(1.06); opacity:1 } }
.otarie-m .ota-spark{ animation:otam-sparkle 1.8s ease-in-out infinite; transform-box:fill-box; transform-origin:50% 50%; }
.otarie-m .ota-spark:nth-of-type(2){ animation-delay:.5s }
.otarie-m .ota-spark:nth-of-type(3){ animation-delay:1s }
@keyframes otam-sparkle{ 0%,100%{ transform:scale(.4); opacity:0 } 50%{ transform:scale(1); opacity:1 } }
.otarie-m .ota-prog-fill{ transform-box:fill-box; transform-origin:0% 50%; animation:otam-prog 2.6s ease-in-out infinite; }
@keyframes otam-prog{ 0%{ transform:scaleX(.06);} 85%,100%{ transform:scaleX(1);} }
.otarie-m[data-state="success"] .ota-bob{ animation:otam-pop 2.4s cubic-bezier(.45,0,.55,1) infinite; }
@keyframes otam-pop{ 0%,100%{ transform:translateY(0) scale(1);} 14%{ transform:translateY(-7px) scale(1.03);} 30%{ transform:translateY(0) scale(1);} }
.otarie-m .ota-star{ animation:otam-twinkle 1.8s ease-in-out infinite; transform-box:fill-box; transform-origin:50% 50%; }
.otarie-m .ota-star:nth-of-type(2){ animation-delay:.4s }
.otarie-m .ota-star:nth-of-type(3){ animation-delay:.8s }
.otarie-m .ota-star:nth-of-type(4){ animation-delay:1.1s }
@keyframes otam-twinkle{ 0%,100%{ transform:scale(0) rotate(0); opacity:0 } 45%{ transform:scale(1) rotate(90deg); opacity:1 } }
.otarie-m[data-state="error"] .ota-head-tilt{ transform-box:fill-box; transform-origin:50% 85%; animation:otam-sway 3.4s ease-in-out infinite; }
@keyframes otam-sway{ 0%,100%{ transform:rotate(3deg) } 50%{ transform:rotate(-3deg) } }
.otarie-m .ota-q{ animation:otam-qfloat 2.6s ease-in-out infinite; transform-box:fill-box; transform-origin:50% 100%; }
@keyframes otam-qfloat{ 0%,100%{ transform:translateY(0); opacity:.85 } 50%{ transform:translateY(-3px); opacity:1 } }
.otarie-m .ota-wave-paw{ transform-box:fill-box; transform-origin:28% 96%; animation:otam-wavepaw 1.1s ease-in-out infinite; }
@keyframes otam-wavepaw{ 0%,100%{ transform:rotate(-7deg);} 50%{ transform:rotate(14deg);} }
@media (prefers-reduced-motion: reduce){ .otarie-m *, .otarie-m .ota-bob{ animation:none !important; } }
`;
function useKeyframes() {
  React.useEffect(() => {
    if (typeof document === "undefined" || document.getElementById(KEYFRAME_ID)) return;
    const el = document.createElement("style");
    el.id = KEYFRAME_ID;
    el.textContent = KEYFRAMES;
    document.head.appendChild(el);
  }, []);
}

/* ===================== FULL FIGURE ===================== */
function defsFull() {
  return `<defs>
    <linearGradient id="otmBody" x1="58" y1="28" x2="186" y2="250" gradientUnits="userSpaceOnUse"><stop stop-color="#4A78B6"/><stop offset="0.42" stop-color="#1E4275"/><stop offset="1" stop-color="#102649"/></linearGradient>
    <radialGradient id="otmHeadHi" cx="0.36" cy="0.26" r="0.5"><stop stop-color="#6E97CF" stop-opacity="0.85"/><stop offset="1" stop-color="#6E97CF" stop-opacity="0"/></radialGradient>
    <radialGradient id="otmBodyShade" cx="0.5" cy="0.92" r="0.6"><stop stop-color="#081B38" stop-opacity="0"/><stop offset="0.6" stop-color="#081B38" stop-opacity="0"/><stop offset="1" stop-color="#081B38" stop-opacity="0.45"/></radialGradient>
    <linearGradient id="otmBelly" x1="120" y1="118" x2="120" y2="248" gradientUnits="userSpaceOnUse"><stop stop-color="#FBFCFF"/><stop offset="1" stop-color="#D6E0F1"/></linearGradient>
    <linearGradient id="otmMuzzle" x1="120" y1="84" x2="120" y2="138" gradientUnits="userSpaceOnUse"><stop stop-color="#FBFCFF"/><stop offset="1" stop-color="#E3EAF7"/></linearGradient>
    <linearGradient id="otmFlip" x1="60" y1="150" x2="90" y2="232" gradientUnits="userSpaceOnUse"><stop stop-color="#1E3E6F"/><stop offset="1" stop-color="#0E2347"/></linearGradient>
    <linearGradient id="otmFlipR" x1="180" y1="150" x2="150" y2="232" gradientUnits="userSpaceOnUse"><stop stop-color="#1E3E6F"/><stop offset="1" stop-color="#0E2347"/></linearGradient>
    <radialGradient id="otmNose" cx="0.38" cy="0.3" r="0.7"><stop stop-color="#23344F"/><stop offset="1" stop-color="#0B1730"/></radialGradient>
    <linearGradient id="otmBuild" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#5288FF"/><stop offset="1" stop-color="#2E6BFF"/></linearGradient>
  </defs>`;
}
function flippersFull(lC, rC) {
  return `<g class="${lC}"><path d="M68 150 C50 160 43 192 53 218 C59 233 80 236 90 227 C84 211 83 189 89 172 C94 158 82 142 68 150 Z" fill="url(#otmFlip)"/><g stroke="#0C2142" stroke-width="1.6" stroke-linecap="round" opacity="0.5"><path d="M66 214 L62 224"/><path d="M74 216 L72 227"/><path d="M82 215 L82 226"/></g></g>
    <g class="${rC}"><path d="M172 150 C190 160 197 192 187 218 C181 233 160 236 150 227 C156 211 157 189 151 172 C146 158 158 142 172 150 Z" fill="url(#otmFlipR)"/><g stroke="#0C2142" stroke-width="1.6" stroke-linecap="round" opacity="0.5"><path d="M174 214 L178 224"/><path d="M166 216 L168 227"/><path d="M158 215 L158 226"/></g></g>`;
}
function eyesFull(state) {
  if (state === "success") return `<g><path d="M88 78 C94 70 106 70 112 78" stroke="#0B1730" stroke-width="4.5" stroke-linecap="round" fill="none"/><path d="M128 78 C134 70 146 70 152 78" stroke="#0B1730" stroke-width="4.5" stroke-linecap="round" fill="none"/></g>`;
  if (state === "error") return `<g><ellipse cx="99" cy="78" rx="10.5" ry="12.5" fill="#0B1730"/><circle cx="95" cy="72" r="3.6" fill="#fff"/><circle cx="102" cy="82" r="1.6" fill="#fff" opacity="0.55"/><path d="M130 80 C136 75 147 75 152 79" stroke="#0B1730" stroke-width="4.2" stroke-linecap="round" fill="none"/><path d="M129 64 C136 60 146 61 151 66" stroke="#34619E" stroke-width="2.6" stroke-linecap="round" fill="none" opacity="0.8"/></g>`;
  const dy = state === "thinking" ? -2.5 : 0;
  return `<g class="ota-eyes"><ellipse cx="99" cy="78" rx="10.5" ry="12.5" fill="#0B1730"/><ellipse cx="141" cy="78" rx="10.5" ry="12.5" fill="#0B1730"/><circle cx="95" cy="${72 + dy}" r="3.8" fill="#fff"/><circle cx="137" cy="${72 + dy}" r="3.8" fill="#fff"/><circle cx="102" cy="83" r="1.7" fill="#fff" opacity="0.55"/><circle cx="144" cy="83" r="1.7" fill="#fff" opacity="0.55"/></g>`;
}
function mouthFull(state) {
  if (state === "success") return `<path d="M104 122 C112 134 128 134 136 122 C132 130 108 130 104 122 Z" fill="#0B1730"/><path d="M114 129 C117 133 123 133 126 129 Z" fill="#FF7E92"/>`;
  if (state === "thinking" || state === "working" || state === "generating") return `<ellipse cx="120" cy="125" rx="4.5" ry="5.5" fill="#0B1730"/>`;
  if (state === "error") return `<path d="M108 126 C113 122 118 130 123 126 C128 122 132 129 132 129" stroke="#0B1730" stroke-width="3" stroke-linecap="round" fill="none"/>`;
  return `<path d="M120 120 L120 124" stroke="#0B1730" stroke-width="2.4" stroke-linecap="round"/><path d="M120 124 C120 132 111 135 104 131" stroke="#0B1730" stroke-width="2.8" stroke-linecap="round" fill="none"/><path d="M120 124 C120 132 129 135 136 131" stroke="#0B1730" stroke-width="2.8" stroke-linecap="round" fill="none"/>`;
}
function cheeksFull(state) {
  if (state === "idle" || state === "success") return `<ellipse cx="84" cy="108" rx="7" ry="4.5" fill="#FF8FA3" opacity="0.28"/><ellipse cx="156" cy="108" rx="7" ry="4.5" fill="#FF8FA3" opacity="0.28"/>`;
  return "";
}
function propsFull(state) {
  if (state === "thinking") return `<g><circle cx="183" cy="74" r="4.5" fill="#fff" stroke="#C7D2E4" stroke-width="1.5"/><circle cx="196" cy="58" r="8" fill="#fff" stroke="#C7D2E4" stroke-width="1.5"/><g transform="translate(196,58)" fill="#2E6BFF"><circle class="ota-think-dot" cx="-4" cy="0" r="1.8"/><circle class="ota-think-dot" cx="0" cy="0" r="1.8"/><circle class="ota-think-dot" cx="4" cy="0" r="1.8"/></g></g>`;
  if (state === "working") return `<g><rect x="78" y="206" width="84" height="50" rx="6" fill="#0E2347"/><rect x="84" y="212" width="72" height="38" rx="3" fill="#0B1730"/><rect class="ota-screenglow" x="84" y="212" width="72" height="38" rx="3" fill="url(#otmBuild)" opacity="0.6"/><g stroke="#9FC0FF" stroke-width="2.4" stroke-linecap="round" opacity="0.85"><path class="ota-screenglow" d="M92 222 L120 222"/><path class="ota-screenglow" d="M92 230 L138 230"/><path class="ota-screenglow" d="M92 238 L112 238"/></g><rect x="70" y="254" width="100" height="6" rx="3" fill="#16305A"/></g>`;
  if (state === "generating") return `<g><g class="ota-build-core" transform="translate(120,196)"><rect x="-19" y="-19" width="38" height="38" rx="9" fill="url(#otmBuild)"/><rect x="-19" y="-19" width="38" height="38" rx="9" fill="#fff" opacity="0.12"/><g stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M0 -8 L0 8"/><path d="M-8 0 L8 0"/></g></g><g fill="#5288FF"><path class="ota-spark" d="M150 176 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 Z"/><path class="ota-spark" d="M92 188 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5 Z"/><path class="ota-spark" d="M150 214 l1.2 3.2 3.2 1.2 -3.2 1.2 -1.2 3.2 -1.2 -3.2 -3.2 -1.2 3.2 -1.2 Z"/></g><rect x="74" y="246" width="92" height="9" rx="4.5" fill="#16305A" opacity="0.35"/><rect class="ota-prog-fill" x="74" y="246" width="92" height="9" rx="4.5" fill="url(#otmBuild)"/></g>`;
  if (state === "success") return `<g fill="#5288FF"><path class="ota-star" d="M70 64 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 Z"/><path class="ota-star" d="M172 70 l2.5 6.5 6.5 2.5 -6.5 2.5 -2.5 6.5 -2.5 -6.5 -6.5 -2.5 6.5 -2.5 Z"/><path class="ota-star" d="M188 120 l2 5.5 5.5 2 -5.5 2 -2 5.5 -2 -5.5 -5.5 -2 5.5 -2 Z" fill="#39A9FF"/><path class="ota-star" d="M52 116 l1.8 5 5 1.8 -5 1.8 -1.8 5 -1.8 -5 -5 -1.8 5 -1.8 Z" fill="#39A9FF"/></g>`;
  if (state === "error") return `<g class="ota-q" transform="translate(182,66)"><circle r="13" fill="#fff" stroke="#C7D2E4" stroke-width="1.5"/><path d="M-4 -4 C-4 -9 8 -9 5 -2 C3 1 0 1 0 4" stroke="#2E6BFF" stroke-width="3" stroke-linecap="round" fill="none"/><circle cx="0" cy="9" r="1.8" fill="#2E6BFF"/></g>`;
  return "";
}
function buildFull(state) {
  const typing = state === "working";
  return `<svg viewBox="0 0 240 280" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Otarie IA — ${state}">
    ${defsFull()}
    <g class="ota-bob">
      <ellipse cx="120" cy="262" rx="66" ry="11" fill="#0E1F3D" opacity="0.13"/>
      <path d="M96 244 C84 256 78 264 92 266 C104 268 112 260 112 250 Z" fill="#13294F"/>
      <path d="M144 244 C156 256 162 264 148 266 C136 268 128 260 128 250 Z" fill="#13294F"/>
      <path d="M120 20 C152 20 176 44 178 76 C179 92 175 104 173 116 C186 132 196 158 195 190 C193 222 172 251 120 251 C68 251 47 222 45 190 C44 158 54 132 67 116 C65 104 61 92 62 76 C64 44 88 20 120 20 Z" fill="url(#otmBody)"/>
      <path d="M120 20 C152 20 176 44 178 76 C179 92 175 104 173 116 C186 132 196 158 195 190 C193 222 172 251 120 251 C68 251 47 222 45 190 C44 158 54 132 67 116 C65 104 61 92 62 76 C64 44 88 20 120 20 Z" fill="url(#otmHeadHi)"/>
      <path d="M120 20 C152 20 176 44 178 76 C179 92 175 104 173 116 C186 132 196 158 195 190 C193 222 172 251 120 251 C68 251 47 222 45 190 C44 158 54 132 67 116 C65 104 61 92 62 76 C64 44 88 20 120 20 Z" fill="url(#otmBodyShade)"/>
      <path d="M120 120 C151 120 164 154 162 188 C160 220 144 244 120 244 C96 244 80 220 78 188 C76 154 89 120 120 120 Z" fill="url(#otmBelly)"/>
      ${flippersFull(typing ? "ota-type-l" : "", typing ? "ota-type-r" : "")}
      <path d="M62 68 C50 60 45 73 51 83 C57 91 68 88 69 78 Z" fill="#16305A"/>
      <path d="M178 68 C190 60 195 73 189 83 C183 91 172 88 171 78 Z" fill="#16305A"/>
      <g class="ota-head-tilt">
        <path d="M120 86 C143 86 154 100 153 114 C152 128 138 136 120 136 C102 136 88 128 87 114 C86 100 97 86 120 86 Z" fill="url(#otmMuzzle)"/>
        <g fill="#9FB0CC"><circle cx="101" cy="118" r="1.4"/><circle cx="97" cy="124" r="1.4"/><circle cx="139" cy="118" r="1.4"/><circle cx="143" cy="124" r="1.4"/></g>
        <g stroke="#B9C6DD" stroke-width="1.5" stroke-linecap="round" opacity="0.9"><path d="M99 116 L70 109"/><path d="M98 122 L71 124"/><path d="M141 116 L170 109"/><path d="M142 122 L169 124"/></g>
        ${cheeksFull(state)}
        ${eyesFull(state)}
        <path d="M120 100 C130 100 135 107 130 113 C126 118 114 118 110 113 C105 107 110 100 120 100 Z" fill="url(#otmNose)"/>
        <ellipse cx="116" cy="105" rx="2.6" ry="1.8" fill="#3A4D6B" opacity="0.8"/>
        ${mouthFull(state)}
      </g>
      <path d="M60 92 C63 60 84 40 110 37" stroke="#2E6BFF" stroke-width="3.6" stroke-linecap="round" fill="none" opacity="0.55"/>
      <path d="M150 226 C168 222 180 208 184 190" stroke="#2E6BFF" stroke-width="3" stroke-linecap="round" fill="none" opacity="0.22"/>
    </g>
    ${propsFull(state)}
  </svg>`;
}

/* ===================== HEAD / BUST ===================== */
function defsHead() {
  return `<defs>
    <linearGradient id="otmBodyH" x1="40" y1="22" x2="160" y2="170" gradientUnits="userSpaceOnUse"><stop stop-color="#4A78B6"/><stop offset="0.42" stop-color="#1E4275"/><stop offset="1" stop-color="#102649"/></linearGradient>
    <radialGradient id="otmHeadHiH" cx="0.36" cy="0.24" r="0.52"><stop stop-color="#6E97CF" stop-opacity="0.9"/><stop offset="1" stop-color="#6E97CF" stop-opacity="0"/></radialGradient>
    <linearGradient id="otmBellyH" x1="100" y1="150" x2="100" y2="208" gradientUnits="userSpaceOnUse"><stop stop-color="#FBFCFF"/><stop offset="1" stop-color="#DBE5F4"/></linearGradient>
    <linearGradient id="otmMuzzleH" x1="100" y1="86" x2="100" y2="150" gradientUnits="userSpaceOnUse"><stop stop-color="#FBFCFF"/><stop offset="1" stop-color="#E3EAF7"/></linearGradient>
    <linearGradient id="otmPawH" x1="150" y1="150" x2="190" y2="96" gradientUnits="userSpaceOnUse"><stop stop-color="#23508C"/><stop offset="1" stop-color="#123160"/></linearGradient>
    <radialGradient id="otmNoseH" cx="0.38" cy="0.3" r="0.7"><stop stop-color="#23344F"/><stop offset="1" stop-color="#0B1730"/></radialGradient>
    <linearGradient id="otmBuildH" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#5288FF"/><stop offset="1" stop-color="#2E6BFF"/></linearGradient>
  </defs>`;
}
function eyesHead(state) {
  if (state === "success") return `<g><path d="M64 90 C71 81 85 81 92 90" stroke="#0B1730" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M108 90 C115 81 129 81 136 90" stroke="#0B1730" stroke-width="5" stroke-linecap="round" fill="none"/></g>`;
  if (state === "error") return `<g><ellipse cx="79" cy="88" rx="12" ry="14.5" fill="#0B1730"/><circle cx="74" cy="81" r="4.2" fill="#fff"/><circle cx="83" cy="93" r="1.9" fill="#fff" opacity="0.55"/><path d="M110 91 C117 85 130 85 136 90" stroke="#0B1730" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M108 71 C116 66 128 67 134 73" stroke="#34619E" stroke-width="3" stroke-linecap="round" fill="none" opacity="0.85"/></g>`;
  const dy = state === "thinking" ? -3 : 0;
  return `<g class="ota-eyes"><ellipse cx="79" cy="88" rx="12" ry="14.5" fill="#0B1730"/><ellipse cx="121" cy="88" rx="12" ry="14.5" fill="#0B1730"/><circle cx="74" cy="${81 + dy}" r="4.4" fill="#fff"/><circle cx="116" cy="${81 + dy}" r="4.4" fill="#fff"/><circle cx="83" cy="94" r="2" fill="#fff" opacity="0.55"/><circle cx="125" cy="94" r="2" fill="#fff" opacity="0.55"/></g>`;
}
function mouthHead(state) {
  if (state === "success") return `<path d="M84 132 C92 146 108 146 116 132 C112 141 88 141 84 132 Z" fill="#0B1730"/><path d="M95 139 C98 143 102 143 105 139 Z" fill="#FF7E92"/>`;
  if (state === "thinking" || state === "working" || state === "generating") return `<ellipse cx="100" cy="135" rx="5" ry="6.2" fill="#0B1730"/>`;
  if (state === "error") return `<path d="M86 136 C91 132 96 140 101 136 C106 132 110 139 110 139" stroke="#0B1730" stroke-width="3.4" stroke-linecap="round" fill="none"/>`;
  return `<path d="M100 130 L100 134" stroke="#0B1730" stroke-width="2.6" stroke-linecap="round"/><path d="M100 134 C100 143 90 146 82 142" stroke="#0B1730" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M100 134 C100 143 110 146 118 142" stroke="#0B1730" stroke-width="3" stroke-linecap="round" fill="none"/>`;
}
function cheeksHead(state) {
  if (state === "idle" || state === "success") return `<ellipse cx="62" cy="118" rx="8" ry="5" fill="#FF8FA3" opacity="0.26"/><ellipse cx="138" cy="118" rx="8" ry="5" fill="#FF8FA3" opacity="0.26"/>`;
  return "";
}
function propsHead(state) {
  if (state === "thinking") return `<g><circle cx="166" cy="58" r="5" fill="#fff" stroke="#C7D2E4" stroke-width="1.6"/><circle cx="182" cy="40" r="9" fill="#fff" stroke="#C7D2E4" stroke-width="1.6"/><g transform="translate(182,40)" fill="#2E6BFF"><circle class="ota-think-dot" cx="-4.5" cy="0" r="2"/><circle class="ota-think-dot" cx="0" cy="0" r="2"/><circle class="ota-think-dot" cx="4.5" cy="0" r="2"/></g></g>`;
  if (state === "working") return `<g><rect x="66" y="170" width="68" height="34" rx="5" fill="#0E2347"/><rect x="71" y="175" width="58" height="24" rx="3" fill="#0B1730"/><rect class="ota-screenglow" x="71" y="175" width="58" height="24" rx="3" fill="url(#otmBuildH)" opacity="0.6"/><g stroke="#9FC0FF" stroke-width="2.4" stroke-linecap="round" opacity="0.9"><path class="ota-screenglow" d="M78 183 L104 183"/><path class="ota-screenglow" d="M78 191 L118 191"/></g></g>`;
  if (state === "generating") return `<g><g class="ota-build-core" transform="translate(100,176)"><rect x="-16" y="-16" width="32" height="32" rx="8" fill="url(#otmBuildH)"/><rect x="-16" y="-16" width="32" height="32" rx="8" fill="#fff" opacity="0.12"/><g stroke="#fff" stroke-width="2.6" stroke-linecap="round"><path d="M0 -7 L0 7"/><path d="M-7 0 L7 0"/></g></g><g fill="#5288FF"><path class="ota-spark" d="M138 162 l1.8 4.6 4.6 1.8 -4.6 1.8 -1.8 4.6 -1.8 -4.6 -4.6 -1.8 4.6 -1.8 Z"/><path class="ota-spark" d="M60 168 l1.4 3.6 3.6 1.4 -3.6 1.4 -1.4 3.6 -1.4 -3.6 -3.6 -1.4 3.6 -1.4 Z"/></g><rect x="62" y="196" width="76" height="8" rx="4" fill="#16305A" opacity="0.35"/><rect class="ota-prog-fill" x="62" y="196" width="76" height="8" rx="4" fill="url(#otmBuildH)"/></g>`;
  if (state === "success") return `<g fill="#5288FF"><path class="ota-star" d="M44 56 l2.6 7 7 2.6 -7 2.6 -2.6 7 -2.6 -7 -7 -2.6 7 -2.6 Z"/><path class="ota-star" d="M156 52 l2.2 6 6 2.2 -6 2.2 -2.2 6 -2.2 -6 -6 -2.2 6 -2.2 Z"/><path class="ota-star" d="M170 104 l1.8 5 5 1.8 -5 1.8 -1.8 5 -1.8 -5 -5 -1.8 5 -1.8 Z" fill="#39A9FF"/><path class="ota-star" d="M30 100 l1.6 4.4 4.4 1.6 -4.4 1.6 -1.6 4.4 -1.6 -4.4 -4.4 -1.6 4.4 -1.6 Z" fill="#39A9FF"/></g>`;
  if (state === "error") return `<g class="ota-q" transform="translate(170,48)"><circle r="13" fill="#fff" stroke="#C7D2E4" stroke-width="1.6"/><path d="M-4 -4 C-4 -9 8 -9 5 -2 C3 1 0 1 0 4" stroke="#2E6BFF" stroke-width="3.2" stroke-linecap="round" fill="none"/><circle cx="0" cy="9" r="2" fill="#2E6BFF"/></g>`;
  return "";
}
function wavingPaw() {
  return `<g class="ota-wave-paw"><path d="M146 150 C148 128 155 110 167 100 C176 92 188 97 187 110 C186 127 175 142 162 151 C156 155 146 160 146 150 Z" fill="url(#otmPawH)"/><g stroke="#0C2142" stroke-width="1.8" stroke-linecap="round" opacity="0.45"><path d="M176 108 L182 104"/><path d="M179 117 L185 114"/><path d="M178 126 L184 124"/></g></g>`;
}
function buildHead(state, wave) {
  return `<svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Otarie IA — ${state}">
    ${defsHead()}
    <g class="ota-bob">
      <ellipse cx="100" cy="193" rx="58" ry="8" fill="#0E1F3D" opacity="0.12"/>
      <path d="M36 200 C34 166 56 150 100 150 C144 150 166 166 164 200 Z" fill="url(#otmBodyH)"/>
      <path d="M100 158 C122 158 132 178 130 200 L70 200 C68 178 78 158 100 158 Z" fill="url(#otmBellyH)"/>
      ${wave ? wavingPaw() : ""}
      <circle cx="50" cy="56" r="15" fill="#16305A"/>
      <circle cx="150" cy="56" r="15" fill="#16305A"/>
      <path d="M100 18 C140 18 168 46 168 86 C168 116 150 140 120 150 C120 150 112 154 100 154 C88 154 80 150 80 150 C50 140 32 116 32 86 C32 46 60 18 100 18 Z" fill="url(#otmBodyH)"/>
      <path d="M100 18 C140 18 168 46 168 86 C168 116 150 140 120 150 C120 150 112 154 100 154 C88 154 80 150 80 150 C50 140 32 116 32 86 C32 46 60 18 100 18 Z" fill="url(#otmHeadHiH)"/>
      <g class="ota-head-tilt">
        <path d="M100 88 C126 88 140 104 139 120 C138 138 120 148 100 148 C80 148 62 138 61 120 C60 104 74 88 100 88 Z" fill="url(#otmMuzzleH)"/>
        <g fill="#9FB0CC"><circle cx="82" cy="128" r="1.6"/><circle cx="77" cy="135" r="1.6"/><circle cx="118" cy="128" r="1.6"/><circle cx="123" cy="135" r="1.6"/></g>
        <g stroke="#B9C6DD" stroke-width="1.7" stroke-linecap="round" opacity="0.9"><path d="M80 126 L46 118"/><path d="M79 133 L47 136"/><path d="M120 126 L154 118"/><path d="M121 133 L153 136"/></g>
        ${cheeksHead(state)}
        ${eyesHead(state)}
        <path d="M100 104 C112 104 118 113 112 120 C107 126 93 126 88 120 C82 113 88 104 100 104 Z" fill="url(#otmNoseH)"/>
        <ellipse cx="95" cy="110" rx="2.8" ry="1.9" fill="#3A4D6B" opacity="0.8"/>
        ${mouthHead(state)}
      </g>
      <path d="M34 92 C37 58 60 36 90 33" stroke="#2E6BFF" stroke-width="4" stroke-linecap="round" fill="none" opacity="0.5"/>
    </g>
    ${propsHead(state)}
  </svg>`;
}
function OtarieMascot({
  size = 160,
  state = "idle",
  variant = "full",
  wave = false,
  style,
  ...rest
}) {
  useKeyframes();
  const isHead = variant === "head" || variant === "bust";
  const html = isHead ? buildHead(state, wave) : buildFull(state);
  return /*#__PURE__*/React.createElement("div", _extends({
    className: "otarie-m",
    "data-state": state,
    role: "img",
    "aria-label": `Otarie IA — ${state}`,
    style: {
      width: size,
      ...style
    },
    dangerouslySetInnerHTML: {
      __html: html
    }
  }, rest));
}
Object.assign(__ds_scope, { OtarieMascot });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/otarie/OtarieMascot.jsx", error: String((e && e.message) || e) }); }

// components/otarie/OtarieOrb.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
/**
 * OtarieOrb — the visual presence of Otarie IA, OtaBill's AI copilot.
 * An abstract, premium "intelligence orb" — never a face, never cartoonish.
 * It breathes while idle, spins a thin ring while thinking, and radiates a
 * pulsing glow + orbiting spark while generating.
 */

const KEYFRAME_ID = "otabill-otarie-keyframes";
const KEYFRAMES = `
@keyframes otarie-breathe { 0%,100% { transform: scale(1); } 50% { transform: scale(1.045); } }
@keyframes otarie-drift   { 0%,100% { transform: translate(0,0); } 50% { transform: translate(8%, 6%); } }
@keyframes otarie-spin    { to { transform: rotate(360deg); } }
@keyframes otarie-glow    { 0%,100% { opacity: .55; transform: scale(1); } 50% { opacity: 1; transform: scale(1.18); } }
@keyframes otarie-orbit   { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce){
  [data-otarie] *{ animation: none !important; }
}
`;
function useKeyframes() {
  React.useEffect(() => {
    if (typeof document === "undefined") return;
    if (document.getElementById(KEYFRAME_ID)) return;
    const el = document.createElement("style");
    el.id = KEYFRAME_ID;
    el.textContent = KEYFRAMES;
    document.head.appendChild(el);
  }, []);
}
function OtarieOrb({
  size = 48,
  state = "idle",
  // 'idle' | 'thinking' | 'generating' | 'happy'
  glow = true,
  style,
  ...rest
}) {
  useKeyframes();
  const thinking = state === "thinking";
  const generating = state === "generating";
  const animated = thinking || generating || state === "idle";
  const breatheDur = generating ? "1.6s" : thinking ? "2.2s" : "3.4s";
  return /*#__PURE__*/React.createElement("div", _extends({
    "data-otarie": state,
    role: "img",
    "aria-label": "Otarie IA",
    style: {
      position: "relative",
      width: size,
      height: size,
      display: "inline-grid",
      placeItems: "center",
      flex: "none",
      ...style
    }
  }, rest), glow && /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      position: "absolute",
      inset: `-${Math.round(size * 0.28)}px`,
      borderRadius: "50%",
      background: "radial-gradient(circle, rgba(255,122,92,.55) 0%, rgba(255,84,112,.18) 45%, transparent 70%)",
      filter: "blur(2px)",
      animation: generating ? "otarie-glow 1.6s var(--ease-breathe, ease-in-out) infinite" : "none",
      opacity: generating ? 1 : 0.7
    }
  }), (thinking || generating) && /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      position: "absolute",
      inset: `-${Math.round(size * 0.12)}px`,
      borderRadius: "50%",
      background: "conic-gradient(from 0deg, transparent 0deg, transparent 250deg, #FF9E6B 300deg, #FF5470 350deg, transparent 360deg)",
      WebkitMask: `radial-gradient(farthest-side, transparent calc(100% - ${Math.max(2, size * 0.06)}px), #000 calc(100% - ${Math.max(2, size * 0.06)}px))`,
      mask: `radial-gradient(farthest-side, transparent calc(100% - ${Math.max(2, size * 0.06)}px), #000 calc(100% - ${Math.max(2, size * 0.06)}px))`,
      animation: `otarie-spin ${generating ? "0.9s" : "1.5s"} linear infinite`
    }
  }), /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      position: "relative",
      width: "100%",
      height: "100%",
      borderRadius: "50%",
      background: "radial-gradient(circle at 34% 30%, #FFD2B8 0%, #FF9E6B 32%, #FF6B5E 62%, #FF4F73 100%)",
      boxShadow: "inset 0 -" + Math.round(size * 0.12) + "px " + Math.round(size * 0.22) + "px rgba(180,30,70,.45), inset 0 " + Math.round(size * 0.06) + "px " + Math.round(size * 0.12) + "px rgba(255,255,255,.35)",
      animation: animated ? `otarie-breathe ${breatheDur} var(--ease-breathe, ease-in-out) infinite` : "none"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      position: "absolute",
      left: "20%",
      top: "16%",
      width: "34%",
      height: "26%",
      borderRadius: "50%",
      background: "radial-gradient(circle, rgba(255,255,255,.9) 0%, transparent 70%)",
      animation: animated ? `otarie-drift ${breatheDur} var(--ease-breathe, ease-in-out) infinite` : "none"
    }
  })), generating && /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      position: "absolute",
      inset: 0,
      animation: "otarie-orbit 2.4s linear infinite"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      position: "absolute",
      top: "-6%",
      left: "50%",
      width: Math.max(3, size * 0.1),
      height: Math.max(3, size * 0.1),
      marginLeft: -(Math.max(3, size * 0.1) / 2),
      borderRadius: "50%",
      background: "#FFE7D6",
      boxShadow: "0 0 8px 1px rgba(255,180,140,.9)"
    }
  })));
}
Object.assign(__ds_scope, { OtarieOrb });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/otarie/OtarieOrb.jsx", error: String((e && e.message) || e) }); }

// ui_kits/assistant/AssistantWorkspace.jsx
try { (() => {
/* OtaBill UI kit — Otarie IA assistant workspace.
   Conversation + inline action cards (quote drafts, client creation), live
   generation states with the mascot, and a drafts/history rail. */

const asstCss = `
.asst{ display:grid; grid-template-columns:1fr 300px; gap:16px; height:100%; min-height:560px; }
.asst__main{ display:flex; flex-direction:column; min-height:0;
  background:var(--surface); border:1px solid var(--border); border-radius:var(--radius-lg); box-shadow:var(--shadow-sm); overflow:hidden; }
.asst__thread{ flex:1; overflow-y:auto; padding:24px 26px; display:flex; flex-direction:column; gap:20px; }
.asst__composer{ border-top:1px solid var(--divider); padding:14px 16px; background:var(--surface); }
.asst__chips{ display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px; }
.chip{ font-size:var(--fs-body-sm); color:var(--text-body); background:var(--surface-sunken);
  border:1px solid var(--border); border-radius:var(--radius-pill); padding:6px 12px; cursor:pointer; transition:var(--transition-colors); }
.chip:hover{ background:var(--surface-hover); border-color:var(--gray-300); color:var(--text-strong); }

.msg{ display:flex; gap:12px; max-width:80%; }
.msg--user{ align-self:flex-end; flex-direction:row-reverse; }
.msg__avatar{ flex:none; margin-top:2px; }
.msg__bubble{ padding:11px 14px; border-radius:14px; font-size:var(--fs-body-lg); line-height:1.5; }
.msg--user .msg__bubble{ background:var(--brand); color:var(--on-brand); border-bottom-right-radius:4px; }
.msg--ai .msg__bubble{ background:var(--surface-sunken); color:var(--text-body); border-bottom-left-radius:4px; }
.msg--ai .msg__bubble.plain{ background:transparent; padding:2px 0; }

.draft{ width:100%; max-width:480px; margin-top:4px; border:1px solid var(--border); border-radius:var(--radius-lg);
  background:var(--surface); box-shadow:var(--shadow-sm); overflow:hidden; }
.draft__head{ display:flex; align-items:center; gap:10px; padding:13px 16px; background:var(--ai-grad-soft); border-bottom:1px solid var(--border); }
.draft__head .t{ font-size:var(--fs-body); font-weight:var(--fw-semibold); color:var(--text-strong); }
.draft__head .s{ font-size:var(--fs-caption); color:var(--ai-fg); }
.draft__body{ padding:14px 16px; }
.draft__li{ display:flex; justify-content:space-between; gap:12px; padding:7px 0; border-bottom:1px solid var(--divider); font-size:var(--fs-body-sm); }
.draft__li:last-child{ border-bottom:none; }
.draft__li .d{ color:var(--text-body); }
.draft__li .a{ font-family:var(--font-mono); font-variant-numeric:tabular-nums; color:var(--text-strong); }
.draft__total{ display:flex; justify-content:space-between; padding-top:11px; margin-top:5px; border-top:1.5px solid var(--border-strong); }
.draft__total .l{ font-weight:var(--fw-semibold); color:var(--text-strong); }
.draft__total .v{ font-family:var(--font-mono); font-weight:var(--fw-semibold); font-size:16px; color:var(--text-strong); }
.draft__foot{ display:flex; gap:8px; padding:12px 16px; border-top:1px solid var(--divider); background:var(--surface-sunken); }
.gen{ display:flex; align-items:center; gap:12px; }
.gen .txt{ font-size:var(--fs-body-lg); color:var(--text-muted); }

.asst__rail{ display:flex; flex-direction:column; gap:12px; min-height:0; }
.rail__card{ background:var(--surface); border:1px solid var(--border); border-radius:var(--radius-lg); box-shadow:var(--shadow-sm); padding:14px; }
.rail__title{ font-size:var(--fs-body-sm); font-weight:var(--fw-semibold); color:var(--text-strong); margin-bottom:10px; display:flex; align-items:center; justify-content:space-between; }
.rail__item{ display:flex; align-items:center; gap:10px; padding:8px 0; border-bottom:1px solid var(--divider); }
.rail__item:last-child{ border-bottom:none; }
.rail__ic{ width:30px; height:30px; border-radius:var(--radius-md); display:grid; place-items:center; background:var(--brand-subtle); color:var(--brand-fg); flex:none; }
.rail__ic svg{ width:15px; height:15px; }
.rail__nm{ font-size:var(--fs-body-sm); font-weight:var(--fw-medium); color:var(--text-strong); }
.rail__mt{ font-size:11px; color:var(--text-muted); font-family:var(--font-mono); }
`;
function QuoteDraft() {
  const {
    Button,
    Badge
  } = window.OtaBillDesignSystem_6d1178;
  const {
    OtarieOrb
  } = window.OtaBillDesignSystem_6d1178;
  return /*#__PURE__*/React.createElement("div", {
    className: "draft"
  }, /*#__PURE__*/React.createElement("div", {
    className: "draft__head"
  }, /*#__PURE__*/React.createElement(OtarieOrb, {
    size: 24,
    glow: false
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "t"
  }, "Quote draft \xB7 Q-2025-015"), /*#__PURE__*/React.createElement("div", {
    className: "s"
  }, "For Camille Roux \xB7 3-page marketing website")), /*#__PURE__*/React.createElement(Badge, {
    variant: "ai"
  }, "Draft")), /*#__PURE__*/React.createElement("div", {
    className: "draft__body"
  }, [["Design — 3 responsive pages", "€1,200.00"], ["Development & integration", "€980.00"], ["Copywriting pass", "€220.00"]].map((r, i) => /*#__PURE__*/React.createElement("div", {
    className: "draft__li",
    key: i
  }, /*#__PURE__*/React.createElement("span", {
    className: "d"
  }, r[0]), /*#__PURE__*/React.createElement("span", {
    className: "a"
  }, r[1]))), /*#__PURE__*/React.createElement("div", {
    className: "draft__total"
  }, /*#__PURE__*/React.createElement("span", {
    className: "l"
  }, "Total \xB7 excl. VAT"), /*#__PURE__*/React.createElement("span", {
    className: "v"
  }, "\u20AC2,400.00"))), /*#__PURE__*/React.createElement("div", {
    className: "draft__foot"
  }, /*#__PURE__*/React.createElement(Button, {
    variant: "ai",
    size: "sm",
    iconLeft: /*#__PURE__*/React.createElement("i", {
      "data-lucide": "check"
    })
  }, "Use draft"), /*#__PURE__*/React.createElement(Button, {
    variant: "secondary",
    size: "sm",
    iconLeft: /*#__PURE__*/React.createElement("i", {
      "data-lucide": "pencil"
    })
  }, "Edit"), /*#__PURE__*/React.createElement(Button, {
    variant: "ghost",
    size: "sm"
  }, "Regenerate")));
}
function Msg({
  role,
  children,
  plain
}) {
  const {
    Avatar,
    OtarieOrb
  } = window.OtaBillDesignSystem_6d1178;
  return /*#__PURE__*/React.createElement("div", {
    className: "msg msg--" + role
  }, /*#__PURE__*/React.createElement("div", {
    className: "msg__avatar"
  }, role === "ai" ? /*#__PURE__*/React.createElement(OtarieOrb, {
    size: 28,
    glow: false
  }) : /*#__PURE__*/React.createElement(Avatar, {
    name: "Camille Roux",
    size: "sm"
  })), /*#__PURE__*/React.createElement("div", {
    className: "msg__bubble" + (plain ? " plain" : "")
  }, children));
}
function AssistantWorkspace() {
  const {
    AiPromptBar,
    OtarieOrb,
    Badge
  } = window.OtaBillDesignSystem_6d1178;
  React.useEffect(() => {
    if (!document.getElementById("asst-css")) {
      const s = document.createElement("style");
      s.id = "asst-css";
      s.textContent = asstCss;
      document.head.appendChild(s);
    }
    window.refreshIcons && window.refreshIcons();
  });
  const I = window.Icon;
  const [value, setValue] = React.useState("");
  const [phase, setPhase] = React.useState("idle"); // idle | thinking | generating
  const [thread, setThread] = React.useState([{
    role: "ai",
    node: /*#__PURE__*/React.createElement("span", null, "Hi Camille \u2014 I'm Otarie. Tell me what to draft and I'll prepare it for your review. You're always in control.")
  }]);
  const threadRef = React.useRef(null);
  const scroll = () => {
    const el = threadRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  };
  React.useEffect(scroll, [thread, phase]);
  const ask = text => {
    const q = (text ?? value).trim();
    if (!q || phase !== "idle") return;
    setThread(t => [...t, {
      role: "user",
      node: q
    }]);
    setValue("");
    setPhase("thinking");
    setTimeout(() => setPhase("generating"), 900);
    setTimeout(() => {
      setThread(t => [...t, {
        role: "ai",
        node: /*#__PURE__*/React.createElement("span", null, "Here's a quote draft based on your last website project. Review and tweak anything before sending.")
      }, {
        role: "ai",
        draft: true
      }]);
      setPhase("idle");
    }, 2300);
  };
  return /*#__PURE__*/React.createElement("div", {
    className: "asst"
  }, /*#__PURE__*/React.createElement("div", {
    className: "asst__main"
  }, /*#__PURE__*/React.createElement("div", {
    className: "asst__thread",
    ref: threadRef
  }, thread.map((m, i) => m.draft ? /*#__PURE__*/React.createElement("div", {
    key: i,
    style: {
      maxWidth: "80%"
    }
  }, /*#__PURE__*/React.createElement(QuoteDraft, null)) : /*#__PURE__*/React.createElement(Msg, {
    key: i,
    role: m.role
  }, m.node)), phase !== "idle" && /*#__PURE__*/React.createElement(Msg, {
    role: "ai",
    plain: true
  }, /*#__PURE__*/React.createElement("div", {
    className: "gen"
  }, /*#__PURE__*/React.createElement(OtarieOrb, {
    size: 30,
    state: phase
  }), /*#__PURE__*/React.createElement("span", {
    className: "txt"
  }, phase === "thinking" ? "Otarie is thinking…" : "Drafting your quote…")))), /*#__PURE__*/React.createElement("div", {
    className: "asst__composer"
  }, /*#__PURE__*/React.createElement("div", {
    className: "asst__chips"
  }, ["Draft a quote for a website", "Add a new client", "Summarize unpaid invoices", "Turn quote Q-014 into an invoice"].map((c, i) => /*#__PURE__*/React.createElement("button", {
    className: "chip",
    key: i,
    onClick: () => ask(c)
  }, c))), /*#__PURE__*/React.createElement(AiPromptBar, {
    value: value,
    onChange: setValue,
    onSubmit: () => ask(),
    disabled: phase !== "idle",
    orb: /*#__PURE__*/React.createElement(OtarieOrb, {
      size: 28,
      state: phase === "idle" ? "idle" : phase
    })
  }))), /*#__PURE__*/React.createElement("div", {
    className: "asst__rail"
  }, /*#__PURE__*/React.createElement("div", {
    className: "rail__card"
  }, /*#__PURE__*/React.createElement("div", {
    className: "rail__title"
  }, "Generated drafts ", /*#__PURE__*/React.createElement(Badge, {
    variant: "ai",
    size: "sm"
  }, "Otarie")), [{
    ic: "file-text",
    nm: "Quote Q-2025-014",
    mt: "Accepted · 1h ago"
  }, {
    ic: "file-text",
    nm: "Quote Q-2025-013",
    mt: "Sent · yesterday"
  }, {
    ic: "user-plus",
    nm: "Client · Nord Agency",
    mt: "Created · 2d ago"
  }, {
    ic: "receipt",
    nm: "Invoice INV-0142",
    mt: "Draft · 3d ago"
  }].map((r, i) => /*#__PURE__*/React.createElement("div", {
    className: "rail__item",
    key: i
  }, /*#__PURE__*/React.createElement("span", {
    className: "rail__ic"
  }, I(r.ic)), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "rail__nm"
  }, r.nm), /*#__PURE__*/React.createElement("div", {
    className: "rail__mt"
  }, r.mt)), I("chevron-right")))), /*#__PURE__*/React.createElement("div", {
    className: "rail__card",
    style: {
      background: "var(--ai-grad-soft)",
      borderColor: "rgba(255,122,92,.22)"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 10,
      alignItems: "flex-start"
    }
  }, /*#__PURE__*/React.createElement(OtarieOrb, {
    size: 26,
    state: "idle"
  }), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "rail__nm"
  }, "Otarie tip"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: "var(--text-muted)",
      marginTop: 3,
      lineHeight: 1.5
    }
  }, "I can auto-fill client details from a SIRET number or a website. Just paste it."))))));
}
Object.assign(window, {
  AssistantWorkspace
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/assistant/AssistantWorkspace.jsx", error: String((e && e.message) || e) }); }

// ui_kits/dashboard/Dashboard.jsx
try { (() => {
/* OtaBill UI kit — Dashboard screen. Business activity overview. */

const dashChartCss = `
.dash-grid{ display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:16px; }
.dash-2col{ display:grid; grid-template-columns:minmax(0,1.7fr) minmax(0,1fr); gap:16px; margin-top:16px; }
.dash-row{ display:flex; align-items:center; gap:12px; padding:11px 0; border-bottom:1px solid var(--divider); }
.dash-row:last-child{ border-bottom:none; }
.dash-row .nm{ font-size:var(--fs-body); font-weight:var(--fw-medium); color:var(--text-strong); }
.dash-row .mt{ font-size:var(--fs-caption); color:var(--text-muted); }
.dash-amt{ font-family:var(--font-mono); font-variant-numeric:tabular-nums; font-weight:var(--fw-semibold); color:var(--text-strong); }
.legend{ display:flex; gap:16px; }
.legend .it{ display:flex; align-items:center; gap:6px; font-size:var(--fs-caption); color:var(--text-muted); }
.legend .dot{ width:9px; height:9px; border-radius:3px; }
.ai-row{ display:flex; gap:11px; padding:12px; border-radius:var(--radius-md); border:1px solid var(--border); background:var(--surface); align-items:flex-start; }
.ai-row + .ai-row{ margin-top:10px; }
.ai-row .ttl{ font-size:var(--fs-body-sm); font-weight:var(--fw-semibold); color:var(--text-strong); }
.ai-row .sub{ font-size:var(--fs-caption); color:var(--text-muted); margin-top:2px; line-height:1.5; }
`;
function RevenueChart() {
  const data = [21, 26, 24, 32, 29, 38, 35, 44, 40, 48, 46, 54];
  const months = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
  const W = 560,
    H = 180,
    pad = 8;
  const max = 60;
  const x = i => pad + i * (W - pad * 2) / (data.length - 1);
  const y = v => H - 20 - v / max * (H - 40);
  const line = data.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const area = `${line} L${x(data.length - 1).toFixed(1)},${H - 20} L${x(0).toFixed(1)},${H - 20} Z`;
  const teal = "var(--teal-500)",
    grid = "var(--chart-grid)",
    axis = "var(--chart-axis)",
    surf = "var(--surface)",
    mono = "var(--font-mono)";
  return /*#__PURE__*/React.createElement("svg", {
    viewBox: `0 0 ${W} ${H}`,
    width: "100%",
    style: {
      display: "block"
    }
  }, /*#__PURE__*/React.createElement("defs", null, /*#__PURE__*/React.createElement("linearGradient", {
    id: "rev-fill",
    x1: "0",
    y1: "0",
    x2: "0",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    style: {
      stopColor: teal,
      stopOpacity: 0.22
    }
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    style: {
      stopColor: teal,
      stopOpacity: 0
    }
  }))), [0, 15, 30, 45, 60].map((g, i) => /*#__PURE__*/React.createElement("g", {
    key: i
  }, /*#__PURE__*/React.createElement("line", {
    x1: pad,
    x2: W - pad,
    y1: y(g),
    y2: y(g),
    style: {
      stroke: grid,
      strokeWidth: 1
    }
  }), /*#__PURE__*/React.createElement("text", {
    x: 0,
    y: y(g) - 3,
    fontSize: "9",
    style: {
      fill: axis,
      fontFamily: mono
    }
  }, g, "k"))), /*#__PURE__*/React.createElement("path", {
    d: area,
    fill: "url(#rev-fill)"
  }), /*#__PURE__*/React.createElement("path", {
    d: line,
    fill: "none",
    style: {
      stroke: teal,
      strokeWidth: 2.5
    },
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: x(data.length - 1),
    cy: y(data[data.length - 1]),
    r: "4.5",
    style: {
      fill: surf,
      stroke: teal,
      strokeWidth: 2.5
    }
  }), months.map((m, i) => /*#__PURE__*/React.createElement("text", {
    key: i,
    x: x(i),
    y: H - 5,
    fontSize: "9",
    textAnchor: "middle",
    style: {
      fill: axis,
      fontFamily: mono
    }
  }, m)));
}
function StatusBar({
  segments
}) {
  const total = segments.reduce((a, s) => a + s.value, 0);
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      height: 10,
      borderRadius: 999,
      overflow: "hidden",
      boxShadow: "var(--hairline)"
    }
  }, segments.map((s, i) => /*#__PURE__*/React.createElement("div", {
    key: i,
    style: {
      width: `${s.value / total * 100}%`,
      background: s.color
    }
  }))), /*#__PURE__*/React.createElement("div", {
    className: "legend",
    style: {
      marginTop: 12,
      flexWrap: "wrap"
    }
  }, segments.map((s, i) => /*#__PURE__*/React.createElement("span", {
    key: i,
    className: "it"
  }, /*#__PURE__*/React.createElement("span", {
    className: "dot",
    style: {
      background: s.color
    }
  }), s.label, " \xB7 ", /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: "var(--font-mono)",
      color: "var(--text-body)"
    }
  }, s.value)))));
}
function Dashboard() {
  const {
    Card,
    StatCard,
    Badge,
    Avatar,
    Button,
    Tabs,
    OtarieOrb
  } = window.OtaBillDesignSystem_6d1178;
  React.useEffect(() => {
    if (!document.getElementById("dash-css")) {
      const s = document.createElement("style");
      s.id = "dash-css";
      s.textContent = dashChartCss;
      document.head.appendChild(s);
    }
    window.refreshIcons && window.refreshIcons();
  });
  const I = window.Icon;
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "dash-grid"
  }, /*#__PURE__*/React.createElement(StatCard, {
    label: "Revenue (30d)",
    value: "\u20AC48,250",
    delta: "+12.4%",
    sub: "vs last month",
    icon: I("trending-up")
  }), /*#__PURE__*/React.createElement(StatCard, {
    label: "Outstanding",
    value: "\u20AC12,640",
    delta: "+3%",
    trend: "flat",
    sub: "9 invoices",
    icon: I("hourglass")
  }), /*#__PURE__*/React.createElement(StatCard, {
    label: "Overdue",
    value: "\u20AC3,120",
    delta: "-8%",
    trend: "down",
    sub: "2 invoices",
    icon: I("alert-circle")
  }), /*#__PURE__*/React.createElement(StatCard, {
    label: "Accepted quotes",
    value: "\u20AC21,900",
    delta: "+18%",
    sub: "this quarter",
    icon: I("file-check")
  })), /*#__PURE__*/React.createElement("div", {
    className: "dash-2col"
  }, /*#__PURE__*/React.createElement(Card, {
    padding: "none",
    title: "Revenue",
    actions: /*#__PURE__*/React.createElement(Tabs, {
      variant: "pill",
      defaultValue: "12m",
      items: [{
        value: "30d",
        label: "30d"
      }, {
        value: "12m",
        label: "12m"
      }, {
        value: "all",
        label: "All"
      }]
    })
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: "16px 20px 12px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "baseline",
      gap: 10,
      marginBottom: 6
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: "var(--font-mono)",
      fontSize: 30,
      fontWeight: 600,
      letterSpacing: "-0.02em",
      color: "var(--text-strong)"
    }
  }, "\u20AC462,180"), /*#__PURE__*/React.createElement(Badge, {
    variant: "success",
    dot: true
  }, "+14.2% YTD")), /*#__PURE__*/React.createElement(RevenueChart, null))), /*#__PURE__*/React.createElement(Card, {
    title: "Quote & invoice status"
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      flexDirection: "column",
      gap: 20
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: "var(--text-muted)",
      marginBottom: 10,
      fontWeight: 500
    }
  }, "Invoices \xB7 23 total"), /*#__PURE__*/React.createElement(StatusBar, {
    segments: [{
      label: "Paid",
      value: 12,
      color: "var(--success)"
    }, {
      label: "Pending",
      value: 9,
      color: "var(--warning)"
    }, {
      label: "Overdue",
      value: 2,
      color: "var(--danger)"
    }]
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: "var(--text-muted)",
      marginBottom: 10,
      fontWeight: 500
    }
  }, "Quotes \xB7 8 open"), /*#__PURE__*/React.createElement(StatusBar, {
    segments: [{
      label: "Accepted",
      value: 4,
      color: "var(--teal-500)"
    }, {
      label: "Sent",
      value: 3,
      color: "var(--chart-3)"
    }, {
      label: "Draft",
      value: 1,
      color: "var(--gray-300)"
    }]
  }))))), /*#__PURE__*/React.createElement("div", {
    className: "dash-2col"
  }, /*#__PURE__*/React.createElement(Card, {
    title: "Recent activity",
    padding: "none",
    actions: /*#__PURE__*/React.createElement(Button, {
      variant: "ghost",
      size: "sm",
      iconRight: I("arrow-right")
    }, "View all")
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: "6px 20px 14px"
    }
  }, [{
    n: "Camille Roux",
    m: "accepted quote Q-2025-014",
    a: "€2,400",
    t: "12m ago",
    b: ["success", "Accepted"]
  }, {
    n: "Studio Belleville",
    m: "invoice INV-0142 sent",
    a: "€5,200",
    t: "1h ago",
    b: ["info", "Sent"]
  }, {
    n: "Nord Agency",
    m: "paid invoice INV-0138",
    a: "€3,800",
    t: "3h ago",
    b: ["success", "Paid"]
  }, {
    n: "Lemaire & Co",
    m: "invoice INV-0131 overdue",
    a: "€1,120",
    t: "1d ago",
    b: ["danger", "Overdue"]
  }].map((r, i) => /*#__PURE__*/React.createElement("div", {
    className: "dash-row",
    key: i
  }, /*#__PURE__*/React.createElement(Avatar, {
    name: r.n,
    size: "sm"
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "nm"
  }, r.n), /*#__PURE__*/React.createElement("div", {
    className: "mt"
  }, r.m, " \xB7 ", r.t)), /*#__PURE__*/React.createElement("span", {
    className: "dash-amt"
  }, r.a), /*#__PURE__*/React.createElement(Badge, {
    variant: r.b[0],
    dot: true
  }, r.b[1]))))), /*#__PURE__*/React.createElement(Card, {
    padding: "none",
    title: /*#__PURE__*/React.createElement("span", {
      style: {
        display: "flex",
        alignItems: "center",
        gap: 8
      }
    }, /*#__PURE__*/React.createElement(OtarieOrb, {
      size: 20,
      glow: false
    }), " Otarie suggests")
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: "14px 16px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "ai-row"
  }, /*#__PURE__*/React.createElement(OtarieOrb, {
    size: 28,
    state: "idle"
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "ttl"
  }, "2 invoices are overdue"), /*#__PURE__*/React.createElement("div", {
    className: "sub"
  }, "Want me to draft a friendly reminder for Lemaire & Co and one more?"), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 10,
      display: "flex",
      gap: 8
    }
  }, /*#__PURE__*/React.createElement(Button, {
    variant: "ai",
    size: "sm"
  }, "Draft reminders"), /*#__PURE__*/React.createElement(Button, {
    variant: "ghost",
    size: "sm"
  }, "Dismiss")))), /*#__PURE__*/React.createElement("div", {
    className: "ai-row"
  }, /*#__PURE__*/React.createElement(OtarieOrb, {
    size: 28,
    state: "idle"
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "ttl"
  }, "Quote Q-2025-014 was accepted"), /*#__PURE__*/React.createElement("div", {
    className: "sub"
  }, "I can turn it into an invoice and pre-fill the line items."), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 10,
      display: "flex",
      gap: 8
    }
  }, /*#__PURE__*/React.createElement(Button, {
    variant: "ai",
    size: "sm"
  }, "Create invoice"), /*#__PURE__*/React.createElement(Button, {
    variant: "ghost",
    size: "sm"
  }, "Later"))))))));
}
Object.assign(window, {
  Dashboard
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/dashboard/Dashboard.jsx", error: String((e && e.message) || e) }); }

// ui_kits/invoicing/InvoiceEditor.jsx
try { (() => {
/* OtaBill UI kit — Invoice / quote editor with a live PDF preview and visual
   document settings (toggles update the preview in real time). */

const invCss = `
.inv{ display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:20px; align-items:start; }
.inv__head{ display:flex; align-items:center; gap:14px; margin-bottom:18px; }
.inv__head .h{ font-size:var(--fs-h1); font-weight:var(--fw-semibold); color:var(--text-strong); letter-spacing:-0.02em; }
.inv__head .spacer{ flex:1; }
.editor{ display:flex; flex-direction:column; gap:16px; }
.fieldgrid{ display:grid; grid-template-columns:1fr 1fr; gap:14px; }
.li-head, .li-row{ display:grid; grid-template-columns:1fr 64px 92px 92px 28px; gap:10px; align-items:center; }
.li-head{ padding:0 2px 8px; font-size:11px; text-transform:uppercase; letter-spacing:.06em; color:var(--text-subtle); font-weight:600; }
.li-row{ padding:8px 0; border-top:1px solid var(--divider); }
.li-row .num{ font-family:var(--font-mono); font-variant-numeric:tabular-nums; text-align:right; font-size:var(--fs-body-sm); color:var(--text-body); }
.li-amt{ font-family:var(--font-mono); font-variant-numeric:tabular-nums; text-align:right; font-weight:var(--fw-semibold); color:var(--text-strong); font-size:var(--fs-body-sm); }
.li-del{ display:grid; place-items:center; color:var(--text-subtle); cursor:pointer; }
.li-del svg{ width:15px; height:15px; }
.totals{ display:flex; flex-direction:column; gap:7px; margin-left:auto; width:240px; margin-top:14px; }
.totals .r{ display:flex; justify-content:space-between; font-size:var(--fs-body-sm); color:var(--text-muted); }
.totals .r .v{ font-family:var(--font-mono); font-variant-numeric:tabular-nums; color:var(--text-body); }
.totals .grand{ display:flex; justify-content:space-between; padding-top:9px; border-top:1.5px solid var(--border-strong); }
.totals .grand .l{ font-weight:var(--fw-semibold); color:var(--text-strong); }
.totals .grand .v{ font-family:var(--font-mono); font-weight:var(--fw-semibold); font-size:18px; color:var(--text-strong); }

.set-row{ display:flex; align-items:center; justify-content:space-between; gap:12px; padding:11px 0; border-bottom:1px solid var(--divider); }
.set-row:last-child{ border-bottom:none; }
.set-row .l{ font-size:var(--fs-body); color:var(--text-body); }
.set-row .d{ font-size:var(--fs-caption); color:var(--text-muted); margin-top:1px; }
.swatches{ display:flex; gap:7px; }
.sw{ width:24px; height:24px; border-radius:var(--radius-pill); cursor:pointer; border:2px solid transparent; box-shadow:var(--hairline); }
.sw[data-on="true"]{ border-color:var(--text-strong); }

/* PDF preview */
.preview-wrap{ position:sticky; top:0; }
.paper{ background:#fff; color:#1A1F26; border:1px solid var(--border); border-radius:var(--radius-md);
  box-shadow:var(--shadow-lg); padding:30px 30px 26px; font-size:12px; aspect-ratio:1/1.414; overflow:hidden; }
.paper__top{ display:flex; justify-content:space-between; align-items:flex-start; }
.paper__brand{ display:flex; align-items:center; gap:9px; }
.paper__brand .mk{ width:30px; height:30px; border-radius:9px; display:grid; place-items:center; color:#fff; font-weight:700; font-family:var(--font-sans); }
.paper__brand .nm{ font-weight:600; font-size:15px; color:#0E1116; }
.paper__doc{ text-align:right; }
.paper__doc .lbl{ font-size:9px; letter-spacing:.14em; text-transform:uppercase; color:#8A93A0; font-weight:600; }
.paper__doc .id{ font-family:var(--font-mono); font-size:13px; color:#0E1116; font-weight:600; }
.paper__meta{ display:flex; justify-content:space-between; margin-top:24px; gap:20px; }
.paper__meta .k{ font-size:9px; letter-spacing:.1em; text-transform:uppercase; color:#9AA3AE; font-weight:600; margin-bottom:4px; }
.paper__meta .v{ font-size:11px; color:#272D35; line-height:1.5; }
.paper table{ width:100%; border-collapse:collapse; margin-top:22px; }
.paper th{ text-align:left; font-size:9px; letter-spacing:.08em; text-transform:uppercase; color:#9AA3AE; padding:0 0 8px; border-bottom:1px solid #E5E9ED; }
.paper th.r, .paper td.r{ text-align:right; }
.paper td{ padding:8px 0; border-bottom:1px solid #F1F3F6; font-size:11px; color:#3A424C; }
.paper td.amt{ font-family:var(--font-mono); font-variant-numeric:tabular-nums; color:#181C22; font-weight:500; }
.paper__totals{ width:46%; margin-left:auto; margin-top:14px; }
.paper__totals .r{ display:flex; justify-content:space-between; font-size:11px; color:#6B7480; padding:3px 0; }
.paper__totals .r .v{ font-family:var(--font-mono); color:#272D35; }
.paper__totals .grand{ display:flex; justify-content:space-between; padding-top:8px; margin-top:4px; border-top:2px solid; }
.paper__totals .grand .l{ font-weight:700; color:#0E1116; font-size:12px; }
.paper__totals .grand .v{ font-family:var(--font-mono); font-weight:700; font-size:15px; }
.paper__notes{ margin-top:20px; padding:12px 14px; background:#F6F8FA; border-radius:8px; font-size:10px; color:#4E5762; line-height:1.6; }
.paper__stamp{ position:absolute; top:120px; right:36px; transform:rotate(-12deg); border:3px solid var(--success); color:var(--success);
  font-weight:800; font-size:22px; letter-spacing:.08em; padding:4px 14px; border-radius:8px; opacity:.85; }
.zoombar{ display:flex; align-items:center; gap:8px; margin-bottom:10px; }
`;
const ACCENTS = {
  teal: "#0E9C8A",
  coral: "#FF6B5E",
  ink: "#181C22",
  blue: "#2563EB"
};
function InvoiceEditor() {
  const {
    Card,
    Button,
    Input,
    Select,
    Switch,
    Badge,
    Avatar,
    Tabs
  } = window.OtaBillDesignSystem_6d1178;
  React.useEffect(() => {
    if (!document.getElementById("inv-css")) {
      const s = document.createElement("style");
      s.id = "inv-css";
      s.textContent = invCss;
      document.head.appendChild(s);
    }
    window.refreshIcons && window.refreshIcons();
  });
  const I = window.Icon;
  const [items, setItems] = React.useState([{
    d: "Brand & UI design — 3 pages",
    q: 1,
    p: 1200
  }, {
    d: "Development & integration",
    q: 1,
    p: 980
  }, {
    d: "Copywriting pass",
    q: 1,
    p: 220
  }]);
  const [set, setSet] = React.useState({
    logo: true,
    notes: true,
    vat: true,
    paid: false,
    accent: "teal"
  });
  const upd = (k, v) => setSet(s => ({
    ...s,
    [k]: v
  }));
  const sub = items.reduce((a, it) => a + it.q * it.p, 0);
  const vat = set.vat ? sub * 0.2 : 0;
  const total = sub + vat;
  const money = n => "€" + n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  const accent = ACCENTS[set.accent];
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "inv__head"
  }, /*#__PURE__*/React.createElement("span", {
    className: "h"
  }, "Invoice INV-0143"), /*#__PURE__*/React.createElement(Badge, {
    variant: "warning",
    dot: true
  }, "Draft"), /*#__PURE__*/React.createElement("span", {
    className: "spacer"
  }), /*#__PURE__*/React.createElement(Button, {
    variant: "ghost",
    iconLeft: I("save")
  }, "Save"), /*#__PURE__*/React.createElement(Button, {
    variant: "secondary",
    iconLeft: I("download")
  }, "Download PDF"), /*#__PURE__*/React.createElement(Button, {
    variant: "primary",
    iconLeft: I("send")
  }, "Send invoice")), /*#__PURE__*/React.createElement("div", {
    className: "inv"
  }, /*#__PURE__*/React.createElement("div", {
    className: "editor"
  }, /*#__PURE__*/React.createElement(Card, {
    title: "Client & details"
  }, /*#__PURE__*/React.createElement("div", {
    className: "fieldgrid"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: {
      fontSize: 13,
      fontWeight: 500,
      color: "var(--text-body)",
      display: "block",
      marginBottom: 6
    }
  }, "Bill to"), /*#__PURE__*/React.createElement(Select, {
    defaultValue: "camille"
  }, /*#__PURE__*/React.createElement("option", {
    value: "camille"
  }, "Camille Roux Studio"), /*#__PURE__*/React.createElement("option", {
    value: "nord"
  }, "Nord Agency"), /*#__PURE__*/React.createElement("option", {
    value: "belleville"
  }, "Studio Belleville"))), /*#__PURE__*/React.createElement(Input, {
    label: "Invoice date",
    defaultValue: "12 Mar 2025"
  }), /*#__PURE__*/React.createElement(Input, {
    label: "Due date",
    defaultValue: "26 Mar 2025"
  }), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: {
      fontSize: 13,
      fontWeight: 500,
      color: "var(--text-body)",
      display: "block",
      marginBottom: 6
    }
  }, "Currency"), /*#__PURE__*/React.createElement(Select, {
    defaultValue: "eur"
  }, /*#__PURE__*/React.createElement("option", {
    value: "eur"
  }, "EUR \u20AC"), /*#__PURE__*/React.createElement("option", {
    value: "usd"
  }, "USD $"))))), /*#__PURE__*/React.createElement(Card, {
    title: "Line items",
    padding: "none",
    actions: /*#__PURE__*/React.createElement(Button, {
      variant: "ai",
      size: "sm",
      iconLeft: /*#__PURE__*/React.createElement(window.OtarieOrbInline, null)
    }, "Suggest items")
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: "12px 20px 18px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "li-head"
  }, /*#__PURE__*/React.createElement("span", null, "Description"), /*#__PURE__*/React.createElement("span", {
    style: {
      textAlign: "right"
    }
  }, "Qty"), /*#__PURE__*/React.createElement("span", {
    style: {
      textAlign: "right"
    }
  }, "Price"), /*#__PURE__*/React.createElement("span", {
    style: {
      textAlign: "right"
    }
  }, "Amount"), /*#__PURE__*/React.createElement("span", null)), items.map((it, i) => /*#__PURE__*/React.createElement("div", {
    className: "li-row",
    key: i
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: "var(--text-strong)",
      fontWeight: 500
    }
  }, it.d), /*#__PURE__*/React.createElement("span", {
    className: "num"
  }, it.q), /*#__PURE__*/React.createElement("span", {
    className: "num"
  }, money(it.p)), /*#__PURE__*/React.createElement("span", {
    className: "li-amt"
  }, money(it.q * it.p)), /*#__PURE__*/React.createElement("span", {
    className: "li-del",
    onClick: () => setItems(items.filter((_, j) => j !== i))
  }, I("trash-2")))), /*#__PURE__*/React.createElement("button", {
    onClick: () => setItems([...items, {
      d: "New item",
      q: 1,
      p: 0
    }]),
    style: {
      marginTop: 12,
      display: "flex",
      alignItems: "center",
      gap: 7,
      background: "none",
      border: "1px dashed var(--border-strong)",
      borderRadius: "var(--radius-md)",
      padding: "8px 12px",
      color: "var(--text-muted)",
      cursor: "pointer",
      fontSize: 13,
      fontWeight: 500,
      width: "100%",
      justifyContent: "center"
    }
  }, I("plus"), " Add line item"), /*#__PURE__*/React.createElement("div", {
    className: "totals"
  }, /*#__PURE__*/React.createElement("div", {
    className: "r"
  }, /*#__PURE__*/React.createElement("span", null, "Subtotal"), /*#__PURE__*/React.createElement("span", {
    className: "v"
  }, money(sub))), set.vat && /*#__PURE__*/React.createElement("div", {
    className: "r"
  }, /*#__PURE__*/React.createElement("span", null, "VAT \xB7 20%"), /*#__PURE__*/React.createElement("span", {
    className: "v"
  }, money(vat))), /*#__PURE__*/React.createElement("div", {
    className: "grand"
  }, /*#__PURE__*/React.createElement("span", {
    className: "l"
  }, "Total due"), /*#__PURE__*/React.createElement("span", {
    className: "v"
  }, money(total)))))), /*#__PURE__*/React.createElement(Card, {
    title: /*#__PURE__*/React.createElement("span", {
      style: {
        display: "flex",
        alignItems: "center",
        gap: 8
      }
    }, I("sliders-horizontal"), " Document settings")
  }, /*#__PURE__*/React.createElement("div", {
    className: "set-row"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "l"
  }, "Show logo & header")), /*#__PURE__*/React.createElement(Switch, {
    checked: set.logo,
    onChange: e => upd("logo", e.target.checked)
  })), /*#__PURE__*/React.createElement("div", {
    className: "set-row"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "l"
  }, "Payment notes"), /*#__PURE__*/React.createElement("div", {
    className: "d"
  }, "Bank details & terms at the bottom")), /*#__PURE__*/React.createElement(Switch, {
    checked: set.notes,
    onChange: e => upd("notes", e.target.checked)
  })), /*#__PURE__*/React.createElement("div", {
    className: "set-row"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "l"
  }, "VAT breakdown")), /*#__PURE__*/React.createElement(Switch, {
    checked: set.vat,
    onChange: e => upd("vat", e.target.checked)
  })), /*#__PURE__*/React.createElement("div", {
    className: "set-row"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "l"
  }, "Mark as paid"), /*#__PURE__*/React.createElement("div", {
    className: "d"
  }, "Stamp the document")), /*#__PURE__*/React.createElement(Switch, {
    checked: set.paid,
    onChange: e => upd("paid", e.target.checked)
  })), /*#__PURE__*/React.createElement("div", {
    className: "set-row"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "l"
  }, "Accent color")), /*#__PURE__*/React.createElement("div", {
    className: "swatches"
  }, Object.entries(ACCENTS).map(([k, v]) => /*#__PURE__*/React.createElement("span", {
    key: k,
    className: "sw",
    style: {
      background: v
    },
    "data-on": set.accent === k,
    onClick: () => upd("accent", k)
  })))))), /*#__PURE__*/React.createElement("div", {
    className: "preview-wrap"
  }, /*#__PURE__*/React.createElement("div", {
    className: "zoombar"
  }, /*#__PURE__*/React.createElement(Tabs, {
    variant: "pill",
    defaultValue: "pdf",
    items: [{
      value: "pdf",
      label: "PDF preview"
    }, {
      value: "email",
      label: "Email"
    }]
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1
    }
  }), /*#__PURE__*/React.createElement(Badge, {
    variant: "neutral"
  }, "A4 \xB7 live")), /*#__PURE__*/React.createElement("div", {
    className: "paper"
  }, set.paid && /*#__PURE__*/React.createElement("div", {
    className: "paper__stamp"
  }, "PAID"), /*#__PURE__*/React.createElement("div", {
    className: "paper__top"
  }, set.logo ? /*#__PURE__*/React.createElement("div", {
    className: "paper__brand"
  }, /*#__PURE__*/React.createElement("span", {
    className: "mk",
    style: {
      background: accent
    }
  }, "O"), /*#__PURE__*/React.createElement("span", {
    className: "nm"
  }, "OtaBill")) : /*#__PURE__*/React.createElement("span", null), /*#__PURE__*/React.createElement("div", {
    className: "paper__doc"
  }, /*#__PURE__*/React.createElement("div", {
    className: "lbl"
  }, "Invoice"), /*#__PURE__*/React.createElement("div", {
    className: "id"
  }, "INV-0143"))), /*#__PURE__*/React.createElement("div", {
    className: "paper__meta"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "k"
  }, "Billed to"), /*#__PURE__*/React.createElement("div", {
    className: "v"
  }, /*#__PURE__*/React.createElement("b", null, "Camille Roux Studio"), /*#__PURE__*/React.createElement("br", null), "14 rue de Belleville", /*#__PURE__*/React.createElement("br", null), "75020 Paris, France")), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: "right"
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "k"
  }, "Issued / Due"), /*#__PURE__*/React.createElement("div", {
    className: "v"
  }, "12 Mar 2025", /*#__PURE__*/React.createElement("br", null), "26 Mar 2025"))), /*#__PURE__*/React.createElement("table", null, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "Description"), /*#__PURE__*/React.createElement("th", {
    className: "r"
  }, "Qty"), /*#__PURE__*/React.createElement("th", {
    className: "r"
  }, "Price"), /*#__PURE__*/React.createElement("th", {
    className: "r"
  }, "Amount"))), /*#__PURE__*/React.createElement("tbody", null, items.map((it, i) => /*#__PURE__*/React.createElement("tr", {
    key: i
  }, /*#__PURE__*/React.createElement("td", null, it.d), /*#__PURE__*/React.createElement("td", {
    className: "r"
  }, it.q), /*#__PURE__*/React.createElement("td", {
    className: "r amt"
  }, money(it.p)), /*#__PURE__*/React.createElement("td", {
    className: "r amt"
  }, money(it.q * it.p)))))), /*#__PURE__*/React.createElement("div", {
    className: "paper__totals"
  }, /*#__PURE__*/React.createElement("div", {
    className: "r"
  }, /*#__PURE__*/React.createElement("span", null, "Subtotal"), /*#__PURE__*/React.createElement("span", {
    className: "v"
  }, money(sub))), set.vat && /*#__PURE__*/React.createElement("div", {
    className: "r"
  }, /*#__PURE__*/React.createElement("span", null, "VAT \xB7 20%"), /*#__PURE__*/React.createElement("span", {
    className: "v"
  }, money(vat))), /*#__PURE__*/React.createElement("div", {
    className: "grand",
    style: {
      borderColor: accent
    }
  }, /*#__PURE__*/React.createElement("span", {
    className: "l"
  }, "Total due"), /*#__PURE__*/React.createElement("span", {
    className: "v",
    style: {
      color: accent
    }
  }, money(total)))), set.notes && /*#__PURE__*/React.createElement("div", {
    className: "paper__notes"
  }, /*#__PURE__*/React.createElement("b", null, "Payment"), " \xB7 IBAN FR76 3000 4000 0312 3456 7890 143 \xB7 Due within 14 days. Late payments incur 10% annual interest. Thank you for your business.")))));
}
Object.assign(window, {
  InvoiceEditor
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/invoicing/InvoiceEditor.jsx", error: String((e && e.message) || e) }); }

// ui_kits/shared/AppShell.jsx
try { (() => {
/* OtaBill UI kits — shared application shell (sidebar + top bar).
   Loaded as a Babel script; exports to window for the kit screens to use. */

const SHELL_CSS_ID = "otb-shell-css";
const SHELL_CSS = `
.otb-shell{ display:grid; grid-template-columns:var(--sidebar-w) 1fr; height:100vh; width:100vw;
  overflow:hidden; background:var(--bg-app); color:var(--text-body); font-family:var(--font-sans); }
.otb-side{ display:flex; flex-direction:column; background:var(--surface); border-right:1px solid var(--border); min-height:0; }
.otb-side__brand{ display:flex; align-items:center; gap:8px; height:var(--topbar-h); padding:0 18px; border-bottom:1px solid var(--divider); }
.otb-side__brand img{ height:26px; }
.otb-side__nav{ flex:1; overflow-y:auto; padding:14px 12px; display:flex; flex-direction:column; gap:2px; }
.otb-side__sec{ font:var(--fw-semibold) var(--fs-overline)/1 var(--font-sans); letter-spacing:var(--ls-overline);
  text-transform:uppercase; color:var(--text-subtle); padding:14px 10px 6px; }
.otb-nav{ display:flex; align-items:center; gap:10px; height:36px; padding:0 10px; border-radius:var(--radius-md);
  color:var(--text-muted); cursor:pointer; border:none; background:transparent; width:100%; text-align:left;
  font-size:var(--fs-body); font-weight:var(--fw-medium); transition:var(--transition-colors); }
.otb-nav svg{ width:18px; height:18px; flex:none; }
.otb-nav > span:not(.otb-nav__count){ white-space:nowrap; overflow:hidden; text-overflow:ellipsis; flex:1; }
.otb-nav:hover{ background:var(--surface-hover); color:var(--text-strong); }
.otb-nav[aria-current="true"]{ background:var(--brand-subtle); color:var(--brand-fg); }
.otb-nav__count{ margin-left:auto; font-family:var(--font-mono); font-size:11px; color:var(--text-subtle);
  background:var(--gray-100); padding:1px 7px; border-radius:var(--radius-pill); }
.otb-nav[aria-current="true"] .otb-nav__count{ background:var(--brand-subtle-2); color:var(--brand-fg); }
.otb-nav--ai{ position:relative; }
.otb-nav--ai[aria-current="true"]{ background:var(--ai-grad-soft); color:var(--ai-fg); }

.otb-side__user{ display:flex; align-items:center; gap:10px; padding:12px; margin:8px; border-radius:var(--radius-lg);
  border:1px solid var(--border); background:var(--surface); }
.otb-side__user .nm{ font-size:var(--fs-body-sm); font-weight:var(--fw-semibold); color:var(--text-strong); }
.otb-side__user .sb{ font-size:var(--fs-caption); color:var(--text-muted); }

.otb-main{ display:flex; flex-direction:column; min-width:0; min-height:0; }
.otb-top{ height:var(--topbar-h); flex:none; display:flex; align-items:center; gap:16px; padding:0 28px;
  background:color-mix(in srgb, var(--surface) 80%, transparent); backdrop-filter:blur(8px);
  border-bottom:1px solid var(--border); }
.otb-top__title{ font-size:var(--fs-h2); font-weight:var(--fw-semibold); color:var(--text-strong); letter-spacing:-0.015em; }
.otb-top__spacer{ flex:1; }
.otb-search{ display:flex; align-items:center; gap:8px; height:34px; padding:0 12px; min-width:220px;
  background:var(--surface-sunken); border:1px solid var(--border); border-radius:var(--radius-md); color:var(--text-subtle); }
.otb-search svg{ width:15px; height:15px; }
.otb-search input{ border:none; background:transparent; outline:none; font-size:var(--fs-body-sm); color:var(--text-body); width:100%; }
.otb-content{ flex:1; overflow-y:auto; padding:26px 32px 60px; }
.otb-content__inner{ max-width:var(--container-max); margin:0 auto; }
`;
function injectShellCss() {
  if (typeof document === "undefined" || document.getElementById(SHELL_CSS_ID)) return;
  const s = document.createElement("style");
  s.id = SHELL_CSS_ID;
  s.textContent = SHELL_CSS;
  document.head.appendChild(s);
}
const Icon = n => /*#__PURE__*/React.createElement("i", {
  "data-lucide": n
});
function refreshIcons() {
  setTimeout(() => window.lucide && window.lucide.createIcons(), 10);
}
function Sidebar({
  items,
  active,
  onNavigate
}) {
  const {
    Avatar
  } = window.OtaBillDesignSystem_6d1178;
  return /*#__PURE__*/React.createElement("aside", {
    className: "otb-side"
  }, /*#__PURE__*/React.createElement("div", {
    className: "otb-side__brand"
  }, /*#__PURE__*/React.createElement("img", {
    src: "../../assets/logo/otabill-lockup.svg",
    alt: "OtaBill"
  })), /*#__PURE__*/React.createElement("nav", {
    className: "otb-side__nav"
  }, items.map((it, i) => it.section ? /*#__PURE__*/React.createElement("div", {
    key: "s" + i,
    className: "otb-side__sec"
  }, it.section) : /*#__PURE__*/React.createElement("button", {
    key: it.id,
    className: "otb-nav" + (it.ai ? " otb-nav--ai" : ""),
    "aria-current": active === it.id,
    onClick: () => onNavigate && onNavigate(it.id)
  }, it.ai ? /*#__PURE__*/React.createElement(OtarieOrbInline, null) : Icon(it.icon), /*#__PURE__*/React.createElement("span", null, it.label), it.count != null && /*#__PURE__*/React.createElement("span", {
    className: "otb-nav__count"
  }, it.count)))), /*#__PURE__*/React.createElement("div", {
    className: "otb-side__user"
  }, /*#__PURE__*/React.createElement(Avatar, {
    name: "Camille Roux",
    status: "online",
    size: "sm"
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "nm"
  }, "Camille Roux"), /*#__PURE__*/React.createElement("div", {
    className: "sb"
  }, "Freelance \xB7 Pro plan")), Icon("chevrons-up-down")));
}
function OtarieOrbInline() {
  const {
    OtarieOrb
  } = window.OtaBillDesignSystem_6d1178;
  return /*#__PURE__*/React.createElement(OtarieOrb, {
    size: 18,
    glow: false,
    state: "idle"
  });
}
function TopBar({
  title,
  actions,
  onAskOtarie
}) {
  const {
    Button
  } = window.OtaBillDesignSystem_6d1178;
  return /*#__PURE__*/React.createElement("header", {
    className: "otb-top"
  }, /*#__PURE__*/React.createElement("div", {
    className: "otb-top__title"
  }, title), /*#__PURE__*/React.createElement("div", {
    className: "otb-top__spacer"
  }), /*#__PURE__*/React.createElement("div", {
    className: "otb-search"
  }, Icon("search"), /*#__PURE__*/React.createElement("input", {
    placeholder: "Search or jump to\u2026"
  })), actions, /*#__PURE__*/React.createElement(Button, {
    variant: "ai",
    iconLeft: /*#__PURE__*/React.createElement(OtarieOrbInline, null),
    onClick: onAskOtarie
  }, "Ask Otarie"));
}
function AppShell({
  items,
  active,
  onNavigate,
  title,
  topActions,
  onAskOtarie,
  children
}) {
  injectShellCss();
  React.useEffect(refreshIcons);
  return /*#__PURE__*/React.createElement("div", {
    className: "otb-shell"
  }, /*#__PURE__*/React.createElement(Sidebar, {
    items: items,
    active: active,
    onNavigate: onNavigate
  }), /*#__PURE__*/React.createElement("div", {
    className: "otb-main"
  }, /*#__PURE__*/React.createElement(TopBar, {
    title: title,
    actions: topActions,
    onAskOtarie: onAskOtarie
  }), /*#__PURE__*/React.createElement("div", {
    className: "otb-content"
  }, /*#__PURE__*/React.createElement("div", {
    className: "otb-content__inner"
  }, children))));
}
const OTABILL_NAV = [{
  section: "Workspace"
}, {
  id: "dashboard",
  label: "Dashboard",
  icon: "layout-dashboard"
}, {
  id: "quotes",
  label: "Quotes",
  icon: "file-text",
  count: 8
}, {
  id: "invoices",
  label: "Invoices",
  icon: "receipt",
  count: 23
}, {
  id: "clients",
  label: "Clients",
  icon: "users",
  count: 46
}, {
  id: "payments",
  label: "Payments",
  icon: "credit-card"
}, {
  section: "Intelligence"
}, {
  id: "otarie",
  label: "Otarie IA",
  icon: "sparkles",
  ai: true
}, {
  section: "Account"
}, {
  id: "settings",
  label: "Settings",
  icon: "settings"
}];
Object.assign(window, {
  AppShell,
  Sidebar,
  TopBar,
  OtarieOrbInline,
  Icon,
  refreshIcons,
  OTABILL_NAV
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/shared/AppShell.jsx", error: String((e && e.message) || e) }); }

__ds_ns.Avatar = __ds_scope.Avatar;

__ds_ns.Badge = __ds_scope.Badge;

__ds_ns.Card = __ds_scope.Card;

__ds_ns.StatCard = __ds_scope.StatCard;

__ds_ns.Tag = __ds_scope.Tag;

__ds_ns.Dialog = __ds_scope.Dialog;

__ds_ns.ProgressBar = __ds_scope.ProgressBar;

__ds_ns.Toast = __ds_scope.Toast;

__ds_ns.Tooltip = __ds_scope.Tooltip;

__ds_ns.Button = __ds_scope.Button;

__ds_ns.Checkbox = __ds_scope.Checkbox;

__ds_ns.IconButton = __ds_scope.IconButton;

__ds_ns.Input = __ds_scope.Input;

__ds_ns.Select = __ds_scope.Select;

__ds_ns.Switch = __ds_scope.Switch;

__ds_ns.Textarea = __ds_scope.Textarea;

__ds_ns.Tabs = __ds_scope.Tabs;

__ds_ns.AiPromptBar = __ds_scope.AiPromptBar;

__ds_ns.OtarieMascot = __ds_scope.OtarieMascot;

__ds_ns.OtarieOrb = __ds_scope.OtarieOrb;

})();
