/* @ds-bundle: {"format":3,"namespace":"OtaBillDesignSystem_6d1178","components":[{"name":"Avatar","sourcePath":"components/display/Avatar.jsx"},{"name":"Badge","sourcePath":"components/display/Badge.jsx"},{"name":"Card","sourcePath":"components/display/Card.jsx"},{"name":"StatCard","sourcePath":"components/display/StatCard.jsx"},{"name":"Tag","sourcePath":"components/display/Tag.jsx"},{"name":"Dialog","sourcePath":"components/feedback/Dialog.jsx"},{"name":"ProgressBar","sourcePath":"components/feedback/ProgressBar.jsx"},{"name":"Toast","sourcePath":"components/feedback/Toast.jsx"},{"name":"Tooltip","sourcePath":"components/feedback/Tooltip.jsx"},{"name":"Button","sourcePath":"components/forms/Button.jsx"},{"name":"Checkbox","sourcePath":"components/forms/Checkbox.jsx"},{"name":"IconButton","sourcePath":"components/forms/IconButton.jsx"},{"name":"Input","sourcePath":"components/forms/Input.jsx"},{"name":"Select","sourcePath":"components/forms/Select.jsx"},{"name":"Switch","sourcePath":"components/forms/Switch.jsx"},{"name":"Textarea","sourcePath":"components/forms/Textarea.jsx"},{"name":"Tabs","sourcePath":"components/navigation/Tabs.jsx"},{"name":"AiPromptBar","sourcePath":"components/otarie/AiPromptBar.jsx"},{"name":"OtarieMascot","sourcePath":"components/otarie/OtarieMascot.jsx"},{"name":"OtarieOrb","sourcePath":"components/otarie/OtarieOrb.jsx"}],"sourceHashes":{"assets/mascot/otarie-mascot.js":"41784fa0f1fe","components/display/Avatar.jsx":"cd9ea5efc6f6","components/display/Badge.jsx":"f6331c0f2e11","components/display/Card.jsx":"d1dd66337373","components/display/StatCard.jsx":"79dbe21c945f","components/display/Tag.jsx":"5dbab024988f","components/feedback/Dialog.jsx":"bdd30fedbc40","components/feedback/ProgressBar.jsx":"6d345ed76e16","components/feedback/Toast.jsx":"7dfd18634277","components/feedback/Tooltip.jsx":"5e497604658c","components/forms/Button.jsx":"ee8365bb1e33","components/forms/Checkbox.jsx":"11bc7feb1142","components/forms/IconButton.jsx":"d6218a39ca05","components/forms/Input.jsx":"d2ce11b1c0a9","components/forms/Select.jsx":"f1157bdc9208","components/forms/Switch.jsx":"ac7758cc26fa","components/forms/Textarea.jsx":"47a97d324842","components/navigation/Tabs.jsx":"65e7d950829d","components/otarie/AiPromptBar.jsx":"58c8501401b4","components/otarie/OtarieMascot.jsx":"4a22c4a54480","components/otarie/OtarieOrb.jsx":"06228f82b831","landing/app.jsx":"f5557cc61611","landing/data.jsx":"369de4b3180c","landing/icons.jsx":"a1aa34ae6348","landing/mockups.jsx":"ca31f0a7f932","landing/sections-bottom.jsx":"e4fad0604de5","landing/sections-mid.jsx":"55d4c54d79f8","landing/sections-top.jsx":"586108d9c09f","landing/themes.jsx":"419548fe9cff","prototypes/refonte/refonte-app.jsx":"184686d0fe91","prototypes/refonte/refonte-charts.jsx":"97e400d790d0","prototypes/refonte/refonte-icons.jsx":"53640a64e5f9","prototypes/refonte/refonte-panels.jsx":"26bf82715049","prototypes/refonte/refonte-sidebar.jsx":"ad94f1c48119","prototypes/refonte/tweaks-panel.jsx":"6591467622ed","prototypes/sidebar-app.jsx":"fae967d01267","prototypes/sidebar-icons.jsx":"f6daf7c9bf45","prototypes/tweaks-panel.jsx":"6591467622ed","prototypes/variantes/design-canvas.jsx":"bd8746af6e58","prototypes/variantes/var-bento.jsx":"7e1103b07678","prototypes/variantes/var-cockpit.jsx":"37e574f7c2c7","prototypes/variantes/var-editorial.jsx":"38c6d36d3677","prototypes/variantes/var-spatial.jsx":"d898b9a3b9be","prototypes/variantes/variantes-app.jsx":"c39569ff8db5","ui_kits/assistant/AssistantWorkspace.jsx":"def83ffb9ac9","ui_kits/dashboard/Dashboard.jsx":"a5dfc27bb388","ui_kits/invoicing/InvoiceEditor.jsx":"857d02cd70aa","ui_kits/shared/AppShell.jsx":"e18783c4b028"},"inlinedExternals":[],"unexposedExports":[]} */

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

// landing/app.jsx
try { (() => {
/* ===========================================================================
   OtaBill — App composition, theme toggle, scroll reveal, mount
   =========================================================================== */

function useScrollReveal() {
  React.useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const settle = el => {
      el.style.setProperty("opacity", "1", "important");
      el.style.setProperty("transform", "none", "important");
      el.style.setProperty("transition", "none", "important");
    };
    const reveal = el => {
      if (el.dataset.shown) return;
      el.dataset.shown = "1";
      el.classList.add("in");
      if (reduce) {
        settle(el);
        return;
      }
      // Compositor time can be frozen in offscreen/capture contexts, leaving
      // the opacity transition stuck at frame 0. After the animation would
      // have finished, pin the end state with !important so a later React
      // re-render (which rewrites className) can't strip visibility.
      setTimeout(() => settle(el), 600);
    };
    // Re-query every pass so any remounted subtree is still picked up.
    const check = () => {
      const vh = window.innerHeight || document.documentElement.clientHeight;
      document.querySelectorAll(".reveal").forEach(el => {
        if (el.dataset.shown) return;
        const r = el.getBoundingClientRect();
        if (r.top < vh * 0.9 && r.bottom > 0) reveal(el);
      });
    };
    check();
    requestAnimationFrame(check);
    window.addEventListener("scroll", check, {
      passive: true
    });
    window.addEventListener("resize", check);
    const ticks = [300, 700, 1200, 1800].map(d => setTimeout(check, d));
    // Safety net: never leave content invisible.
    const t = setTimeout(() => document.querySelectorAll(".reveal").forEach(reveal), 2000);
    return () => {
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
      ticks.forEach(clearTimeout);
      clearTimeout(t);
    };
  }, []);
}
const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "palette": ["#6E7DFF", "#9450E8", "#E0E3FC"],
  "dark": true,
  "display": "serif"
} /*EDITMODE-END*/;

// Lightweight host-protocol hook: shows the panel only when the user toggles
// "Tweaks" on. No observers/drag (those hung against this very tall preview).
function useEditMode() {
  const [active, setActive] = React.useState(false);
  React.useEffect(() => {
    const onMsg = e => {
      const ty = e && e.data && e.data.type;
      if (ty === "__activate_edit_mode") setActive(true);else if (ty === "__deactivate_edit_mode") setActive(false);
    };
    window.addEventListener("message", onMsg);
    try {
      window.parent.postMessage({
        type: "__edit_mode_available"
      }, "*");
    } catch (e) {}
    return () => window.removeEventListener("message", onMsg);
  }, []);
  const dismiss = () => {
    setActive(false);
    try {
      window.parent.postMessage({
        type: "__edit_mode_dismissed"
      }, "*");
    } catch (e) {}
  };
  return [active, dismiss];
}
const OTK_STYLE = `
.otk{position:fixed;right:18px;bottom:18px;z-index:2147483646;width:250px;
  background:var(--surface);border:1px solid var(--border);border-radius:16px;
  box-shadow:var(--shadow-xl);font-family:var(--font-sans);overflow:hidden;
  animation:otk-in .26s var(--ease-out);}
@keyframes otk-in{from{opacity:0;transform:translateY(8px) scale(.98);}to{opacity:1;transform:none;}}
@media (prefers-reduced-motion:reduce){.otk{animation:none;}}
.otk-hd{display:flex;align-items:center;justify-content:space-between;padding:12px 12px 12px 15px;border-bottom:1px solid var(--divider);}
.otk-hd b{font-size:13px;font-weight:600;color:var(--text-strong);letter-spacing:-0.01em;}
.otk-x{width:24px;height:24px;border:none;background:transparent;border-radius:7px;color:var(--text-subtle);cursor:pointer;display:flex;align-items:center;justify-content:center;}
.otk-x:hover{background:var(--surface-hover);color:var(--text-strong);}
.otk-bd{padding:14px 15px 16px;display:flex;flex-direction:column;gap:7px;}
.otk-sec{font-size:10px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--text-subtle);}
.otk-sec.mt{margin-top:9px;}
.otk-sws{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;}
.otk-sw{height:44px;border-radius:11px;border:none;cursor:pointer;position:relative;overflow:hidden;padding:0;box-shadow:inset 0 0 0 1px rgba(0,0,0,.07);transition:transform .12s var(--ease-out);}
.otk-sw:hover{transform:translateY(-2px);}
.otk-sw.on{box-shadow:0 0 0 2px var(--surface),0 0 0 4px var(--brand);}
.otk-sw .sup{position:absolute;top:0;bottom:0;right:0;width:34%;display:flex;flex-direction:column;}
.otk-sw .sup i{flex:1;}
.otk-sw .ck{position:absolute;top:5px;left:6px;color:#fff;filter:drop-shadow(0 1px 1px rgba(0,0,0,.35));}
.otk-name{font-size:12.5px;color:var(--text-muted);margin-top:1px;}
.otk-name b{color:var(--text-strong);font-weight:600;}
.otk-row{display:flex;align-items:center;justify-content:space-between;}
.otk-row .lab{font-size:13px;font-weight:500;color:var(--text-body);}
.otk-tog{width:38px;height:22px;border-radius:999px;background:var(--gray-300);border:none;position:relative;cursor:pointer;transition:background .2s;flex:none;}
.otk-tog.on{background:var(--brand);}
.otk-tog i{position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .2s;box-shadow:0 1px 2px rgba(0,0,0,.3);}
.otk-tog.on i{transform:translateX(16px);}
.otk-seg{display:flex;background:var(--surface-sunken);border-radius:9px;padding:2px;gap:2px;}
.otk-seg button{border:none;background:transparent;font-family:inherit;font-size:12px;font-weight:500;color:var(--text-muted);padding:5px 14px;border-radius:7px;cursor:pointer;}
.otk-seg button.on{background:var(--surface);color:var(--text-strong);box-shadow:var(--shadow-xs);}
`;
function ThemeTweaks({
  t,
  setTweak,
  themeId,
  onClose
}) {
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("style", null, OTK_STYLE), /*#__PURE__*/React.createElement("aside", {
    className: "otk",
    role: "dialog",
    "aria-label": "Th\xE8mes OtaBill"
  }, /*#__PURE__*/React.createElement("div", {
    className: "otk-hd"
  }, /*#__PURE__*/React.createElement("b", null, "Th\xE8mes OtaBill"), /*#__PURE__*/React.createElement("button", {
    className: "otk-x",
    onClick: onClose,
    "aria-label": "Fermer"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "x",
    size: 15
  }))), /*#__PURE__*/React.createElement("div", {
    className: "otk-bd"
  }, /*#__PURE__*/React.createElement("div", {
    className: "otk-sec"
  }, "Th\xE8me de couleur"), /*#__PURE__*/React.createElement("div", {
    className: "otk-sws"
  }, THEME_IDS.map(id => {
    const [hero, mid, soft] = THEMES[id].swatch;
    const on = id === themeId;
    return /*#__PURE__*/React.createElement("button", {
      key: id,
      className: "otk-sw" + (on ? " on" : ""),
      style: {
        background: hero
      },
      title: THEMES[id].label,
      "aria-pressed": on,
      onClick: () => setTweak("palette", THEMES[id].swatch)
    }, /*#__PURE__*/React.createElement("span", {
      className: "sup"
    }, /*#__PURE__*/React.createElement("i", {
      style: {
        background: mid
      }
    }), /*#__PURE__*/React.createElement("i", {
      style: {
        background: soft
      }
    })), on ? /*#__PURE__*/React.createElement("span", {
      className: "ck"
    }, /*#__PURE__*/React.createElement(Icon, {
      name: "check",
      size: 13
    })) : null);
  })), /*#__PURE__*/React.createElement("div", {
    className: "otk-name"
  }, "Palette \xB7 ", /*#__PURE__*/React.createElement("b", null, THEMES[themeId].label)), /*#__PURE__*/React.createElement("div", {
    className: "otk-sec mt"
  }, "Apparence"), /*#__PURE__*/React.createElement("div", {
    className: "otk-row"
  }, /*#__PURE__*/React.createElement("span", {
    className: "lab"
  }, "Mode sombre"), /*#__PURE__*/React.createElement("button", {
    className: "otk-tog" + (t.dark ? " on" : ""),
    role: "switch",
    "aria-checked": t.dark,
    onClick: () => setTweak("dark", !t.dark)
  }, /*#__PURE__*/React.createElement("i", null))), /*#__PURE__*/React.createElement("div", {
    className: "otk-sec mt"
  }, "Grands titres"), /*#__PURE__*/React.createElement("div", {
    className: "otk-row"
  }, /*#__PURE__*/React.createElement("span", {
    className: "lab"
  }, "Police"), /*#__PURE__*/React.createElement("div", {
    className: "otk-seg"
  }, [["serif", "Serif"], ["sans", "Sans"]].map(([v, l]) => /*#__PURE__*/React.createElement("button", {
    key: v,
    className: t.display === v ? "on" : "",
    onClick: () => setTweak("display", v)
  }, l)))))));
}
function App() {
  // seed from localStorage so a reload remembers the choice
  const seeded = React.useMemo(() => {
    try {
      const s = JSON.parse(localStorage.getItem("otabill-landing-tweaks") || "null");
      if (s && Array.isArray(s.palette)) return {
        ...TWEAK_DEFAULTS,
        ...s
      };
    } catch (e) {}
    return TWEAK_DEFAULTS;
  }, []);
  const [t, setT] = React.useState(seeded);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [editActive, dismissEdit] = useEditMode();
  const themeId = themeIdFromSwatch(t.palette);
  const setTweak = React.useCallback((k, v) => {
    setT(prev => ({
      ...prev,
      [k]: v
    }));
    try {
      window.parent.postMessage({
        type: "__edit_mode_set_keys",
        edits: {
          [k]: v
        }
      }, "*");
    } catch (e) {}
  }, []);
  React.useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", t.dark ? "dark" : "light");
    root.setAttribute("data-display", t.display);
    applyTheme(themeId, t.dark);
    try {
      localStorage.setItem("otabill-landing-tweaks", JSON.stringify({
        palette: t.palette,
        dark: t.dark,
        display: t.display
      }));
    } catch (e) {}
  }, [t.palette, t.dark, t.display, themeId]);
  React.useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
  }, [menuOpen]);
  const toggleTheme = () => setTweak("dark", !t.dark);
  const navTheme = t.dark ? "dark" : "light";
  useScrollReveal();
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(Announcement, null), /*#__PURE__*/React.createElement(Navbar, {
    theme: navTheme,
    onToggleTheme: toggleTheme,
    onOpenMenu: () => setMenuOpen(true)
  }), /*#__PURE__*/React.createElement(MobileMenu, {
    open: menuOpen,
    onClose: () => setMenuOpen(false),
    theme: navTheme,
    onToggleTheme: toggleTheme
  }), /*#__PURE__*/React.createElement("main", null, /*#__PURE__*/React.createElement(Hero, null), /*#__PURE__*/React.createElement(Transition, null), /*#__PURE__*/React.createElement(Workflow, null), /*#__PURE__*/React.createElement(Documents, null), /*#__PURE__*/React.createElement(Activity, null), /*#__PURE__*/React.createElement(AiAssistant, null), /*#__PURE__*/React.createElement(Benefits, null), /*#__PURE__*/React.createElement(Audience, null), /*#__PURE__*/React.createElement(Pricing, null), /*#__PURE__*/React.createElement(Faq, null), /*#__PURE__*/React.createElement(FinalCta, null)), /*#__PURE__*/React.createElement(Footer, null), editActive ? /*#__PURE__*/React.createElement(ThemeTweaks, {
    t: t,
    setTweak: setTweak,
    themeId: themeId,
    onClose: dismissEdit
  }) : null);
}
ReactDOM.createRoot(document.getElementById("root")).render(/*#__PURE__*/React.createElement(App, null));
})(); } catch (e) { __ds_ns.__errors.push({ path: "landing/app.jsx", error: String((e && e.message) || e) }); }

// landing/data.jsx
try { (() => {
/* ===========================================================================
   OtaBill — Landing content (FR). Edit copy, links and prices here.
   =========================================================================== */

const NAV_LINKS = [{
  label: "Produit",
  href: "#produit"
}, {
  label: "Fonctionnalités",
  href: "#fonctionnalites"
}, {
  label: "Tarifs",
  href: "#tarifs"
}, {
  label: "Ressources",
  href: "#ressources"
}];
const ANNOUNCE = {
  text: "OtaBill ouvre bientôt ses portes",
  cta: "Rejoindre les premiers utilisateurs",
  href: "#tarifs"
};
const HERO = {
  eyebrow: "Devis · Factures · Paiements",
  title: ["Vos devis, vos factures", "et votre activité.", "Enfin au même endroit."],
  titleEm: "Enfin au même endroit.",
  subtitle: "Créez vos documents, suivez vos paiements et gardez une vue claire sur votre activité, sans tableurs dispersés ni logiciel compliqué.",
  primary: "Essayer gratuitement",
  secondary: "Voir comment ça fonctionne",
  assurances: [{
    icon: "credit-card",
    text: "Aucune carte bancaire"
  }, {
    icon: "zap",
    text: "Configuration en quelques minutes"
  }, {
    icon: "file-text",
    text: "Documents professionnels et personnalisables"
  }]
};

// Capability list for the transition section (editorial, not 8 identical cards)
const CAPABILITIES = [{
  icon: "file-text",
  name: "Devis professionnels",
  tone: "teal"
}, {
  icon: "receipt",
  name: "Factures personnalisées",
  tone: "blue"
}, {
  icon: "wallet",
  name: "Suivi des paiements",
  tone: "green"
}, {
  icon: "users",
  name: "Gestion des clients",
  tone: "violet"
}, {
  icon: "bell",
  name: "Relances",
  tone: "amber"
}, {
  icon: "sparkles",
  name: "Assistant IA",
  tone: "coral"
}, {
  icon: "eye",
  name: "Aperçu PDF en direct",
  tone: "sky"
}, {
  icon: "layout-dashboard",
  name: "Tableau de bord",
  tone: "teal"
}];
const WORKFLOW = {
  eyebrow: "Le cycle complet",
  title: ["Du premier devis au dernier", "paiement, rien ne se perd."],
  titleEm: "rien ne se perd.",
  subtitle: "Chaque document avance d’une étape à l’autre sans ressaisie. Vous voyez toujours où en est chaque client.",
  steps: [{
    n: "01",
    h: "Créez votre devis",
    p: "Lignes, montants et conditions en quelques clics — ou demandez à Otarie de le rédiger."
  }, {
    n: "02",
    h: "Envoyez-le à votre client",
    p: "Un e-mail propre, un lien clair, un PDF à votre image."
  }, {
    n: "03",
    h: "Suivez sa réponse",
    p: "Accepté, en attente ou refusé : le statut se met à jour tout seul."
  }, {
    n: "04",
    h: "Transformez-le en facture",
    p: "Le devis accepté devient une facture, sans tout retaper."
  }, {
    n: "05",
    h: "Suivez le paiement",
    p: "Échéances, encaissements et relances réunis au même endroit."
  }]
};
const DOCS = {
  eyebrow: "Documents personnalisables",
  title: ["Des documents qui ressemblent", "enfin à votre entreprise."],
  titleEm: "à votre entreprise.",
  subtitle: "Ajoutez votre logo, choisissez vos couleurs, adaptez les sections et observez immédiatement le résultat.",
  options: [{
    label: "Thème",
    type: "icon",
    icon: "palette"
  }, {
    label: "Couleur principale",
    type: "swatch",
    color: "var(--brand)"
  }, {
    label: "Logo",
    type: "icon",
    icon: "image"
  }, {
    label: "Coordonnées légales",
    type: "icon",
    icon: "scale"
  }, {
    label: "Conditions",
    type: "icon",
    icon: "file-text"
  }, {
    label: "Bon pour accord",
    type: "icon",
    icon: "pen-line"
  }]
};
const ACTIVITY = {
  eyebrow: "Suivi de l’activité",
  title: ["Voyez immédiatement ce qui est", "signé, payé ou en retard."],
  titleEm: "signé, payé ou en retard.",
  subtitle: "Un tableau clair de vos devis et factures, regroupés par statut, avec les prochaines échéances et les documents qui demandent une action."
};
const AI = {
  eyebrow: "Otarie IA",
  title: ["Otarie IA vous aide à avancer,", "pas à ajouter du bruit."],
  titleEm: "pas à ajouter du bruit.",
  subtitle: "Un copilote intégré à OtaBill. Il prépare des brouillons que vous gardez la main pour relire, modifier et valider.",
  feats: [{
    icon: "pen-line",
    text: "Améliorer la formulation d’un devis"
  }, {
    icon: "mail",
    text: "Rédiger un e-mail d’envoi ou de relance"
  }, {
    icon: "list-checks",
    text: "Résumer votre activité"
  }, {
    icon: "bell",
    text: "Signaler les documents à traiter"
  }, {
    icon: "sparkles",
    text: "Proposer des améliorations simples"
  }]
};
const BENEFITS = {
  eyebrow: "Pourquoi OtaBill",
  title: ["Moins d’administratif.", "Plus de visibilité."],
  titleEm: "Plus de visibilité.",
  items: [{
    icon: "clock",
    tone: "teal",
    h: "Gagner du temps",
    p: "Les tâches répétitives — devis, relances, e-mails — se préparent en quelques secondes au lieu d’une heure.",
    metric: {
      n: "—70%",
      u: "de saisie en moins sur un devis répété"
    }
  }, {
    icon: "badge-check",
    tone: "blue",
    h: "Paraître plus professionnel",
    p: "Des documents propres, cohérents et à votre image, à chaque envoi."
  }, {
    icon: "bell",
    tone: "amber",
    h: "Éviter les oublis",
    p: "Échéances et relances suivies automatiquement. Plus de facture qui passe à la trappe."
  }, {
    icon: "trending-up",
    tone: "green",
    h: "Mieux suivre son argent",
    p: "Ce qui est encaissé, en attente ou en retard, en un coup d’œil."
  }]
};
const AUDIENCE = {
  eyebrow: "Pour qui",
  title: ["Pensé pour celles et ceux qui", "font tourner leur activité."],
  titleEm: "font tourner leur activité.",
  profiles: [{
    icon: "user",
    tone: "teal",
    h: "Freelances",
    p: "Devis rapides entre deux missions."
  }, {
    icon: "briefcase",
    tone: "blue",
    h: "Consultants",
    p: "Suivi clair des honoraires et échéances."
  }, {
    icon: "hammer",
    tone: "amber",
    h: "Artisans",
    p: "Devis sur chantier, factures au retour."
  }, {
    icon: "building-2",
    tone: "violet",
    h: "Agences",
    p: "Plusieurs clients, un seul tableau de bord."
  }, {
    icon: "store",
    tone: "green",
    h: "Petites entreprises",
    p: "La facturation sans logiciel lourd."
  }, {
    icon: "handshake",
    tone: "sky",
    h: "Associations",
    p: "Adhésions et reçus, simplement."
  }]
};

// Prices kept as clearly editable constants.
const PRICING = {
  eyebrow: "Tarifs",
  title: ["Commencez simplement.", "Évoluez quand vous voulez."],
  titleEm: "Évoluez quand vous voulez.",
  subtitle: "Commencez simplement. Changez d’offre lorsque votre activité évolue.",
  plans: [{
    name: "Essentiel",
    desc: "Pour démarrer et facturer proprement.",
    price: "0",
    per: "€ / mois",
    cta: "Commencer gratuitement",
    featured: false,
    features: ["Devis et factures illimités", "Gestion des clients", "Aperçu PDF en direct", "Suivi des statuts"]
  }, {
    name: "Pro",
    desc: "Pour gérer son activité au quotidien.",
    price: "12",
    per: "€ / mois",
    cta: "Essayer OtaBill Pro",
    featured: true,
    tag: "Le plus choisi",
    features: ["Tout l’Essentiel, plus :", "Otarie IA (rédaction & résumés)", "Relances automatiques", "Personnalisation avancée des PDF", "Tableau de bord & indicateurs"]
  }, {
    name: "Équipe",
    desc: "Pour les structures qui grandissent.",
    price: null,
    custom: "Sur mesure",
    cta: "Nous contacter",
    featured: false,
    features: ["Tout le Pro, plus :", "Plusieurs utilisateurs", "Rôles et permissions", "Accompagnement dédié"]
  }]
};
const FAQ = {
  eyebrow: "Questions fréquentes",
  title: ["Tout ce qu’il faut savoir", "avant de commencer."],
  titleEm: "avant de commencer.",
  items: [{
    q: "Puis-je personnaliser mes devis et mes factures ?",
    a: "Oui. Logo, couleurs, thème, sections affichées, mentions légales, conditions, bon pour accord : vous adaptez chaque document à votre entreprise et vous voyez le résultat en direct dans l’aperçu PDF."
  }, {
    q: "Puis-je importer mes clients existants ?",
    a: "Oui. Vous pouvez ajouter vos clients un par un ou les importer en lot, puis les réutiliser sur tous vos documents sans tout retaper."
  }, {
    q: "Mes données sont-elles sécurisées ?",
    a: "Vos documents et informations clients sont chiffrés et hébergés sur une infrastructure sécurisée. Vous restez propriétaire de vos données et pouvez les exporter à tout moment."
  }, {
    q: "Puis-je utiliser OtaBill sur mobile ?",
    a: "Oui. L’interface s’adapte au téléphone et à la tablette : vous pouvez créer un devis, suivre un paiement ou envoyer une relance où que vous soyez."
  }, {
    q: "Est-il possible de transformer un devis en facture ?",
    a: "Oui, en un clic. Un devis accepté devient une facture qui reprend les lignes, le client et les montants — sans ressaisie ni risque d’erreur."
  }, {
    q: "Puis-je essayer OtaBill gratuitement ?",
    a: "Oui. L’offre Essentiel est gratuite et sans carte bancaire. Vous passez à une offre supérieure seulement lorsque votre activité le demande."
  }]
};
const FINAL = {
  title: ["Votre activité mérite mieux", "qu’un tableur bricolé."],
  titleEm: "qu’un tableur bricolé.",
  subtitle: "Centralisez vos devis, vos factures et vos paiements dans un outil conçu pour vous faire gagner du temps.",
  cta: "Créer mon espace OtaBill"
};
const FOOTER = {
  cols: [{
    h: "Produit",
    links: ["Fonctionnalités", "Tarifs", "Otarie IA", "Aperçu PDF"]
  }, {
    h: "Ressources",
    links: ["Aide", "Contact", "Connexion"]
  }, {
    h: "Légal",
    links: ["Mentions légales", "Politique de confidentialité", "Conditions générales"]
  }],
  signature: "OtaBill — La gestion qui laisse respirer."
};
Object.assign(window, {
  NAV_LINKS,
  ANNOUNCE,
  HERO,
  CAPABILITIES,
  WORKFLOW,
  DOCS,
  ACTIVITY,
  AI,
  BENEFITS,
  AUDIENCE,
  PRICING,
  FAQ,
  FINAL,
  FOOTER
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "landing/data.jsx", error: String((e && e.message) || e) }); }

// landing/icons.jsx
try { (() => {
/* ===========================================================================
   OtaBill — Icons (Lucide-style paths, self-contained), brand marks, mascot.
   Stroke icons inherit currentColor. No CDN dependency.
   =========================================================================== */

const ICON_PATHS = {
  "arrow-right": /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M5 12h14"
  }), /*#__PURE__*/React.createElement("path", {
    d: "m12 5 7 7-7 7"
  })),
  "arrow-up-right": /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M7 7h10v10"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M7 17 17 7"
  })),
  "arrow-right-sm": /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M5 12h14"
  }), /*#__PURE__*/React.createElement("path", {
    d: "m12 5 7 7-7 7"
  })),
  check: /*#__PURE__*/React.createElement("path", {
    d: "M20 6 9 17l-5-5"
  }),
  "check-circle": /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "10"
  }), /*#__PURE__*/React.createElement("path", {
    d: "m9 12 2 2 4-4"
  })),
  plus: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M5 12h14"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M12 5v14"
  })),
  x: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M18 6 6 18"
  }), /*#__PURE__*/React.createElement("path", {
    d: "m6 6 12 12"
  })),
  menu: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("line", {
    x1: "4",
    x2: "20",
    y1: "6",
    y2: "6"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "4",
    x2: "20",
    y1: "12",
    y2: "12"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "4",
    x2: "20",
    y1: "18",
    y2: "18"
  })),
  sun: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "4"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M12 2v2"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M12 20v2"
  }), /*#__PURE__*/React.createElement("path", {
    d: "m4.93 4.93 1.41 1.41"
  }), /*#__PURE__*/React.createElement("path", {
    d: "m17.66 17.66 1.41 1.41"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M2 12h2"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M20 12h2"
  }), /*#__PURE__*/React.createElement("path", {
    d: "m6.34 17.66-1.41 1.41"
  }), /*#__PURE__*/React.createElement("path", {
    d: "m19.07 4.93-1.41 1.41"
  })),
  moon: /*#__PURE__*/React.createElement("path", {
    d: "M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"
  }),
  "chevron-down": /*#__PURE__*/React.createElement("path", {
    d: "m6 9 6 6 6-6"
  }),
  sparkles: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M9.94 14.06A2 2 0 0 0 8.5 12.6l-5.2-1.34a.5.5 0 0 1 0-.97L8.5 8.94A2 2 0 0 0 9.94 7.5l1.34-5.2a.5.5 0 0 1 .97 0l1.34 5.2A2 2 0 0 0 15.06 8.94l5.2 1.35a.5.5 0 0 1 0 .96l-5.2 1.34a2 2 0 0 0-1.44 1.44l-1.34 5.2a.5.5 0 0 1-.97 0z"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M20 3v4"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M22 5h-4"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M4 17v2"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M5 18H3"
  })),
  "file-text": /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M14 2v4a2 2 0 0 0 2 2h4"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M16 13H8"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M16 17H8"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M10 9H8"
  })),
  "file-check": /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M14 2v4a2 2 0 0 0 2 2h4"
  }), /*#__PURE__*/React.createElement("path", {
    d: "m9 15 2 2 4-4"
  })),
  receipt: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1Z"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M12 17.5v-11"
  })),
  wallet: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"
  })),
  users: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "9",
    cy: "7",
    r: "4"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M22 21v-2a4 4 0 0 0-3-3.87"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M16 3.13a4 4 0 0 1 0 7.75"
  })),
  bell: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M10.3 21a1.94 1.94 0 0 0 3.4 0"
  })),
  "bell-ring": /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M10.3 21a1.94 1.94 0 0 0 3.4 0"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M4 2C2.8 3.7 2 5.7 2 8"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M22 8c0-2.3-.8-4.3-2-6"
  })),
  eye: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "3"
  })),
  "layout-dashboard": /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
    width: "7",
    height: "9",
    x: "3",
    y: "3",
    rx: "1"
  }), /*#__PURE__*/React.createElement("rect", {
    width: "7",
    height: "5",
    x: "14",
    y: "3",
    rx: "1"
  }), /*#__PURE__*/React.createElement("rect", {
    width: "7",
    height: "9",
    x: "14",
    y: "12",
    rx: "1"
  }), /*#__PURE__*/React.createElement("rect", {
    width: "7",
    height: "5",
    x: "3",
    y: "16",
    rx: "1"
  })),
  send: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M14.54 21.69a.5.5 0 0 0 .94-.03l6.5-19a.5.5 0 0 0-.64-.63l-19 6.5a.5.5 0 0 0-.02.93l7.93 3.18a2 2 0 0 1 1.1 1.11z"
  }), /*#__PURE__*/React.createElement("path", {
    d: "m21.85 2.15-10.94 10.94"
  })),
  repeat: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "m17 2 4 4-4 4"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M3 11v-1a4 4 0 0 1 4-4h14"
  }), /*#__PURE__*/React.createElement("path", {
    d: "m7 22-4-4 4-4"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M21 13v1a4 4 0 0 1-4 4H3"
  })),
  banknote: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
    width: "20",
    height: "12",
    x: "2",
    y: "6",
    rx: "2"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "2"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M6 12h.01M18 12h.01"
  })),
  clock: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "10"
  }), /*#__PURE__*/React.createElement("polyline", {
    points: "12 6 12 12 16 14"
  })),
  palette: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.65-.75 1.65-1.69 0-.43-.18-.83-.44-1.12-.29-.29-.44-.65-.44-1.12a1.64 1.64 0 0 1 1.67-1.67H16c3.05 0 5.55-2.5 5.55-5.55C21.97 6.01 17.46 2 12 2z"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "6.5",
    cy: "11.5",
    r: "1.2"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "9.5",
    cy: "7.5",
    r: "1.2"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "14.5",
    cy: "7.5",
    r: "1.2"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "17.5",
    cy: "11.5",
    r: "1.2"
  })),
  image: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
    width: "18",
    height: "18",
    x: "3",
    y: "3",
    rx: "2",
    ry: "2"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "9",
    cy: "9",
    r: "2"
  }), /*#__PURE__*/React.createElement("path", {
    d: "m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"
  })),
  scale: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"
  }), /*#__PURE__*/React.createElement("path", {
    d: "m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M7 21h10"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M12 3v18"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"
  })),
  "pen-line": /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M12 20h9"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M16.38 3.62a1 1 0 0 1 3 3L7.37 18.64a2 2 0 0 1-.85.5l-2.87.84a.5.5 0 0 1-.62-.62l.84-2.87a2 2 0 0 1 .5-.85z"
  })),
  mail: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
    width: "20",
    height: "16",
    x: "2",
    y: "4",
    rx: "2"
  }), /*#__PURE__*/React.createElement("path", {
    d: "m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"
  })),
  "list-checks": /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "m3 17 2 2 4-4"
  }), /*#__PURE__*/React.createElement("path", {
    d: "m3 7 2 2 4-4"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M13 6h8M13 12h8M13 18h8"
  })),
  "badge-check": /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"
  }), /*#__PURE__*/React.createElement("path", {
    d: "m9 12 2 2 4-4"
  })),
  "trending-up": /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("polyline", {
    points: "22 7 13.5 15.5 8.5 10.5 2 17"
  }), /*#__PURE__*/React.createElement("polyline", {
    points: "16 7 22 7 22 13"
  })),
  zap: /*#__PURE__*/React.createElement("path", {
    d: "M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"
  }),
  "credit-card": /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
    width: "20",
    height: "14",
    x: "2",
    y: "5",
    rx: "2"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "2",
    x2: "22",
    y1: "10",
    y2: "10"
  })),
  briefcase: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"
  }), /*#__PURE__*/React.createElement("rect", {
    width: "20",
    height: "14",
    x: "2",
    y: "6",
    rx: "2"
  })),
  user: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "7",
    r: "4"
  })),
  hammer: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "m15 12-8.37 8.37a1 1 0 1 1-3-3L12 9"
  }), /*#__PURE__*/React.createElement("path", {
    d: "m18 15 4-4"
  }), /*#__PURE__*/React.createElement("path", {
    d: "m21.5 11.5-1.91-1.91A2 2 0 0 1 19 8.17V7l-2.26-2.26a6 6 0 0 0-4.2-1.76L9 2.96l.92.82A6.18 6.18 0 0 1 12 8.4V10l2 2h1.17a2 2 0 0 1 1.41.59L18.5 14.5"
  })),
  "building-2": /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M10 6h4M10 10h4M10 14h4M10 18h4"
  })),
  store: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M2 7h20"
  })),
  handshake: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "m11 17 2 2a1 1 0 1 0 3-3"
  }), /*#__PURE__*/React.createElement("path", {
    d: "m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4"
  }), /*#__PURE__*/React.createElement("path", {
    d: "m21 3 1 11h-2"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M3 4h8"
  })),
  search: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("circle", {
    cx: "11",
    cy: "11",
    r: "8"
  }), /*#__PURE__*/React.createElement("path", {
    d: "m21 21-4.3-4.3"
  })),
  "circle-alert": /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "10"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "12",
    x2: "12",
    y1: "8",
    y2: "12"
  }), /*#__PURE__*/React.createElement("line", {
    x1: "12",
    x2: "12.01",
    y1: "16",
    y2: "16"
  })),
  "more-horizontal": /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "1"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "19",
    cy: "12",
    r: "1"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "5",
    cy: "12",
    r: "1"
  }))
};
function Icon({
  name,
  size,
  style,
  className,
  strokeWidth
}) {
  const inner = ICON_PATHS[name] || null;
  return /*#__PURE__*/React.createElement("svg", {
    className: className,
    width: size || 24,
    height: size || 24,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: strokeWidth || 2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    style: style,
    "aria-hidden": "true"
  }, inner);
}

// Soft tinted "chip" backgrounds for feature/benefit/audience icons.
const TONES = {
  teal: {
    bg: "var(--brand-subtle)",
    fg: "var(--brand-fg)"
  },
  blue: {
    bg: "var(--blue-100)",
    fg: "var(--blue-700)"
  },
  green: {
    bg: "var(--success-subtle)",
    fg: "var(--success-fg)"
  },
  amber: {
    bg: "var(--warning-subtle)",
    fg: "var(--warning-fg)"
  },
  violet: {
    bg: "rgba(124,107,245,.14)",
    fg: "var(--violet-500)"
  },
  sky: {
    bg: "rgba(34,184,230,.14)",
    fg: "#1591b8"
  },
  coral: {
    bg: "var(--ai-grad-soft)",
    fg: "var(--ai-fg)"
  }
};

// ---- OtaBill brand mark (teal squircle aperture) -------------------------
function OtaBillMark({
  size = 30,
  radius = 9
}) {
  return /*#__PURE__*/React.createElement("svg", {
    width: size,
    height: size,
    viewBox: "0 0 120 120",
    fill: "none",
    style: {
      borderRadius: radius
    },
    "aria-label": "OtaBill"
  }, /*#__PURE__*/React.createElement("defs", null, /*#__PURE__*/React.createElement("linearGradient", {
    id: "obm-f",
    x1: "20",
    y1: "14",
    x2: "100",
    y2: "108",
    gradientUnits: "userSpaceOnUse"
  }, /*#__PURE__*/React.createElement("stop", {
    stopColor: "#2DBBA4"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "0.55",
    stopColor: "#0E9C8A"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#0A6A61"
  })), /*#__PURE__*/React.createElement("radialGradient", {
    id: "obm-h",
    cx: "0.36",
    cy: "0.30",
    r: "0.55"
  }, /*#__PURE__*/React.createElement("stop", {
    stopColor: "#FFFFFF",
    stopOpacity: "0.55"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#FFFFFF",
    stopOpacity: "0"
  }))), /*#__PURE__*/React.createElement("rect", {
    x: "8",
    y: "8",
    width: "104",
    height: "104",
    rx: "30",
    fill: "url(#obm-f)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "8",
    y: "8",
    width: "104",
    height: "104",
    rx: "30",
    fill: "url(#obm-h)"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M60 32c-15.46 0-28 12.54-28 28s12.54 28 28 28 28-12.54 28-28",
    stroke: "#fff",
    strokeWidth: "11",
    strokeLinecap: "round",
    fill: "none"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "83",
    cy: "40",
    r: "7.5",
    fill: "#fff"
  }));
}

// ---- Otarie head (mascot) — ocean blue, used lightly in the AI moment ----
function OtarieHead({
  size = 120
}) {
  return /*#__PURE__*/React.createElement("svg", {
    width: size,
    height: size,
    viewBox: "0 0 120 120",
    fill: "none",
    "aria-label": "Otarie"
  }, /*#__PURE__*/React.createElement("defs", null, /*#__PURE__*/React.createElement("linearGradient", {
    id: "oh-tile",
    x1: "14",
    y1: "10",
    x2: "106",
    y2: "112",
    gradientUnits: "userSpaceOnUse"
  }, /*#__PURE__*/React.createElement("stop", {
    stopColor: "#28528C"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "0.5",
    stopColor: "#173461"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#0E1F3D"
  })), /*#__PURE__*/React.createElement("radialGradient", {
    id: "oh-hi",
    cx: "0.34",
    cy: "0.26",
    r: "0.55"
  }, /*#__PURE__*/React.createElement("stop", {
    stopColor: "#5B86C4",
    stopOpacity: "0.55"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#5B86C4",
    stopOpacity: "0"
  })), /*#__PURE__*/React.createElement("linearGradient", {
    id: "oh-face",
    x1: "60",
    y1: "28",
    x2: "60",
    y2: "98",
    gradientUnits: "userSpaceOnUse"
  }, /*#__PURE__*/React.createElement("stop", {
    stopColor: "#FBFCFF"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#DCE6F5"
  }))), /*#__PURE__*/React.createElement("rect", {
    x: "8",
    y: "8",
    width: "104",
    height: "104",
    rx: "30",
    fill: "url(#oh-tile)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "8",
    y: "8",
    width: "104",
    height: "104",
    rx: "30",
    fill: "url(#oh-hi)"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "39",
    cy: "44",
    r: "10.5",
    fill: "url(#oh-face)"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "81",
    cy: "44",
    r: "10.5",
    fill: "url(#oh-face)"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M60 30 C79 30 93 45 93 65 C93 78 86 88 75 93 C75 93 69 96 60 96 C51 96 45 93 45 93 C34 88 27 78 27 65 C27 45 41 30 60 30 Z",
    fill: "url(#oh-face)"
  }), /*#__PURE__*/React.createElement("ellipse", {
    cx: "49",
    cy: "60",
    rx: "5.4",
    ry: "6.6",
    fill: "#0B1730"
  }), /*#__PURE__*/React.createElement("ellipse", {
    cx: "71",
    cy: "60",
    rx: "5.4",
    ry: "6.6",
    fill: "#0B1730"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "47",
    cy: "57.5",
    r: "1.9",
    fill: "#fff"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "69",
    cy: "57.5",
    r: "1.9",
    fill: "#fff"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M60 72 C64.5 72 67 75.5 64.5 78.5 C62.5 81 57.5 81 55.5 78.5 C53 75.5 55.5 72 60 72 Z",
    fill: "#0B1730"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M60 80 C60 84 55 86 51 84",
    stroke: "#0B1730",
    strokeWidth: "2",
    strokeLinecap: "round",
    fill: "none"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M60 80 C60 84 65 86 69 84",
    stroke: "#0B1730",
    strokeWidth: "2",
    strokeLinecap: "round",
    fill: "none"
  }), /*#__PURE__*/React.createElement("g", {
    stroke: "#2E6BFF",
    strokeWidth: "1.8",
    strokeLinecap: "round"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M52 76 L40 73"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M68 76 L80 73"
  })), /*#__PURE__*/React.createElement("path", {
    d: "M44 102 C50 98 54 106 60 102 C66 98 70 106 76 102",
    stroke: "#39A9FF",
    strokeWidth: "3",
    strokeLinecap: "round",
    fill: "none",
    opacity: "0.9"
  }));
}
Object.assign(window, {
  Icon,
  TONES,
  OtaBillMark,
  OtarieHead
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "landing/icons.jsx", error: String((e && e.message) || e) }); }

// landing/mockups.jsx
try { (() => {
/* ===========================================================================
   OtaBill — Product mockups (HTML/CSS, design-system styled).
   ProductWindow, floating mini-cards, PDF paper, kanban, settings, AI panel.
   =========================================================================== */

// Smooth area-chart used in the dashboard window + reused small.
function RevenueChart({
  height = 92,
  accent = "var(--brand)"
}) {
  const id = React.useId().replace(/:/g, "");
  // gently rising curve
  const d = "M0,70 C40,66 70,58 110,60 C150,62 175,40 215,38 C255,36 290,22 330,18 C370,14 400,10 430,8";
  return /*#__PURE__*/React.createElement("svg", {
    className: "spark",
    viewBox: "0 0 430 92",
    preserveAspectRatio: "none",
    style: {
      height
    }
  }, /*#__PURE__*/React.createElement("defs", null, /*#__PURE__*/React.createElement("linearGradient", {
    id: "g" + id,
    x1: "0",
    y1: "0",
    x2: "0",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: accent,
    stopOpacity: "0.22"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: accent,
    stopOpacity: "0"
  }))), /*#__PURE__*/React.createElement("path", {
    d: d + " L430,92 L0,92 Z",
    fill: "url(#g" + id + ")"
  }), /*#__PURE__*/React.createElement("path", {
    d: d,
    fill: "none",
    stroke: accent,
    strokeWidth: "2.5",
    strokeLinecap: "round"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "430",
    cy: "8",
    r: "4",
    fill: accent,
    stroke: "var(--surface)",
    strokeWidth: "2"
  }));
}

// The main OtaBill application window (dashboard). Used in hero + final CTA.
function ProductWindow({
  compact = false
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "appwin"
  }, /*#__PURE__*/React.createElement("div", {
    className: "appwin-bar"
  }, /*#__PURE__*/React.createElement("div", {
    className: "dots"
  }, /*#__PURE__*/React.createElement("i", null), /*#__PURE__*/React.createElement("i", null), /*#__PURE__*/React.createElement("i", null)), /*#__PURE__*/React.createElement("div", {
    className: "addr"
  }, "app.otabill.fr/tableau-de-bord"), /*#__PURE__*/React.createElement("div", {
    style: {
      width: 52
    }
  })), /*#__PURE__*/React.createElement("div", {
    className: "appwin-body"
  }, /*#__PURE__*/React.createElement("aside", {
    className: "psb"
  }, /*#__PURE__*/React.createElement("div", {
    className: "pbrand"
  }, /*#__PURE__*/React.createElement(OtaBillMark, {
    size: 26,
    radius: 8
  }), " OtaBill"), /*#__PURE__*/React.createElement("div", {
    className: "grp"
  }, "Pilotage"), /*#__PURE__*/React.createElement("div", {
    className: "nav-item active"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "layout-dashboard"
  }), " Tableau de bord"), /*#__PURE__*/React.createElement("div", {
    className: "nav-item"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "users"
  }), " Clients"), /*#__PURE__*/React.createElement("div", {
    className: "grp"
  }, "Facturation"), /*#__PURE__*/React.createElement("div", {
    className: "nav-item"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "file-text"
  }), " Devis ", /*#__PURE__*/React.createElement("span", {
    className: "badge"
  }, "3")), /*#__PURE__*/React.createElement("div", {
    className: "nav-item"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "receipt"
  }), " Factures ", /*#__PURE__*/React.createElement("span", {
    className: "badge"
  }, "12")), /*#__PURE__*/React.createElement("div", {
    className: "nav-item"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "wallet"
  }), " Paiements"), /*#__PURE__*/React.createElement("div", {
    className: "copilot"
  }, /*#__PURE__*/React.createElement(OtarieHead, {
    size: 30
  }), /*#__PURE__*/React.createElement("div", {
    className: "txt"
  }, /*#__PURE__*/React.createElement("b", null, "Otarie IA"), /*#__PURE__*/React.createElement("span", null, "Votre copilote")))), /*#__PURE__*/React.createElement("main", {
    className: "pmain"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ptop"
  }, /*#__PURE__*/React.createElement("div", {
    className: "h"
  }, /*#__PURE__*/React.createElement("small", null, "Pilotage"), "Bonjour, Camille"), /*#__PURE__*/React.createElement("div", {
    className: "btn btn-primary btn-sm"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "plus",
    size: 16
  }), " Nouveau devis")), /*#__PURE__*/React.createElement("div", {
    className: "kpis"
  }, /*#__PURE__*/React.createElement("div", {
    className: "kpi"
  }, /*#__PURE__*/React.createElement("div", {
    className: "lab"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "trending-up"
  }), " Encaiss\xE9 \xB7 30 j"), /*#__PURE__*/React.createElement("div", {
    className: "val"
  }, "28 900 \u20AC"), /*#__PURE__*/React.createElement("div", {
    className: "delta up"
  }, "+12,5 %")), /*#__PURE__*/React.createElement("div", {
    className: "kpi"
  }, /*#__PURE__*/React.createElement("div", {
    className: "lab"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "clock"
  }), " En attente"), /*#__PURE__*/React.createElement("div", {
    className: "val"
  }, "12 480 \u20AC"), /*#__PURE__*/React.createElement("div", {
    className: "delta flat"
  }, "5 factures")), /*#__PURE__*/React.createElement("div", {
    className: "kpi"
  }, /*#__PURE__*/React.createElement("div", {
    className: "lab"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "file-text"
  }), " Devis \xE0 suivre"), /*#__PURE__*/React.createElement("div", {
    className: "val"
  }, "3"), /*#__PURE__*/React.createElement("div", {
    className: "delta flat"
  }, "2 accept\xE9s"))), /*#__PURE__*/React.createElement("div", {
    className: "panel"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ph"
  }, /*#__PURE__*/React.createElement("div", {
    className: "t"
  }, "Revenus"), /*#__PURE__*/React.createElement("div", {
    className: "seg"
  }, /*#__PURE__*/React.createElement("span", {
    className: "on"
  }, "Mois"), /*#__PURE__*/React.createElement("span", null, "Trimestre"), /*#__PURE__*/React.createElement("span", null, "Ann\xE9e"))), /*#__PURE__*/React.createElement(RevenueChart, {
    height: 96
  })), /*#__PURE__*/React.createElement("div", {
    className: "panel"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ph"
  }, /*#__PURE__*/React.createElement("div", {
    className: "t"
  }, "Documents \xE0 suivre")), /*#__PURE__*/React.createElement("div", {
    className: "docrow"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ic"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "receipt"
  })), /*#__PURE__*/React.createElement("div", {
    className: "meta"
  }, /*#__PURE__*/React.createElement("div", {
    className: "id"
  }, "FAC-2025-0143"), /*#__PURE__*/React.createElement("div", {
    className: "who"
  }, "Studio Marius")), /*#__PURE__*/React.createElement("div", {
    className: "amt"
  }, "3 600 \u20AC"), /*#__PURE__*/React.createElement("span", {
    className: "chip chip-paid st"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "check"
  }), " Pay\xE9e")), /*#__PURE__*/React.createElement("div", {
    className: "docrow"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ic"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "file-text"
  })), /*#__PURE__*/React.createElement("div", {
    className: "meta"
  }, /*#__PURE__*/React.createElement("div", {
    className: "id"
  }, "DEV-2025-021"), /*#__PURE__*/React.createElement("div", {
    className: "who"
  }, "Atelier Lupin")), /*#__PURE__*/React.createElement("div", {
    className: "amt"
  }, "5 100 \u20AC"), /*#__PURE__*/React.createElement("span", {
    className: "chip chip-accepted st"
  }, "Accept\xE9")), /*#__PURE__*/React.createElement("div", {
    className: "docrow"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ic"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "receipt"
  })), /*#__PURE__*/React.createElement("div", {
    className: "meta"
  }, /*#__PURE__*/React.createElement("div", {
    className: "id"
  }, "FAC-2025-0140"), /*#__PURE__*/React.createElement("div", {
    className: "who"
  }, "Maison Vauban")), /*#__PURE__*/React.createElement("div", {
    className: "amt"
  }, "1 240 \u20AC"), /*#__PURE__*/React.createElement("span", {
    className: "chip chip-late st"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "clock"
  }), " En retard"))))));
}

// ---- Floating satellites around the hero window --------------------------
function MiniAmount() {
  return /*#__PURE__*/React.createElement("div", {
    className: "minicard",
    style: {
      width: 196
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "row"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ic",
    style: {
      background: "var(--success-subtle)",
      color: "var(--success-fg)"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "banknote"
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "lab"
  }, "Encaiss\xE9 aujourd\u2019hui"), /*#__PURE__*/React.createElement("div", {
    className: "big"
  }, "+ 3 600,00 \u20AC"))));
}
function MiniInvoicePaid() {
  return /*#__PURE__*/React.createElement("div", {
    className: "minicard",
    style: {
      width: 210
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "row",
    style: {
      marginBottom: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "ic",
    style: {
      background: "var(--brand-subtle)",
      color: "var(--brand-fg)"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "receipt"
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "ttl mono",
    style: {
      fontSize: 13
    }
  }, "FAC-2025-0143"), /*#__PURE__*/React.createElement("div", {
    className: "sub"
  }, "Studio Marius")), /*#__PURE__*/React.createElement("span", {
    className: "chip chip-paid",
    style: {
      marginLeft: "auto"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "check"
  }), " Pay\xE9e")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "baseline"
    }
  }, /*#__PURE__*/React.createElement("span", {
    className: "sub"
  }, "Total TTC"), /*#__PURE__*/React.createElement("span", {
    className: "mono",
    style: {
      fontWeight: 700,
      fontSize: 16,
      color: "var(--text-strong)"
    }
  }, "3 600,00 \u20AC")));
}
function MiniQuoteAccepted() {
  return /*#__PURE__*/React.createElement("div", {
    className: "minicard",
    style: {
      width: 200
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "row"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ic",
    style: {
      background: "var(--brand-subtle)",
      color: "var(--brand-fg)"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "file-check"
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "ttl"
  }, "Devis accept\xE9"), /*#__PURE__*/React.createElement("div", {
    className: "sub mono"
  }, "DEV-2025-021 \xB7 5 100 \u20AC"))));
}
function MiniReminder() {
  return /*#__PURE__*/React.createElement("div", {
    className: "minicard",
    style: {
      width: 214
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "row"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ic",
    style: {
      background: "var(--warning-subtle)",
      color: "var(--warning-fg)"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "bell"
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "ttl"
  }, "Relance programm\xE9e"), /*#__PURE__*/React.createElement("div", {
    className: "sub"
  }, "Maison Vauban \xB7 dans 2 jours"))));
}

// ---- A4-style document paper (PDF preview look) --------------------------
function PaperDoc({
  accent = "var(--brand)",
  name = "Atelier Dubois",
  tag = "Facture",
  total = "3 600,00 €",
  lines = 4,
  style
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "paper",
    style: style
  }, /*#__PURE__*/React.createElement("div", {
    className: "pcap",
    style: {
      background: accent
    }
  }), /*#__PURE__*/React.createElement("div", {
    className: "pbody"
  }, /*#__PURE__*/React.createElement("div", {
    className: "pbrand"
  }, /*#__PURE__*/React.createElement("div", {
    className: "nm"
  }, name), /*#__PURE__*/React.createElement("div", {
    className: "tag",
    style: {
      color: accent
    }
  }, tag)), /*#__PURE__*/React.createElement("div", {
    className: "lines"
  }, Array.from({
    length: lines
  }).map((_, i) => /*#__PURE__*/React.createElement("i", {
    key: i,
    style: {
      width: [82, 96, 70, 88, 60][i % 5] + "%"
    }
  }))), /*#__PURE__*/React.createElement("div", {
    className: "ptot"
  }, /*#__PURE__*/React.createElement("span", {
    className: "l"
  }, "Total TTC"), /*#__PURE__*/React.createElement("span", {
    className: "v"
  }, total))));
}

// ---- Document settings editor (docs section) -----------------------------
function SettingsCard() {
  return /*#__PURE__*/React.createElement("div", {
    className: "settings-card"
  }, /*#__PURE__*/React.createElement("div", {
    className: "sh"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "palette"
  }), " Apparence du document"), /*#__PURE__*/React.createElement("div", {
    className: "field"
  }, /*#__PURE__*/React.createElement("span", null, "Couleur principale"), /*#__PURE__*/React.createElement("div", {
    className: "swatches"
  }, /*#__PURE__*/React.createElement("i", {
    className: "on",
    style: {
      background: "var(--brand)"
    }
  }), /*#__PURE__*/React.createElement("i", {
    style: {
      background: "var(--ota-electric)"
    }
  }), /*#__PURE__*/React.createElement("i", {
    style: {
      background: "var(--violet-500)"
    }
  }), /*#__PURE__*/React.createElement("i", {
    style: {
      background: "#1a2230"
    }
  }))), /*#__PURE__*/React.createElement("div", {
    className: "field"
  }, /*#__PURE__*/React.createElement("span", null, "Logo"), /*#__PURE__*/React.createElement("span", {
    className: "mono",
    style: {
      color: "var(--text-body)"
    }
  }, "atelier-dubois.svg")), /*#__PURE__*/React.createElement("div", {
    className: "field"
  }, /*#__PURE__*/React.createElement("span", null, "Bon pour accord"), /*#__PURE__*/React.createElement("div", {
    className: "tog"
  })), /*#__PURE__*/React.createElement("div", {
    className: "field"
  }, /*#__PURE__*/React.createElement("span", null, "Conditions de r\xE8glement"), /*#__PURE__*/React.createElement("div", {
    className: "tog"
  })));
}

// ---- Activity kanban ------------------------------------------------------
const KANBAN = [{
  t: "Brouillon",
  c: "var(--gray-400)",
  items: [{
    id: "DEV-2025-024",
    w: "Refonte site",
    a: "—",
    av: "BL"
  }]
}, {
  t: "Envoyé",
  c: "var(--blue-500)",
  items: [{
    id: "DEV-2025-023",
    w: "Audit SEO",
    a: "1 800 €",
    av: "MV"
  }, {
    id: "DEV-2025-022",
    w: "Pack identité",
    a: "2 400 €",
    av: "SK"
  }]
}, {
  t: "Accepté",
  c: "var(--brand)",
  items: [{
    id: "DEV-2025-021",
    w: "Atelier Lupin",
    a: "5 100 €",
    av: "AL"
  }]
}, {
  t: "Payé",
  c: "var(--success)",
  items: [{
    id: "FAC-2025-0143",
    w: "Studio Marius",
    a: "3 600 €",
    av: "ST"
  }, {
    id: "FAC-2025-0142",
    w: "Café Pinson",
    a: "960 €",
    av: "CP"
  }]
}];
function ActivityKanban() {
  return /*#__PURE__*/React.createElement("div", {
    className: "card",
    style: {
      padding: 18,
      borderRadius: 20
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 4,
      padding: "0 2px 14px"
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      fontWeight: 700,
      letterSpacing: ".07em",
      textTransform: "uppercase",
      color: "var(--text-subtle)"
    }
  }, "Pipeline"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 16,
      fontWeight: 600,
      color: "var(--text-strong)",
      marginTop: 3
    }
  }, "Devis & factures")), /*#__PURE__*/React.createElement("div", {
    className: "pill"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "search"
  }), " Rechercher")), /*#__PURE__*/React.createElement("div", {
    className: "kanban"
  }, KANBAN.map(col => /*#__PURE__*/React.createElement("div", {
    className: "kcol",
    key: col.t
  }, /*#__PURE__*/React.createElement("div", {
    className: "kh"
  }, /*#__PURE__*/React.createElement("span", {
    className: "kt"
  }, /*#__PURE__*/React.createElement("span", {
    className: "d",
    style: {
      background: col.c
    }
  }), col.t), /*#__PURE__*/React.createElement("span", {
    className: "kn"
  }, col.items.length)), col.items.map(it => /*#__PURE__*/React.createElement("div", {
    className: "kcard",
    key: it.id
  }, /*#__PURE__*/React.createElement("div", {
    className: "kid"
  }, it.id), /*#__PURE__*/React.createElement("div", {
    className: "kw"
  }, it.w), /*#__PURE__*/React.createElement("div", {
    className: "kf"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ka"
  }, it.a), /*#__PURE__*/React.createElement("span", {
    className: "av"
  }, it.av))))))));
}

// ---- Otarie IA chat panel -------------------------------------------------
function AiChatPanel() {
  return /*#__PURE__*/React.createElement("div", {
    className: "ai-chat"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ach"
  }, /*#__PURE__*/React.createElement(OtarieHead, {
    size: 32
  }), /*#__PURE__*/React.createElement("div", {
    className: "nm"
  }, "Otarie IA"), /*#__PURE__*/React.createElement("div", {
    className: "st"
  }, /*#__PURE__*/React.createElement("span", {
    className: "d"
  }), " en ligne")), /*#__PURE__*/React.createElement("div", {
    className: "bubble user"
  }, "Qu\u2019est-ce que je dois traiter aujourd\u2019hui ?"), /*#__PURE__*/React.createElement("div", {
    className: "bubble ota"
  }, "Deux factures arrivent \xE0 \xE9ch\xE9ance cette semaine et le devis de Studio Nova attend une r\xE9ponse depuis 6 jours. Je peux pr\xE9parer les relances.", /*#__PURE__*/React.createElement("div", {
    className: "q"
  }, /*#__PURE__*/React.createElement("div", {
    className: "qid"
  }, "\xC0 traiter \xB7 28 juin"), /*#__PURE__*/React.createElement("div", {
    className: "ql"
  }, "2 factures \xE0 \xE9ch\xE9ance \xB7 1 devis en attente"), /*#__PURE__*/React.createElement("div", {
    className: "qa"
  }, "Studio Nova \xB7 DEV-2025-018 \xB7 4 200,00 \u20AC")), /*#__PURE__*/React.createElement("div", {
    className: "ai-actions"
  }, /*#__PURE__*/React.createElement("span", {
    className: "aa"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "bell"
  }), " Pr\xE9parer les relances"), /*#__PURE__*/React.createElement("span", {
    className: "aa"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "file-text"
  }), " Voir les documents"))), /*#__PURE__*/React.createElement("div", {
    className: "ai-composer"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ph"
  }, "Demandez \xE0 Otarie\u2026"), /*#__PURE__*/React.createElement("div", {
    className: "send"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "send",
    size: 16
  }))));
}
Object.assign(window, {
  RevenueChart,
  ProductWindow,
  MiniAmount,
  MiniInvoicePaid,
  MiniQuoteAccepted,
  MiniReminder,
  PaperDoc,
  SettingsCard,
  ActivityKanban,
  AiChatPanel
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "landing/mockups.jsx", error: String((e && e.message) || e) }); }

// landing/sections-bottom.jsx
try { (() => {
/* ===========================================================================
   OtaBill — Bottom sections: Otarie IA, Benefits, Audience, Pricing, FAQ,
   Final CTA, Footer
   =========================================================================== */

function AiAssistant() {
  return /*#__PURE__*/React.createElement("section", {
    className: "band section",
    id: "otarie"
  }, /*#__PURE__*/React.createElement("div", {
    className: "shell"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ai-band reveal"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ai-halo"
  }), /*#__PURE__*/React.createElement("div", {
    className: "ai-grid"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
    className: "eyebrow"
  }, /*#__PURE__*/React.createElement("span", {
    className: "dot"
  }), AI.eyebrow), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 16
    }
  }, /*#__PURE__*/React.createElement(Headline, {
    lines: AI.title,
    em: AI.titleEm,
    className: "md"
  })), /*#__PURE__*/React.createElement("p", {
    className: "lede",
    style: {
      marginTop: 18
    }
  }, AI.subtitle), /*#__PURE__*/React.createElement("div", {
    className: "ai-feats"
  }, AI.feats.map(f => /*#__PURE__*/React.createElement("div", {
    className: "ai-feat",
    key: f.text
  }, /*#__PURE__*/React.createElement("span", {
    className: "ic"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: f.icon
  })), /*#__PURE__*/React.createElement("span", null, f.text))))), /*#__PURE__*/React.createElement("div", {
    className: "ai-chat-col reveal d1"
  }, /*#__PURE__*/React.createElement("figure", {
    className: "shot shot-bare ai-shot"
  }, /*#__PURE__*/React.createElement("img", {
    src: "assets/nd-otarie-bar-cut.png",
    loading: "lazy",
    alt: "Otarie IA, le copilote d\u2019OtaBill : d\xE9crivez ce dont vous avez besoin et Otarie pr\xE9pare devis, factures, relances et r\xE9sum\xE9s d\u2019activit\xE9."
  })))))));
}
function Benefits() {
  const b = BENEFITS.items;
  return /*#__PURE__*/React.createElement("section", {
    className: "band cream section",
    id: "fonctionnalites"
  }, /*#__PURE__*/React.createElement("div", {
    className: "shell"
  }, /*#__PURE__*/React.createElement("div", {
    className: "section-head center reveal"
  }, /*#__PURE__*/React.createElement("span", {
    className: "eyebrow"
  }, /*#__PURE__*/React.createElement("span", {
    className: "dot"
  }), BENEFITS.eyebrow), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 16
    }
  }, /*#__PURE__*/React.createElement(Headline, {
    lines: BENEFITS.title,
    em: BENEFITS.titleEm
  }))), /*#__PURE__*/React.createElement("div", {
    className: "benefits"
  }, /*#__PURE__*/React.createElement("article", {
    className: "ben b-lg reveal"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ic",
    style: {
      background: TONES[b[0].tone].bg,
      color: TONES[b[0].tone].fg
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: b[0].icon,
    size: 21
  })), /*#__PURE__*/React.createElement("h3", null, b[0].h), /*#__PURE__*/React.createElement("p", null, b[0].p), /*#__PURE__*/React.createElement("div", {
    className: "ben-metric"
  }, /*#__PURE__*/React.createElement("span", {
    className: "n"
  }, b[0].metric.n), /*#__PURE__*/React.createElement("span", {
    className: "u"
  }, b[0].metric.u)), /*#__PURE__*/React.createElement("div", {
    className: "ben-vis",
    style: {
      marginTop: 22
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "card",
    style: {
      padding: 14,
      borderRadius: 14
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      gap: 10,
      marginBottom: 10
    }
  }, /*#__PURE__*/React.createElement(OtarieHead, {
    size: 26
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12.5,
      color: "var(--text-muted)"
    }
  }, "Otarie a pr\xE9rempli ce devis depuis le pr\xE9c\xE9dent")), /*#__PURE__*/React.createElement(RevenueChart, {
    height: 56,
    accent: "var(--brand)"
  })))), [b[1], b[2], b[3]].map((it, idx) => /*#__PURE__*/React.createElement("article", {
    className: "ben b-sm reveal d" + (idx + 1),
    key: it.h
  }, /*#__PURE__*/React.createElement("span", {
    className: "ic",
    style: {
      background: TONES[it.tone].bg,
      color: TONES[it.tone].fg
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: it.icon,
    size: 21
  })), /*#__PURE__*/React.createElement("h3", null, it.h), /*#__PURE__*/React.createElement("p", null, it.p))))));
}
function Audience() {
  return /*#__PURE__*/React.createElement("section", {
    className: "band section",
    id: "ressources"
  }, /*#__PURE__*/React.createElement("div", {
    className: "shell"
  }, /*#__PURE__*/React.createElement("div", {
    className: "section-head center reveal"
  }, /*#__PURE__*/React.createElement("span", {
    className: "eyebrow"
  }, /*#__PURE__*/React.createElement("span", {
    className: "dot"
  }), AUDIENCE.eyebrow), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 16
    }
  }, /*#__PURE__*/React.createElement(Headline, {
    lines: AUDIENCE.title,
    em: AUDIENCE.titleEm
  }))), /*#__PURE__*/React.createElement("div", {
    className: "aud-grid"
  }, AUDIENCE.profiles.map((p, i) => {
    const t = TONES[p.tone];
    return /*#__PURE__*/React.createElement("article", {
      className: "aud reveal d" + (i % 3 + 1),
      key: p.h
    }, /*#__PURE__*/React.createElement("span", {
      className: "ic",
      style: {
        background: t.bg,
        color: t.fg
      }
    }, /*#__PURE__*/React.createElement(Icon, {
      name: p.icon,
      size: 24
    })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h4", null, p.h), /*#__PURE__*/React.createElement("p", null, p.p)));
  }))));
}
function Pricing() {
  return /*#__PURE__*/React.createElement("section", {
    className: "band cream section",
    id: "tarifs"
  }, /*#__PURE__*/React.createElement("div", {
    className: "shell"
  }, /*#__PURE__*/React.createElement("div", {
    className: "section-head center reveal"
  }, /*#__PURE__*/React.createElement("span", {
    className: "eyebrow"
  }, /*#__PURE__*/React.createElement("span", {
    className: "dot"
  }), PRICING.eyebrow), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 16
    }
  }, /*#__PURE__*/React.createElement(Headline, {
    lines: PRICING.title,
    em: PRICING.titleEm
  }))), /*#__PURE__*/React.createElement("div", {
    className: "price-grid"
  }, PRICING.plans.map(plan => /*#__PURE__*/React.createElement("article", {
    className: "plan" + (plan.featured ? " feat" : "") + " reveal",
    key: plan.name
  }, plan.tag ? /*#__PURE__*/React.createElement("span", {
    className: "ptag"
  }, plan.tag) : null, /*#__PURE__*/React.createElement("div", {
    className: "pname"
  }, plan.name), /*#__PURE__*/React.createElement("div", {
    className: "pdesc"
  }, plan.desc), /*#__PURE__*/React.createElement("div", {
    className: "pprice"
  }, plan.price !== null ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
    className: "amt"
  }, plan.price), /*#__PURE__*/React.createElement("span", {
    className: "per"
  }, plan.per)) : /*#__PURE__*/React.createElement("span", {
    className: "custom"
  }, plan.custom)), /*#__PURE__*/React.createElement("ul", {
    className: "pfeat"
  }, plan.features.map(f => /*#__PURE__*/React.createElement("li", {
    key: f
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "check",
    size: 17
  }), " ", f))), /*#__PURE__*/React.createElement("a", {
    href: "#",
    className: "btn btn-block pbtn " + (plan.featured ? "btn-primary" : "btn-ghost")
  }, plan.cta)))), /*#__PURE__*/React.createElement("p", {
    className: "price-note"
  }, PRICING.subtitle)));
}
function FaqItem({
  item,
  open,
  onToggle,
  idx
}) {
  const ref = React.useRef(null);
  return /*#__PURE__*/React.createElement("div", {
    className: "faq-item" + (open ? " open" : "")
  }, /*#__PURE__*/React.createElement("button", {
    className: "faq-q",
    onClick: onToggle,
    "aria-expanded": open,
    "aria-controls": "faq-a-" + idx
  }, /*#__PURE__*/React.createElement("span", {
    className: "qt"
  }, item.q), /*#__PURE__*/React.createElement("span", {
    className: "qi"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "plus",
    size: 16
  }))), /*#__PURE__*/React.createElement("div", {
    className: "faq-a",
    id: "faq-a-" + idx,
    style: {
      maxHeight: open && ref.current ? ref.current.scrollHeight + "px" : 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "inner",
    ref: ref
  }, item.a)));
}
function Faq() {
  const [open, setOpen] = React.useState(0);
  return /*#__PURE__*/React.createElement("section", {
    className: "band section"
  }, /*#__PURE__*/React.createElement("div", {
    className: "shell"
  }, /*#__PURE__*/React.createElement("div", {
    className: "faq-grid"
  }, /*#__PURE__*/React.createElement("div", {
    className: "reveal"
  }, /*#__PURE__*/React.createElement("span", {
    className: "eyebrow"
  }, /*#__PURE__*/React.createElement("span", {
    className: "dot"
  }), FAQ.eyebrow), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 16
    }
  }, /*#__PURE__*/React.createElement(Headline, {
    lines: FAQ.title,
    em: FAQ.titleEm,
    className: "md"
  }))), /*#__PURE__*/React.createElement("div", {
    className: "faq-list reveal d1"
  }, FAQ.items.map((item, i) => /*#__PURE__*/React.createElement(FaqItem, {
    key: i,
    idx: i,
    item: item,
    open: open === i,
    onToggle: () => setOpen(open === i ? -1 : i)
  }))))));
}
function FinalCta() {
  return /*#__PURE__*/React.createElement("section", {
    className: "band tight section"
  }, /*#__PURE__*/React.createElement("div", {
    className: "shell"
  }, /*#__PURE__*/React.createElement("div", {
    className: "final reveal"
  }, /*#__PURE__*/React.createElement("div", {
    className: "f-halo"
  }), /*#__PURE__*/React.createElement("div", {
    className: "final-inner"
  }, /*#__PURE__*/React.createElement(Headline, {
    lines: FINAL.title,
    em: FINAL.titleEm
  }), /*#__PURE__*/React.createElement("p", {
    className: "lede"
  }, FINAL.subtitle), /*#__PURE__*/React.createElement("div", {
    className: "f-cta"
  }, /*#__PURE__*/React.createElement("a", {
    href: "#tarifs",
    className: "btn btn-primary btn-lg"
  }, FINAL.cta, " ", /*#__PURE__*/React.createElement(Icon, {
    name: "arrow-right",
    size: 18
  })), /*#__PURE__*/React.createElement("a", {
    href: "#workflow",
    className: "btn btn-lg",
    style: {
      background: "rgba(255,255,255,.1)",
      color: "#fff",
      border: "1px solid rgba(255,255,255,.2)"
    }
  }, "Voir comment \xE7a fonctionne"))), /*#__PURE__*/React.createElement("div", {
    className: "f-window"
  }, /*#__PURE__*/React.createElement("div", {
    className: "f-mascot"
  }, /*#__PURE__*/React.createElement("img", {
    src: "assets/otarie-wave.png",
    alt: "Otarie vous souhaite la bienvenue",
    loading: "lazy"
  })), /*#__PURE__*/React.createElement(ProductWindow, null)))));
}
function Footer() {
  return /*#__PURE__*/React.createElement("footer", {
    className: "footer"
  }, /*#__PURE__*/React.createElement("div", {
    className: "shell"
  }, /*#__PURE__*/React.createElement("div", {
    className: "footer-grid"
  }, /*#__PURE__*/React.createElement("div", {
    className: "fbrand"
  }, /*#__PURE__*/React.createElement("a", {
    href: "#top",
    className: "brand"
  }, /*#__PURE__*/React.createElement(OtaBillMark, {
    size: 30,
    radius: 9
  }), " OtaBill"), /*#__PURE__*/React.createElement("p", null, "La facturation et le suivi de votre activit\xE9, r\xE9unis dans un outil clair, avec Otarie IA comme copilote.")), FOOTER.cols.map(col => /*#__PURE__*/React.createElement("div", {
    className: "fcol",
    key: col.h
  }, /*#__PURE__*/React.createElement("h5", null, col.h), col.links.map(l => /*#__PURE__*/React.createElement("a", {
    href: "#",
    key: l
  }, l)))))), /*#__PURE__*/React.createElement("div", {
    className: "footer-bottom"
  }, /*#__PURE__*/React.createElement("span", {
    className: "sig"
  }, FOOTER.signature), /*#__PURE__*/React.createElement("span", {
    className: "meta"
  }, "\xA9 ", new Date().getFullYear(), " OtaBill \xB7 Fait en France")));
}
Object.assign(window, {
  AiAssistant,
  Benefits,
  Audience,
  Pricing,
  Faq,
  FinalCta,
  Footer
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "landing/sections-bottom.jsx", error: String((e && e.message) || e) }); }

// landing/sections-mid.jsx
try { (() => {
/* ===========================================================================
   OtaBill — Mid sections: Transition, Workflow, Documents, Activity
   =========================================================================== */

// Heading helper: renders the multi-line title with the emphasised line in italic serif.
function Headline({
  lines,
  em,
  className
}) {
  return /*#__PURE__*/React.createElement("h2", {
    className: "display " + (className || "lg")
  }, lines.map((line, i) => /*#__PURE__*/React.createElement(React.Fragment, {
    key: i
  }, line === em ? /*#__PURE__*/React.createElement("em", null, line) : line, i < lines.length - 1 ? /*#__PURE__*/React.createElement("br", null) : null)));
}
function Transition() {
  return /*#__PURE__*/React.createElement("section", {
    className: "band cream section",
    id: "produit"
  }, /*#__PURE__*/React.createElement("div", {
    className: "shell"
  }, /*#__PURE__*/React.createElement("div", {
    className: "statement"
  }, /*#__PURE__*/React.createElement("div", {
    className: "reveal"
  }, /*#__PURE__*/React.createElement("span", {
    className: "eyebrow"
  }, /*#__PURE__*/React.createElement("span", {
    className: "dot"
  }), "Tout au m\xEAme endroit"), /*#__PURE__*/React.createElement("p", {
    className: "big",
    style: {
      marginTop: 18
    }
  }, "Une entreprise bien g\xE9r\xE9e ne devrait pas d\xE9pendre de ", /*#__PURE__*/React.createElement("em", null, "cinq outils"), " et trois feuilles Excel.")), /*#__PURE__*/React.createElement("div", {
    className: "side reveal d1"
  }, /*#__PURE__*/React.createElement("p", null, "OtaBill r\xE9unit la cr\xE9ation de vos documents, le suivi commercial et la gestion des paiements dans une seule interface. Vous arr\xEAtez de jongler \u2014 vous voyez clair."), /*#__PURE__*/React.createElement("div", {
    className: "capgrid"
  }, CAPABILITIES.map(c => {
    const t = TONES[c.tone];
    return /*#__PURE__*/React.createElement("div", {
      className: "capitem",
      key: c.name
    }, /*#__PURE__*/React.createElement("span", {
      className: "ic",
      style: {
        background: t.bg,
        color: t.fg
      }
    }, /*#__PURE__*/React.createElement(Icon, {
      name: c.icon
    })), /*#__PURE__*/React.createElement("span", {
      className: "nm"
    }, c.name));
  }))))));
}
function Workflow() {
  const [active, setActive] = React.useState(0);
  const ref = React.useRef(null);

  // advance the highlighted step on a calm loop while the section is on screen
  React.useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    let timer = null;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        timer = setInterval(() => setActive(a => (a + 1) % WORKFLOW.steps.length), 2200);
      } else if (timer) {
        clearInterval(timer);
        timer = null;
      }
    }, {
      threshold: 0.3
    });
    if (ref.current) io.observe(ref.current);
    return () => {
      if (timer) clearInterval(timer);
      io.disconnect();
    };
  }, []);
  const step = WORKFLOW.steps[active];
  const docState = [{
    chip: "chip-draft",
    label: "Brouillon",
    icon: null
  }, {
    chip: "chip-sent",
    label: "Envoyé",
    icon: null
  }, {
    chip: "chip-accepted",
    label: "Accepté",
    icon: null
  }, {
    chip: "chip-accepted",
    label: "→ Facture",
    icon: "repeat"
  }, {
    chip: "chip-paid",
    label: "Payée",
    icon: "check"
  }][active];
  return /*#__PURE__*/React.createElement("section", {
    className: "band section",
    id: "workflow",
    ref: ref
  }, /*#__PURE__*/React.createElement("div", {
    className: "shell"
  }, /*#__PURE__*/React.createElement("div", {
    className: "section-head reveal"
  }, /*#__PURE__*/React.createElement("span", {
    className: "eyebrow"
  }, /*#__PURE__*/React.createElement("span", {
    className: "dot"
  }), WORKFLOW.eyebrow), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 16
    }
  }, /*#__PURE__*/React.createElement(Headline, {
    lines: WORKFLOW.title,
    em: WORKFLOW.titleEm
  })), /*#__PURE__*/React.createElement("p", {
    className: "lede"
  }, WORKFLOW.subtitle)), /*#__PURE__*/React.createElement("div", {
    className: "workflow-grid"
  }, /*#__PURE__*/React.createElement("div", {
    className: "steps reveal"
  }, WORKFLOW.steps.map((s, i) => /*#__PURE__*/React.createElement("button", {
    key: s.n,
    className: "step" + (i === active ? " on" : ""),
    onClick: () => setActive(i),
    style: {
      background: "none",
      border: "none",
      textAlign: "left",
      width: "100%",
      padding: "16px 0"
    },
    "aria-pressed": i === active
  }, /*#__PURE__*/React.createElement("span", {
    className: "num"
  }, i + 1), /*#__PURE__*/React.createElement("span", {
    className: "stxt"
  }, /*#__PURE__*/React.createElement("h4", null, s.h), /*#__PURE__*/React.createElement("p", null, s.p))))), /*#__PURE__*/React.createElement("div", {
    className: "workflow-vis reveal d1"
  }, /*#__PURE__*/React.createElement("div", {
    className: "card",
    style: {
      padding: 24,
      borderRadius: 22,
      background: "var(--surface)",
      position: "relative",
      overflow: "hidden"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: "absolute",
      inset: 0,
      background: "radial-gradient(120% 100% at 80% 0%, var(--brand-subtle), transparent 60%)",
      pointerEvents: "none"
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      position: "relative"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 18
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "mono",
    style: {
      fontSize: 13,
      color: "var(--text-muted)"
    }
  }, "DEV-2025-021"), /*#__PURE__*/React.createElement("span", {
    className: "chip " + docState.chip,
    style: {
      height: 28,
      fontSize: 13,
      transition: "all .4s var(--ease-out)"
    }
  }, docState.icon ? /*#__PURE__*/React.createElement(Icon, {
    name: docState.icon,
    size: 14
  }) : null, docState.label)), /*#__PURE__*/React.createElement(PaperDoc, {
    style: {
      width: "100%",
      boxShadow: "var(--shadow-md)"
    },
    name: "Atelier Lupin",
    tag: active >= 3 ? "Facture" : "Devis",
    total: "5 100,00 \u20AC",
    accent: "var(--brand)",
    lines: 5
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 18,
      display: "flex",
      alignItems: "center",
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("span", {
    className: "num",
    style: {
      width: 30,
      height: 30,
      borderRadius: "50%",
      background: "var(--brand)",
      color: "#fff",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: "var(--font-mono)",
      fontSize: 13,
      fontWeight: 600,
      flex: "none"
    }
  }, active + 1), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14.5,
      fontWeight: 500,
      color: "var(--text-strong)"
    }
  }, step.h))))))));
}
function Documents() {
  return /*#__PURE__*/React.createElement("section", {
    className: "band cream section",
    id: "documents"
  }, /*#__PURE__*/React.createElement("div", {
    className: "shell"
  }, /*#__PURE__*/React.createElement("div", {
    className: "docs-grid"
  }, /*#__PURE__*/React.createElement("div", {
    className: "reveal"
  }, /*#__PURE__*/React.createElement("span", {
    className: "eyebrow"
  }, /*#__PURE__*/React.createElement("span", {
    className: "dot"
  }), DOCS.eyebrow), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 16
    }
  }, /*#__PURE__*/React.createElement(Headline, {
    lines: DOCS.title,
    em: DOCS.titleEm
  })), /*#__PURE__*/React.createElement("p", {
    className: "lede",
    style: {
      marginTop: 18
    }
  }, DOCS.subtitle), /*#__PURE__*/React.createElement("div", {
    className: "opt-list"
  }, DOCS.options.map(o => /*#__PURE__*/React.createElement("span", {
    className: "opt",
    key: o.label
  }, o.type === "swatch" ? /*#__PURE__*/React.createElement("span", {
    className: "sw",
    style: {
      background: o.color
    }
  }) : /*#__PURE__*/React.createElement(Icon, {
    name: o.icon
  }), o.label)))), /*#__PURE__*/React.createElement("div", {
    className: "reveal d1"
  }, /*#__PURE__*/React.createElement("figure", {
    className: "shot shot-bare shot-editor"
  }, /*#__PURE__*/React.createElement("img", {
    src: "assets/nd-editor-cut.png",
    loading: "lazy",
    alt: "\xC9diteur de devis OtaBill avec aper\xE7u PDF en temps r\xE9el : logo, couleurs de marque, lignes de prestations et total TTC."
  }))))));
}
function Activity() {
  return /*#__PURE__*/React.createElement("section", {
    className: "band section",
    id: "suivi"
  }, /*#__PURE__*/React.createElement("div", {
    className: "shell"
  }, /*#__PURE__*/React.createElement("div", {
    className: "section-head reveal"
  }, /*#__PURE__*/React.createElement("span", {
    className: "eyebrow"
  }, /*#__PURE__*/React.createElement("span", {
    className: "dot"
  }), ACTIVITY.eyebrow), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 16
    }
  }, /*#__PURE__*/React.createElement(Headline, {
    lines: ACTIVITY.title,
    em: ACTIVITY.titleEm
  })), /*#__PURE__*/React.createElement("p", {
    className: "lede"
  }, ACTIVITY.subtitle)), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 48
    },
    className: "reveal d1"
  }, /*#__PURE__*/React.createElement("div", {
    className: "activity-layout"
  }, /*#__PURE__*/React.createElement("figure", {
    className: "shot shot-bare shot-phone"
  }, /*#__PURE__*/React.createElement("img", {
    src: "assets/nd-phone-cut.png",
    loading: "lazy",
    alt: "OtaBill sur mobile : chiffre d\u2019affaires encaiss\xE9, encours, factures cl\xE9s et relances \xE0 envoyer."
  })), /*#__PURE__*/React.createElement("div", {
    className: "activity-side"
  }, /*#__PURE__*/React.createElement("div", {
    className: "mini-kpi"
  }, /*#__PURE__*/React.createElement("div", {
    className: "l"
  }, "Encaiss\xE9 ce mois"), /*#__PURE__*/React.createElement("div", {
    className: "v"
  }, "28 940 \u20AC")), /*#__PURE__*/React.createElement("div", {
    className: "mini-kpi"
  }, /*#__PURE__*/React.createElement("div", {
    className: "l"
  }, "\xC0 encaisser"), /*#__PURE__*/React.createElement("div", {
    className: "v"
  }, "4 580 \u20AC ", /*#__PURE__*/React.createElement("small", null, "\xB7 6 factures"))), /*#__PURE__*/React.createElement("div", {
    className: "mini-kpi"
  }, /*#__PURE__*/React.createElement("div", {
    className: "l"
  }, "Devis en attente"), /*#__PURE__*/React.createElement("div", {
    className: "v"
  }, "6 ", /*#__PURE__*/React.createElement("small", null, "\xB7 2 340 \u20AC"))), /*#__PURE__*/React.createElement("div", {
    className: "mini-kpi"
  }, /*#__PURE__*/React.createElement("div", {
    className: "l"
  }, "Clients actifs"), /*#__PURE__*/React.createElement("div", {
    className: "v"
  }, "42 ", /*#__PURE__*/React.createElement("small", null, "\xB7 +8 ce mois"))))))));
}
Object.assign(window, {
  Headline,
  Transition,
  Workflow,
  Documents,
  Activity
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "landing/sections-mid.jsx", error: String((e && e.message) || e) }); }

// landing/sections-top.jsx
try { (() => {
/* ===========================================================================
   OtaBill — Top sections: Announcement, Navbar, Hero
   =========================================================================== */

function Announcement() {
  return /*#__PURE__*/React.createElement("div", {
    className: "announce"
  }, /*#__PURE__*/React.createElement("a", {
    href: ANNOUNCE.href
  }, /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("strong", null, ANNOUNCE.text), " \u2014 ", ANNOUNCE.cta), /*#__PURE__*/React.createElement("span", {
    className: "go"
  }, "Rejoindre ", /*#__PURE__*/React.createElement(Icon, {
    name: "arrow-right",
    size: 14
  }))));
}
function Navbar({
  theme,
  onToggleTheme,
  onOpenMenu
}) {
  const [scrolled, setScrolled] = React.useState(false);
  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll, {
      passive: true
    });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return /*#__PURE__*/React.createElement("div", {
    className: "nav-wrap"
  }, /*#__PURE__*/React.createElement("nav", {
    className: "nav" + (scrolled ? " scrolled" : ""),
    "aria-label": "Navigation principale"
  }, /*#__PURE__*/React.createElement("a", {
    href: "#top",
    className: "brand"
  }, /*#__PURE__*/React.createElement(OtaBillMark, {
    size: 30,
    radius: 9
  }), " OtaBill"), /*#__PURE__*/React.createElement("div", {
    className: "nav-links"
  }, NAV_LINKS.map(l => /*#__PURE__*/React.createElement("a", {
    key: l.href,
    href: l.href
  }, l.label))), /*#__PURE__*/React.createElement("div", {
    className: "nav-right"
  }, /*#__PURE__*/React.createElement("button", {
    className: "icon-btn",
    onClick: onToggleTheme,
    "aria-label": "Changer de th\xE8me"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: theme === "dark" ? "sun" : "moon"
  })), /*#__PURE__*/React.createElement("a", {
    href: "#",
    className: "nav-login"
  }, "Connexion"), /*#__PURE__*/React.createElement("a", {
    href: "#tarifs",
    className: "btn btn-primary btn-sm nav-cta"
  }, "Essayer OtaBill"), /*#__PURE__*/React.createElement("button", {
    className: "icon-btn nav-burger",
    onClick: onOpenMenu,
    "aria-label": "Ouvrir le menu"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "menu"
  })))));
}
function MobileMenu({
  open,
  onClose,
  theme,
  onToggleTheme
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "mobile-menu" + (open ? " open" : ""),
    "aria-hidden": !open
  }, /*#__PURE__*/React.createElement("div", {
    className: "mm-top"
  }, /*#__PURE__*/React.createElement("span", {
    className: "brand"
  }, /*#__PURE__*/React.createElement(OtaBillMark, {
    size: 30,
    radius: 9
  }), " OtaBill"), /*#__PURE__*/React.createElement("button", {
    className: "icon-btn",
    onClick: onClose,
    "aria-label": "Fermer le menu"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "x"
  }))), /*#__PURE__*/React.createElement("nav", null, NAV_LINKS.map(l => /*#__PURE__*/React.createElement("a", {
    key: l.href,
    href: l.href,
    onClick: onClose
  }, l.label)), /*#__PURE__*/React.createElement("a", {
    href: "#",
    onClick: onClose
  }, "Connexion")), /*#__PURE__*/React.createElement("div", {
    className: "mm-actions"
  }, /*#__PURE__*/React.createElement("button", {
    className: "btn btn-ghost btn-lg btn-block",
    onClick: onToggleTheme
  }, /*#__PURE__*/React.createElement(Icon, {
    name: theme === "dark" ? "sun" : "moon",
    size: 18
  }), " Th\xE8me ", theme === "dark" ? "clair" : "sombre"), /*#__PURE__*/React.createElement("a", {
    href: "#tarifs",
    className: "btn btn-primary btn-lg btn-block",
    onClick: onClose
  }, "Essayer gratuitement")));
}
function Hero() {
  const stageRef = React.useRef(null);

  // Smooth pointer-parallax across the layered scene. Each [data-depth] layer
  // glides toward the cursor by an amount proportional to its depth, on top of
  // its own CSS float — so the dashboard, podium and cards separate in space.
  React.useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || window.matchMedia("(max-width: 920px)").matches) return;
    const stage = stageRef.current;
    if (!stage) return;
    const layers = Array.from(stage.querySelectorAll("[data-depth]"));
    let raf = null,
      tx = 0,
      ty = 0,
      cx = 0,
      cy = 0;
    const loop = () => {
      cx += (tx - cx) * 0.07;
      cy += (ty - cy) * 0.07;
      for (const el of layers) {
        const dz = parseFloat(el.dataset.depth) || 0;
        const rot = el.dataset.tilt ? (cx * 1.4).toFixed(3) : "0";
        el.style.transform = "translate3d(" + (cx * dz).toFixed(2) + "px," + (cy * dz * 0.7).toFixed(2) + "px,0) rotateY(" + rot + "deg)";
      }
      raf = requestAnimationFrame(loop);
    };
    const onMove = e => {
      const r = stage.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
    };
    const onLeave = () => {
      tx = 0;
      ty = 0;
    };
    stage.addEventListener("mousemove", onMove);
    stage.addEventListener("mouseleave", onLeave);
    raf = requestAnimationFrame(loop);
    return () => {
      stage.removeEventListener("mousemove", onMove);
      stage.removeEventListener("mouseleave", onLeave);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  return /*#__PURE__*/React.createElement("header", {
    className: "hero section",
    id: "top"
  }, /*#__PURE__*/React.createElement("div", {
    className: "hero-bg"
  }, /*#__PURE__*/React.createElement("img", {
    src: "assets/hero-lake.png",
    alt: "",
    fetchpriority: "high"
  })), /*#__PURE__*/React.createElement("div", {
    className: "shell"
  }, /*#__PURE__*/React.createElement("div", {
    className: "hero-inner"
  }, /*#__PURE__*/React.createElement("span", {
    className: "eyebrow reveal"
  }, /*#__PURE__*/React.createElement("span", {
    className: "dot"
  }), HERO.eyebrow), /*#__PURE__*/React.createElement("h1", {
    className: "display xl reveal d1"
  }, HERO.title.map((line, i) => /*#__PURE__*/React.createElement(React.Fragment, {
    key: i
  }, line === HERO.titleEm ? /*#__PURE__*/React.createElement("em", null, line) : line, i < HERO.title.length - 1 ? /*#__PURE__*/React.createElement("br", null) : null))), /*#__PURE__*/React.createElement("p", {
    className: "lede reveal d2"
  }, HERO.subtitle), /*#__PURE__*/React.createElement("div", {
    className: "hero-cta reveal d2"
  }, /*#__PURE__*/React.createElement("a", {
    href: "#tarifs",
    className: "btn btn-primary btn-lg"
  }, HERO.primary, " ", /*#__PURE__*/React.createElement(Icon, {
    name: "arrow-right",
    size: 18
  })), /*#__PURE__*/React.createElement("a", {
    href: "#workflow",
    className: "btn btn-ghost btn-lg"
  }, HERO.secondary)), /*#__PURE__*/React.createElement("div", {
    className: "hero-assure reveal d3"
  }, HERO.assurances.map(a => /*#__PURE__*/React.createElement("span", {
    className: "item",
    key: a.text
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "check-circle",
    size: 17
  }), " ", a.text)))), /*#__PURE__*/React.createElement("div", {
    className: "hero-stage hero-scene reveal d2",
    ref: stageRef
  }, /*#__PURE__*/React.createElement("span", {
    className: "hero-glow",
    "aria-hidden": "true"
  }), /*#__PURE__*/React.createElement("div", {
    className: "hl hl-dash",
    "data-depth": "11",
    "data-tilt": "1"
  }, /*#__PURE__*/React.createElement("div", {
    className: "hl-enter e2"
  }, /*#__PURE__*/React.createElement("div", {
    className: "hl-float f-dash"
  }, /*#__PURE__*/React.createElement("img", {
    src: "assets/nd-dashboard-cut.png",
    width: "1554",
    height: "940",
    fetchpriority: "high",
    alt: "Tableau de bord OtaBill : chiffre d\u2019affaires encaiss\xE9, devis en attente, paiements re\xE7us et courbe de revenus sur 6 mois"
  })))), /*#__PURE__*/React.createElement("div", {
    className: "hl hl-card hl-devis",
    "data-depth": "42"
  }, /*#__PURE__*/React.createElement("div", {
    className: "hl-enter e3"
  }, /*#__PURE__*/React.createElement("div", {
    className: "hl-float f1"
  }, /*#__PURE__*/React.createElement("img", {
    src: "assets/nd-card-devis-cut.png",
    alt: "Devis accept\xE9 \u2014 DEV-2025-018, 4 320 \u20AC, sign\xE9 aujourd\u2019hui",
    loading: "lazy"
  })))), /*#__PURE__*/React.createElement("div", {
    className: "hl hl-card hl-paiement",
    "data-depth": "48"
  }, /*#__PURE__*/React.createElement("div", {
    className: "hl-enter e4"
  }, /*#__PURE__*/React.createElement("div", {
    className: "hl-float f2"
  }, /*#__PURE__*/React.createElement("img", {
    src: "assets/nd-card-paiement-cut.png",
    alt: "Paiement re\xE7u \u2014 Facture FAC-2025-041, 2 850 \u20AC",
    loading: "lazy"
  })))), /*#__PURE__*/React.createElement("div", {
    className: "hl hl-card hl-chart",
    "data-depth": "38"
  }, /*#__PURE__*/React.createElement("div", {
    className: "hl-enter e4"
  }, /*#__PURE__*/React.createElement("div", {
    className: "hl-float f3"
  }, /*#__PURE__*/React.createElement("img", {
    src: "assets/nd-chart-cut.png",
    alt: "Revenus sur 6 mois : 28 940 \u20AC, +18 % vs p\xE9riode pr\xE9c\xE9dente",
    loading: "lazy"
  })))))));
}
Object.assign(window, {
  Announcement,
  Navbar,
  MobileMenu,
  Hero
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "landing/sections-top.jsx", error: String((e && e.message) || e) }); }

// landing/themes.jsx
try { (() => {
/* ===========================================================================
   OtaBill — Landing theme palettes
   Each theme overrides the design-system BRAND tokens (accent only); surfaces,
   text and the coral AI identity stay intact. Light + dark variants per theme.
   Applied as inline custom properties on <html> (wins over stylesheet tokens).
   =========================================================================== */

const THEMES = {
  nebuleuse: {
    label: "Nébuleuse",
    swatch: ["#6E7DFF", "#9450E8", "#E0E3FC"],
    light: {
      brand: "#5A6AF0",
      brand2: "#9450E8",
      hover: "#4B5BE0",
      active: "#3F4FC8",
      subtle: "#EEF0FE",
      subtle2: "#E0E3FC",
      border: "#C7CCF7",
      fg: "#4B5BE0",
      on: "#FFFFFF",
      link: "#5A6AF0",
      ring: "rgba(90,106,240,.35)"
    },
    dark: {
      brand: "#6E7DFF",
      brand2: "#A06BFF",
      hover: "#8390FF",
      active: "#5867E6",
      subtle: "rgba(124,138,255,.15)",
      subtle2: "rgba(124,138,255,.24)",
      border: "rgba(124,138,255,.32)",
      fg: "#A6AFFF",
      on: "#0A0E22",
      link: "#AEB6FF",
      ring: "rgba(124,138,255,.45)"
    }
  },
  lagon: {
    label: "Lagon",
    swatch: ["#0E9C8A", "#0A6A61", "#D2F2EB"],
    light: {
      brand: "#0E9C8A",
      hover: "#0B8377",
      active: "#0A6A61",
      subtle: "#ECFAF6",
      subtle2: "#D2F2EB",
      border: "#A6E7DA",
      fg: "#0A6A61",
      on: "#FFFFFF",
      link: "#0B8377",
      ring: "rgba(14,156,138,.35)"
    },
    dark: {
      brand: "#20C7AC",
      hover: "#38D3BA",
      active: "#14A78F",
      subtle: "rgba(31,194,168,.14)",
      subtle2: "rgba(31,194,168,.22)",
      border: "rgba(31,194,168,.32)",
      fg: "#46D9C0",
      on: "#04201C",
      link: "#46D9C0",
      ring: "rgba(32,199,172,.45)"
    }
  },
  ocean: {
    label: "Océan",
    swatch: ["#2563EB", "#1D4FCB", "#DCE8FE"],
    light: {
      brand: "#2563EB",
      hover: "#1D4FCB",
      active: "#1A43AB",
      subtle: "#EEF3FF",
      subtle2: "#DCE8FE",
      border: "#BBD0FB",
      fg: "#1D4FCB",
      on: "#FFFFFF",
      link: "#2563EB",
      ring: "rgba(37,99,235,.35)"
    },
    dark: {
      brand: "#5288FF",
      hover: "#6E9BFF",
      active: "#3B6FE0",
      subtle: "rgba(82,136,255,.15)",
      subtle2: "rgba(82,136,255,.23)",
      border: "rgba(82,136,255,.33)",
      fg: "#84ABFF",
      on: "#06122B",
      link: "#84ABFF",
      ring: "rgba(82,136,255,.45)"
    }
  },
  indigo: {
    label: "Indigo",
    swatch: ["#6B5AE6", "#5847D4", "#E2DEFA"],
    light: {
      brand: "#6B5AE6",
      hover: "#5847D4",
      active: "#4A3BB8",
      subtle: "#EFEDFD",
      subtle2: "#E2DEFA",
      border: "#CBC3F4",
      fg: "#5847D4",
      on: "#FFFFFF",
      link: "#6B5AE6",
      ring: "rgba(107,90,230,.35)"
    },
    dark: {
      brand: "#8E7DF7",
      hover: "#A293FA",
      active: "#6F5DE0",
      subtle: "rgba(142,125,247,.16)",
      subtle2: "rgba(142,125,247,.24)",
      border: "rgba(142,125,247,.34)",
      fg: "#B0A4FB",
      on: "#120A2E",
      link: "#B0A4FB",
      ring: "rgba(142,125,247,.45)"
    }
  },
  emeraude: {
    label: "Émeraude",
    swatch: ["#0FA968", "#0C7A4A", "#CFF0DD"],
    light: {
      brand: "#0FA968",
      hover: "#0C9059",
      active: "#0A7647",
      subtle: "#E7F8EF",
      subtle2: "#CFF0DD",
      border: "#A3E2C0",
      fg: "#0C7A4A",
      on: "#FFFFFF",
      link: "#0C9059",
      ring: "rgba(15,169,104,.35)"
    },
    dark: {
      brand: "#25C988",
      hover: "#3FD699",
      active: "#18A86F",
      subtle: "rgba(37,201,136,.14)",
      subtle2: "rgba(37,201,136,.22)",
      border: "rgba(37,201,136,.32)",
      fg: "#4ADBA3",
      on: "#03251A",
      link: "#4ADBA3",
      ring: "rgba(37,201,136,.45)"
    }
  },
  aubergine: {
    label: "Aubergine",
    swatch: ["#9B3D8E", "#842F79", "#F5DEEF"],
    light: {
      brand: "#9B3D8E",
      hover: "#842F79",
      active: "#6E2563",
      subtle: "#FBEFF8",
      subtle2: "#F5DEEF",
      border: "#E8BEDD",
      fg: "#842F79",
      on: "#FFFFFF",
      link: "#9B3D8E",
      ring: "rgba(155,61,142,.35)"
    },
    dark: {
      brand: "#D472C2",
      hover: "#E089D2",
      active: "#B856A6",
      subtle: "rgba(212,114,194,.15)",
      subtle2: "rgba(212,114,194,.23)",
      border: "rgba(212,114,194,.33)",
      fg: "#E59BD7",
      on: "#2A0E24",
      link: "#E59BD7",
      ring: "rgba(212,114,194,.45)"
    }
  }
};
const THEME_IDS = Object.keys(THEMES);

// Map a chosen swatch array back to its theme id (for the TweakColor picker).
function themeIdFromSwatch(arr) {
  const key = JSON.stringify(arr);
  return THEME_IDS.find(id => JSON.stringify(THEMES[id].swatch) === key) || "nebuleuse";
}

// Write the brand tokens for {themeId, dark} as inline custom props on <html>.
function applyTheme(themeId, dark) {
  const th = THEMES[themeId] || THEMES.nebuleuse;
  const p = dark ? th.dark : th.light;
  const root = document.documentElement;
  const set = (k, v) => root.style.setProperty(k, v);
  set("--brand", p.brand);
  set("--brand-2", p.brand2 || p.brand);
  set("--brand-hover", p.hover);
  set("--brand-active", p.active);
  set("--brand-subtle", p.subtle);
  set("--brand-subtle-2", p.subtle2);
  set("--brand-border", p.border);
  set("--brand-fg", p.fg);
  set("--on-brand", p.on);
  set("--text-link", p.link);
  set("--ring", p.ring);
  // keep the editorial display-serif halo (--halo-*) untouched; lake hero owns it
}
Object.assign(window, {
  THEMES,
  THEME_IDS,
  themeIdFromSwatch,
  applyTheme
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "landing/themes.jsx", error: String((e && e.message) || e) }); }

// prototypes/refonte/refonte-app.jsx
try { (() => {
/* OtaBill Refonte — app shell: aurora bg, sidebar, topbar, routing, AI flow, Tweaks. */
const {
  useState,
  useEffect,
  useLayoutEffect,
  useRef
} = React;
const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "accent": "aurora",
  "glass": 60,
  "density": "regular",
  "dark": false
} /*EDITMODE-END*/;
const ACCENTS = {
  aurora: {
    pair: ["#3B6BFF", "#8B5CF6"],
    solid: "#5566FF",
    glow: "108,94,245",
    fg: "#5B53E0",
    fgDark: "#ABA4FF"
  },
  iris: {
    pair: ["#7B5CFF", "#C24DFF"],
    solid: "#9B57F0",
    glow: "150,80,240",
    fg: "#7E40D6",
    fgDark: "#CDA6FF"
  },
  ocean: {
    pair: ["#16A0FF", "#3B6BFF"],
    solid: "#2E86FF",
    glow: "46,120,255",
    fg: "#1F66E0",
    fgDark: "#84B6FF"
  },
  flux: {
    pair: ["#4C6BFF", "#16B5A8"],
    solid: "#2E9FD8",
    glow: "26,150,170",
    fg: "#11879E",
    fgDark: "#5FE0D0"
  }
};
const DENS = {
  compact: {
    pad: "16px",
    gap: "14px",
    ih: "42px",
    radius: "18px",
    rsm: "12px"
  },
  regular: {
    pad: "22px",
    gap: "18px",
    ih: "46px",
    radius: "22px",
    rsm: "14px"
  },
  aere: {
    pad: "28px",
    gap: "22px",
    ih: "52px",
    radius: "26px",
    rsm: "16px"
  }
};
const APP_CSS = `
.shell{display:flex; height:100%; position:relative; isolation:isolate; background:var(--bg-app)}
.aurora{position:fixed; inset:0; z-index:0; overflow:hidden; pointer-events:none}
.aurora i{position:absolute; border-radius:50%; filter:blur(75px); opacity:.4; will-change:transform}
[data-theme="dark"] .aurora i{opacity:.55; filter:blur(90px)}
.aurora .b1{width:46vw; height:46vw; left:-8vw; top:-12vw; background:var(--accent-from); animation:drift1 24s var(--ease) infinite alternate}
.aurora .b2{width:40vw; height:40vw; right:-6vw; top:-10vw; background:var(--accent-to); animation:drift2 28s var(--ease) infinite alternate}
.aurora .b3{width:38vw; height:38vw; left:24vw; bottom:-16vw; background:var(--ota-sky); opacity:.28; animation:drift3 30s var(--ease) infinite alternate}
.aurora .b4{width:30vw; height:30vw; right:6vw; bottom:-10vw; background:var(--accent-to); animation:drift1 26s var(--ease) infinite alternate}
@keyframes drift1{to{transform:translate(6vw,5vh) scale(1.12)}}
@keyframes drift2{to{transform:translate(-5vw,7vh) scale(1.08)}}
@keyframes drift3{to{transform:translate(4vw,-6vh) scale(1.15)}}

.main{flex:1; min-width:0; display:flex; flex-direction:column; overflow:hidden; position:relative; z-index:1}
.topbar{flex:none; height:66px; display:flex; align-items:center; gap:14px; padding:0 30px; position:relative; z-index:2;
  border-bottom:1px solid var(--hairline); background:var(--glass-bg);
  -webkit-backdrop-filter:blur(var(--glass-blur)) saturate(150%); backdrop-filter:blur(var(--glass-blur)) saturate(150%)}
.topbar .crumb{font-family:var(--mono); font-size:10.5px; letter-spacing:.12em; text-transform:uppercase; color:var(--text-subtle)}
.topbar h1{margin:2px 0 0; font-size:18px; font-weight:650; letter-spacing:-.03em; color:var(--text-strong)}
.tb-sp{flex:1}
.tbBtn{width:40px; height:40px; flex:none; display:grid; place-items:center; border:1px solid var(--chip-border);
  background:var(--chip-bg); color:var(--text-muted); border-radius:12px; cursor:pointer; transition:.16s}
.tbBtn:hover{color:var(--text-strong); transform:translateY(-1px); border-color:var(--accent-soft)}
.tbBtn .ndot{position:absolute; top:9px; right:9px; width:7px; height:7px; border-radius:50%; background:var(--danger); border:2px solid var(--glass-bg)}
.tbCta{height:40px; padding:0 16px; display:inline-flex; align-items:center; gap:8px; border:none; cursor:pointer; border-radius:12px;
  background:var(--accent-grad); color:#fff; font-family:inherit; font-weight:600; font-size:13.5px; letter-spacing:-.01em;
  box-shadow:0 10px 24px -10px var(--accent-glow); transition:.16s}
.tbCta:hover{filter:brightness(1.05); transform:translateY(-1px)}
.hint{position:fixed; left:50%; bottom:18px; transform:translateX(-50%); z-index:40; font-size:12.5px; color:var(--text-muted);
  background:var(--glass-bg); -webkit-backdrop-filter:blur(16px); backdrop-filter:blur(16px); border:1px solid var(--glass-border);
  border-radius:99px; padding:9px 18px; box-shadow:var(--glass-shadow); display:flex; align-items:center; gap:7px; white-space:nowrap; max-width:92vw}
.hint b{color:var(--text-strong); font-weight:600}
@media (max-width:640px){.hint{display:none}}
`;
const ROUTE_TITLES = {
  dash: ["Accueil", "Tableau de bord"],
  clients: ["Espace", "Clients"],
  devis: ["Facturation", "Devis"],
  factures: ["Facturation", "Factures"],
  paiements: ["Facturation", "Paiements"],
  rapports: ["Analyse", "Rapports"],
  parametres: ["Espace", "Réglages"],
  ia: ["Copilote", "Otarie IA"]
};
const AI_RESULTS = {
  devis: {
    kind: "devis",
    title: "Devis — prestation design",
    ref: "Q-2025-014",
    client: "Studio Marius",
    lines: [{
      desc: "Design d'interface — 3 jours",
      amount: 1950
    }, {
      desc: "Direction artistique — 1 jour",
      amount: 750
    }, {
      desc: "Itérations & livraison",
      amount: 400
    }],
    total: 3100
  },
  facture: {
    kind: "facture",
    title: "Facture — acompte",
    ref: "INV-2025-0143",
    client: "Café Lumen",
    lines: [{
      desc: "Acompte 40 % — refonte identité",
      amount: 1480
    }, {
      desc: "TVA 20 %",
      amount: 296
    }],
    total: 1776
  },
  convert: {
    kind: "facture",
    title: "Facture depuis devis Q-2025-013",
    ref: "INV-2025-0144",
    client: "Café Lumen",
    lines: [{
      desc: "Refonte identité visuelle",
      amount: 1850
    }, {
      desc: "TVA 20 %",
      amount: 370
    }],
    total: 2220
  },
  summary: {
    kind: "summary"
  }
};
const INITIAL_EVENTS = [{
  id: "e1",
  title: "Facture INV-2025-0142 payée",
  client: "Studio Marius",
  time: "il y a 2 h",
  amount: 2400,
  pos: true,
  initials: "SM",
  color: "linear-gradient(135deg,#16B57F,#0C7A55)",
  badge: {
    kind: "ok",
    label: "Payée"
  }
}, {
  id: "e2",
  title: "Devis Q-2025-013 envoyé",
  client: "Café Lumen",
  time: "il y a 5 h",
  amount: 1850,
  initials: "CL",
  color: "linear-gradient(135deg,#39A9FF,#2E6BFF)",
  badge: {
    kind: "info",
    label: "Envoyé"
  }
}, {
  id: "e3",
  title: "Relance envoyée",
  client: "Boulangerie Pól",
  time: "hier · 17:20",
  initials: "BP",
  color: "linear-gradient(135deg,#F4A93C,#E07A18)",
  badge: {
    kind: "warn",
    label: "Relance"
  }
}, {
  id: "e4",
  title: "Nouveau client ajouté",
  client: "Atelier Verre & Co",
  time: "hier · 11:05",
  initials: "AV",
  color: "linear-gradient(135deg,#7C6BF5,#5B3FE0)",
  badge: {
    kind: "info",
    label: "Client"
  }
}, {
  id: "e5",
  title: "Facture INV-2025-0141 payée",
  client: "Studio Marius",
  time: "7 juin",
  amount: 1200,
  pos: true,
  initials: "SM",
  color: "linear-gradient(135deg,#16B57F,#0C7A55)",
  badge: {
    kind: "ok",
    label: "Payée"
  }
}];
function App() {
  const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);
  const [route, setRoute] = useState("dash");
  const [rail, setRail] = useState(false);
  const [phase, setPhase] = useState("idle"); // idle | thinking | done
  const [result, setResult] = useState(null);
  const [events, setEvents] = useState(INITIAL_EVENTS);
  const [toast, setToast] = useState(null);
  const timer = useRef(null);
  const toastTimer = useRef(null);

  // inject CSS once
  useEffect(() => {
    [["app-css", APP_CSS], ["panels-css", PANELS_CSS]].forEach(([id, css]) => {
      if (document.getElementById(id)) return;
      const s = document.createElement("style");
      s.id = id;
      s.textContent = css;
      document.head.appendChild(s);
    });
  }, []);

  // apply tweak vars before paint
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", t.dark ? "dark" : "light");
    const ac = ACCENTS[t.accent] || ACCENTS.aurora;
    root.style.setProperty("--accent-from", ac.pair[0]);
    root.style.setProperty("--accent-to", ac.pair[1]);
    root.style.setProperty("--accent-solid", ac.solid);
    root.style.setProperty("--accent-grad", `linear-gradient(135deg, ${ac.pair[0]}, ${ac.pair[1]})`);
    root.style.setProperty("--accent-glow", `rgba(${ac.glow},.45)`);
    root.style.setProperty("--accent-soft", `rgba(${ac.glow},${t.dark ? .24 : .12})`);
    root.style.setProperty("--accent-fg", t.dark ? ac.fgDark : ac.fg);
    const g = Math.max(0, Math.min(100, t.glass)) / 100;
    root.style.setProperty("--glass-blur", (g * 26).toFixed(1) + "px");
    if (t.dark) {
      root.style.setProperty("--glass-bg", `rgba(20,26,46,${(0.9 - 0.48 * g).toFixed(3)})`);
      root.style.setProperty("--glass-bg-2", `rgba(15,20,38,${(0.85 - 0.45 * g).toFixed(3)})`);
      root.style.setProperty("--glass-border", `rgba(160,176,235,${(0.18 - 0.04 * g).toFixed(3)})`);
      root.style.setProperty("--chip-bg", `rgba(146,162,220,${(0.06 + 0.05 * (1 - g)).toFixed(3)})`);
    } else {
      root.style.setProperty("--glass-bg", `rgba(255,255,255,${(0.95 - 0.42 * g).toFixed(3)})`);
      root.style.setProperty("--glass-bg-2", `rgba(255,255,255,${(0.82 - 0.4 * g).toFixed(3)})`);
      root.style.setProperty("--glass-border", `rgba(255,255,255,${(0.92 - 0.08 * g).toFixed(3)})`);
      root.style.setProperty("--chip-bg", `rgba(255,255,255,${(0.5 + 0.25 * (1 - g)).toFixed(3)})`);
    }
    const d = DENS[t.density] || DENS.regular;
    root.style.setProperty("--pad", d.pad);
    root.style.setProperty("--gap", d.gap);
    root.style.setProperty("--ih", d.ih);
    root.style.setProperty("--radius", d.radius);
    root.style.setProperty("--radius-sm", d.rsm);
  }, [t.accent, t.glass, t.density, t.dark]);
  useEffect(() => () => {
    clearTimeout(timer.current);
    clearTimeout(toastTimer.current);
  }, []);
  const showToast = msg => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  };
  const runAction = id => {
    clearTimeout(timer.current);
    if (route !== "dash" && route !== "ia") setRoute("dash");
    setResult(null);
    setPhase("thinking");
    timer.current = setTimeout(() => {
      if (id === "relance") {
        setPhase("idle");
        setEvents(ev => [{
          id: "g" + Date.now(),
          title: "Relance envoyée à Boulangerie Pól",
          client: "Boulangerie Pól",
          time: "à l'instant",
          icon: "send",
          color: "var(--accent-grad)",
          badge: {
            kind: "ia",
            label: "Otarie IA"
          },
          fresh: true
        }, ...ev]);
        showToast({
          t: "Relance envoyée par Otarie",
          s: "Boulangerie Pól · facture INV-2025-0139"
        });
      } else {
        setResult(AI_RESULTS[id] || AI_RESULTS.devis);
        setPhase("done");
      }
    }, 1600);
  };
  const useResult = () => {
    if (!result) return;
    const isFact = result.kind === "facture";
    setEvents(ev => [{
      id: "g" + Date.now(),
      title: `${isFact ? "Facture" : "Devis"} ${result.ref} créé par Otarie`,
      client: result.client,
      time: "à l'instant",
      amount: result.total,
      icon: isFact ? "factures" : "devis",
      color: "var(--accent-grad)",
      badge: {
        kind: "ia",
        label: "Otarie IA"
      },
      fresh: true
    }, ...ev]);
    showToast({
      t: `${isFact ? "Facture" : "Devis"} ${result.ref} créé`,
      s: `${result.client} · ${eur(result.total)}`
    });
    setPhase("idle");
    setResult(null);
  };
  const dismiss = () => {
    setPhase("idle");
    setResult(null);
  };
  const [crumb, title] = ROUTE_TITLES[route] || ROUTE_TITLES.dash;
  return /*#__PURE__*/React.createElement("div", {
    className: "shell"
  }, /*#__PURE__*/React.createElement("div", {
    className: "aurora"
  }, /*#__PURE__*/React.createElement("i", {
    className: "b1"
  }), /*#__PURE__*/React.createElement("i", {
    className: "b2"
  }), /*#__PURE__*/React.createElement("i", {
    className: "b3"
  }), /*#__PURE__*/React.createElement("i", {
    className: "b4"
  })), /*#__PURE__*/React.createElement(Sidebar, {
    active: route,
    onNav: setRoute,
    rail: rail,
    onToggleRail: () => setRail(r => !r)
  }), /*#__PURE__*/React.createElement("main", {
    className: "main"
  }, /*#__PURE__*/React.createElement("header", {
    className: "topbar"
  }, rail && /*#__PURE__*/React.createElement("button", {
    className: "tbBtn",
    onClick: () => setRail(false),
    title: "D\xE9ployer"
  }, Icons.collapse({
    size: 18
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "crumb"
  }, crumb), /*#__PURE__*/React.createElement("h1", null, title)), /*#__PURE__*/React.createElement("div", {
    className: "tb-sp"
  }), /*#__PURE__*/React.createElement("button", {
    className: "tbBtn",
    style: {
      position: "relative"
    },
    title: "Th\xE8me",
    onClick: () => setTweak("dark", !t.dark)
  }, t.dark ? Icons.sun({
    size: 18
  }) : Icons.moon({
    size: 18
  })), /*#__PURE__*/React.createElement("button", {
    className: "tbBtn",
    style: {
      position: "relative"
    },
    title: "Notifications"
  }, Icons.bell({
    size: 18
  }), /*#__PURE__*/React.createElement("span", {
    className: "ndot"
  })), /*#__PURE__*/React.createElement("button", {
    className: "tbCta",
    onClick: () => runAction("devis")
  }, Icons.plus({
    size: 17
  }), " Nouveau devis")), /*#__PURE__*/React.createElement("div", {
    className: "canvas"
  }, route === "dash" && /*#__PURE__*/React.createElement("div", {
    className: "stack"
  }, /*#__PURE__*/React.createElement(Hero, {
    onNewDevis: () => runAction("devis"),
    onReport: () => setRoute("rapports")
  }), /*#__PURE__*/React.createElement(AIZone, {
    phase: phase,
    result: result,
    onAction: runAction,
    onUse: useResult,
    onDismiss: dismiss
  }), /*#__PURE__*/React.createElement("div", {
    className: "r3"
  }, /*#__PURE__*/React.createElement("div", {
    className: "lcol"
  }, /*#__PURE__*/React.createElement(RevenusCard, null), /*#__PURE__*/React.createElement("div", {
    className: "sub2"
  }, /*#__PURE__*/React.createElement(EncaissementsCard, null), /*#__PURE__*/React.createElement(KpisCard, null))), /*#__PURE__*/React.createElement(Activity, {
    events: events
  }))), route === "ia" && /*#__PURE__*/React.createElement("div", {
    className: "stack",
    style: {
      maxWidth: 920
    }
  }, /*#__PURE__*/React.createElement(AIZone, {
    phase: phase,
    result: result,
    onAction: runAction,
    onUse: useResult,
    onDismiss: dismiss
  }), /*#__PURE__*/React.createElement(Activity, {
    events: events
  })), route === "rapports" && /*#__PURE__*/React.createElement("div", {
    className: "stack"
  }, /*#__PURE__*/React.createElement(RevenusCard, null), /*#__PURE__*/React.createElement("div", {
    className: "r3",
    style: {
      gridTemplateColumns: "1fr 1fr"
    }
  }, /*#__PURE__*/React.createElement(EncaissementsCard, null), /*#__PURE__*/React.createElement(KpisCard, null))), !["dash", "ia", "rapports"].includes(route) && /*#__PURE__*/React.createElement("div", {
    className: "stack",
    style: {
      maxWidth: 720
    }
  }, /*#__PURE__*/React.createElement(RouteStub, {
    label: title
  })))), toast && /*#__PURE__*/React.createElement("div", {
    className: "toast"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ti"
  }, Icons.check({
    size: 15
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("b", null, toast.t), toast.s && /*#__PURE__*/React.createElement("div", {
    style: {
      opacity: .75,
      fontSize: 12,
      marginTop: 1
    }
  }, toast.s))), /*#__PURE__*/React.createElement("div", {
    className: "hint"
  }, "Naviguez la barre \xB7 demandez \xE0 ", /*#__PURE__*/React.createElement("b", null, "Otarie"), " de g\xE9n\xE9rer un devis \xB7 ouvrez les ", /*#__PURE__*/React.createElement("b", null, "Tweaks")), /*#__PURE__*/React.createElement(TweaksPanel, {
    title: "Tweaks"
  }, /*#__PURE__*/React.createElement(TweakSection, {
    label: "Identit\xE9"
  }), /*#__PURE__*/React.createElement(TweakColor, {
    label: "D\xE9grad\xE9 d'accent",
    value: (ACCENTS[t.accent] || ACCENTS.aurora).pair,
    options: Object.values(ACCENTS).map(a => a.pair),
    onChange: pair => {
      const k = Object.keys(ACCENTS).find(key => ACCENTS[key].pair[0] === pair[0]);
      setTweak("accent", k || "aurora");
    }
  }), /*#__PURE__*/React.createElement(TweakSection, {
    label: "Mati\xE8re & densit\xE9"
  }), /*#__PURE__*/React.createElement(TweakSlider, {
    label: "Glassmorphism",
    value: t.glass,
    min: 0,
    max: 100,
    step: 5,
    unit: " %",
    onChange: v => setTweak("glass", v)
  }), /*#__PURE__*/React.createElement(TweakRadio, {
    label: "Densit\xE9",
    value: t.density,
    options: [{
      value: "compact",
      label: "Compact"
    }, {
      value: "regular",
      label: "Régulier"
    }, {
      value: "aere",
      label: "Aéré"
    }],
    onChange: v => setTweak("density", v)
  }), /*#__PURE__*/React.createElement(TweakSection, {
    label: "Th\xE8me"
  }), /*#__PURE__*/React.createElement(TweakToggle, {
    label: "Mode sombre",
    value: t.dark,
    onChange: v => setTweak("dark", v)
  })));
}
ReactDOM.createRoot(document.getElementById("root")).render(/*#__PURE__*/React.createElement(App, null));
})(); } catch (e) { __ds_ns.__errors.push({ path: "prototypes/refonte/refonte-app.jsx", error: String((e && e.message) || e) }); }

// prototypes/refonte/refonte-charts.jsx
try { (() => {
/* OtaBill Refonte — lightweight SVG charts (smooth curves, animated, on-brand). */
const {
  useState: _useState,
  useEffect: _useEffect,
  useRef: _useRef,
  useId: _useId
} = React;

/* Catmull-Rom → cubic bezier smooth path through points [[x,y],...] */
function smoothPath(pts, t = 0.5) {
  if (pts.length < 2) return "";
  let d = `M ${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6 * t * 2;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6 * t * 2;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6 * t * 2;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6 * t * 2;
    d += ` C ${c1x},${c1y} ${c2x},${c2y} ${p2[0]},${p2[1]}`;
  }
  return d;
}

/* Area + line chart. Fixed viewBox, scales to fill container (no measurement). */
function AreaChart({
  data,
  labels,
  height = 190,
  accent = "var(--accent-from)",
  accent2 = "var(--accent-to)",
  showAxis = true
}) {
  const uid = _useId().replace(/:/g, "");
  const [hover, setHover] = _useState(null);
  const [drawn, setDrawn] = _useState(false);
  _useEffect(() => {
    const id = setTimeout(() => setDrawn(true), 60);
    return () => clearTimeout(id);
  }, []);
  const VBW = 600;
  const padT = 14,
    padB = showAxis ? 24 : 8;
  const innerH = height - padT - padB;
  const min = Math.min(...data),
    max = Math.max(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => [i / (data.length - 1) * VBW, padT + innerH - (v - min) / span * innerH * 0.82 - innerH * 0.09]);
  const line = smoothPath(pts);
  const area = `${line} L ${VBW},${padT + innerH} L 0,${padT + innerH} Z`;
  const xPct = i => i / (data.length - 1) * 100;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      width: "100%",
      position: "relative",
      height
    },
    onMouseLeave: () => setHover(null),
    onMouseMove: e => {
      const r = e.currentTarget.getBoundingClientRect();
      const frac = (e.clientX - r.left) / r.width;
      setHover(Math.max(0, Math.min(data.length - 1, Math.round(frac * (data.length - 1)))));
    }
  }, /*#__PURE__*/React.createElement("svg", {
    width: "100%",
    height: height,
    viewBox: `0 0 ${VBW} ${height}`,
    preserveAspectRatio: "none",
    style: {
      display: "block",
      position: "absolute",
      inset: 0
    }
  }, /*#__PURE__*/React.createElement("defs", null, /*#__PURE__*/React.createElement("linearGradient", {
    id: "af" + uid,
    x1: "0",
    y1: "0",
    x2: "0",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: accent2,
    stopOpacity: "0.36"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: accent,
    stopOpacity: "0"
  })), /*#__PURE__*/React.createElement("linearGradient", {
    id: "al" + uid,
    x1: "0",
    y1: "0",
    x2: "1",
    y2: "0"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: accent
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: accent2
  }))), showAxis && [0.25, 0.5, 0.75].map(g => /*#__PURE__*/React.createElement("line", {
    key: g,
    x1: "0",
    x2: VBW,
    y1: padT + innerH * g,
    y2: padT + innerH * g,
    stroke: "var(--hairline)",
    strokeWidth: "1",
    vectorEffect: "non-scaling-stroke"
  })), /*#__PURE__*/React.createElement("path", {
    d: area,
    fill: `url(#af${uid})`,
    style: {
      opacity: drawn ? 1 : 0,
      transition: "opacity .8s ease .25s"
    }
  }), /*#__PURE__*/React.createElement("path", {
    d: line,
    fill: "none",
    stroke: `url(#al${uid})`,
    strokeWidth: "2.8",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    vectorEffect: "non-scaling-stroke",
    style: {
      strokeDasharray: 2000,
      strokeDashoffset: drawn ? 0 : 2000,
      transition: "stroke-dashoffset 1.1s var(--ease)"
    }
  }), hover != null && /*#__PURE__*/React.createElement("line", {
    x1: pts[hover][0],
    x2: pts[hover][0],
    y1: padT,
    y2: padT + innerH,
    stroke: "var(--accent-fg)",
    strokeOpacity: ".4",
    strokeWidth: "1",
    strokeDasharray: "3 3",
    vectorEffect: "non-scaling-stroke",
    style: {
      pointerEvents: "none"
    }
  })), hover != null && /*#__PURE__*/React.createElement("div", {
    style: {
      position: "absolute",
      left: xPct(hover) + "%",
      top: pts[hover][1],
      width: 13,
      height: 13,
      marginLeft: -6.5,
      marginTop: -6.5,
      borderRadius: "50%",
      background: "var(--accent-from)",
      border: "2.5px solid #fff",
      boxShadow: "0 2px 6px rgba(0,0,0,.3)",
      pointerEvents: "none"
    }
  }), hover != null && /*#__PURE__*/React.createElement("div", {
    style: {
      position: "absolute",
      left: `clamp(44px, ${xPct(hover)}%, calc(100% - 44px))`,
      top: pts[hover][1] - 42,
      transform: "translateX(-50%)",
      pointerEvents: "none",
      background: "var(--text-strong)",
      color: "var(--bg-app)",
      fontFamily: "var(--mono)",
      fontSize: 11.5,
      fontWeight: 600,
      padding: "5px 9px",
      borderRadius: 8,
      whiteSpace: "nowrap",
      boxShadow: "0 6px 18px -6px rgba(0,0,0,.4)"
    }
  }, labels ? labels[hover] + " · " : "", data[hover].toLocaleString("fr-FR"), " \u20AC"), showAxis && labels && /*#__PURE__*/React.createElement("div", {
    style: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      display: "flex",
      justifyContent: "space-between",
      fontFamily: "var(--mono)",
      fontSize: 10.5,
      color: "var(--text-subtle)"
    }
  }, labels.map((lb, i) => /*#__PURE__*/React.createElement("span", {
    key: i
  }, lb))));
}

/* Donut — segments:[{label,value,color}] */
function Donut({
  segments,
  size = 132,
  thickness = 16,
  centerTop,
  centerSub
}) {
  const [drawn, setDrawn] = _useState(false);
  _useEffect(() => {
    const id = setTimeout(() => setDrawn(true), 60);
    return () => clearTimeout(id);
  }, []);
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  const R = (size - thickness) / 2;
  const C = 2 * Math.PI * R;
  let acc = 0;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: "relative",
      width: size,
      height: size,
      flex: "none"
    }
  }, /*#__PURE__*/React.createElement("svg", {
    width: size,
    height: size,
    style: {
      transform: "rotate(-90deg)"
    }
  }, /*#__PURE__*/React.createElement("circle", {
    cx: size / 2,
    cy: size / 2,
    r: R,
    fill: "none",
    stroke: "var(--chip-border)",
    strokeWidth: thickness
  }), segments.map((s, i) => {
    const frac = s.value / total;
    const dash = frac * C;
    const off = acc * C;
    acc += frac;
    return /*#__PURE__*/React.createElement("circle", {
      key: i,
      cx: size / 2,
      cy: size / 2,
      r: R,
      fill: "none",
      stroke: s.color,
      strokeWidth: thickness,
      strokeLinecap: "round",
      strokeDasharray: `${drawn ? dash : 0} ${C}`,
      strokeDashoffset: -off,
      style: {
        transition: `stroke-dasharray .9s var(--ease) ${i * 0.12}s`
      }
    });
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      position: "absolute",
      inset: 0,
      display: "grid",
      placeItems: "center",
      textAlign: "center"
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "var(--mono)",
      fontWeight: 700,
      fontSize: 24,
      letterSpacing: "-.04em",
      color: "var(--text-strong)"
    }
  }, centerTop), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11.5,
      color: "var(--text-muted)",
      marginTop: 2
    }
  }, centerSub))));
}

/* Mini sparkline bars */
function Bars({
  data,
  height = 40,
  color = "var(--accent-from)"
}) {
  const max = Math.max(...data) || 1;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "flex-end",
      gap: 3,
      height
    }
  }, data.map((v, i) => /*#__PURE__*/React.createElement("div", {
    key: i,
    style: {
      flex: 1,
      height: `${v / max * 100}%`,
      minHeight: 3,
      borderRadius: 3,
      background: i === data.length - 1 ? "var(--accent-grad)" : color,
      opacity: i === data.length - 1 ? 1 : 0.28,
      transition: "height .6s var(--ease)"
    }
  })));
}
Object.assign(window, {
  AreaChart,
  Donut,
  Bars,
  smoothPath
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "prototypes/refonte/refonte-charts.jsx", error: String((e && e.message) || e) }); }

// prototypes/refonte/refonte-icons.jsx
try { (() => {
/* OtaBill Refonte — icon set (stroke 1.75, rounded, currentColor) + brand mark + AI orb. */
const _I = ({
  d,
  children,
  size = 20,
  sw = 1.75
}) => /*#__PURE__*/React.createElement("svg", {
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: sw,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": "true"
}, d ? /*#__PURE__*/React.createElement("path", {
  d: d
}) : children);
const Icons = {
  dashboard: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("rect", {
    x: "3",
    y: "3",
    width: "7.5",
    height: "7.5",
    rx: "2"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "13.5",
    y: "3",
    width: "7.5",
    height: "7.5",
    rx: "2"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "3",
    y: "13.5",
    width: "7.5",
    height: "7.5",
    rx: "2"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "13.5",
    y: "13.5",
    width: "7.5",
    height: "7.5",
    rx: "2"
  })),
  clients: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("circle", {
    cx: "9",
    cy: "8",
    r: "3.2"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M3.5 19.5a5.5 5.5 0 0 1 11 0"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M16 5.2a3.2 3.2 0 0 1 0 6"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M17.5 14.4a5.5 5.5 0 0 1 3 5.1"
  })),
  devis: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("path", {
    d: "M6 2.75h7.5L19 8.25v11A2 2 0 0 1 17 21.25H6A2 2 0 0 1 4 19.25V4.75A2 2 0 0 1 6 2.75Z"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M13 2.75V8.25h5.5"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M8 13h6M8 16.5h4"
  })),
  factures: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("path", {
    d: "M5 2.75h11A1.5 1.5 0 0 1 17.5 4.25V21.25l-2.4-1.6-2.4 1.6-2.4-1.6-2.4 1.6-2.4-1.6V4.25A1.5 1.5 0 0 1 5 2.75Z"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M8 8h6M8 11.5h6M8 15h3.5"
  })),
  paiements: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("rect", {
    x: "2.5",
    y: "5",
    width: "19",
    height: "14",
    rx: "2.5"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M2.5 9.5h19"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M6 14.5h3"
  })),
  rapports: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("path", {
    d: "M4 20V10M9.3 20V5M14.6 20v-7M20 20V8"
  })),
  apparence: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("path", {
    d: "M12 3.2a8.8 8.8 0 1 0 0 17.6c1.2 0 1.9-.9 1.9-1.9 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.8 1.8-1.8H17a3.8 3.8 0 0 0 3.8-3.8C20.8 6.4 16.9 3.2 12 3.2Z"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "7.7",
    cy: "11",
    r: "1.05",
    fill: "currentColor",
    stroke: "none"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "7.8",
    r: "1.05",
    fill: "currentColor",
    stroke: "none"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "16.2",
    cy: "10.6",
    r: "1.05",
    fill: "currentColor",
    stroke: "none"
  })),
  parametres: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "3.1"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M12 2.6v2.2M12 19.2v2.2M21.4 12h-2.2M4.8 12H2.6M18.6 5.4l-1.6 1.6M7 17l-1.6 1.6M18.6 18.6 17 17M7 7 5.4 5.4"
  })),
  ia: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("path", {
    d: "M12 3.5l1.7 4.3 4.3 1.7-4.3 1.7L12 15.5l-1.7-4.3L6 9.5l4.3-1.7L12 3.5Z"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M18.5 14.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2Z"
  })),
  search: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("circle", {
    cx: "10.5",
    cy: "10.5",
    r: "6.5"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M20 20l-4.8-4.8"
  })),
  logout: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("path", {
    d: "M14 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-2.5"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M10 12h10M17 9l3 3-3 3"
  })),
  collapse: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("path", {
    d: "M4 6h16M4 12h16M4 18h16"
  })),
  chevron: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("path", {
    d: "M9 6l6 6-6 6"
  })),
  sun: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "4"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M12 2.5v2M12 19.5v2M21.5 12h-2M4.5 12h-2M18.4 5.6l-1.4 1.4M7 17l-1.4 1.4M18.4 18.4 17 17M7 7 5.6 5.6"
  })),
  moon: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("path", {
    d: "M20 13.5A8 8 0 0 1 10.5 4a8 8 0 1 0 9.5 9.5Z"
  })),
  plus: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("path", {
    d: "M12 5v14M5 12h14"
  })),
  bell: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("path", {
    d: "M18 8.5a6 6 0 1 0-12 0c0 6-2.5 7.5-2.5 7.5h17S18 14.5 18 8.5Z"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M10 19.5a2 2 0 0 0 4 0"
  })),
  arrowUR: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("path", {
    d: "M7 17 17 7M8 7h9v9"
  })),
  arrowDR: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("path", {
    d: "M7 7l10 10M17 8v9H8"
  })),
  send: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("path", {
    d: "M21 3 10.5 13.5M21 3l-6.5 18-4-8-8-4L21 3Z"
  })),
  wand: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("path", {
    d: "M15 4V2M15 10V8M11 6H9M21 6h-2M18.5 3.5 17 5M18.5 8.5 17 7M4 20l9-9"
  })),
  clock: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "8.5"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M12 7.5V12l3 2"
  })),
  check: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("path", {
    d: "M20 6 9 17l-5-5"
  })),
  checkCircle: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "8.5"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M8.5 12l2.4 2.4 4.6-4.8"
  })),
  refresh: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("path", {
    d: "M20 11a8 8 0 1 0-1.5 5.5M20 5v6h-6"
  })),
  download: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("path", {
    d: "M12 3v12M7 10l5 5 5-5M5 20h14"
  })),
  more: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("circle", {
    cx: "5",
    cy: "12",
    r: "1.4",
    fill: "currentColor",
    stroke: "none"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "1.4",
    fill: "currentColor",
    stroke: "none"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "19",
    cy: "12",
    r: "1.4",
    fill: "currentColor",
    stroke: "none"
  })),
  trendUp: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("path", {
    d: "M3 16.5 9 10l4 4 8-9M21 5v5h-5"
  })),
  bolt: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("path", {
    d: "M13 2 4 14h7l-1 8 9-12h-7l1-8Z"
  })),
  swap: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("path", {
    d: "M7 4 3.5 7.5 7 11M3.5 7.5H17M17 20l3.5-3.5L17 13M20.5 16.5H7"
  })),
  sparkText: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("path", {
    d: "M4 7h10M4 12h7M4 17h5"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M17.5 13.5l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1 1-2.5Z"
  })),
  calendar: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("rect", {
    x: "3.5",
    y: "4.5",
    width: "17",
    height: "16",
    rx: "2.5"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M3.5 9h17M8 2.5v4M16 2.5v4"
  })),
  command: p => /*#__PURE__*/React.createElement(_I, p, /*#__PURE__*/React.createElement("path", {
    d: "M9 6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6Z"
  }))
};

/* OtaBill mark — navy tile + simplified babine (nose + ω + electric whiskers). */
function OtaMark({
  size = 38,
  radius = 12
}) {
  const r = radius * (108 / 36);
  return /*#__PURE__*/React.createElement("svg", {
    width: size,
    height: size,
    viewBox: "0 0 120 120",
    fill: "none",
    "aria-label": "OtaBill",
    style: {
      display: "block"
    }
  }, /*#__PURE__*/React.createElement("defs", null, /*#__PURE__*/React.createElement("linearGradient", {
    id: "otm-tile",
    x1: "14",
    y1: "8",
    x2: "106",
    y2: "112",
    gradientUnits: "userSpaceOnUse"
  }, /*#__PURE__*/React.createElement("stop", {
    stopColor: "#3E6BFF"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".55",
    stopColor: "#173461"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#0E1F3D"
  })), /*#__PURE__*/React.createElement("radialGradient", {
    id: "otm-hi",
    cx: ".34",
    cy: ".26",
    r: ".7"
  }, /*#__PURE__*/React.createElement("stop", {
    stopColor: "#fff",
    stopOpacity: ".4"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#fff",
    stopOpacity: "0"
  }))), /*#__PURE__*/React.createElement("rect", {
    x: "6",
    y: "6",
    width: "108",
    height: "108",
    rx: r,
    fill: "url(#otm-tile)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "6",
    y: "6",
    width: "108",
    height: "108",
    rx: r,
    fill: "url(#otm-hi)"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M48 49 Q60 44 72 49 Q75 57 60 64 Q45 57 48 49 Z",
    fill: "#fff"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M60 64 L60 72",
    stroke: "#fff",
    strokeWidth: "5",
    strokeLinecap: "round"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M60 72 C60 82 47 84 39 76",
    stroke: "#fff",
    strokeWidth: "5",
    strokeLinecap: "round",
    fill: "none"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M60 72 C60 82 73 84 81 76",
    stroke: "#fff",
    strokeWidth: "5",
    strokeLinecap: "round",
    fill: "none"
  }), /*#__PURE__*/React.createElement("g", {
    stroke: "#7FA6FF",
    strokeWidth: "3.4",
    strokeLinecap: "round",
    fill: "none"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M46 66 Q30 63 18 65"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M74 66 Q90 63 102 65"
  })));
}

/* OtarieOrb — abstract AI intelligence orb, blue→violet. state: idle|thinking|generating */
function OtarieOrb({
  size = 40,
  state = "idle"
}) {
  const uid = React.useId().replace(/:/g, "");
  return /*#__PURE__*/React.createElement("span", {
    className: "orb orb--" + state,
    style: {
      width: size,
      height: size,
      display: "inline-block",
      position: "relative"
    },
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement("svg", {
    width: size,
    height: size,
    viewBox: "0 0 64 64",
    style: {
      display: "block",
      position: "relative",
      zIndex: 1
    }
  }, /*#__PURE__*/React.createElement("defs", null, /*#__PURE__*/React.createElement("radialGradient", {
    id: "og" + uid,
    cx: ".35",
    cy: ".3",
    r: ".85"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#9FB4FF"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".45",
    stopColor: "#5B6CFF"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#7C3AED"
  })), /*#__PURE__*/React.createElement("radialGradient", {
    id: "oh" + uid,
    cx: ".32",
    cy: ".26",
    r: ".5"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#fff",
    stopOpacity: ".9"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#fff",
    stopOpacity: "0"
  }))), /*#__PURE__*/React.createElement("circle", {
    cx: "32",
    cy: "32",
    r: "26",
    fill: "url(#og" + uid + ")"
  }), /*#__PURE__*/React.createElement("ellipse", {
    cx: "25",
    cy: "23",
    rx: "11",
    ry: "8",
    fill: "url(#oh" + uid + ")"
  }), /*#__PURE__*/React.createElement("g", {
    className: "orb__ring",
    stroke: "#fff",
    strokeOpacity: ".5",
    fill: "none",
    strokeWidth: "1.4"
  }, /*#__PURE__*/React.createElement("ellipse", {
    cx: "32",
    cy: "32",
    rx: "25",
    ry: "10",
    transform: "rotate(-22 32 32)"
  })), /*#__PURE__*/React.createElement("circle", {
    className: "orb__spark",
    cx: "32",
    cy: "32",
    r: "3",
    fill: "#fff"
  })));
}

/* one-time CSS for the orb motion */
(function () {
  if (document.getElementById("orb-css")) return;
  const s = document.createElement("style");
  s.id = "orb-css";
  s.textContent = `
  .orb{ }
  .orb::after{content:"";position:absolute;inset:-30%;border-radius:50%;
    background:radial-gradient(circle at 38% 34%, var(--accent-glow), transparent 68%);
    filter:blur(10px);opacity:.85;z-index:0;animation:orbBreathe 4.6s var(--ease) infinite}
  .orb__ring{transform-box:fill-box;transform-origin:center;animation:orbSpin 9s linear infinite}
  .orb__spark{animation:orbSparkIdle 4.6s var(--ease) infinite}
  @keyframes orbBreathe{0%,100%{transform:scale(1);opacity:.7}50%{transform:scale(1.12);opacity:1}}
  @keyframes orbSpin{to{transform:rotate(360deg)}}
  @keyframes orbSparkIdle{0%,100%{opacity:.5;r:2.4px}50%{opacity:1;r:3.4px}}
  .orb--thinking .orb__ring{animation-duration:3.4s}
  .orb--generating .orb__ring{animation-duration:1.5s}
  .orb--generating::after{animation-duration:1.6s}
  `;
  document.head.appendChild(s);
})();
Object.assign(window, {
  Icons,
  OtaMark,
  OtarieOrb
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "prototypes/refonte/refonte-icons.jsx", error: String((e && e.message) || e) }); }

// prototypes/refonte/refonte-panels.jsx
try { (() => {
/* OtaBill Refonte — content panels: Hero, AIZone, Stats, Activity, KPIs, RouteStub. */
const {
  useState: _pState,
  useEffect: _pEffect
} = React;
const PANELS_CSS = `
.canvas{flex:1; overflow-y:auto; overflow-x:hidden; padding:26px 30px 80px; position:relative; z-index:1}
.stack{display:flex; flex-direction:column; gap:var(--gap); max-width:1320px; margin:0 auto}

/* ---------- card base ---------- */
.card{background:var(--glass-bg); -webkit-backdrop-filter:blur(var(--glass-blur)) saturate(150%);
  backdrop-filter:blur(var(--glass-blur)) saturate(150%); border:1px solid var(--glass-border);
  border-radius:var(--radius); box-shadow:var(--glass-shadow)}
.card__h{display:flex; align-items:center; gap:12px; padding:var(--pad) var(--pad) 0}
.card__h h3{margin:0; font-size:15.5px; font-weight:650; letter-spacing:-.02em; color:var(--text-strong)}
.card__h .sub{font-size:12px; color:var(--text-muted)}
.card__h .sp{flex:1}
.icBtn{width:34px; height:34px; flex:none; display:grid; place-items:center; border:1px solid var(--chip-border);
  background:var(--chip-bg); color:var(--text-muted); border-radius:10px; cursor:pointer; transition:.16s}
.icBtn:hover{color:var(--text-strong); transform:translateY(-1px)}
.seg{display:flex; gap:2px; padding:3px; border-radius:11px; background:var(--chip-bg); border:1px solid var(--chip-border)}
.seg button{border:none; background:transparent; color:var(--text-muted); font-family:inherit; font-size:12px; font-weight:550;
  padding:5px 11px; border-radius:8px; cursor:pointer; transition:.16s; letter-spacing:-.01em}
.seg button.on{background:var(--bg-app); color:var(--text-strong); box-shadow:0 2px 6px -2px rgba(20,30,70,.18)}

/* ---------- HERO ---------- */
.hero{position:relative; overflow:hidden; border-radius:var(--radius); padding:var(--pad);
  color:#fff; border:1px solid rgba(255,255,255,.14);
  background:
    radial-gradient(120% 130% at 88% -10%, rgba(255,255,255,.22), transparent 46%),
    radial-gradient(90% 120% at 8% 120%, color-mix(in srgb, var(--accent-to) 70%, transparent), transparent 55%),
    linear-gradient(122deg, var(--ota-navy-900) 0%, var(--accent-from) 56%, var(--accent-to) 112%);
  box-shadow:0 30px 60px -24px var(--accent-glow), 0 10px 28px -16px rgba(10,16,40,.5)}
.hero__grain{position:absolute; inset:0; opacity:.5; pointer-events:none;
  background:radial-gradient(closest-side at 70% 30%, rgba(255,255,255,.12), transparent)}
.hero__grid{position:relative; display:grid; grid-template-columns:minmax(0,1fr) minmax(300px,42%); gap:var(--gap); align-items:stretch}
.hero__eyebrow{display:flex; align-items:center; gap:9px; font-size:13px; color:rgba(255,255,255,.78); font-weight:500; white-space:nowrap; overflow:hidden; text-overflow:ellipsis}
.hero__eyebrow .dot{width:6px; height:6px; border-radius:50%; background:#7CFFC4; box-shadow:0 0 0 4px rgba(124,255,196,.18)}
.hero__hi{margin:12px 0 2px; font-size:30px; font-weight:700; letter-spacing:-.04em; line-height:1.04}
.hero__hi .wave{display:inline-block; animation:wave 2.6s var(--ease) infinite; transform-origin:72% 76%}
@keyframes wave{0%,58%,100%{transform:rotate(0)}10%,30%{transform:rotate(15deg)}20%{transform:rotate(-9deg)}}
.hero__ca-lb{margin-top:22px; font-size:13px; color:rgba(255,255,255,.72); display:flex; align-items:center; gap:8px; white-space:nowrap}
.hero__ca{display:flex; align-items:flex-end; gap:14px; margin-top:6px; flex-wrap:wrap}
.hero__ca b{font-family:var(--mono); font-weight:700; font-size:clamp(40px,4.4vw,54px); letter-spacing:-.05em; line-height:.92;
  font-variant-numeric:tabular-nums; white-space:nowrap}
.hero__delta{display:inline-flex; align-items:center; gap:4px; font-size:13px; font-weight:600; padding:5px 9px; border-radius:99px;
  background:rgba(124,255,196,.18); color:#9BFFD0; margin-bottom:7px; white-space:nowrap}
.hero__sub{display:flex; gap:10px; margin-top:26px; flex-wrap:wrap}
.hero__metric{flex:1; min-width:150px; background:rgba(255,255,255,.1); border:1px solid rgba(255,255,255,.16);
  border-radius:16px; padding:14px 16px; backdrop-filter:blur(6px); transition:.2s; cursor:default}
.hero__metric:hover{background:rgba(255,255,255,.16); transform:translateY(-2px)}
.hero__metric .l{font-size:12px; color:rgba(255,255,255,.74); display:flex; align-items:center; gap:7px; white-space:nowrap}
.hero__metric .v{font-family:var(--mono); font-weight:700; font-size:23px; letter-spacing:-.03em; margin-top:8px; font-variant-numeric:tabular-nums; color:#fff; white-space:nowrap}
.hero__metric .m{font-size:11.5px; color:rgba(255,255,255,.6); margin-top:3px}
.hero__cta{display:flex; gap:10px; margin-top:22px; flex-wrap:wrap}
.btn{display:inline-flex; align-items:center; gap:8px; height:44px; padding:0 18px; border-radius:13px; cursor:pointer;
  font-family:inherit; font-size:14px; font-weight:600; letter-spacing:-.01em; border:1px solid transparent; transition:.18s}
.btn--light{background:#fff; color:#1A2240; box-shadow:0 10px 24px -10px rgba(0,0,0,.4)}
.btn--light:hover{transform:translateY(-2px); box-shadow:0 16px 30px -12px rgba(0,0,0,.5)}
.btn--ghostW{background:rgba(255,255,255,.1); color:#fff; border-color:rgba(255,255,255,.22)}
.btn--ghostW:hover{background:rgba(255,255,255,.18)}
.hero__chart{position:relative; background:linear-gradient(180deg, rgba(7,11,30,.34), rgba(7,11,30,.12)); border:1px solid rgba(255,255,255,.16); border-radius:18px;
  padding:14px 16px 10px; display:flex; flex-direction:column}
.hero__chart .ct{display:flex; align-items:center; justify-content:space-between; font-size:12px; color:rgba(255,255,255,.74)}
.hero__chart .ct b{color:#fff; font-weight:600}
.hero__months{display:flex; justify-content:space-between; font-family:var(--mono); font-size:10px; color:rgba(255,255,255,.55); margin-top:2px}

/* ---------- AI ZONE ---------- */
.ai{position:relative; overflow:hidden; border-radius:var(--radius); border:1px solid var(--glass-border);
  background:var(--glass-bg); -webkit-backdrop-filter:blur(var(--glass-blur)) saturate(150%);
  backdrop-filter:blur(var(--glass-blur)) saturate(150%); box-shadow:var(--glass-shadow); padding:var(--pad)}
.ai::before{content:""; position:absolute; inset:0; pointer-events:none; opacity:.9;
  background:radial-gradient(60% 120% at 0% 0%, var(--accent-soft), transparent 60%)}
.ai__top{position:relative; display:flex; align-items:center; gap:15px}
.ai__title{display:flex; flex-direction:column; min-width:0}
.ai__title h2{margin:0; font-size:19px; font-weight:700; letter-spacing:-.03em; color:var(--text-strong); display:flex; align-items:center; gap:9px}
.ai__title .tag{font-family:var(--mono); font-size:10px; font-weight:600; letter-spacing:.06em; padding:3px 8px; border-radius:99px;
  background:var(--accent-soft); color:var(--accent-fg)}
.ai__title p{margin:4px 0 0; font-size:13.5px; color:var(--text-muted)}
.ai__compose{position:relative; display:flex; align-items:center; gap:10px; margin-top:16px; padding:8px 8px 8px 16px;
  border-radius:16px; border:1px solid var(--chip-border); background:var(--chip-bg); transition:.18s}
.ai__compose:focus-within{border-color:var(--accent-from); box-shadow:0 0 0 3px var(--accent-soft)}
.ai__compose input{flex:1; min-width:0; border:none; background:transparent; outline:none; font-family:inherit; font-size:14.5px;
  color:var(--text-body); letter-spacing:-.01em}
.ai__compose input::placeholder{color:var(--text-subtle)}
.ai__send{flex:none; width:44px; height:44px; border-radius:12px; border:none; cursor:pointer; display:grid; place-items:center;
  color:#fff; background:var(--accent-grad); box-shadow:0 10px 22px -8px var(--accent-glow); transition:.18s}
.ai__send:hover{filter:brightness(1.06); transform:translateY(-1px)}
.ai__chips{position:relative; display:flex; gap:9px; margin-top:14px; flex-wrap:wrap}
.chip{display:inline-flex; align-items:center; gap:8px; height:40px; padding:0 14px; border-radius:12px; cursor:pointer;
  font-family:inherit; font-size:13.5px; font-weight:550; letter-spacing:-.01em; transition:.18s;
  border:1px solid var(--chip-border); background:var(--chip-bg); color:var(--text-body)}
.chip:hover{transform:translateY(-2px); color:var(--text-strong); border-color:var(--accent-soft); box-shadow:0 10px 22px -12px var(--accent-glow)}
.chip svg{color:var(--accent-fg)}
.chip--primary{background:var(--accent-grad); color:#fff; border-color:transparent; box-shadow:0 12px 26px -10px var(--accent-glow)}
.chip--primary svg{color:#fff}
.chip--primary:hover{color:#fff; filter:brightness(1.05)}

/* generation result */
.ai__work{position:relative; margin-top:16px; border-radius:16px; border:1px dashed var(--accent-soft); padding:16px;
  background:linear-gradient(120deg, var(--accent-soft), transparent 70%); animation:fadeUp .4s var(--ease)}
.ai__work .wline{display:flex; align-items:center; gap:11px; font-size:14px; color:var(--text-body); font-weight:500}
.shimmer{height:11px; border-radius:6px; background:linear-gradient(90deg, var(--chip-border), var(--accent-soft), var(--chip-border));
  background-size:200% 100%; animation:sh 1.4s linear infinite}
@keyframes sh{to{background-position:-200% 0}}
.ai__result{position:relative; margin-top:16px; border-radius:16px; border:1px solid var(--glass-border);
  background:var(--bg-app-2); padding:0; overflow:hidden; animation:fadeUp .45s var(--ease)}
.ai__result .rh{display:flex; align-items:center; gap:11px; padding:15px 17px; border-bottom:1px solid var(--hairline)}
.ai__result .rh .rt{flex:1}
.ai__result .rh .rt b{display:block; font-size:14.5px; font-weight:650; color:var(--text-strong); letter-spacing:-.02em}
.ai__result .rh .rt span{font-size:12px; color:var(--text-muted); font-family:var(--mono)}
.badgeIA{display:inline-flex; align-items:center; gap:5px; font-family:var(--mono); font-size:10px; font-weight:600; letter-spacing:.04em;
  padding:4px 9px; border-radius:99px; background:var(--accent-grad); color:#fff}
.rrow{display:flex; align-items:center; justify-content:space-between; padding:11px 17px; border-bottom:1px solid var(--hairline); font-size:13.5px}
.rrow:last-of-type{border-bottom:none}
.rrow .desc{color:var(--text-body)}
.rrow .amt{font-family:var(--mono); font-weight:600; color:var(--text-strong); font-variant-numeric:tabular-nums; white-space:nowrap; padding-left:14px}
.rtot{display:flex; align-items:center; justify-content:space-between; padding:13px 17px; background:var(--chip-bg)}
.rtot .l{font-size:13px; color:var(--text-muted)}
.rtot .v{font-family:var(--mono); font-weight:700; font-size:18px; color:var(--text-strong); letter-spacing:-.02em}
.ai__ract{display:flex; gap:9px; padding:13px 17px; border-top:1px solid var(--hairline)}
.ai__summary{padding:16px 17px; font-size:14px; line-height:1.55; color:var(--text-body)}
.ai__summary b{color:var(--text-strong); font-weight:600}

/* ---------- row grids ---------- */
.r3{display:grid; grid-template-columns:1.5fr 1fr; gap:var(--gap); align-items:start}
.r3 .lcol{display:flex; flex-direction:column; gap:var(--gap)}
.r3 .lcol .sub2{display:grid; grid-template-columns:auto 1fr; gap:var(--gap)}

/* KPI mini */
.kpis{display:flex; flex-direction:column; gap:0; padding:6px var(--pad) var(--pad)}
.kpi{display:flex; align-items:center; gap:14px; padding:14px 0; border-bottom:1px solid var(--hairline)}
.kpi:last-child{border-bottom:none}
.kpi__txt{flex:1}
.kpi__l{font-size:12.5px; color:var(--text-muted)}
.kpi__v{font-family:var(--mono); font-weight:700; font-size:21px; letter-spacing:-.03em; color:var(--text-strong); margin-top:2px; white-space:nowrap}
.kpi__spark{width:78px; flex:none}
.kpi__ring{width:46px;height:46px;flex:none}

/* donut legend */
.legend{display:flex; flex-direction:column; gap:11px; flex:1; min-width:0}
.lg{display:flex; align-items:center; gap:10px; font-size:13px}
.lg .sw{width:10px; height:10px; border-radius:3px; flex:none}
.lg .lgl{flex:1; color:var(--text-body)}
.lg .lgv{font-family:var(--mono); font-weight:600; color:var(--text-strong); font-variant-numeric:tabular-nums; white-space:nowrap; padding-left:12px}

/* ---------- TIMELINE ---------- */
.tl{padding:6px var(--pad) var(--pad); position:relative}
.tl__line{position:absolute; left:calc(var(--pad) + 19px); top:14px; bottom:18px; width:2px; background:var(--hairline)}
.ev{position:relative; display:flex; gap:14px; padding:11px 0; animation:fadeUp .45s var(--ease) both}
.ev__node{flex:none; width:40px; height:40px; border-radius:13px; display:grid; place-items:center; position:relative; z-index:1;
  font-family:var(--mono); font-weight:600; font-size:13px; color:#fff; box-shadow:0 6px 14px -6px rgba(20,30,70,.4); border:2px solid var(--bg-app)}
.ev__body{flex:1; min-width:0; padding-top:1px}
.ev__top{display:flex; align-items:center; gap:8px}
.ev__title{font-size:13.8px; font-weight:550; color:var(--text-strong); letter-spacing:-.01em; line-height:1.3}
.ev__meta{font-size:12px; color:var(--text-muted); margin-top:3px; display:flex; align-items:center; gap:7px}
.ev__amt{margin-left:auto; font-family:var(--mono); font-weight:600; font-size:13.5px; white-space:nowrap; font-variant-numeric:tabular-nums}
.ev__amt.pos{color:var(--success-fg)}
.bdg{font-size:11px; font-weight:600; padding:3px 9px; border-radius:99px; white-space:nowrap; letter-spacing:-.01em}
.bdg--ok{background:var(--success-subtle); color:var(--success-fg)}
.bdg--info{background:var(--info-subtle); color:var(--info)}
.bdg--warn{background:var(--warning-subtle); color:var(--warning-fg)}
.bdg--ia{background:var(--accent-grad); color:#fff}
.ev.fresh{background:linear-gradient(90deg, var(--accent-soft), transparent); border-radius:12px; margin:0 -8px; padding-left:8px; padding-right:8px}

@keyframes fadeUp{from{transform:translateY(12px)}to{transform:none}}

/* route stub */
.stub{display:flex; flex-direction:column; align-items:center; justify-content:center; gap:18px; text-align:center;
  padding:80px 24px; color:var(--text-muted)}
.stub h2{margin:0; font-size:22px; font-weight:700; letter-spacing:-.03em; color:var(--text-strong)}
.stub p{margin:0; font-size:14.5px; max-width:380px; line-height:1.5}

@media (max-width:1080px){
  .hero__grid{grid-template-columns:1fr} .r3{grid-template-columns:1fr} .r3 .lcol .sub2{grid-template-columns:1fr}
}

/* toast */
.toast{position:fixed; left:50%; bottom:24px; transform:translateX(-50%); z-index:60; display:flex; align-items:center; gap:11px;
  padding:13px 18px; border-radius:14px; background:var(--text-strong); color:var(--bg-app); font-size:13.5px; font-weight:500;
  box-shadow:0 18px 40px -14px rgba(0,0,0,.5); animation:toastIn .4s var(--spring)}
.toast .ti{width:26px; height:26px; border-radius:8px; display:grid; place-items:center; background:var(--accent-grad); color:#fff; flex:none}
.toast b{font-weight:650}
@keyframes toastIn{from{opacity:0; transform:translate(-50%,16px)}to{opacity:1; transform:translate(-50%,0)}}
`;
const eur = n => n.toLocaleString("fr-FR") + " €";
const REVENUE = {
  mois: [22400, 28100, 26900, 35200, 41800, 48250],
  labels: ["Janv", "Févr", "Mars", "Avr", "Mai", "Juin"]
};
function Hero({
  onNewDevis,
  onReport
}) {
  return /*#__PURE__*/React.createElement("section", {
    className: "hero"
  }, /*#__PURE__*/React.createElement("div", {
    className: "hero__grain"
  }), /*#__PURE__*/React.createElement("div", {
    className: "hero__grid"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "hero__eyebrow"
  }, /*#__PURE__*/React.createElement("span", {
    className: "dot"
  }), " Lundi 9 juin \xB7 Atelier Dubois"), /*#__PURE__*/React.createElement("h1", {
    className: "hero__hi"
  }, "Bonjour Charlie ", /*#__PURE__*/React.createElement("span", {
    className: "wave"
  }, "\uD83D\uDC4B")), /*#__PURE__*/React.createElement("div", {
    className: "hero__ca-lb"
  }, "Chiffre d'affaires du mois"), /*#__PURE__*/React.createElement("div", {
    className: "hero__ca"
  }, /*#__PURE__*/React.createElement("b", null, "48 250 \u20AC"), /*#__PURE__*/React.createElement("span", {
    className: "hero__delta"
  }, Icons.trendUp({
    size: 14
  }), " +18,4 %")), /*#__PURE__*/React.createElement("div", {
    className: "hero__sub"
  }, /*#__PURE__*/React.createElement("div", {
    className: "hero__metric"
  }, /*#__PURE__*/React.createElement("div", {
    className: "l"
  }, Icons.paiements({
    size: 15
  }), " \xC0 encaisser"), /*#__PURE__*/React.createElement("div", {
    className: "v"
  }, "12 480 \u20AC"), /*#__PURE__*/React.createElement("div", {
    className: "m"
  }, "sur 4 factures")), /*#__PURE__*/React.createElement("div", {
    className: "hero__metric"
  }, /*#__PURE__*/React.createElement("div", {
    className: "l"
  }, Icons.devis({
    size: 15
  }), " Devis en attente"), /*#__PURE__*/React.createElement("div", {
    className: "v"
  }, "3"), /*#__PURE__*/React.createElement("div", {
    className: "m"
  }, "8 900 \u20AC potentiels \xB7 2 \xE0 relancer"))), /*#__PURE__*/React.createElement("div", {
    className: "hero__cta"
  }, /*#__PURE__*/React.createElement("button", {
    className: "btn btn--light",
    onClick: onNewDevis
  }, Icons.plus({
    size: 17
  }), " Nouveau devis"), /*#__PURE__*/React.createElement("button", {
    className: "btn btn--ghostW",
    onClick: onReport
  }, Icons.rapports({
    size: 16
  }), " Voir le rapport"))), /*#__PURE__*/React.createElement("div", {
    className: "hero__chart"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ct"
  }, /*#__PURE__*/React.createElement("span", null, "Revenus \xB7 6 mois"), /*#__PURE__*/React.createElement("b", null, "+18,4 %")), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minHeight: 0,
      marginTop: 6,
      display: "flex",
      alignItems: "center"
    }
  }, /*#__PURE__*/React.createElement(AreaChart, {
    data: REVENUE.mois,
    height: 200,
    showAxis: false,
    accent: "rgba(255,255,255,.98)",
    accent2: "rgba(255,255,255,.85)"
  })), /*#__PURE__*/React.createElement("div", {
    className: "hero__months"
  }, REVENUE.labels.map(m => /*#__PURE__*/React.createElement("span", {
    key: m
  }, m))))));
}
const AI_ACTIONS = [{
  id: "devis",
  label: "Générer un devis",
  icon: "devis",
  primary: true
}, {
  id: "facture",
  label: "Générer une facture",
  icon: "factures"
}, {
  id: "convert",
  label: "Transformer un devis en facture",
  icon: "swap"
}, {
  id: "summary",
  label: "Résumer l'activité du jour",
  icon: "sparkText"
}, {
  id: "relance",
  label: "Relancer un client",
  icon: "send"
}];
function AIZone({
  phase,
  result,
  onAction,
  onUse,
  onDismiss
}) {
  const [text, setText] = _pState("");
  return /*#__PURE__*/React.createElement("section", {
    className: "ai"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ai__top"
  }, /*#__PURE__*/React.createElement(OtarieOrb, {
    size: 52,
    state: phase === "thinking" ? "generating" : "idle"
  }), /*#__PURE__*/React.createElement("div", {
    className: "ai__title"
  }, /*#__PURE__*/React.createElement("h2", null, "Otarie IA ", /*#__PURE__*/React.createElement("span", {
    className: "tag"
  }, "COPILOTE")), /*#__PURE__*/React.createElement("p", null, "D\xE9crivez ce dont vous avez besoin \u2014 Otarie r\xE9dige le document, vous validez."))), /*#__PURE__*/React.createElement("div", {
    className: "ai__compose"
  }, Icons.sparkText({
    size: 18
  }), /*#__PURE__*/React.createElement("input", {
    value: text,
    onChange: e => setText(e.target.value),
    onKeyDown: e => {
      if (e.key === "Enter" && text.trim()) {
        onAction("devis", text);
        setText("");
      }
    },
    placeholder: "Ex : Devis de 3 jours de design pour Studio Marius \xE0 650 \u20AC/jour\u2026"
  }), /*#__PURE__*/React.createElement("button", {
    className: "ai__send",
    title: "Demander \xE0 Otarie",
    onClick: () => {
      onAction("devis", text);
      setText("");
    }
  }, Icons.send({
    size: 19
  }))), /*#__PURE__*/React.createElement("div", {
    className: "ai__chips"
  }, AI_ACTIONS.map(a => /*#__PURE__*/React.createElement("button", {
    key: a.id,
    className: "chip" + (a.primary ? " chip--primary" : ""),
    onClick: () => onAction(a.id)
  }, Icons[a.icon]({
    size: 16
  }), " ", a.label))), phase === "thinking" && /*#__PURE__*/React.createElement("div", {
    className: "ai__work"
  }, /*#__PURE__*/React.createElement("div", {
    className: "wline"
  }, /*#__PURE__*/React.createElement(OtarieOrb, {
    size: 22,
    state: "generating"
  }), " Otarie r\xE9dige votre document\u2026"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      flexDirection: "column",
      gap: 9,
      marginTop: 13
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "shimmer",
    style: {
      width: "82%"
    }
  }), /*#__PURE__*/React.createElement("div", {
    className: "shimmer",
    style: {
      width: "64%"
    }
  }), /*#__PURE__*/React.createElement("div", {
    className: "shimmer",
    style: {
      width: "73%"
    }
  }))), phase === "done" && result && result.kind === "summary" && /*#__PURE__*/React.createElement("div", {
    className: "ai__result"
  }, /*#__PURE__*/React.createElement("div", {
    className: "rh"
  }, /*#__PURE__*/React.createElement(OtarieOrb, {
    size: 30,
    state: "idle"
  }), /*#__PURE__*/React.createElement("div", {
    className: "rt"
  }, /*#__PURE__*/React.createElement("b", null, "R\xE9sum\xE9 de la journ\xE9e"), /*#__PURE__*/React.createElement("span", null, "9 juin 2026")), /*#__PURE__*/React.createElement("span", {
    className: "badgeIA"
  }, Icons.bolt({
    size: 11
  }), " OTARIE")), /*#__PURE__*/React.createElement("div", {
    className: "ai__summary"
  }, "Bonne dynamique aujourd'hui : ", /*#__PURE__*/React.createElement("b", null, "2 400 \u20AC"), " encaiss\xE9s (Studio Marius), ", /*#__PURE__*/React.createElement("b", null, "1 devis envoy\xE9"), " \xE0 Caf\xE9 Lumen et ", /*#__PURE__*/React.createElement("b", null, "3 devis"), " toujours en attente pour ", /*#__PURE__*/React.createElement("b", null, "8 900 \u20AC"), ". Point d'attention : la facture de Boulangerie P\xF3l est en retard de 6 jours \u2014 je peux pr\xE9parer une relance."), /*#__PURE__*/React.createElement("div", {
    className: "ai__ract"
  }, /*#__PURE__*/React.createElement("button", {
    className: "chip chip--primary",
    onClick: onDismiss
  }, Icons.check({
    size: 16
  }), " C'est not\xE9"), /*#__PURE__*/React.createElement("button", {
    className: "chip",
    onClick: () => onAction("relance")
  }, Icons.send({
    size: 16
  }), " Relancer Boulangerie P\xF3l"))), phase === "done" && result && result.kind !== "summary" && /*#__PURE__*/React.createElement("div", {
    className: "ai__result"
  }, /*#__PURE__*/React.createElement("div", {
    className: "rh"
  }, /*#__PURE__*/React.createElement(OtarieOrb, {
    size: 30,
    state: "idle"
  }), /*#__PURE__*/React.createElement("div", {
    className: "rt"
  }, /*#__PURE__*/React.createElement("b", null, result.title), /*#__PURE__*/React.createElement("span", null, result.ref, " \xB7 ", result.client)), /*#__PURE__*/React.createElement("span", {
    className: "badgeIA"
  }, Icons.bolt({
    size: 11
  }), " OTARIE")), result.lines.map((l, i) => /*#__PURE__*/React.createElement("div", {
    className: "rrow",
    key: i
  }, /*#__PURE__*/React.createElement("span", {
    className: "desc"
  }, l.desc), /*#__PURE__*/React.createElement("span", {
    className: "amt"
  }, eur(l.amount)))), /*#__PURE__*/React.createElement("div", {
    className: "rtot"
  }, /*#__PURE__*/React.createElement("span", {
    className: "l"
  }, "Total ", result.kind === "facture" ? "TTC" : "estimé"), /*#__PURE__*/React.createElement("span", {
    className: "v"
  }, eur(result.total))), /*#__PURE__*/React.createElement("div", {
    className: "ai__ract"
  }, /*#__PURE__*/React.createElement("button", {
    className: "chip chip--primary",
    onClick: onUse
  }, Icons.check({
    size: 16
  }), " Utiliser ce ", result.kind), /*#__PURE__*/React.createElement("button", {
    className: "chip",
    onClick: onDismiss
  }, Icons.wand({
    size: 16
  }), " Modifier"))));
}
function RevenusCard() {
  const [period, setPeriod] = _pState("mois");
  return /*#__PURE__*/React.createElement("div", {
    className: "card"
  }, /*#__PURE__*/React.createElement("div", {
    className: "card__h"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h3", null, "Revenus"), /*#__PURE__*/React.createElement("div", {
    className: "sub"
  }, "\xC9volution sur 6 mois \xB7 total 202 650 \u20AC")), /*#__PURE__*/React.createElement("div", {
    className: "sp"
  }), /*#__PURE__*/React.createElement("div", {
    className: "seg"
  }, ["mois", "trimestre", "année"].map(p => /*#__PURE__*/React.createElement("button", {
    key: p,
    className: period === p ? "on" : "",
    onClick: () => setPeriod(p)
  }, p[0].toUpperCase() + p.slice(1))))), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: "10px var(--pad) var(--pad)"
    }
  }, /*#__PURE__*/React.createElement(AreaChart, {
    data: REVENUE.mois,
    labels: REVENUE.labels,
    height: 210
  })));
}
function EncaissementsCard() {
  const segs = [{
    label: "Encaissé",
    value: 28900,
    color: "var(--success)"
  }, {
    label: "En attente",
    value: 12480,
    color: "var(--accent-from)"
  }, {
    label: "En retard",
    value: 3200,
    color: "var(--danger)"
  }];
  return /*#__PURE__*/React.createElement("div", {
    className: "card"
  }, /*#__PURE__*/React.createElement("div", {
    className: "card__h"
  }, /*#__PURE__*/React.createElement("h3", null, "Encaissements")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 20,
      alignItems: "center",
      padding: "14px var(--pad) var(--pad)"
    }
  }, /*#__PURE__*/React.createElement(Donut, {
    segments: segs,
    centerTop: "65 %",
    centerSub: "encaiss\xE9"
  }), /*#__PURE__*/React.createElement("div", {
    className: "legend"
  }, segs.map(s => /*#__PURE__*/React.createElement("div", {
    className: "lg",
    key: s.label
  }, /*#__PURE__*/React.createElement("span", {
    className: "sw",
    style: {
      background: s.color
    }
  }), /*#__PURE__*/React.createElement("span", {
    className: "lgl"
  }, s.label), /*#__PURE__*/React.createElement("span", {
    className: "lgv"
  }, eur(s.value)))))));
}
function KpisCard() {
  return /*#__PURE__*/React.createElement("div", {
    className: "card"
  }, /*#__PURE__*/React.createElement("div", {
    className: "card__h"
  }, /*#__PURE__*/React.createElement("h3", null, "Indicateurs")), /*#__PURE__*/React.createElement("div", {
    className: "kpis"
  }, /*#__PURE__*/React.createElement("div", {
    className: "kpi"
  }, /*#__PURE__*/React.createElement("div", {
    className: "kpi__txt"
  }, /*#__PURE__*/React.createElement("div", {
    className: "kpi__l"
  }, "Devis accept\xE9s"), /*#__PURE__*/React.createElement("div", {
    className: "kpi__v"
  }, "72 %")), /*#__PURE__*/React.createElement("div", {
    className: "kpi__spark"
  }, /*#__PURE__*/React.createElement(Bars, {
    data: [40, 52, 48, 60, 66, 72]
  }))), /*#__PURE__*/React.createElement("div", {
    className: "kpi"
  }, /*#__PURE__*/React.createElement("div", {
    className: "kpi__txt"
  }, /*#__PURE__*/React.createElement("div", {
    className: "kpi__l"
  }, "D\xE9lai moyen de paiement"), /*#__PURE__*/React.createElement("div", {
    className: "kpi__v"
  }, "14 j")), /*#__PURE__*/React.createElement("div", {
    className: "kpi__spark"
  }, /*#__PURE__*/React.createElement(Bars, {
    data: [22, 19, 21, 16, 15, 14],
    color: "var(--accent-to)"
  }))), /*#__PURE__*/React.createElement("div", {
    className: "kpi"
  }, /*#__PURE__*/React.createElement("div", {
    className: "kpi__txt"
  }, /*#__PURE__*/React.createElement("div", {
    className: "kpi__l"
  }, "Panier moyen"), /*#__PURE__*/React.createElement("div", {
    className: "kpi__v"
  }, "1 240 \u20AC")), /*#__PURE__*/React.createElement("div", {
    className: "kpi__spark"
  }, /*#__PURE__*/React.createElement(Bars, {
    data: [900, 1050, 980, 1180, 1120, 1240]
  })))));
}
const AV_GRADS = ["linear-gradient(135deg,#39A9FF,#2E6BFF)", "linear-gradient(135deg,#7C6BF5,#5B3FE0)", "linear-gradient(135deg,#16B57F,#0C7A55)", "linear-gradient(135deg,#F4A93C,#E07A18)", "linear-gradient(135deg,#F0506A,#C32742)"];
function Activity({
  events
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "card",
    style: {
      alignSelf: "stretch"
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "card__h"
  }, /*#__PURE__*/React.createElement("h3", null, "Activit\xE9 r\xE9cente"), /*#__PURE__*/React.createElement("div", {
    className: "sp"
  }), /*#__PURE__*/React.createElement("button", {
    className: "icBtn",
    title: "Tout voir"
  }, Icons.more({
    size: 18
  }))), /*#__PURE__*/React.createElement("div", {
    className: "tl"
  }, /*#__PURE__*/React.createElement("div", {
    className: "tl__line"
  }), events.map((e, i) => /*#__PURE__*/React.createElement("div", {
    className: "ev" + (e.fresh ? " fresh" : ""),
    key: e.id,
    style: {
      animationDelay: i * 0.05 + "s"
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "ev__node",
    style: {
      background: e.color
    }
  }, e.icon ? Icons[e.icon]({
    size: 18
  }) : e.initials), /*#__PURE__*/React.createElement("div", {
    className: "ev__body"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ev__top"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ev__title"
  }, e.title), e.amount != null && /*#__PURE__*/React.createElement("span", {
    className: "ev__amt" + (e.pos ? " pos" : "")
  }, e.pos ? "+" : "", eur(e.amount))), /*#__PURE__*/React.createElement("div", {
    className: "ev__meta"
  }, /*#__PURE__*/React.createElement("span", null, e.client), /*#__PURE__*/React.createElement("span", null, "\xB7"), /*#__PURE__*/React.createElement("span", null, e.time), e.badge && /*#__PURE__*/React.createElement("span", {
    className: "bdg bdg--" + e.badge.kind
  }, e.badge.label)))))));
}
function RouteStub({
  label
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "card"
  }, /*#__PURE__*/React.createElement("div", {
    className: "stub"
  }, /*#__PURE__*/React.createElement(OtarieOrb, {
    size: 64,
    state: "idle"
  }), /*#__PURE__*/React.createElement("h2", null, label), /*#__PURE__*/React.createElement("p", null, "Cette section arrive bient\xF4t dans la refonte. Demandez \xE0 Otarie de pr\xE9parer un ", label.toLowerCase(), " depuis le tableau de bord.")));
}
Object.assign(window, {
  PANELS_CSS,
  Hero,
  AIZone,
  RevenusCard,
  EncaissementsCard,
  KpisCard,
  Activity,
  RouteStub,
  eur
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "prototypes/refonte/refonte-panels.jsx", error: String((e && e.message) || e) }); }

// prototypes/refonte/refonte-sidebar.jsx
try { (() => {
/* OtaBill Refonte — premium glass sidebar. Exports Sidebar to window. */
const {
  useEffect: _sbEffect
} = React;
const NAV_GROUPS = [{
  group: "Pilotage",
  items: [{
    id: "dash",
    label: "Tableau de bord",
    icon: "dashboard"
  }, {
    id: "clients",
    label: "Clients",
    icon: "clients"
  }]
}, {
  group: "Facturation",
  items: [{
    id: "devis",
    label: "Devis",
    icon: "devis",
    count: 3
  }, {
    id: "factures",
    label: "Factures",
    icon: "factures",
    count: 12
  }, {
    id: "paiements",
    label: "Paiements",
    icon: "paiements"
  }]
}, {
  group: "Espace",
  items: [{
    id: "rapports",
    label: "Rapports",
    icon: "rapports"
  }, {
    id: "parametres",
    label: "Réglages",
    icon: "parametres"
  }]
}];
const SIDEBAR_CSS = `
.sb{flex:none; display:flex; flex-direction:column; position:relative; z-index:3;
  width:266px; transition:width .36s var(--ease);
  background:var(--glass-bg); -webkit-backdrop-filter:blur(var(--glass-blur)) saturate(150%);
  backdrop-filter:blur(var(--glass-blur)) saturate(150%);
  border-right:1px solid var(--glass-border); overflow:hidden}
.sb.is-rail{width:80px}

.sb__top{display:flex; align-items:center; gap:11px; padding:18px 16px 14px}
.sb__brand{display:flex; align-items:center; gap:11px; min-width:0; flex:1}
.sb__mark{flex:none; border-radius:13px; transition:transform .4s var(--spring);
  box-shadow:0 8px 20px -8px rgba(46,107,255,.5)}
.sb__mark:hover{transform:rotate(-7deg) scale(1.06)}
.sb__wm{min-width:0; overflow:hidden; white-space:nowrap}
.sb__name{font-weight:700; font-size:17px; letter-spacing:-.04em; color:var(--text-strong); line-height:1.05}
.sb__name b{background:var(--accent-grad); -webkit-background-clip:text; background-clip:text; -webkit-text-fill-color:transparent}
.sb__sub{font-size:11px; color:var(--text-subtle); font-weight:450; margin-top:2px; letter-spacing:0}
.sb__burger{flex:none; width:32px; height:32px; display:grid; place-items:center; border:none; cursor:pointer;
  background:transparent; color:var(--text-muted); border-radius:9px; transition:.16s}
.sb__burger:hover{background:var(--chip-bg); color:var(--text-strong)}

.sb__search{margin:2px 14px 14px; position:relative; display:flex; align-items:center}
.sb__search svg{position:absolute; left:12px; color:var(--text-subtle); pointer-events:none}
.sb__search input{width:100%; height:40px; border-radius:12px; border:1px solid var(--chip-border);
  background:var(--chip-bg); padding:0 40px 0 38px; font-family:inherit; font-size:13.5px; color:var(--text-body);
  outline:none; transition:.18s; letter-spacing:-.01em}
.sb__search input::placeholder{color:var(--text-subtle)}
.sb__search input:focus{border-color:var(--accent-from); box-shadow:0 0 0 3px var(--accent-soft)}
.sb__kbd{position:absolute; right:10px; font-family:var(--mono); font-size:10.5px; color:var(--text-subtle);
  background:var(--chip-bg); border:1px solid var(--chip-border); border-radius:6px; padding:2px 6px; line-height:1.3}

.sb__nav{flex:1; overflow-y:auto; overflow-x:hidden; padding:2px 12px 8px}
.sb__grp{font-family:var(--mono); font-size:10px; font-weight:500; letter-spacing:.14em; text-transform:uppercase;
  color:var(--text-subtle); padding:14px 10px 7px; white-space:nowrap; overflow:hidden}
.item{position:relative; display:flex; align-items:center; gap:12px; height:var(--ih); padding:0 12px; margin-bottom:3px;
  border-radius:13px; cursor:pointer; color:var(--text-muted); background:transparent; border:none; width:100%;
  font-family:inherit; font-size:14px; font-weight:500; letter-spacing:-.01em; text-align:left; white-space:nowrap;
  transition:color .2s, background .26s var(--ease), box-shadow .26s var(--ease)}
.item:hover{color:var(--text-strong); background:var(--chip-bg)}
.item__ic{flex:none; display:grid; place-items:center; width:24px; height:24px; transition:transform .3s var(--spring)}
.item:hover .item__ic{transform:translateX(1px) scale(1.1)}
.item__lb{flex:1; overflow:hidden; text-overflow:ellipsis}
.item.on{color:#fff; font-weight:600; background:var(--accent-grad);
  box-shadow:0 12px 26px -10px var(--accent-glow), inset 0 1px 0 rgba(255,255,255,.22)}
.item.on .item__ic{filter:drop-shadow(0 1px 2px rgba(0,0,0,.22))}
.cnt{flex:none; min-width:21px; height:21px; padding:0 6px; border-radius:99px; display:grid; place-items:center;
  font-size:11px; font-weight:600; font-family:var(--mono); background:var(--chip-bg); color:var(--text-muted);
  border:1px solid var(--chip-border); transition:.2s}
.item.on .cnt{background:rgba(255,255,255,.24); color:#fff; border-color:transparent}

.sb__ia{margin:8px 14px 4px; position:relative}
.iaBtn{position:relative; display:flex; align-items:center; gap:12px; width:100%; height:var(--ih); padding:0 12px;
  border-radius:14px; cursor:pointer; border:1px solid transparent; overflow:hidden;
  background:linear-gradient(135deg, var(--accent-soft), transparent 80%);
  box-shadow:inset 0 0 0 1px var(--accent-soft);
  font-family:inherit; font-size:14px; font-weight:600; letter-spacing:-.01em; color:var(--accent-fg); transition:.22s}
.iaBtn:hover{transform:translateY(-1px); box-shadow:0 12px 26px -10px var(--accent-glow), inset 0 0 0 1px var(--accent-soft)}
.iaBtn.on{color:#fff; background:var(--accent-grad); box-shadow:0 14px 30px -10px var(--accent-glow), inset 0 1px 0 rgba(255,255,255,.22)}
.iaBtn__lb{flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; display:flex; flex-direction:column; line-height:1.1}
.iaBtn__lb small{font-size:10.5px; font-weight:500; opacity:.72; letter-spacing:0; margin-top:2px}
.iaBtn__shine{position:absolute; inset:0; background:linear-gradient(105deg,transparent 35%,rgba(255,255,255,.4) 50%,transparent 65%);
  transform:translateX(-130%)}
.iaBtn:hover .iaBtn__shine{animation:iaShine 1s var(--ease)}
@keyframes iaShine{to{transform:translateX(130%)}}

.sb__foot{flex:none; padding:10px 12px 14px; border-top:1px solid var(--hairline)}
.usr{display:flex; align-items:center; gap:11px; padding:8px; border-radius:14px; cursor:pointer; transition:.16s; border:1px solid transparent}
.usr:hover{background:var(--chip-bg); border-color:var(--chip-border)}
.usr__av{flex:none; position:relative; width:38px; height:38px; border-radius:12px; display:grid; place-items:center;
  font-weight:700; font-size:14px; color:#fff; letter-spacing:-.02em; background:var(--accent-grad); box-shadow:0 6px 16px -6px var(--accent-glow)}
.usr__dot{position:absolute; right:-2px; bottom:-2px; width:11px; height:11px; border-radius:50%; background:var(--success); border:2.5px solid var(--bg-app)}
.usr__meta{flex:1; min-width:0; overflow:hidden}
.usr__nm{font-weight:600; font-size:13.5px; color:var(--text-strong); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; line-height:1.2}
.usr__org{font-size:11.5px; color:var(--text-subtle); white-space:nowrap; overflow:hidden; text-overflow:ellipsis}
.usr__out{flex:none; width:32px; height:32px; display:grid; place-items:center; border:none; cursor:pointer; background:transparent;
  color:var(--text-subtle); border-radius:9px; transition:.16s}
.usr__out:hover{background:var(--danger-subtle); color:var(--danger)}

.sb.is-rail .sb__wm, .sb.is-rail .sb__sub, .sb.is-rail .sb__grp, .sb.is-rail .item__lb, .sb.is-rail .cnt,
.sb.is-rail .iaBtn__lb, .sb.is-rail .usr__meta, .sb.is-rail .usr__out, .sb.is-rail .sb__kbd{opacity:0; pointer-events:none; width:0; flex:0}
.sb.is-rail .sb__top{justify-content:center}
.sb.is-rail .item, .sb.is-rail .iaBtn, .sb.is-rail .usr{justify-content:center; padding:0}
.sb.is-rail .sb__search input{padding:0; color:transparent}
.sb.is-rail .sb__search svg{left:50%; transform:translateX(-50%)}
`;
function Sidebar({
  active,
  onNav,
  rail,
  onToggleRail
}) {
  _sbEffect(() => {
    if (document.getElementById("sb-css")) return;
    const s = document.createElement("style");
    s.id = "sb-css";
    s.textContent = SIDEBAR_CSS;
    document.head.appendChild(s);
  }, []);
  return /*#__PURE__*/React.createElement("aside", {
    className: "sb" + (rail ? " is-rail" : "")
  }, /*#__PURE__*/React.createElement("div", {
    className: "sb__top"
  }, /*#__PURE__*/React.createElement("div", {
    className: "sb__brand"
  }, /*#__PURE__*/React.createElement("div", {
    className: "sb__mark"
  }, /*#__PURE__*/React.createElement(OtaMark, {
    size: 40
  })), /*#__PURE__*/React.createElement("div", {
    className: "sb__wm"
  }, /*#__PURE__*/React.createElement("div", {
    className: "sb__name"
  }, "Ota", /*#__PURE__*/React.createElement("b", null, "Bill")), /*#__PURE__*/React.createElement("div", {
    className: "sb__sub"
  }, "Devis & factures \xB7 IA"))), !rail && /*#__PURE__*/React.createElement("button", {
    className: "sb__burger",
    onClick: onToggleRail,
    title: "R\xE9duire"
  }, Icons.collapse({
    size: 19
  }))), /*#__PURE__*/React.createElement("div", {
    className: "sb__search"
  }, Icons.search({
    size: 17
  }), !rail && /*#__PURE__*/React.createElement("input", {
    placeholder: "Rechercher\u2026"
  }), !rail && /*#__PURE__*/React.createElement("span", {
    className: "sb__kbd"
  }, "\u2318K")), /*#__PURE__*/React.createElement("nav", {
    className: "sb__nav"
  }, NAV_GROUPS.map(g => /*#__PURE__*/React.createElement("div", {
    key: g.group
  }, /*#__PURE__*/React.createElement("div", {
    className: "sb__grp"
  }, g.group), g.items.map(it => /*#__PURE__*/React.createElement("button", {
    key: it.id,
    className: "item" + (active === it.id ? " on" : ""),
    onClick: () => onNav(it.id),
    title: it.label
  }, /*#__PURE__*/React.createElement("span", {
    className: "item__ic"
  }, Icons[it.icon]({
    size: 20
  })), /*#__PURE__*/React.createElement("span", {
    className: "item__lb"
  }, it.label), it.count != null && /*#__PURE__*/React.createElement("span", {
    className: "cnt"
  }, it.count)))))), /*#__PURE__*/React.createElement("div", {
    className: "sb__ia"
  }, /*#__PURE__*/React.createElement("button", {
    className: "iaBtn" + (active === "ia" ? " on" : ""),
    onClick: () => onNav("ia"),
    title: "Assistant Otarie IA"
  }, /*#__PURE__*/React.createElement("span", {
    className: "iaBtn__shine"
  }), /*#__PURE__*/React.createElement(OtarieOrb, {
    size: 26,
    state: active === "ia" ? "generating" : "idle"
  }), /*#__PURE__*/React.createElement("span", {
    className: "iaBtn__lb"
  }, "Otarie IA", !rail && /*#__PURE__*/React.createElement("small", null, "Votre copilote")))), /*#__PURE__*/React.createElement("div", {
    className: "sb__foot"
  }, /*#__PURE__*/React.createElement("div", {
    className: "usr"
  }, /*#__PURE__*/React.createElement("div", {
    className: "usr__av"
  }, "CD", /*#__PURE__*/React.createElement("span", {
    className: "usr__dot"
  })), /*#__PURE__*/React.createElement("div", {
    className: "usr__meta"
  }, /*#__PURE__*/React.createElement("div", {
    className: "usr__nm"
  }, "Charlie Dubois"), /*#__PURE__*/React.createElement("div", {
    className: "usr__org"
  }, "Atelier Dubois")), /*#__PURE__*/React.createElement("button", {
    className: "usr__out",
    title: "Se d\xE9connecter"
  }, Icons.logout({
    size: 18
  })))));
}
Object.assign(window, {
  Sidebar,
  NAV_GROUPS
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "prototypes/refonte/refonte-sidebar.jsx", error: String((e && e.message) || e) }); }

// prototypes/refonte/tweaks-panel.jsx
try { (() => {
// @ds-adherence-ignore -- omelette starter scaffold (raw elements/hex/px by design)

/* BEGIN USAGE */
// tweaks-panel.jsx
// Reusable Tweaks shell + form-control helpers.
// Exports (to window): useTweaks, TweaksPanel, TweakSection, TweakRow, TweakSlider,
//   TweakToggle, TweakRadio, TweakSelect, TweakText, TweakNumber, TweakColor, TweakButton.
//
// Owns the host protocol (listens for __activate_edit_mode / __deactivate_edit_mode,
// posts __edit_mode_available / __edit_mode_set_keys / __edit_mode_dismissed) so
// individual prototypes don't re-roll it. Ships a consistent set of controls so you
// don't hand-draw <input type="range">, segmented radios, steppers, etc.
//
// Usage (in an HTML file that loads React + Babel):
//
//   const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
//     "primaryColor": "#D97757",
//     "palette": ["#D97757", "#29261b", "#f6f4ef"],
//     "fontSize": 16,
//     "density": "regular",
//     "dark": false
//   }/*EDITMODE-END*/;
//
//   function App() {
//     const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);
//     return (
//       <div style={{ fontSize: t.fontSize, color: t.primaryColor }}>
//         Hello
//         <TweaksPanel>
//           <TweakSection label="Typography" />
//           <TweakSlider label="Font size" value={t.fontSize} min={10} max={32} unit="px"
//                        onChange={(v) => setTweak('fontSize', v)} />
//           <TweakRadio  label="Density" value={t.density}
//                        options={['compact', 'regular', 'comfy']}
//                        onChange={(v) => setTweak('density', v)} />
//           <TweakSection label="Theme" />
//           <TweakColor  label="Primary" value={t.primaryColor}
//                        options={['#D97757', '#2A6FDB', '#1F8A5B', '#7A5AE0']}
//                        onChange={(v) => setTweak('primaryColor', v)} />
//           <TweakColor  label="Palette" value={t.palette}
//                        options={[['#D97757', '#29261b', '#f6f4ef'],
//                                  ['#475569', '#0f172a', '#f1f5f9']]}
//                        onChange={(v) => setTweak('palette', v)} />
//           <TweakToggle label="Dark mode" value={t.dark}
//                        onChange={(v) => setTweak('dark', v)} />
//         </TweaksPanel>
//       </div>
//     );
//   }
//
// TweakRadio is the segmented control for 2–3 short options (auto-falls-back to
// TweakSelect past ~16/~10 chars per label); reach for TweakSelect directly when
// options are many or long. For color tweaks always curate 3-4 options rather than
// a free picker; an option can also be a whole 2–5 color palette (the stored value
// is the array). The Tweak* controls are a floor, not a ceiling — build custom
// controls inside the panel if a tweak calls for UI they don't cover.
/* END USAGE */
// ─────────────────────────────────────────────────────────────────────────────

const __TWEAKS_STYLE = `
  .twk-panel{position:fixed;right:16px;bottom:16px;z-index:2147483646;width:280px;
    max-height:calc(100vh - 32px);display:flex;flex-direction:column;
    transform:scale(var(--dc-inv-zoom,1));transform-origin:bottom right;
    background:rgba(250,249,247,.78);color:#29261b;
    -webkit-backdrop-filter:blur(24px) saturate(160%);backdrop-filter:blur(24px) saturate(160%);
    border:.5px solid rgba(255,255,255,.6);border-radius:14px;
    box-shadow:0 1px 0 rgba(255,255,255,.5) inset,0 12px 40px rgba(0,0,0,.18);
    font:11.5px/1.4 ui-sans-serif,system-ui,-apple-system,sans-serif;overflow:hidden}
  .twk-hd{display:flex;align-items:center;justify-content:space-between;
    padding:10px 8px 10px 14px;cursor:move;user-select:none}
  .twk-hd b{font-size:12px;font-weight:600;letter-spacing:.01em}
  .twk-x{appearance:none;border:0;background:transparent;color:rgba(41,38,27,.55);
    width:22px;height:22px;border-radius:6px;cursor:default;font-size:13px;line-height:1}
  .twk-x:hover{background:rgba(0,0,0,.06);color:#29261b}
  .twk-body{padding:2px 14px 14px;display:flex;flex-direction:column;gap:10px;
    overflow-y:auto;overflow-x:hidden;min-height:0;
    scrollbar-width:thin;scrollbar-color:rgba(0,0,0,.15) transparent}
  .twk-body::-webkit-scrollbar{width:8px}
  .twk-body::-webkit-scrollbar-track{background:transparent;margin:2px}
  .twk-body::-webkit-scrollbar-thumb{background:rgba(0,0,0,.15);border-radius:4px;
    border:2px solid transparent;background-clip:content-box}
  .twk-body::-webkit-scrollbar-thumb:hover{background:rgba(0,0,0,.25);
    border:2px solid transparent;background-clip:content-box}
  .twk-row{display:flex;flex-direction:column;gap:5px}
  .twk-row-h{flex-direction:row;align-items:center;justify-content:space-between;gap:10px}
  .twk-lbl{display:flex;justify-content:space-between;align-items:baseline;
    color:rgba(41,38,27,.72)}
  .twk-lbl>span:first-child{font-weight:500}
  .twk-val{color:rgba(41,38,27,.5);font-variant-numeric:tabular-nums}

  .twk-sect{font-size:10px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;
    color:rgba(41,38,27,.45);padding:10px 0 0}
  .twk-sect:first-child{padding-top:0}

  .twk-field{appearance:none;box-sizing:border-box;width:100%;min-width:0;height:26px;padding:0 8px;
    border:.5px solid rgba(0,0,0,.1);border-radius:7px;
    background:rgba(255,255,255,.6);color:inherit;font:inherit;outline:none}
  .twk-field:focus{border-color:rgba(0,0,0,.25);background:rgba(255,255,255,.85)}
  select.twk-field{padding-right:22px;
    background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'><path fill='rgba(0,0,0,.5)' d='M0 0h10L5 6z'/></svg>");
    background-repeat:no-repeat;background-position:right 8px center}

  .twk-slider{appearance:none;-webkit-appearance:none;width:100%;height:4px;margin:6px 0;
    border-radius:999px;background:rgba(0,0,0,.12);outline:none}
  .twk-slider::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;
    width:14px;height:14px;border-radius:50%;background:#fff;
    border:.5px solid rgba(0,0,0,.12);box-shadow:0 1px 3px rgba(0,0,0,.2);cursor:default}
  .twk-slider::-moz-range-thumb{width:14px;height:14px;border-radius:50%;
    background:#fff;border:.5px solid rgba(0,0,0,.12);box-shadow:0 1px 3px rgba(0,0,0,.2);cursor:default}

  .twk-seg{position:relative;display:flex;padding:2px;border-radius:8px;
    background:rgba(0,0,0,.06);user-select:none}
  .twk-seg-thumb{position:absolute;top:2px;bottom:2px;border-radius:6px;
    background:rgba(255,255,255,.9);box-shadow:0 1px 2px rgba(0,0,0,.12);
    transition:left .15s cubic-bezier(.3,.7,.4,1),width .15s}
  .twk-seg.dragging .twk-seg-thumb{transition:none}
  .twk-seg button{appearance:none;position:relative;z-index:1;flex:1;border:0;
    background:transparent;color:inherit;font:inherit;font-weight:500;min-height:22px;
    border-radius:6px;cursor:default;padding:4px 6px;line-height:1.2;
    overflow-wrap:anywhere}

  .twk-toggle{position:relative;width:32px;height:18px;border:0;border-radius:999px;
    background:rgba(0,0,0,.15);transition:background .15s;cursor:default;padding:0}
  .twk-toggle[data-on="1"]{background:#34c759}
  .twk-toggle i{position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;
    background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25);transition:transform .15s}
  .twk-toggle[data-on="1"] i{transform:translateX(14px)}

  .twk-num{display:flex;align-items:center;box-sizing:border-box;min-width:0;height:26px;padding:0 0 0 8px;
    border:.5px solid rgba(0,0,0,.1);border-radius:7px;background:rgba(255,255,255,.6)}
  .twk-num-lbl{font-weight:500;color:rgba(41,38,27,.6);cursor:ew-resize;
    user-select:none;padding-right:8px}
  .twk-num input{flex:1;min-width:0;height:100%;border:0;background:transparent;
    font:inherit;font-variant-numeric:tabular-nums;text-align:right;padding:0 8px 0 0;
    outline:none;color:inherit;-moz-appearance:textfield}
  .twk-num input::-webkit-inner-spin-button,.twk-num input::-webkit-outer-spin-button{
    -webkit-appearance:none;margin:0}
  .twk-num-unit{padding-right:8px;color:rgba(41,38,27,.45)}

  .twk-btn{appearance:none;height:26px;padding:0 12px;border:0;border-radius:7px;
    background:rgba(0,0,0,.78);color:#fff;font:inherit;font-weight:500;cursor:default}
  .twk-btn:hover{background:rgba(0,0,0,.88)}
  .twk-btn.secondary{background:rgba(0,0,0,.06);color:inherit}
  .twk-btn.secondary:hover{background:rgba(0,0,0,.1)}

  .twk-swatch{appearance:none;-webkit-appearance:none;width:56px;height:22px;
    border:.5px solid rgba(0,0,0,.1);border-radius:6px;padding:0;cursor:default;
    background:transparent;flex-shrink:0}
  .twk-swatch::-webkit-color-swatch-wrapper{padding:0}
  .twk-swatch::-webkit-color-swatch{border:0;border-radius:5.5px}
  .twk-swatch::-moz-color-swatch{border:0;border-radius:5.5px}

  .twk-chips{display:flex;gap:6px}
  .twk-chip{position:relative;appearance:none;flex:1;min-width:0;height:46px;
    padding:0;border:0;border-radius:6px;overflow:hidden;cursor:default;
    box-shadow:0 0 0 .5px rgba(0,0,0,.12),0 1px 2px rgba(0,0,0,.06);
    transition:transform .12s cubic-bezier(.3,.7,.4,1),box-shadow .12s}
  .twk-chip:hover{transform:translateY(-1px);
    box-shadow:0 0 0 .5px rgba(0,0,0,.18),0 4px 10px rgba(0,0,0,.12)}
  .twk-chip[data-on="1"]{box-shadow:0 0 0 1.5px rgba(0,0,0,.85),
    0 2px 6px rgba(0,0,0,.15)}
  .twk-chip>span{position:absolute;top:0;bottom:0;right:0;width:34%;
    display:flex;flex-direction:column;box-shadow:-1px 0 0 rgba(0,0,0,.1)}
  .twk-chip>span>i{flex:1;box-shadow:0 -1px 0 rgba(0,0,0,.1)}
  .twk-chip>span>i:first-child{box-shadow:none}
  .twk-chip svg{position:absolute;top:6px;left:6px;width:13px;height:13px;
    filter:drop-shadow(0 1px 1px rgba(0,0,0,.3))}
`;

// ── useTweaks ───────────────────────────────────────────────────────────────
// Single source of truth for tweak values. setTweak persists via the host
// (__edit_mode_set_keys → host rewrites the EDITMODE block on disk).
function useTweaks(defaults) {
  const [values, setValues] = React.useState(defaults);
  // Accepts either setTweak('key', value) or setTweak({ key: value, ... }) so a
  // useState-style call doesn't write a "[object Object]" key into the persisted
  // JSON block.
  const setTweak = React.useCallback((keyOrEdits, val) => {
    const edits = typeof keyOrEdits === 'object' && keyOrEdits !== null ? keyOrEdits : {
      [keyOrEdits]: val
    };
    setValues(prev => ({
      ...prev,
      ...edits
    }));
    window.parent.postMessage({
      type: '__edit_mode_set_keys',
      edits
    }, '*');
    // Same-window signal so in-page listeners (deck-stage rail thumbnails)
    // can react — the parent message only reaches the host, not peers.
    window.dispatchEvent(new CustomEvent('tweakchange', {
      detail: edits
    }));
  }, []);
  return [values, setTweak];
}

// ── TweaksPanel ─────────────────────────────────────────────────────────────
// Floating shell. Registers the protocol listener BEFORE announcing
// availability — if the announce ran first, the host's activate could land
// before our handler exists and the toolbar toggle would silently no-op.
// The close button posts __edit_mode_dismissed so the host's toolbar toggle
// flips off in lockstep; the host echoes __deactivate_edit_mode back which
// is what actually hides the panel.
function TweaksPanel({
  title = 'Tweaks',
  children
}) {
  const [open, setOpen] = React.useState(false);
  const dragRef = React.useRef(null);
  const offsetRef = React.useRef({
    x: 16,
    y: 16
  });
  const PAD = 16;
  const clampToViewport = React.useCallback(() => {
    const panel = dragRef.current;
    if (!panel) return;
    const w = panel.offsetWidth,
      h = panel.offsetHeight;
    const maxRight = Math.max(PAD, window.innerWidth - w - PAD);
    const maxBottom = Math.max(PAD, window.innerHeight - h - PAD);
    offsetRef.current = {
      x: Math.min(maxRight, Math.max(PAD, offsetRef.current.x)),
      y: Math.min(maxBottom, Math.max(PAD, offsetRef.current.y))
    };
    panel.style.right = offsetRef.current.x + 'px';
    panel.style.bottom = offsetRef.current.y + 'px';
  }, []);
  React.useEffect(() => {
    if (!open) return;
    clampToViewport();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', clampToViewport);
      return () => window.removeEventListener('resize', clampToViewport);
    }
    const ro = new ResizeObserver(clampToViewport);
    ro.observe(document.documentElement);
    return () => ro.disconnect();
  }, [open, clampToViewport]);
  React.useEffect(() => {
    const onMsg = e => {
      const t = e?.data?.type;
      if (t === '__activate_edit_mode') setOpen(true);else if (t === '__deactivate_edit_mode') setOpen(false);
    };
    window.addEventListener('message', onMsg);
    window.parent.postMessage({
      type: '__edit_mode_available'
    }, '*');
    return () => window.removeEventListener('message', onMsg);
  }, []);
  const dismiss = () => {
    setOpen(false);
    window.parent.postMessage({
      type: '__edit_mode_dismissed'
    }, '*');
  };
  const onDragStart = e => {
    const panel = dragRef.current;
    if (!panel) return;
    const r = panel.getBoundingClientRect();
    const sx = e.clientX,
      sy = e.clientY;
    const startRight = window.innerWidth - r.right;
    const startBottom = window.innerHeight - r.bottom;
    const move = ev => {
      offsetRef.current = {
        x: startRight - (ev.clientX - sx),
        y: startBottom - (ev.clientY - sy)
      };
      clampToViewport();
    };
    const up = () => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  };
  if (!open) return null;
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("style", null, __TWEAKS_STYLE), /*#__PURE__*/React.createElement("div", {
    ref: dragRef,
    className: "twk-panel",
    "data-omelette-chrome": "",
    style: {
      right: offsetRef.current.x,
      bottom: offsetRef.current.y
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "twk-hd",
    onMouseDown: onDragStart
  }, /*#__PURE__*/React.createElement("b", null, title), /*#__PURE__*/React.createElement("button", {
    className: "twk-x",
    "aria-label": "Close tweaks",
    onMouseDown: e => e.stopPropagation(),
    onClick: dismiss
  }, "\u2715")), /*#__PURE__*/React.createElement("div", {
    className: "twk-body"
  }, children)));
}

// ── Layout helpers ──────────────────────────────────────────────────────────

function TweakSection({
  label,
  children
}) {
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    className: "twk-sect"
  }, label), children);
}
function TweakRow({
  label,
  value,
  children,
  inline = false
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: inline ? 'twk-row twk-row-h' : 'twk-row'
  }, /*#__PURE__*/React.createElement("div", {
    className: "twk-lbl"
  }, /*#__PURE__*/React.createElement("span", null, label), value != null && /*#__PURE__*/React.createElement("span", {
    className: "twk-val"
  }, value)), children);
}

// ── Controls ────────────────────────────────────────────────────────────────

function TweakSlider({
  label,
  value,
  min = 0,
  max = 100,
  step = 1,
  unit = '',
  onChange
}) {
  return /*#__PURE__*/React.createElement(TweakRow, {
    label: label,
    value: `${value}${unit}`
  }, /*#__PURE__*/React.createElement("input", {
    type: "range",
    className: "twk-slider",
    min: min,
    max: max,
    step: step,
    value: value,
    onChange: e => onChange(Number(e.target.value))
  }));
}
function TweakToggle({
  label,
  value,
  onChange
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "twk-row twk-row-h"
  }, /*#__PURE__*/React.createElement("div", {
    className: "twk-lbl"
  }, /*#__PURE__*/React.createElement("span", null, label)), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "twk-toggle",
    "data-on": value ? '1' : '0',
    role: "switch",
    "aria-checked": !!value,
    onClick: () => onChange(!value)
  }, /*#__PURE__*/React.createElement("i", null)));
}
function TweakRadio({
  label,
  value,
  options,
  onChange
}) {
  const trackRef = React.useRef(null);
  const [dragging, setDragging] = React.useState(false);
  // The active value is read by pointer-move handlers attached for the lifetime
  // of a drag — ref it so a stale closure doesn't fire onChange for every move.
  const valueRef = React.useRef(value);
  valueRef.current = value;

  // Segments wrap mid-word once per-segment width runs out. The track is
  // ~248px (280 panel − 28 body pad − 4 seg pad), each button loses 12px
  // to its own padding, and 11.5px system-ui averages ~6.3px/char — so 2
  // options fit ~16 chars each, 3 fit ~10. Past that (or >3 options), fall
  // back to a dropdown rather than wrap.
  const labelLen = o => String(typeof o === 'object' ? o.label : o).length;
  const maxLen = options.reduce((m, o) => Math.max(m, labelLen(o)), 0);
  const fitsAsSegments = maxLen <= ({
    2: 16,
    3: 10
  }[options.length] ?? 0);
  if (!fitsAsSegments) {
    // <select> emits strings — map back to the original option value so the
    // fallback stays type-preserving (numbers, booleans) like the segment path.
    const resolve = s => {
      const m = options.find(o => String(typeof o === 'object' ? o.value : o) === s);
      return m === undefined ? s : typeof m === 'object' ? m.value : m;
    };
    return /*#__PURE__*/React.createElement(TweakSelect, {
      label: label,
      value: value,
      options: options,
      onChange: s => onChange(resolve(s))
    });
  }
  const opts = options.map(o => typeof o === 'object' ? o : {
    value: o,
    label: o
  });
  const idx = Math.max(0, opts.findIndex(o => o.value === value));
  const n = opts.length;
  const segAt = clientX => {
    const r = trackRef.current.getBoundingClientRect();
    const inner = r.width - 4;
    const i = Math.floor((clientX - r.left - 2) / inner * n);
    return opts[Math.max(0, Math.min(n - 1, i))].value;
  };
  const onPointerDown = e => {
    setDragging(true);
    const v0 = segAt(e.clientX);
    if (v0 !== valueRef.current) onChange(v0);
    const move = ev => {
      if (!trackRef.current) return;
      const v = segAt(ev.clientX);
      if (v !== valueRef.current) onChange(v);
    };
    const up = () => {
      setDragging(false);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  return /*#__PURE__*/React.createElement(TweakRow, {
    label: label
  }, /*#__PURE__*/React.createElement("div", {
    ref: trackRef,
    role: "radiogroup",
    onPointerDown: onPointerDown,
    className: dragging ? 'twk-seg dragging' : 'twk-seg'
  }, /*#__PURE__*/React.createElement("div", {
    className: "twk-seg-thumb",
    style: {
      left: `calc(2px + ${idx} * (100% - 4px) / ${n})`,
      width: `calc((100% - 4px) / ${n})`
    }
  }), opts.map(o => /*#__PURE__*/React.createElement("button", {
    key: o.value,
    type: "button",
    role: "radio",
    "aria-checked": o.value === value
  }, o.label))));
}
function TweakSelect({
  label,
  value,
  options,
  onChange
}) {
  return /*#__PURE__*/React.createElement(TweakRow, {
    label: label
  }, /*#__PURE__*/React.createElement("select", {
    className: "twk-field",
    value: value,
    onChange: e => onChange(e.target.value)
  }, options.map(o => {
    const v = typeof o === 'object' ? o.value : o;
    const l = typeof o === 'object' ? o.label : o;
    return /*#__PURE__*/React.createElement("option", {
      key: v,
      value: v
    }, l);
  })));
}
function TweakText({
  label,
  value,
  placeholder,
  onChange
}) {
  return /*#__PURE__*/React.createElement(TweakRow, {
    label: label
  }, /*#__PURE__*/React.createElement("input", {
    className: "twk-field",
    type: "text",
    value: value,
    placeholder: placeholder,
    onChange: e => onChange(e.target.value)
  }));
}
function TweakNumber({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onChange
}) {
  const clamp = n => {
    if (min != null && n < min) return min;
    if (max != null && n > max) return max;
    return n;
  };
  const startRef = React.useRef({
    x: 0,
    val: 0
  });
  const onScrubStart = e => {
    e.preventDefault();
    startRef.current = {
      x: e.clientX,
      val: value
    };
    const decimals = (String(step).split('.')[1] || '').length;
    const move = ev => {
      const dx = ev.clientX - startRef.current.x;
      const raw = startRef.current.val + dx * step;
      const snapped = Math.round(raw / step) * step;
      onChange(clamp(Number(snapped.toFixed(decimals))));
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  return /*#__PURE__*/React.createElement("div", {
    className: "twk-num"
  }, /*#__PURE__*/React.createElement("span", {
    className: "twk-num-lbl",
    onPointerDown: onScrubStart
  }, label), /*#__PURE__*/React.createElement("input", {
    type: "number",
    value: value,
    min: min,
    max: max,
    step: step,
    onChange: e => onChange(clamp(Number(e.target.value)))
  }), unit && /*#__PURE__*/React.createElement("span", {
    className: "twk-num-unit"
  }, unit));
}

// Relative-luminance contrast pick — checkmarks drawn over a swatch need to
// read on both #111 and #fafafa without per-option configuration. Hex input
// only (#rgb / #rrggbb); named or rgb()/hsl() colors fall through to "light".
function __twkIsLight(hex) {
  const h = String(hex).replace('#', '');
  const x = h.length === 3 ? h.replace(/./g, c => c + c) : h.padEnd(6, '0');
  const n = parseInt(x.slice(0, 6), 16);
  if (Number.isNaN(n)) return true;
  const r = n >> 16 & 255,
    g = n >> 8 & 255,
    b = n & 255;
  return r * 299 + g * 587 + b * 114 > 148000;
}
const __TwkCheck = ({
  light
}) => /*#__PURE__*/React.createElement("svg", {
  viewBox: "0 0 14 14",
  "aria-hidden": "true"
}, /*#__PURE__*/React.createElement("path", {
  d: "M3 7.2 5.8 10 11 4.2",
  fill: "none",
  strokeWidth: "2.2",
  strokeLinecap: "round",
  strokeLinejoin: "round",
  stroke: light ? 'rgba(0,0,0,.78)' : '#fff'
}));

// TweakColor — curated color/palette picker. Each option is either a single
// hex string or an array of 1-5 hex strings; the card adapts — a lone color
// renders solid, a palette renders colors[0] as the hero (left ~2/3) with the
// rest stacked in a sharp column on the right. onChange emits the
// option in the shape it was passed (string stays string, array stays array).
// Without options it falls back to the native color input for back-compat.
function TweakColor({
  label,
  value,
  options,
  onChange
}) {
  if (!options || !options.length) {
    return /*#__PURE__*/React.createElement("div", {
      className: "twk-row twk-row-h"
    }, /*#__PURE__*/React.createElement("div", {
      className: "twk-lbl"
    }, /*#__PURE__*/React.createElement("span", null, label)), /*#__PURE__*/React.createElement("input", {
      type: "color",
      className: "twk-swatch",
      value: value,
      onChange: e => onChange(e.target.value)
    }));
  }
  // Native <input type=color> emits lowercase hex per the HTML spec, so
  // compare case-insensitively. String() guards JSON.stringify(undefined),
  // which returns the primitive undefined (no .toLowerCase).
  const key = o => String(JSON.stringify(o)).toLowerCase();
  const cur = key(value);
  return /*#__PURE__*/React.createElement(TweakRow, {
    label: label
  }, /*#__PURE__*/React.createElement("div", {
    className: "twk-chips",
    role: "radiogroup"
  }, options.map((o, i) => {
    const colors = Array.isArray(o) ? o : [o];
    const [hero, ...rest] = colors;
    const sup = rest.slice(0, 4);
    const on = key(o) === cur;
    return /*#__PURE__*/React.createElement("button", {
      key: i,
      type: "button",
      className: "twk-chip",
      role: "radio",
      "aria-checked": on,
      "data-on": on ? '1' : '0',
      "aria-label": colors.join(', '),
      title: colors.join(' · '),
      style: {
        background: hero
      },
      onClick: () => onChange(o)
    }, sup.length > 0 && /*#__PURE__*/React.createElement("span", null, sup.map((c, j) => /*#__PURE__*/React.createElement("i", {
      key: j,
      style: {
        background: c
      }
    }))), on && /*#__PURE__*/React.createElement(__TwkCheck, {
      light: __twkIsLight(hero)
    }));
  })));
}
function TweakButton({
  label,
  onClick,
  secondary = false
}) {
  return /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: secondary ? 'twk-btn secondary' : 'twk-btn',
    onClick: onClick
  }, label);
}
Object.assign(window, {
  useTweaks,
  TweaksPanel,
  TweakSection,
  TweakRow,
  TweakSlider,
  TweakToggle,
  TweakRadio,
  TweakSelect,
  TweakText,
  TweakNumber,
  TweakColor,
  TweakButton
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "prototypes/refonte/tweaks-panel.jsx", error: String((e && e.message) || e) }); }

// prototypes/sidebar-app.jsx
try { (() => {
/* OtaBill — Sidebar refonte. Interactive prototype. */
const {
  useState,
  useEffect,
  useRef,
  useLayoutEffect
} = React;
const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "activeStyle": "filled",
  "accent": "teal",
  "rounded": 14,
  "showCounts": true,
  "density": "regular",
  "dark": false
} /*EDITMODE-END*/;
const ACCENTS = {
  teal: {
    solid: "linear-gradient(135deg,#2DBBA4,#0E9C8A)",
    flat: "#0E9C8A",
    fg: "#0A6A61",
    tint: "#ECFAF6",
    glow: "rgba(14,156,138,.40)",
    ring: "rgba(14,156,138,.30)"
  },
  navy: {
    solid: "linear-gradient(135deg,#28528C,#173461)",
    flat: "#173461",
    fg: "#173461",
    tint: "#EBF0FA",
    glow: "rgba(23,52,97,.38)",
    ring: "rgba(46,107,255,.30)"
  },
  coral: {
    solid: "linear-gradient(135deg,#FF9E6B,#FF5470)",
    flat: "#FF5470",
    fg: "#ED3F63",
    tint: "#FFF1EA",
    glow: "rgba(255,84,112,.40)",
    ring: "rgba(255,84,112,.30)"
  }
};
const NAV = [{
  group: "Pilotage",
  items: [{
    id: "dash",
    label: "Tableau de bord",
    icon: "dashboard"
  }, {
    id: "clients",
    label: "Clients",
    icon: "clients"
  }]
}, {
  group: "Facturation",
  items: [{
    id: "devis",
    label: "Devis",
    icon: "devis",
    count: 3
  }, {
    id: "factures",
    label: "Factures",
    icon: "factures",
    count: 12
  }]
}, {
  group: "Espace",
  items: [{
    id: "apparence",
    label: "Apparence",
    icon: "apparence"
  }, {
    id: "parametres",
    label: "Paramètres",
    icon: "parametres"
  }]
}];
const FLAT = NAV.flatMap(g => g.items).concat([{
  id: "ia",
  label: "Assistant IA",
  icon: "ia"
}]);
const DENSITY = {
  compact: {
    h: 38,
    gap: 3,
    gGap: 14,
    font: 13.5
  },
  regular: {
    h: 44,
    gap: 5,
    gGap: 18,
    font: 14.5
  },
  comfy: {
    h: 50,
    gap: 7,
    gGap: 22,
    font: 15
  }
};

/* ---------- component CSS ---------- */
const APP_CSS = `
.shell{display:flex; height:100%; background:var(--bg-app); position:relative}
.sb{flex:none; display:flex; flex-direction:column; background:var(--surface);
  border-right:1px solid var(--border); position:relative; z-index:2;
  transition:width .34s var(--ease-out); overflow:hidden}
.sb__top{display:flex; align-items:center; gap:11px; padding:18px 16px 14px}
.sb__brand{display:flex; align-items:center; gap:11px; min-width:0; flex:1}
.sb__mark{flex:none; border-radius:13px; box-shadow:var(--shadow-sm); transition:transform .34s var(--ease-spring)}
.sb__mark:hover{transform:rotate(-6deg) scale(1.05)}
.sb__wm{min-width:0; overflow:hidden; white-space:nowrap}
.sb__name{font-weight:700; font-size:16px; letter-spacing:-.03em; color:var(--text-strong); line-height:1.1}
.sb__name b{color:var(--brand-fg); font-weight:700}
.sb__sub{font-size:11.5px; color:var(--text-subtle); font-weight:450; margin-top:1px}
.sb__burger{flex:none; width:34px; height:34px; display:grid; place-items:center; border:none; cursor:pointer;
  background:transparent; color:var(--text-muted); border-radius:9px; transition:.16s}
.sb__burger:hover{background:var(--surface-hover); color:var(--text-strong)}

.sb__search{margin:2px 14px 12px; position:relative; display:flex; align-items:center}
.sb__search svg{position:absolute; left:11px; color:var(--text-subtle); pointer-events:none}
.sb__search input{width:100%; height:38px; border-radius:10px; border:1px solid var(--border);
  background:var(--bg-app); padding:0 38px 0 36px; font-family:inherit; font-size:13.5px; color:var(--text-body);
  outline:none; transition:.16s; letter-spacing:-.01em}
.sb__search input::placeholder{color:var(--text-subtle)}
.sb__search input:focus{border-color:var(--ac-flat); box-shadow:0 0 0 3px var(--ac-ring); background:var(--surface)}
.sb__kbd{position:absolute; right:9px; font-family:var(--font-mono); font-size:10.5px; color:var(--text-subtle);
  background:var(--surface); border:1px solid var(--border); border-radius:5px; padding:2px 5px; line-height:1}

.sb__nav{flex:1; overflow-y:auto; overflow-x:hidden; padding:4px 12px 8px; position:relative}
.sb__grp{font-family:var(--font-mono); font-size:10.5px; font-weight:500; letter-spacing:.12em; text-transform:uppercase;
  color:var(--text-subtle); padding:0 10px 6px; white-space:nowrap; overflow:hidden}
.sb__list{position:relative; display:flex; flex-direction:column}

.item{position:relative; z-index:1; display:flex; align-items:center; gap:12px; height:var(--ih); padding:0 11px;
  border-radius:var(--ir); cursor:pointer; color:var(--text-muted); background:transparent; border:none; width:100%;
  font-family:inherit; font-size:var(--if); font-weight:500; letter-spacing:-.01em; text-align:left;
  transition:color .2s, background .28s var(--ease-out), box-shadow .28s var(--ease-out); white-space:nowrap}
.item:hover{color:var(--text-strong)}
.item:not(.is-active):hover{background:var(--surface-hover)}
.item__ic{flex:none; display:grid; place-items:center; width:24px; height:24px; transition:transform .3s var(--ease-spring)}
.item:hover .item__ic{transform:translateX(1px) scale(1.08)}
.item__lb{flex:1; overflow:hidden; text-overflow:ellipsis}
.item.is-active{font-weight:600}

/* filled */
.sb__nav[data-astyle="filled"] .item.is-active{background:var(--ac-solid); color:#fff;
  box-shadow:0 8px 20px -6px var(--ac-glow), inset 0 1px 0 rgba(255,255,255,.18)}
.sb__nav[data-astyle="filled"] .item.is-active .item__ic{filter:drop-shadow(0 1px 1px rgba(0,0,0,.18))}
/* soft */
.sb__nav[data-astyle="soft"] .item.is-active{background:var(--ac-tint); color:var(--ac-fg)}
[data-theme="dark"] .sb__nav[data-astyle="soft"] .item.is-active{background:rgba(255,255,255,.06); color:#fff}
/* bar */
.sb__nav[data-astyle="bar"] .item.is-active{background:var(--ac-tint); color:var(--ac-fg)}
.sb__nav[data-astyle="bar"] .item.is-active::before{content:""; position:absolute; left:5px; top:50%;
  transform:translateY(-50%); width:3.5px; height:55%; border-radius:99px; background:var(--ac-solid)}
[data-theme="dark"] .sb__nav[data-astyle="bar"] .item.is-active{background:rgba(255,255,255,.06); color:#fff}

.cnt{flex:none; min-width:20px; height:20px; padding:0 6px; border-radius:99px; display:grid; place-items:center;
  font-size:11px; font-weight:600; font-family:var(--font-mono); letter-spacing:0;
  background:var(--surface-active); color:var(--text-muted); transition:.2s}
.sb__nav[data-astyle="filled"] .item.is-active .cnt{background:rgba(255,255,255,.22); color:#fff}
.sb__nav[data-astyle="soft"] .item.is-active .cnt, .sb__nav[data-astyle="bar"] .item.is-active .cnt{
  background:var(--ac-solid); color:#fff; box-shadow:0 2px 6px -2px var(--ac-glow)}

/* IA item */
.sb__ia-wrap{padding:6px 12px 4px}
.ia{position:relative; display:flex; align-items:center; gap:12px; height:var(--ih); padding:0 11px; width:100%;
  border-radius:var(--ir); cursor:pointer; border:1px solid transparent; background:var(--ai-grad-soft);
  font-family:inherit; font-size:var(--if); font-weight:600; letter-spacing:-.01em; color:var(--ai-fg);
  overflow:hidden; transition:.2s; box-shadow:inset 0 0 0 1px rgba(255,122,92,.16)}
.ia:hover{transform:translateY(-1px); box-shadow:0 10px 24px -10px rgba(255,84,112,.5), inset 0 0 0 1px rgba(255,122,92,.3)}
.ia.is-active{color:#fff; background:var(--ai-grad); box-shadow:0 12px 26px -8px rgba(255,84,112,.55), inset 0 1px 0 rgba(255,255,255,.2)}
.ia__ic{flex:none; display:grid; place-items:center; width:24px; height:24px}
.ia__ic svg{animation:ia-twinkle 3.4s var(--ease-out) infinite}
@keyframes ia-twinkle{0%,100%{transform:scale(1) rotate(0)}50%{transform:scale(1.12) rotate(8deg)}}
.ia__lb{flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap}
.ia__badge{flex:none; font-family:var(--font-mono); font-size:10px; font-weight:600; letter-spacing:.04em;
  padding:3px 7px; border-radius:99px; background:rgba(255,255,255,.55); color:var(--pink-600)}
.ia.is-active .ia__badge{background:rgba(255,255,255,.25); color:#fff}
[data-theme="dark"] .ia__badge{background:rgba(255,153,133,.18); color:#FF9985}
.ia__shine{position:absolute; inset:0; background:linear-gradient(105deg,transparent 30%,rgba(255,255,255,.35) 50%,transparent 70%);
  transform:translateX(-120%); transition:none}
.ia:hover .ia__shine{animation:ia-shine .9s var(--ease-out)}
@keyframes ia-shine{to{transform:translateX(120%)}}

/* footer */
.sb__foot{flex:none; padding:10px 12px 14px; border-top:1px solid var(--divider)}
.usr{display:flex; align-items:center; gap:11px; padding:8px; border-radius:13px; cursor:pointer;
  transition:.16s; border:1px solid transparent}
.usr:hover{background:var(--surface-hover); border-color:var(--border)}
.usr__av{flex:none; position:relative; width:38px; height:38px; border-radius:11px;
  display:grid; place-items:center; font-weight:700; font-size:14px; color:#fff; letter-spacing:-.02em;
  background:linear-gradient(135deg,#39A9FF,#2E6BFF); box-shadow:var(--shadow-sm)}
.usr__dot{position:absolute; right:-2px; bottom:-2px; width:11px; height:11px; border-radius:50%;
  background:#1FA463; border:2.5px solid var(--surface)}
.usr__meta{flex:1; min-width:0; overflow:hidden}
.usr__nm{font-weight:600; font-size:13.5px; color:var(--text-strong); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; line-height:1.2}
.usr__org{font-size:11.5px; color:var(--text-subtle); white-space:nowrap; overflow:hidden; text-overflow:ellipsis}
.usr__out{flex:none; width:32px; height:32px; display:grid; place-items:center; border:none; cursor:pointer;
  background:transparent; color:var(--text-subtle); border-radius:9px; transition:.16s}
.usr__out:hover{background:var(--danger-subtle,#FBE0DF); color:#E5484D}

/* collapsed rail */
.sb.is-rail .sb__brand .sb__wm, .sb.is-rail .sb__sub, .sb.is-rail .sb__grp,
.sb.is-rail .item__lb, .sb.is-rail .cnt, .sb.is-rail .ia__lb, .sb.is-rail .ia__badge,
.sb.is-rail .usr__meta, .sb.is-rail .usr__out, .sb.is-rail .sb__kbd{opacity:0; pointer-events:none}
.sb.is-rail .sb__top{justify-content:center; padding-left:0; padding-right:0}
.sb.is-rail .sb__brand{flex:none; justify-content:center}
.sb.is-rail .item, .sb.is-rail .ia{justify-content:center; padding:0}
.sb.is-rail .item__lb, .sb.is-rail .ia__lb{flex:0; width:0}
.sb.is-rail .sb__search input{padding:0; color:transparent}
.sb.is-rail .sb__search svg{left:50%; transform:translateX(-50%)}
.sb.is-rail .usr{justify-content:center; padding:8px 0}

/* ----- content frame (context) ----- */
.main{flex:1; min-width:0; display:flex; flex-direction:column; overflow:hidden}
.topbar{flex:none; height:64px; display:flex; align-items:center; gap:14px; padding:0 26px; border-bottom:1px solid var(--border); background:var(--surface)}
.topbar h1{margin:0; font-size:18px; font-weight:650; letter-spacing:-.03em; color:var(--text-strong)}
.topbar .crumb{font-family:var(--font-mono); font-size:11px; color:var(--text-subtle); letter-spacing:.08em; text-transform:uppercase}
.tb-actions{margin-left:auto; display:flex; align-items:center; gap:8px}
.tb-btn{width:38px; height:38px; display:grid; place-items:center; border:1px solid var(--border); cursor:pointer;
  background:var(--surface); color:var(--text-muted); border-radius:10px; transition:.16s}
.tb-btn:hover{background:var(--surface-hover); color:var(--text-strong); border-color:var(--border-strong)}
.tb-cta{height:38px; padding:0 14px; display:inline-flex; align-items:center; gap:7px; border:none; cursor:pointer;
  border-radius:10px; background:var(--ac-solid); color:#fff; font-family:inherit; font-weight:600; font-size:13.5px;
  box-shadow:0 6px 16px -6px var(--ac-glow); transition:.16s; letter-spacing:-.01em}
.tb-cta:hover{filter:brightness(1.04); transform:translateY(-1px)}

.canvas{flex:1; overflow:auto; padding:28px 26px}
.hello{font-size:24px; font-weight:700; letter-spacing:-.035em; color:var(--text-strong); margin:0 0 4px}
.hello .wave{display:inline-block; animation:wave 2.4s var(--ease-out) infinite; transform-origin:70% 70%}
@keyframes wave{0%,60%,100%{transform:rotate(0)}10%,30%{transform:rotate(14deg)}20%{transform:rotate(-8deg)}}
.subhello{color:var(--text-muted); font-size:14.5px; margin:0 0 24px}
.stats{display:grid; grid-template-columns:repeat(3,1fr); gap:16px; margin-bottom:22px}
.stat{background:var(--surface); border:1px solid var(--border); border-radius:16px; padding:18px; box-shadow:var(--shadow-xs)}
.stat__lb{font-size:12.5px; color:var(--text-muted); display:flex; align-items:center; gap:7px; margin-bottom:10px}
.stat__chip{width:26px; height:26px; border-radius:8px; display:grid; place-items:center; color:#fff}
.stat__v{font-size:26px; font-weight:700; letter-spacing:-.04em; color:var(--text-strong)}
.stat__d{font-size:12px; font-weight:600; margin-top:4px}
.up{color:#1FA463}.down{color:#E5484D}
.panel{background:var(--surface); border:1px solid var(--border); border-radius:18px; padding:20px; box-shadow:var(--shadow-xs)}
.panel__h{display:flex; align-items:center; margin-bottom:16px}
.panel__h h3{margin:0; font-size:15px; font-weight:650; color:var(--text-strong); letter-spacing:-.02em}
.sk{height:13px; border-radius:6px; background:linear-gradient(90deg,var(--gray-100),var(--gray-150),var(--gray-100));
  background-size:200% 100%; animation:sh 1.6s linear infinite}
[data-theme="dark"] .sk{background:linear-gradient(90deg,#1B2128,#222932,#1B2128); background-size:200% 100%}
@keyframes sh{to{background-position:-200% 0}}
.row{display:flex; align-items:center; gap:14px; padding:12px 0; border-bottom:1px solid var(--divider)}
.row:last-child{border-bottom:none}
.hint{position:fixed; left:50%; bottom:18px; transform:translateX(-50%); z-index:30; font-size:12.5px;
  color:var(--text-muted); background:var(--surface); border:1px solid var(--border); border-radius:99px;
  padding:9px 18px; box-shadow:var(--shadow-lg); display:flex; align-items:center; gap:7px; white-space:nowrap; max-width:92vw}
.hint b{color:var(--text-strong); font-weight:600}
`;
function useAppCss() {
  useEffect(() => {
    if (document.getElementById("otb-app-css")) return;
    const s = document.createElement("style");
    s.id = "otb-app-css";
    s.textContent = APP_CSS;
    document.head.appendChild(s);
  }, []);
}
function NavItem({
  it,
  active,
  onClick,
  showCounts
}) {
  return /*#__PURE__*/React.createElement("button", {
    className: "item" + (active ? " is-active" : ""),
    onClick: onClick
  }, /*#__PURE__*/React.createElement("span", {
    className: "item__ic"
  }, Icons[it.icon]({
    size: 20
  })), /*#__PURE__*/React.createElement("span", {
    className: "item__lb"
  }, it.label), it.count != null && showCounts && /*#__PURE__*/React.createElement("span", {
    className: "cnt"
  }, it.count));
}
function App() {
  useAppCss();
  const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);
  const [active, setActive] = useState("dash");
  const [rail, setRail] = useState(false);
  const ac = ACCENTS[t.accent] || ACCENTS.teal;
  const dens = DENSITY[t.density] || DENSITY.regular;
  const dark = t.dark;

  // theme on document
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  }, [dark]);
  const cssVars = {
    "--ih": dens.h + "px",
    "--ir": t.rounded + "px",
    "--if": dens.font + "px",
    "--ac-solid": ac.solid,
    "--ac-flat": ac.flat,
    "--ac-fg": ac.fg,
    "--ac-tint": ac.tint,
    "--ac-glow": ac.glow,
    "--ac-ring": ac.ring
  };
  const iaActive = active === "ia";
  return /*#__PURE__*/React.createElement("div", {
    className: "shell",
    style: cssVars
  }, /*#__PURE__*/React.createElement("aside", {
    className: "sb" + (rail ? " is-rail" : ""),
    style: {
      width: rail ? 76 : 268
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "sb__top"
  }, /*#__PURE__*/React.createElement("div", {
    className: "sb__brand"
  }, /*#__PURE__*/React.createElement("div", {
    className: "sb__mark"
  }, /*#__PURE__*/React.createElement(OtaMark, {
    size: rail ? 40 : 38
  })), /*#__PURE__*/React.createElement("div", {
    className: "sb__wm"
  }, /*#__PURE__*/React.createElement("div", {
    className: "sb__name"
  }, "Ota", /*#__PURE__*/React.createElement("b", null, "Bill")), /*#__PURE__*/React.createElement("div", {
    className: "sb__sub"
  }, "Devis & factures"))), !rail && /*#__PURE__*/React.createElement("button", {
    className: "sb__burger",
    onClick: () => setRail(true),
    title: "R\xE9duire"
  }, Icons.collapse({
    size: 19
  }))), /*#__PURE__*/React.createElement("div", {
    className: "sb__search"
  }, Icons.search({
    size: 17
  }), !rail && /*#__PURE__*/React.createElement("input", {
    placeholder: "Rechercher\u2026"
  }), !rail && /*#__PURE__*/React.createElement("span", {
    className: "sb__kbd"
  }, "\u2318K")), /*#__PURE__*/React.createElement("nav", {
    className: "sb__nav",
    "data-astyle": t.activeStyle
  }, NAV.map(g => /*#__PURE__*/React.createElement("div", {
    key: g.group,
    style: {
      marginBottom: dens.gGap
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "sb__grp"
  }, g.group), /*#__PURE__*/React.createElement("div", {
    className: "sb__list",
    style: {
      gap: dens.gap
    }
  }, g.items.map(it => /*#__PURE__*/React.createElement(NavItem, {
    key: it.id,
    it: it,
    active: active === it.id,
    showCounts: t.showCounts,
    onClick: () => setActive(it.id)
  })))))), /*#__PURE__*/React.createElement("div", {
    className: "sb__ia-wrap"
  }, /*#__PURE__*/React.createElement("button", {
    className: "ia" + (iaActive ? " is-active" : ""),
    onClick: () => setActive("ia")
  }, /*#__PURE__*/React.createElement("span", {
    className: "ia__shine"
  }), /*#__PURE__*/React.createElement("span", {
    className: "ia__ic"
  }, Icons.ia({
    size: 20
  })), /*#__PURE__*/React.createElement("span", {
    className: "ia__lb"
  }, "Assistant IA"), /*#__PURE__*/React.createElement("span", {
    className: "ia__badge"
  }, "IA"))), /*#__PURE__*/React.createElement("div", {
    className: "sb__foot"
  }, /*#__PURE__*/React.createElement("div", {
    className: "usr"
  }, /*#__PURE__*/React.createElement("div", {
    className: "usr__av"
  }, "CD", /*#__PURE__*/React.createElement("span", {
    className: "usr__dot"
  })), /*#__PURE__*/React.createElement("div", {
    className: "usr__meta"
  }, /*#__PURE__*/React.createElement("div", {
    className: "usr__nm"
  }, "charlie Demo"), /*#__PURE__*/React.createElement("div", {
    className: "usr__org"
  }, "Demo Corp")), /*#__PURE__*/React.createElement("button", {
    className: "usr__out",
    title: "Se d\xE9connecter"
  }, Icons.logout({
    size: 18
  }))))), /*#__PURE__*/React.createElement("main", {
    className: "main"
  }, /*#__PURE__*/React.createElement("header", {
    className: "topbar"
  }, rail && /*#__PURE__*/React.createElement("button", {
    className: "tb-btn",
    onClick: () => setRail(false),
    title: "D\xE9ployer"
  }, Icons.collapse({
    size: 18
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "crumb"
  }, (FLAT.find(f => f.id === active) || {}).label === "Tableau de bord" ? "Accueil" : "OtaBill"), /*#__PURE__*/React.createElement("h1", null, (FLAT.find(f => f.id === active) || {
    label: "Tableau de bord"
  }).label)), /*#__PURE__*/React.createElement("div", {
    className: "tb-actions"
  }, /*#__PURE__*/React.createElement("button", {
    className: "tb-btn",
    onClick: () => setTweak("dark", !dark),
    title: "Th\xE8me"
  }, dark ? Icons.sun({
    size: 18
  }) : Icons.moon({
    size: 18
  })), /*#__PURE__*/React.createElement("button", {
    className: "tb-btn",
    title: "Notifications"
  }, Icons.bell({
    size: 18
  })), /*#__PURE__*/React.createElement("button", {
    className: "tb-cta"
  }, Icons.plus({
    size: 17
  }), " Nouveau devis"))), /*#__PURE__*/React.createElement("div", {
    className: "canvas"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "hello"
  }, "Bonjour Charlie ", /*#__PURE__*/React.createElement("span", {
    className: "wave"
  }, "\uD83D\uDC4B")), /*#__PURE__*/React.createElement("p", {
    className: "subhello"
  }, "Voici l'activit\xE9 de Demo Corp aujourd'hui."), /*#__PURE__*/React.createElement("div", {
    className: "stats"
  }, /*#__PURE__*/React.createElement(Stat, {
    lb: "Chiffre du mois",
    v: "14 280 \u20AC",
    d: "+12,4%",
    up: true,
    icon: "factures",
    col: "linear-gradient(135deg,#2DBBA4,#0E9C8A)"
  }), /*#__PURE__*/React.createElement(Stat, {
    lb: "Devis en attente",
    v: "3",
    d: "2 \xE0 relancer",
    icon: "devis",
    col: "linear-gradient(135deg,#39A9FF,#2E6BFF)"
  }), /*#__PURE__*/React.createElement(Stat, {
    lb: "Nouveaux clients",
    v: "+8",
    d: "+3 vs. sem.",
    up: true,
    icon: "clients",
    col: "linear-gradient(135deg,#7C6BF5,#5B3FE0)"
  })), /*#__PURE__*/React.createElement("div", {
    className: "panel"
  }, /*#__PURE__*/React.createElement("div", {
    className: "panel__h"
  }, /*#__PURE__*/React.createElement("h3", null, "Derniers documents")), [78, 64, 71].map((w, i) => /*#__PURE__*/React.createElement("div", {
    className: "row",
    key: i
  }, /*#__PURE__*/React.createElement("div", {
    className: "sk",
    style: {
      width: 34,
      height: 34,
      borderRadius: 9
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "sk",
    style: {
      width: w + "%",
      marginBottom: 7
    }
  }), /*#__PURE__*/React.createElement("div", {
    className: "sk",
    style: {
      width: w - 26 + "%",
      height: 10
    }
  })), /*#__PURE__*/React.createElement("div", {
    className: "sk",
    style: {
      width: 62,
      height: 24,
      borderRadius: 99
    }
  })))))), /*#__PURE__*/React.createElement("div", {
    className: "hint"
  }, "Clique la nav \xB7 ", /*#__PURE__*/React.createElement("b", null, "r\xE9duis"), " le menu \xB7 change de ", /*#__PURE__*/React.createElement("b", null, "th\xE8me"), " \xB7 ouvre les ", /*#__PURE__*/React.createElement("b", null, "Tweaks")), /*#__PURE__*/React.createElement(TweaksPanel, null, /*#__PURE__*/React.createElement(TweakSection, {
    label: "\xC9l\xE9ment actif"
  }), /*#__PURE__*/React.createElement(TweakRadio, {
    label: "Style",
    value: t.activeStyle,
    options: ["filled", "soft", "bar"],
    onChange: v => setTweak("activeStyle", v)
  }), /*#__PURE__*/React.createElement(TweakColor, {
    label: "Accent",
    value: t.accent === "teal" ? "#0E9C8A" : t.accent === "navy" ? "#173461" : "#FF5470",
    options: ["#0E9C8A", "#173461", "#FF5470"],
    onChange: v => setTweak("accent", v === "#0E9C8A" ? "teal" : v === "#173461" ? "navy" : "coral")
  }), /*#__PURE__*/React.createElement(TweakSection, {
    label: "Forme & densit\xE9"
  }), /*#__PURE__*/React.createElement(TweakSlider, {
    label: "Arrondi",
    value: t.rounded,
    min: 8,
    max: 20,
    unit: "px",
    onChange: v => setTweak("rounded", v)
  }), /*#__PURE__*/React.createElement(TweakRadio, {
    label: "Densit\xE9",
    value: t.density,
    options: ["compact", "regular", "comfy"],
    onChange: v => setTweak("density", v)
  }), /*#__PURE__*/React.createElement(TweakToggle, {
    label: "Compteurs",
    value: t.showCounts,
    onChange: v => setTweak("showCounts", v)
  }), /*#__PURE__*/React.createElement(TweakSection, {
    label: "Th\xE8me"
  }), /*#__PURE__*/React.createElement(TweakToggle, {
    label: "Mode sombre",
    value: t.dark,
    onChange: v => setTweak("dark", v)
  })));
}
function Stat({
  lb,
  v,
  d,
  up,
  icon,
  col
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "stat"
  }, /*#__PURE__*/React.createElement("div", {
    className: "stat__lb"
  }, /*#__PURE__*/React.createElement("span", {
    className: "stat__chip",
    style: {
      background: col
    }
  }, Icons[icon]({
    size: 15
  })), lb), /*#__PURE__*/React.createElement("div", {
    className: "stat__v"
  }, v), /*#__PURE__*/React.createElement("div", {
    className: "stat__d " + (up ? "up" : "")
  }, d));
}
ReactDOM.createRoot(document.getElementById("root")).render(/*#__PURE__*/React.createElement(App, null));
})(); } catch (e) { __ds_ns.__errors.push({ path: "prototypes/sidebar-app.jsx", error: String((e && e.message) || e) }); }

// prototypes/sidebar-icons.jsx
try { (() => {
/* OtaBill sidebar — icon set. Stroke 1.75, rounded, currentColor. */
const I = ({
  d,
  children,
  size = 20,
  fill
}) => /*#__PURE__*/React.createElement("svg", {
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: fill || "none",
  stroke: "currentColor",
  strokeWidth: "1.75",
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": "true"
}, d ? /*#__PURE__*/React.createElement("path", {
  d: d
}) : children);
const Icons = {
  dashboard: p => /*#__PURE__*/React.createElement(I, p, /*#__PURE__*/React.createElement("rect", {
    x: "3",
    y: "3",
    width: "7.5",
    height: "7.5",
    rx: "2"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "13.5",
    y: "3",
    width: "7.5",
    height: "7.5",
    rx: "2"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "3",
    y: "13.5",
    width: "7.5",
    height: "7.5",
    rx: "2"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "13.5",
    y: "13.5",
    width: "7.5",
    height: "7.5",
    rx: "2"
  })),
  clients: p => /*#__PURE__*/React.createElement(I, p, /*#__PURE__*/React.createElement("circle", {
    cx: "9",
    cy: "8",
    r: "3.2"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M3.5 19.5a5.5 5.5 0 0 1 11 0"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M16 5.2a3.2 3.2 0 0 1 0 6"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M17.5 14.4a5.5 5.5 0 0 1 3 5.1"
  })),
  devis: p => /*#__PURE__*/React.createElement(I, p, /*#__PURE__*/React.createElement("path", {
    d: "M6 2.75h7.5L19 8.25v11A2 2 0 0 1 17 21.25H6A2 2 0 0 1 4 19.25V4.75A2 2 0 0 1 6 2.75Z"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M13 2.75V8.25h5.5"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M8 13h6M8 16.5h4"
  })),
  factures: p => /*#__PURE__*/React.createElement(I, p, /*#__PURE__*/React.createElement("path", {
    d: "M5 2.75h11A1.5 1.5 0 0 1 17.5 4.25V21.25l-2.4-1.6-2.4 1.6-2.4-1.6-2.4 1.6-2.4-1.6V4.25A1.5 1.5 0 0 1 5 2.75Z"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M8 8h6M8 11.5h6M8 15h3.5"
  })),
  apparence: p => /*#__PURE__*/React.createElement(I, p, /*#__PURE__*/React.createElement("path", {
    d: "M12 3.2a8.8 8.8 0 1 0 0 17.6c1.2 0 1.9-.9 1.9-1.9 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.8 1.8-1.8H17a3.8 3.8 0 0 0 3.8-3.8C20.8 6.4 16.9 3.2 12 3.2Z"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "7.7",
    cy: "11",
    r: "1.05",
    fill: "currentColor",
    stroke: "none"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "7.8",
    r: "1.05",
    fill: "currentColor",
    stroke: "none"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "16.2",
    cy: "10.6",
    r: "1.05",
    fill: "currentColor",
    stroke: "none"
  })),
  parametres: p => /*#__PURE__*/React.createElement(I, p, /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "3.1"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M12 2.6v2.2M12 19.2v2.2M21.4 12h-2.2M4.8 12H2.6M18.6 5.4l-1.6 1.6M7 17l-1.6 1.6M18.6 18.6 17 17M7 7 5.4 5.4"
  })),
  ia: p => /*#__PURE__*/React.createElement(I, p, /*#__PURE__*/React.createElement("path", {
    d: "M12 3.5l1.7 4.3 4.3 1.7-4.3 1.7L12 15.5l-1.7-4.3L6 9.5l4.3-1.7L12 3.5Z"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M18.5 14.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2Z"
  })),
  search: p => /*#__PURE__*/React.createElement(I, p, /*#__PURE__*/React.createElement("circle", {
    cx: "10.5",
    cy: "10.5",
    r: "6.5"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M20 20l-4.8-4.8"
  })),
  logout: p => /*#__PURE__*/React.createElement(I, p, /*#__PURE__*/React.createElement("path", {
    d: "M14 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-2.5"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M10 12h10M17 9l3 3-3 3"
  })),
  collapse: p => /*#__PURE__*/React.createElement(I, p, /*#__PURE__*/React.createElement("path", {
    d: "M4 6h16M4 12h16M4 18h16"
  })),
  chevron: p => /*#__PURE__*/React.createElement(I, p, /*#__PURE__*/React.createElement("path", {
    d: "M9 6l6 6-6 6"
  })),
  sun: p => /*#__PURE__*/React.createElement(I, p, /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "4"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M12 2.5v2M12 19.5v2M21.5 12h-2M4.5 12h-2M18.4 5.6l-1.4 1.4M7 17l-1.4 1.4M18.4 18.4 17 17M7 7 5.6 5.6"
  })),
  moon: p => /*#__PURE__*/React.createElement(I, p, /*#__PURE__*/React.createElement("path", {
    d: "M20 13.5A8 8 0 0 1 10.5 4a8 8 0 1 0 9.5 9.5Z"
  })),
  plus: p => /*#__PURE__*/React.createElement(I, p, /*#__PURE__*/React.createElement("path", {
    d: "M12 5v14M5 12h14"
  })),
  bell: p => /*#__PURE__*/React.createElement(I, p, /*#__PURE__*/React.createElement("path", {
    d: "M18 8.5a6 6 0 1 0-12 0c0 6-2.5 7.5-2.5 7.5h17S18 14.5 18 8.5Z"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M10 19.5a2 2 0 0 0 4 0"
  })),
  help: p => /*#__PURE__*/React.createElement(I, p, /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "9"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M9.4 9.2a2.7 2.7 0 0 1 5.2 1c0 1.8-2.6 2.3-2.6 2.3"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "12",
    cy: "16.4",
    r: "0.9",
    fill: "currentColor",
    stroke: "none"
  }))
};

/* OtaBill mark — navy rounded tile + simplified babine (nose + ω + electric whiskers).
   variant: "color" (navy tile) | "mono" */
function OtaMark({
  size = 36,
  radius = 11
}) {
  return /*#__PURE__*/React.createElement("svg", {
    width: size,
    height: size,
    viewBox: "0 0 120 120",
    fill: "none",
    "aria-label": "OtaBill",
    style: {
      display: "block"
    }
  }, /*#__PURE__*/React.createElement("defs", null, /*#__PURE__*/React.createElement("linearGradient", {
    id: "otm-tile",
    x1: "14",
    y1: "8",
    x2: "106",
    y2: "112",
    gradientUnits: "userSpaceOnUse"
  }, /*#__PURE__*/React.createElement("stop", {
    stopColor: "#28528C"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: ".55",
    stopColor: "#173461"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#0E1F3D"
  })), /*#__PURE__*/React.createElement("radialGradient", {
    id: "otm-hi",
    cx: ".34",
    cy: ".26",
    r: ".7"
  }, /*#__PURE__*/React.createElement("stop", {
    stopColor: "#fff",
    stopOpacity: ".35"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#fff",
    stopOpacity: "0"
  }))), /*#__PURE__*/React.createElement("rect", {
    x: "6",
    y: "6",
    width: "108",
    height: "108",
    rx: radius * (108 / 36),
    fill: "url(#otm-tile)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "6",
    y: "6",
    width: "108",
    height: "108",
    rx: radius * (108 / 36),
    fill: "url(#otm-hi)"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M48 49 Q60 44 72 49 Q75 57 60 64 Q45 57 48 49 Z",
    fill: "#fff"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M60 64 L60 72",
    stroke: "#fff",
    strokeWidth: "5",
    strokeLinecap: "round"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M60 72 C60 82 47 84 39 76",
    stroke: "#fff",
    strokeWidth: "5",
    strokeLinecap: "round",
    fill: "none"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M60 72 C60 82 73 84 81 76",
    stroke: "#fff",
    strokeWidth: "5",
    strokeLinecap: "round",
    fill: "none"
  }), /*#__PURE__*/React.createElement("g", {
    stroke: "#5C8CFF",
    strokeWidth: "3.4",
    strokeLinecap: "round",
    fill: "none"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M46 66 Q30 63 18 65"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M74 66 Q90 63 102 65"
  })));
}
Object.assign(window, {
  Icons,
  OtaMark
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "prototypes/sidebar-icons.jsx", error: String((e && e.message) || e) }); }

// prototypes/tweaks-panel.jsx
try { (() => {
// @ds-adherence-ignore -- omelette starter scaffold (raw elements/hex/px by design)

/* BEGIN USAGE */
// tweaks-panel.jsx
// Reusable Tweaks shell + form-control helpers.
// Exports (to window): useTweaks, TweaksPanel, TweakSection, TweakRow, TweakSlider,
//   TweakToggle, TweakRadio, TweakSelect, TweakText, TweakNumber, TweakColor, TweakButton.
//
// Owns the host protocol (listens for __activate_edit_mode / __deactivate_edit_mode,
// posts __edit_mode_available / __edit_mode_set_keys / __edit_mode_dismissed) so
// individual prototypes don't re-roll it. Ships a consistent set of controls so you
// don't hand-draw <input type="range">, segmented radios, steppers, etc.
//
// Usage (in an HTML file that loads React + Babel):
//
//   const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
//     "primaryColor": "#D97757",
//     "palette": ["#D97757", "#29261b", "#f6f4ef"],
//     "fontSize": 16,
//     "density": "regular",
//     "dark": false
//   }/*EDITMODE-END*/;
//
//   function App() {
//     const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);
//     return (
//       <div style={{ fontSize: t.fontSize, color: t.primaryColor }}>
//         Hello
//         <TweaksPanel>
//           <TweakSection label="Typography" />
//           <TweakSlider label="Font size" value={t.fontSize} min={10} max={32} unit="px"
//                        onChange={(v) => setTweak('fontSize', v)} />
//           <TweakRadio  label="Density" value={t.density}
//                        options={['compact', 'regular', 'comfy']}
//                        onChange={(v) => setTweak('density', v)} />
//           <TweakSection label="Theme" />
//           <TweakColor  label="Primary" value={t.primaryColor}
//                        options={['#D97757', '#2A6FDB', '#1F8A5B', '#7A5AE0']}
//                        onChange={(v) => setTweak('primaryColor', v)} />
//           <TweakColor  label="Palette" value={t.palette}
//                        options={[['#D97757', '#29261b', '#f6f4ef'],
//                                  ['#475569', '#0f172a', '#f1f5f9']]}
//                        onChange={(v) => setTweak('palette', v)} />
//           <TweakToggle label="Dark mode" value={t.dark}
//                        onChange={(v) => setTweak('dark', v)} />
//         </TweaksPanel>
//       </div>
//     );
//   }
//
// TweakRadio is the segmented control for 2–3 short options (auto-falls-back to
// TweakSelect past ~16/~10 chars per label); reach for TweakSelect directly when
// options are many or long. For color tweaks always curate 3-4 options rather than
// a free picker; an option can also be a whole 2–5 color palette (the stored value
// is the array). The Tweak* controls are a floor, not a ceiling — build custom
// controls inside the panel if a tweak calls for UI they don't cover.
/* END USAGE */
// ─────────────────────────────────────────────────────────────────────────────

const __TWEAKS_STYLE = `
  .twk-panel{position:fixed;right:16px;bottom:16px;z-index:2147483646;width:280px;
    max-height:calc(100vh - 32px);display:flex;flex-direction:column;
    transform:scale(var(--dc-inv-zoom,1));transform-origin:bottom right;
    background:rgba(250,249,247,.78);color:#29261b;
    -webkit-backdrop-filter:blur(24px) saturate(160%);backdrop-filter:blur(24px) saturate(160%);
    border:.5px solid rgba(255,255,255,.6);border-radius:14px;
    box-shadow:0 1px 0 rgba(255,255,255,.5) inset,0 12px 40px rgba(0,0,0,.18);
    font:11.5px/1.4 ui-sans-serif,system-ui,-apple-system,sans-serif;overflow:hidden}
  .twk-hd{display:flex;align-items:center;justify-content:space-between;
    padding:10px 8px 10px 14px;cursor:move;user-select:none}
  .twk-hd b{font-size:12px;font-weight:600;letter-spacing:.01em}
  .twk-x{appearance:none;border:0;background:transparent;color:rgba(41,38,27,.55);
    width:22px;height:22px;border-radius:6px;cursor:default;font-size:13px;line-height:1}
  .twk-x:hover{background:rgba(0,0,0,.06);color:#29261b}
  .twk-body{padding:2px 14px 14px;display:flex;flex-direction:column;gap:10px;
    overflow-y:auto;overflow-x:hidden;min-height:0;
    scrollbar-width:thin;scrollbar-color:rgba(0,0,0,.15) transparent}
  .twk-body::-webkit-scrollbar{width:8px}
  .twk-body::-webkit-scrollbar-track{background:transparent;margin:2px}
  .twk-body::-webkit-scrollbar-thumb{background:rgba(0,0,0,.15);border-radius:4px;
    border:2px solid transparent;background-clip:content-box}
  .twk-body::-webkit-scrollbar-thumb:hover{background:rgba(0,0,0,.25);
    border:2px solid transparent;background-clip:content-box}
  .twk-row{display:flex;flex-direction:column;gap:5px}
  .twk-row-h{flex-direction:row;align-items:center;justify-content:space-between;gap:10px}
  .twk-lbl{display:flex;justify-content:space-between;align-items:baseline;
    color:rgba(41,38,27,.72)}
  .twk-lbl>span:first-child{font-weight:500}
  .twk-val{color:rgba(41,38,27,.5);font-variant-numeric:tabular-nums}

  .twk-sect{font-size:10px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;
    color:rgba(41,38,27,.45);padding:10px 0 0}
  .twk-sect:first-child{padding-top:0}

  .twk-field{appearance:none;box-sizing:border-box;width:100%;min-width:0;height:26px;padding:0 8px;
    border:.5px solid rgba(0,0,0,.1);border-radius:7px;
    background:rgba(255,255,255,.6);color:inherit;font:inherit;outline:none}
  .twk-field:focus{border-color:rgba(0,0,0,.25);background:rgba(255,255,255,.85)}
  select.twk-field{padding-right:22px;
    background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'><path fill='rgba(0,0,0,.5)' d='M0 0h10L5 6z'/></svg>");
    background-repeat:no-repeat;background-position:right 8px center}

  .twk-slider{appearance:none;-webkit-appearance:none;width:100%;height:4px;margin:6px 0;
    border-radius:999px;background:rgba(0,0,0,.12);outline:none}
  .twk-slider::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;
    width:14px;height:14px;border-radius:50%;background:#fff;
    border:.5px solid rgba(0,0,0,.12);box-shadow:0 1px 3px rgba(0,0,0,.2);cursor:default}
  .twk-slider::-moz-range-thumb{width:14px;height:14px;border-radius:50%;
    background:#fff;border:.5px solid rgba(0,0,0,.12);box-shadow:0 1px 3px rgba(0,0,0,.2);cursor:default}

  .twk-seg{position:relative;display:flex;padding:2px;border-radius:8px;
    background:rgba(0,0,0,.06);user-select:none}
  .twk-seg-thumb{position:absolute;top:2px;bottom:2px;border-radius:6px;
    background:rgba(255,255,255,.9);box-shadow:0 1px 2px rgba(0,0,0,.12);
    transition:left .15s cubic-bezier(.3,.7,.4,1),width .15s}
  .twk-seg.dragging .twk-seg-thumb{transition:none}
  .twk-seg button{appearance:none;position:relative;z-index:1;flex:1;border:0;
    background:transparent;color:inherit;font:inherit;font-weight:500;min-height:22px;
    border-radius:6px;cursor:default;padding:4px 6px;line-height:1.2;
    overflow-wrap:anywhere}

  .twk-toggle{position:relative;width:32px;height:18px;border:0;border-radius:999px;
    background:rgba(0,0,0,.15);transition:background .15s;cursor:default;padding:0}
  .twk-toggle[data-on="1"]{background:#34c759}
  .twk-toggle i{position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;
    background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25);transition:transform .15s}
  .twk-toggle[data-on="1"] i{transform:translateX(14px)}

  .twk-num{display:flex;align-items:center;box-sizing:border-box;min-width:0;height:26px;padding:0 0 0 8px;
    border:.5px solid rgba(0,0,0,.1);border-radius:7px;background:rgba(255,255,255,.6)}
  .twk-num-lbl{font-weight:500;color:rgba(41,38,27,.6);cursor:ew-resize;
    user-select:none;padding-right:8px}
  .twk-num input{flex:1;min-width:0;height:100%;border:0;background:transparent;
    font:inherit;font-variant-numeric:tabular-nums;text-align:right;padding:0 8px 0 0;
    outline:none;color:inherit;-moz-appearance:textfield}
  .twk-num input::-webkit-inner-spin-button,.twk-num input::-webkit-outer-spin-button{
    -webkit-appearance:none;margin:0}
  .twk-num-unit{padding-right:8px;color:rgba(41,38,27,.45)}

  .twk-btn{appearance:none;height:26px;padding:0 12px;border:0;border-radius:7px;
    background:rgba(0,0,0,.78);color:#fff;font:inherit;font-weight:500;cursor:default}
  .twk-btn:hover{background:rgba(0,0,0,.88)}
  .twk-btn.secondary{background:rgba(0,0,0,.06);color:inherit}
  .twk-btn.secondary:hover{background:rgba(0,0,0,.1)}

  .twk-swatch{appearance:none;-webkit-appearance:none;width:56px;height:22px;
    border:.5px solid rgba(0,0,0,.1);border-radius:6px;padding:0;cursor:default;
    background:transparent;flex-shrink:0}
  .twk-swatch::-webkit-color-swatch-wrapper{padding:0}
  .twk-swatch::-webkit-color-swatch{border:0;border-radius:5.5px}
  .twk-swatch::-moz-color-swatch{border:0;border-radius:5.5px}

  .twk-chips{display:flex;gap:6px}
  .twk-chip{position:relative;appearance:none;flex:1;min-width:0;height:46px;
    padding:0;border:0;border-radius:6px;overflow:hidden;cursor:default;
    box-shadow:0 0 0 .5px rgba(0,0,0,.12),0 1px 2px rgba(0,0,0,.06);
    transition:transform .12s cubic-bezier(.3,.7,.4,1),box-shadow .12s}
  .twk-chip:hover{transform:translateY(-1px);
    box-shadow:0 0 0 .5px rgba(0,0,0,.18),0 4px 10px rgba(0,0,0,.12)}
  .twk-chip[data-on="1"]{box-shadow:0 0 0 1.5px rgba(0,0,0,.85),
    0 2px 6px rgba(0,0,0,.15)}
  .twk-chip>span{position:absolute;top:0;bottom:0;right:0;width:34%;
    display:flex;flex-direction:column;box-shadow:-1px 0 0 rgba(0,0,0,.1)}
  .twk-chip>span>i{flex:1;box-shadow:0 -1px 0 rgba(0,0,0,.1)}
  .twk-chip>span>i:first-child{box-shadow:none}
  .twk-chip svg{position:absolute;top:6px;left:6px;width:13px;height:13px;
    filter:drop-shadow(0 1px 1px rgba(0,0,0,.3))}
`;

// ── useTweaks ───────────────────────────────────────────────────────────────
// Single source of truth for tweak values. setTweak persists via the host
// (__edit_mode_set_keys → host rewrites the EDITMODE block on disk).
function useTweaks(defaults) {
  const [values, setValues] = React.useState(defaults);
  // Accepts either setTweak('key', value) or setTweak({ key: value, ... }) so a
  // useState-style call doesn't write a "[object Object]" key into the persisted
  // JSON block.
  const setTweak = React.useCallback((keyOrEdits, val) => {
    const edits = typeof keyOrEdits === 'object' && keyOrEdits !== null ? keyOrEdits : {
      [keyOrEdits]: val
    };
    setValues(prev => ({
      ...prev,
      ...edits
    }));
    window.parent.postMessage({
      type: '__edit_mode_set_keys',
      edits
    }, '*');
    // Same-window signal so in-page listeners (deck-stage rail thumbnails)
    // can react — the parent message only reaches the host, not peers.
    window.dispatchEvent(new CustomEvent('tweakchange', {
      detail: edits
    }));
  }, []);
  return [values, setTweak];
}

// ── TweaksPanel ─────────────────────────────────────────────────────────────
// Floating shell. Registers the protocol listener BEFORE announcing
// availability — if the announce ran first, the host's activate could land
// before our handler exists and the toolbar toggle would silently no-op.
// The close button posts __edit_mode_dismissed so the host's toolbar toggle
// flips off in lockstep; the host echoes __deactivate_edit_mode back which
// is what actually hides the panel.
function TweaksPanel({
  title = 'Tweaks',
  children
}) {
  const [open, setOpen] = React.useState(false);
  const dragRef = React.useRef(null);
  const offsetRef = React.useRef({
    x: 16,
    y: 16
  });
  const PAD = 16;
  const clampToViewport = React.useCallback(() => {
    const panel = dragRef.current;
    if (!panel) return;
    const w = panel.offsetWidth,
      h = panel.offsetHeight;
    const maxRight = Math.max(PAD, window.innerWidth - w - PAD);
    const maxBottom = Math.max(PAD, window.innerHeight - h - PAD);
    offsetRef.current = {
      x: Math.min(maxRight, Math.max(PAD, offsetRef.current.x)),
      y: Math.min(maxBottom, Math.max(PAD, offsetRef.current.y))
    };
    panel.style.right = offsetRef.current.x + 'px';
    panel.style.bottom = offsetRef.current.y + 'px';
  }, []);
  React.useEffect(() => {
    if (!open) return;
    clampToViewport();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', clampToViewport);
      return () => window.removeEventListener('resize', clampToViewport);
    }
    const ro = new ResizeObserver(clampToViewport);
    ro.observe(document.documentElement);
    return () => ro.disconnect();
  }, [open, clampToViewport]);
  React.useEffect(() => {
    const onMsg = e => {
      const t = e?.data?.type;
      if (t === '__activate_edit_mode') setOpen(true);else if (t === '__deactivate_edit_mode') setOpen(false);
    };
    window.addEventListener('message', onMsg);
    window.parent.postMessage({
      type: '__edit_mode_available'
    }, '*');
    return () => window.removeEventListener('message', onMsg);
  }, []);
  const dismiss = () => {
    setOpen(false);
    window.parent.postMessage({
      type: '__edit_mode_dismissed'
    }, '*');
  };
  const onDragStart = e => {
    const panel = dragRef.current;
    if (!panel) return;
    const r = panel.getBoundingClientRect();
    const sx = e.clientX,
      sy = e.clientY;
    const startRight = window.innerWidth - r.right;
    const startBottom = window.innerHeight - r.bottom;
    const move = ev => {
      offsetRef.current = {
        x: startRight - (ev.clientX - sx),
        y: startBottom - (ev.clientY - sy)
      };
      clampToViewport();
    };
    const up = () => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  };
  if (!open) return null;
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("style", null, __TWEAKS_STYLE), /*#__PURE__*/React.createElement("div", {
    ref: dragRef,
    className: "twk-panel",
    "data-omelette-chrome": "",
    style: {
      right: offsetRef.current.x,
      bottom: offsetRef.current.y
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "twk-hd",
    onMouseDown: onDragStart
  }, /*#__PURE__*/React.createElement("b", null, title), /*#__PURE__*/React.createElement("button", {
    className: "twk-x",
    "aria-label": "Close tweaks",
    onMouseDown: e => e.stopPropagation(),
    onClick: dismiss
  }, "\u2715")), /*#__PURE__*/React.createElement("div", {
    className: "twk-body"
  }, children)));
}

// ── Layout helpers ──────────────────────────────────────────────────────────

function TweakSection({
  label,
  children
}) {
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    className: "twk-sect"
  }, label), children);
}
function TweakRow({
  label,
  value,
  children,
  inline = false
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: inline ? 'twk-row twk-row-h' : 'twk-row'
  }, /*#__PURE__*/React.createElement("div", {
    className: "twk-lbl"
  }, /*#__PURE__*/React.createElement("span", null, label), value != null && /*#__PURE__*/React.createElement("span", {
    className: "twk-val"
  }, value)), children);
}

// ── Controls ────────────────────────────────────────────────────────────────

function TweakSlider({
  label,
  value,
  min = 0,
  max = 100,
  step = 1,
  unit = '',
  onChange
}) {
  return /*#__PURE__*/React.createElement(TweakRow, {
    label: label,
    value: `${value}${unit}`
  }, /*#__PURE__*/React.createElement("input", {
    type: "range",
    className: "twk-slider",
    min: min,
    max: max,
    step: step,
    value: value,
    onChange: e => onChange(Number(e.target.value))
  }));
}
function TweakToggle({
  label,
  value,
  onChange
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "twk-row twk-row-h"
  }, /*#__PURE__*/React.createElement("div", {
    className: "twk-lbl"
  }, /*#__PURE__*/React.createElement("span", null, label)), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "twk-toggle",
    "data-on": value ? '1' : '0',
    role: "switch",
    "aria-checked": !!value,
    onClick: () => onChange(!value)
  }, /*#__PURE__*/React.createElement("i", null)));
}
function TweakRadio({
  label,
  value,
  options,
  onChange
}) {
  const trackRef = React.useRef(null);
  const [dragging, setDragging] = React.useState(false);
  // The active value is read by pointer-move handlers attached for the lifetime
  // of a drag — ref it so a stale closure doesn't fire onChange for every move.
  const valueRef = React.useRef(value);
  valueRef.current = value;

  // Segments wrap mid-word once per-segment width runs out. The track is
  // ~248px (280 panel − 28 body pad − 4 seg pad), each button loses 12px
  // to its own padding, and 11.5px system-ui averages ~6.3px/char — so 2
  // options fit ~16 chars each, 3 fit ~10. Past that (or >3 options), fall
  // back to a dropdown rather than wrap.
  const labelLen = o => String(typeof o === 'object' ? o.label : o).length;
  const maxLen = options.reduce((m, o) => Math.max(m, labelLen(o)), 0);
  const fitsAsSegments = maxLen <= ({
    2: 16,
    3: 10
  }[options.length] ?? 0);
  if (!fitsAsSegments) {
    // <select> emits strings — map back to the original option value so the
    // fallback stays type-preserving (numbers, booleans) like the segment path.
    const resolve = s => {
      const m = options.find(o => String(typeof o === 'object' ? o.value : o) === s);
      return m === undefined ? s : typeof m === 'object' ? m.value : m;
    };
    return /*#__PURE__*/React.createElement(TweakSelect, {
      label: label,
      value: value,
      options: options,
      onChange: s => onChange(resolve(s))
    });
  }
  const opts = options.map(o => typeof o === 'object' ? o : {
    value: o,
    label: o
  });
  const idx = Math.max(0, opts.findIndex(o => o.value === value));
  const n = opts.length;
  const segAt = clientX => {
    const r = trackRef.current.getBoundingClientRect();
    const inner = r.width - 4;
    const i = Math.floor((clientX - r.left - 2) / inner * n);
    return opts[Math.max(0, Math.min(n - 1, i))].value;
  };
  const onPointerDown = e => {
    setDragging(true);
    const v0 = segAt(e.clientX);
    if (v0 !== valueRef.current) onChange(v0);
    const move = ev => {
      if (!trackRef.current) return;
      const v = segAt(ev.clientX);
      if (v !== valueRef.current) onChange(v);
    };
    const up = () => {
      setDragging(false);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  return /*#__PURE__*/React.createElement(TweakRow, {
    label: label
  }, /*#__PURE__*/React.createElement("div", {
    ref: trackRef,
    role: "radiogroup",
    onPointerDown: onPointerDown,
    className: dragging ? 'twk-seg dragging' : 'twk-seg'
  }, /*#__PURE__*/React.createElement("div", {
    className: "twk-seg-thumb",
    style: {
      left: `calc(2px + ${idx} * (100% - 4px) / ${n})`,
      width: `calc((100% - 4px) / ${n})`
    }
  }), opts.map(o => /*#__PURE__*/React.createElement("button", {
    key: o.value,
    type: "button",
    role: "radio",
    "aria-checked": o.value === value
  }, o.label))));
}
function TweakSelect({
  label,
  value,
  options,
  onChange
}) {
  return /*#__PURE__*/React.createElement(TweakRow, {
    label: label
  }, /*#__PURE__*/React.createElement("select", {
    className: "twk-field",
    value: value,
    onChange: e => onChange(e.target.value)
  }, options.map(o => {
    const v = typeof o === 'object' ? o.value : o;
    const l = typeof o === 'object' ? o.label : o;
    return /*#__PURE__*/React.createElement("option", {
      key: v,
      value: v
    }, l);
  })));
}
function TweakText({
  label,
  value,
  placeholder,
  onChange
}) {
  return /*#__PURE__*/React.createElement(TweakRow, {
    label: label
  }, /*#__PURE__*/React.createElement("input", {
    className: "twk-field",
    type: "text",
    value: value,
    placeholder: placeholder,
    onChange: e => onChange(e.target.value)
  }));
}
function TweakNumber({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onChange
}) {
  const clamp = n => {
    if (min != null && n < min) return min;
    if (max != null && n > max) return max;
    return n;
  };
  const startRef = React.useRef({
    x: 0,
    val: 0
  });
  const onScrubStart = e => {
    e.preventDefault();
    startRef.current = {
      x: e.clientX,
      val: value
    };
    const decimals = (String(step).split('.')[1] || '').length;
    const move = ev => {
      const dx = ev.clientX - startRef.current.x;
      const raw = startRef.current.val + dx * step;
      const snapped = Math.round(raw / step) * step;
      onChange(clamp(Number(snapped.toFixed(decimals))));
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  return /*#__PURE__*/React.createElement("div", {
    className: "twk-num"
  }, /*#__PURE__*/React.createElement("span", {
    className: "twk-num-lbl",
    onPointerDown: onScrubStart
  }, label), /*#__PURE__*/React.createElement("input", {
    type: "number",
    value: value,
    min: min,
    max: max,
    step: step,
    onChange: e => onChange(clamp(Number(e.target.value)))
  }), unit && /*#__PURE__*/React.createElement("span", {
    className: "twk-num-unit"
  }, unit));
}

// Relative-luminance contrast pick — checkmarks drawn over a swatch need to
// read on both #111 and #fafafa without per-option configuration. Hex input
// only (#rgb / #rrggbb); named or rgb()/hsl() colors fall through to "light".
function __twkIsLight(hex) {
  const h = String(hex).replace('#', '');
  const x = h.length === 3 ? h.replace(/./g, c => c + c) : h.padEnd(6, '0');
  const n = parseInt(x.slice(0, 6), 16);
  if (Number.isNaN(n)) return true;
  const r = n >> 16 & 255,
    g = n >> 8 & 255,
    b = n & 255;
  return r * 299 + g * 587 + b * 114 > 148000;
}
const __TwkCheck = ({
  light
}) => /*#__PURE__*/React.createElement("svg", {
  viewBox: "0 0 14 14",
  "aria-hidden": "true"
}, /*#__PURE__*/React.createElement("path", {
  d: "M3 7.2 5.8 10 11 4.2",
  fill: "none",
  strokeWidth: "2.2",
  strokeLinecap: "round",
  strokeLinejoin: "round",
  stroke: light ? 'rgba(0,0,0,.78)' : '#fff'
}));

// TweakColor — curated color/palette picker. Each option is either a single
// hex string or an array of 1-5 hex strings; the card adapts — a lone color
// renders solid, a palette renders colors[0] as the hero (left ~2/3) with the
// rest stacked in a sharp column on the right. onChange emits the
// option in the shape it was passed (string stays string, array stays array).
// Without options it falls back to the native color input for back-compat.
function TweakColor({
  label,
  value,
  options,
  onChange
}) {
  if (!options || !options.length) {
    return /*#__PURE__*/React.createElement("div", {
      className: "twk-row twk-row-h"
    }, /*#__PURE__*/React.createElement("div", {
      className: "twk-lbl"
    }, /*#__PURE__*/React.createElement("span", null, label)), /*#__PURE__*/React.createElement("input", {
      type: "color",
      className: "twk-swatch",
      value: value,
      onChange: e => onChange(e.target.value)
    }));
  }
  // Native <input type=color> emits lowercase hex per the HTML spec, so
  // compare case-insensitively. String() guards JSON.stringify(undefined),
  // which returns the primitive undefined (no .toLowerCase).
  const key = o => String(JSON.stringify(o)).toLowerCase();
  const cur = key(value);
  return /*#__PURE__*/React.createElement(TweakRow, {
    label: label
  }, /*#__PURE__*/React.createElement("div", {
    className: "twk-chips",
    role: "radiogroup"
  }, options.map((o, i) => {
    const colors = Array.isArray(o) ? o : [o];
    const [hero, ...rest] = colors;
    const sup = rest.slice(0, 4);
    const on = key(o) === cur;
    return /*#__PURE__*/React.createElement("button", {
      key: i,
      type: "button",
      className: "twk-chip",
      role: "radio",
      "aria-checked": on,
      "data-on": on ? '1' : '0',
      "aria-label": colors.join(', '),
      title: colors.join(' · '),
      style: {
        background: hero
      },
      onClick: () => onChange(o)
    }, sup.length > 0 && /*#__PURE__*/React.createElement("span", null, sup.map((c, j) => /*#__PURE__*/React.createElement("i", {
      key: j,
      style: {
        background: c
      }
    }))), on && /*#__PURE__*/React.createElement(__TwkCheck, {
      light: __twkIsLight(hero)
    }));
  })));
}
function TweakButton({
  label,
  onClick,
  secondary = false
}) {
  return /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: secondary ? 'twk-btn secondary' : 'twk-btn',
    onClick: onClick
  }, label);
}
Object.assign(window, {
  useTweaks,
  TweaksPanel,
  TweakSection,
  TweakRow,
  TweakSlider,
  TweakToggle,
  TweakRadio,
  TweakSelect,
  TweakText,
  TweakNumber,
  TweakColor,
  TweakButton
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "prototypes/tweaks-panel.jsx", error: String((e && e.message) || e) }); }

// prototypes/variantes/design-canvas.jsx
try { (() => {
// @ds-adherence-ignore -- omelette starter scaffold (raw elements/hex/px by design)

/* BEGIN USAGE */
// DesignCanvas.jsx — Figma-ish design canvas wrapper
// Warm gray grid bg + Sections + Artboards + PostIt notes.
// Exports (to window): DesignCanvas, DCSection, DCArtboard, DCPostIt.
// Artboards are reorderable (grip-drag), deletable, labels/titles are
// inline-editable, and any artboard can be opened in a fullscreen focus
// overlay (←/→/Esc). State persists to a .design-canvas.state.json sidecar
// via the host bridge. No assets, no deps.
//
// Usage:
//   <DesignCanvas>
//     <DCSection id="onboarding" title="Onboarding" subtitle="First-run variants">
//       <DCArtboard id="a" label="A · Dusk" width={260} height={480}>…</DCArtboard>
//       <DCArtboard id="b" label="B · Minimal" width={260} height={480}>…</DCArtboard>
//     </DCSection>
//   </DesignCanvas>
//
// Artboards are static design frames, not scroll regions — never use
// height: 100% + overflow: auto/scroll on inner elements; size each artboard
// to fit its content (explicit pixel height, or let it grow).
/* END USAGE */

const DC = {
  bg: '#f0eee9',
  grid: 'rgba(0,0,0,0.06)',
  label: 'rgba(60,50,40,0.7)',
  title: 'rgba(40,30,20,0.85)',
  subtitle: 'rgba(60,50,40,0.6)',
  postitBg: '#fef4a8',
  postitText: '#5a4a2a',
  font: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif'
};

// One-time CSS injection (classes are dc-prefixed so they don't collide with
// the hosted design's own styles).
if (typeof document !== 'undefined' && !document.getElementById('dc-styles')) {
  const s = document.createElement('style');
  s.id = 'dc-styles';
  s.textContent = ['.dc-editable{cursor:text;outline:none;white-space:nowrap;border-radius:3px;padding:0 2px;margin:0 -2px}', '.dc-editable:focus{background:#fff;box-shadow:0 0 0 1.5px #c96442}', '[data-dc-slot]{transition:transform .18s cubic-bezier(.2,.7,.3,1)}', '[data-dc-slot].dc-dragging{transition:none;z-index:10;pointer-events:none}', '[data-dc-slot].dc-dragging .dc-card{box-shadow:0 12px 40px rgba(0,0,0,.25),0 0 0 2px #c96442;transform:scale(1.02)}',
  // isolation:isolate contains artboard content's z-indexes so a
  // z-indexed child (sticky navbar etc.) can't paint over .dc-header or
  // the .dc-menu popover that drops into the top of the card.
  '.dc-card{isolation:isolate;transition:box-shadow .15s,transform .15s}', '.dc-card *{scrollbar-width:none}', '.dc-card *::-webkit-scrollbar{display:none}',
  // Per-artboard header: grip + label on the left, delete/expand on the
  // right. Single flex row; when the artboard's on-screen width is too
  // narrow for both the label yields (ellipsis, then hidden entirely below
  // ~4ch via the container query) and the buttons stay on the row.
  '.dc-header{position:absolute;bottom:100%;left:-4px;margin-bottom:calc(4px * var(--dc-inv-zoom,1));z-index:2;', '  display:flex;align-items:center;container-type:inline-size}', '.dc-labelrow{display:flex;align-items:center;gap:4px;height:24px;flex:1 1 auto;min-width:0}', '.dc-grip{flex:0 0 auto;cursor:grab;display:flex;align-items:center;padding:5px 4px;border-radius:4px;transition:background .12s,opacity .12s}', '.dc-grip:hover{background:rgba(0,0,0,.08)}', '.dc-grip:active{cursor:grabbing}', '.dc-labeltext{flex:1 1 auto;min-width:0;cursor:pointer;border-radius:4px;padding:3px 6px;', '  display:flex;align-items:center;transition:background .12s;overflow:hidden}',
  // Below ~4ch of label room: hide the label entirely, and drop the grip to
  // hover-only (same reveal rule as .dc-btns) so a narrow header is clean
  // until the card is moused.
  '@container (max-width: 110px){', '  .dc-labeltext{display:none}', '  .dc-grip{opacity:0}', '  [data-dc-slot]:hover .dc-grip{opacity:1}', '}', '.dc-labeltext:hover{background:rgba(0,0,0,.05)}', '.dc-labeltext .dc-editable{overflow:hidden;text-overflow:ellipsis;max-width:100%}', '.dc-labeltext .dc-editable:focus{overflow:visible;text-overflow:clip}', '.dc-btns{flex:0 0 auto;margin-left:auto;display:flex;gap:2px;opacity:0;transition:opacity .12s}', '[data-dc-slot]:hover .dc-btns,.dc-btns:has(.dc-menu){opacity:1}', '.dc-expand,.dc-kebab{width:22px;height:22px;border-radius:5px;border:none;cursor:pointer;padding:0;', '  background:transparent;color:rgba(60,50,40,.7);display:flex;align-items:center;justify-content:center;', '  font:inherit;transition:background .12s,color .12s}', '.dc-expand:hover,.dc-kebab:hover{background:rgba(0,0,0,.06);color:#2a251f}',
  // Slot hosting an open menu floats above later siblings (which otherwise
  // paint on top — same z-index:auto, later DOM order) so the popup isn't
  // clipped by the next card.
  '[data-dc-slot]:has(.dc-menu){z-index:10}', '.dc-menu{position:absolute;top:100%;right:0;margin-top:4px;background:#fff;border-radius:8px;', '  box-shadow:0 8px 28px rgba(0,0,0,.18),0 0 0 1px rgba(0,0,0,.05);padding:4px;min-width:160px;z-index:10}', '.dc-menu button{display:block;width:100%;padding:7px 10px;border:0;background:transparent;', '  border-radius:5px;font-family:inherit;font-size:13px;font-weight:500;line-height:1.2;', '  color:#29261b;cursor:pointer;text-align:left;transition:background .12s;white-space:nowrap}', '.dc-menu button:hover{background:rgba(0,0,0,.05)}', '.dc-menu hr{border:0;border-top:1px solid rgba(0,0,0,.08);margin:4px 2px}', '.dc-menu .dc-danger{color:#c96442}', '.dc-menu .dc-danger:hover{background:rgba(201,100,66,.1)}',
  // Chrome (titles / labels / buttons) counter-scales against the viewport
  // zoom so it stays a constant on-screen size. --dc-inv-zoom is set by
  // DCViewport on every transform update and inherits to all descendants —
  // any overlay inside the world (e.g. a TweaksPanel on an artboard) can use
  // it the same way.
  //
  // The header uses transform:scale (out-of-flow, so layout impact doesn't
  // matter) with its world-space width set to card-width / inv-zoom so that
  // after counter-scaling its on-screen width exactly matches the card's —
  // that's what lets the container query + text-overflow behave against the
  // card's visible edge at every zoom level.
  //
  // The section head uses CSS zoom instead of transform so its layout box
  // grows with the counter-scale, pushing the card row down — otherwise the
  // constant-screen-size title would overflow into the (shrinking) world-
  // space gap and overlap the artboard headers at low zoom.
  '.dc-header{width:calc((100% + 4px) / var(--dc-inv-zoom,1));', '  transform:scale(var(--dc-inv-zoom,1));transform-origin:bottom left}', '.dc-sectionhead{zoom:var(--dc-inv-zoom,1)}'].join('\n');
  document.head.appendChild(s);
}
const DCCtx = React.createContext(null);

// Recursively unwrap React.Fragment so <>…</> grouping doesn't hide
// DCSection/DCArtboard children from the type-based walks below.
function dcFlatten(children) {
  const out = [];
  React.Children.forEach(children, c => {
    if (c && c.type === React.Fragment) out.push(...dcFlatten(c.props.children));else out.push(c);
  });
  return out;
}

// ─────────────────────────────────────────────────────────────
// DesignCanvas — stateful wrapper around the pan/zoom viewport.
// Owns runtime state (per-section order, renamed titles/labels, hidden
// artboards, focused artboard). Order/titles/labels/hidden persist to a
// .design-canvas.state.json
// sidecar next to the HTML. Reads go via plain fetch() so the saved
// arrangement is visible anywhere the HTML + sidecar are served together
// (omelette preview, direct link, downloaded zip). Writes go through the
// host's window.omelette bridge — editing requires the omelette runtime.
// Focus is ephemeral.
// ─────────────────────────────────────────────────────────────
const DC_STATE_FILE = '.design-canvas.state.json';
function DesignCanvas({
  children,
  minScale,
  maxScale,
  style
}) {
  const [state, setState] = React.useState({
    sections: {},
    focus: null
  });
  // Hold rendering until the sidecar read settles so the saved order/titles
  // appear on first paint (no source-order flash). didRead gates writes until
  // the read settles so the empty initial state can't clobber a slow read;
  // skipNextWrite suppresses the one echo-write that would otherwise follow
  // hydration.
  const [ready, setReady] = React.useState(false);
  const didRead = React.useRef(false);
  const skipNextWrite = React.useRef(false);
  React.useEffect(() => {
    let off = false;
    fetch('./' + DC_STATE_FILE).then(r => r.ok ? r.json() : null).then(saved => {
      if (off || !saved || !saved.sections) return;
      skipNextWrite.current = true;
      setState(s => ({
        ...s,
        sections: saved.sections
      }));
    }).catch(() => {}).finally(() => {
      didRead.current = true;
      if (!off) setReady(true);
    });
    const t = setTimeout(() => {
      if (!off) setReady(true);
    }, 150);
    return () => {
      off = true;
      clearTimeout(t);
    };
  }, []);
  React.useEffect(() => {
    if (!didRead.current) return;
    if (skipNextWrite.current) {
      skipNextWrite.current = false;
      return;
    }
    const t = setTimeout(() => {
      window.omelette?.writeFile(DC_STATE_FILE, JSON.stringify({
        sections: state.sections
      })).catch(() => {});
    }, 250);
    return () => clearTimeout(t);
  }, [state.sections]);

  // Build registries synchronously from children so FocusOverlay can read
  // them in the same render. Fragments are flattened; wrapping in other
  // elements still opts out of focus/reorder.
  const registry = {}; // slotId -> { sectionId, artboard }
  const sectionMeta = {}; // sectionId -> { title, subtitle, slotIds[] }
  const sectionOrder = [];
  dcFlatten(children).forEach(sec => {
    if (!sec || sec.type !== DCSection) return;
    const sid = sec.props.id ?? sec.props.title;
    if (!sid) return;
    sectionOrder.push(sid);
    const persisted = state.sections[sid] || {};
    const abs = [];
    dcFlatten(sec.props.children).forEach(ab => {
      if (!ab || ab.type !== DCArtboard) return;
      const aid = ab.props.id ?? ab.props.label;
      if (aid) abs.push([aid, ab]);
    });
    // hidden is scoped to one source revision — when the agent regenerates
    // (artboard-ID set changes), prior deletes don't apply to new content.
    const srcKey = abs.map(([k]) => k).join('\x1f');
    const hidden = persisted.srcKey === srcKey ? persisted.hidden || [] : [];
    const srcIds = [];
    abs.forEach(([aid, ab]) => {
      if (hidden.includes(aid)) return;
      registry[`${sid}/${aid}`] = {
        sectionId: sid,
        artboard: ab
      };
      srcIds.push(aid);
    });
    const kept = (persisted.order || []).filter(k => srcIds.includes(k));
    sectionMeta[sid] = {
      title: persisted.title ?? sec.props.title,
      subtitle: sec.props.subtitle,
      slotIds: [...kept, ...srcIds.filter(k => !kept.includes(k))]
    };
  });
  const api = React.useMemo(() => ({
    state,
    section: id => state.sections[id] || {},
    patchSection: (id, p) => setState(s => ({
      ...s,
      sections: {
        ...s.sections,
        [id]: {
          ...s.sections[id],
          ...(typeof p === 'function' ? p(s.sections[id] || {}) : p)
        }
      }
    })),
    setFocus: slotId => setState(s => ({
      ...s,
      focus: slotId
    }))
  }), [state]);

  // Esc exits focus; any outside pointerdown commits an in-progress rename.
  React.useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape') api.setFocus(null);
    };
    const onPd = e => {
      const ae = document.activeElement;
      if (ae && ae.isContentEditable && !ae.contains(e.target)) ae.blur();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPd, true);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPd, true);
    };
  }, [api]);
  return /*#__PURE__*/React.createElement(DCCtx.Provider, {
    value: api
  }, /*#__PURE__*/React.createElement(DCViewport, {
    minScale: minScale,
    maxScale: maxScale,
    style: style
  }, ready && children), state.focus && registry[state.focus] && /*#__PURE__*/React.createElement(DCFocusOverlay, {
    entry: registry[state.focus],
    sectionMeta: sectionMeta,
    sectionOrder: sectionOrder
  }));
}

// ─────────────────────────────────────────────────────────────
// DCViewport — transform-based pan/zoom (internal)
//
// Input mapping (Figma-style):
//   • trackpad pinch  → zoom   (ctrlKey wheel; Safari gesture* events)
//   • trackpad scroll → pan    (two-finger)
//   • mouse wheel     → zoom   (notched; distinguished from trackpad scroll)
//   • middle-drag / primary-drag-on-bg → pan
//
// Transform state lives in a ref and is written straight to the DOM
// (translate3d + will-change) so wheel ticks don't go through React —
// keeps pans at 60fps on dense canvases.
// ─────────────────────────────────────────────────────────────
function DCViewport({
  children,
  minScale = 0.1,
  maxScale = 8,
  style = {}
}) {
  const vpRef = React.useRef(null);
  const worldRef = React.useRef(null);
  const tf = React.useRef({
    x: 0,
    y: 0,
    scale: 1
  });
  // Persist viewport across reloads so the user lands back where they were
  // after an agent edit or browser refresh. The sandbox origin is already
  // per-project; pathname keeps multiple canvas files in one project apart.
  const tfKey = 'dc-viewport:' + location.pathname;
  const saveT = React.useRef(0);
  const lastPostedScale = React.useRef();
  const apply = React.useCallback(() => {
    const {
      x,
      y,
      scale
    } = tf.current;
    const el = worldRef.current;
    if (!el) return;
    el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
    // Exposed for zoom-invariant chrome (labels, buttons, TweaksPanel).
    el.style.setProperty('--dc-inv-zoom', String(1 / scale));
    // Keep the host toolbar's % readout in sync with the canvas scale. Pan
    // ticks leave scale unchanged — skip the cross-frame post for those.
    if (lastPostedScale.current !== scale) {
      lastPostedScale.current = scale;
      window.parent.postMessage({
        type: '__dc_zoom',
        scale
      }, '*');
    }
    clearTimeout(saveT.current);
    saveT.current = setTimeout(() => {
      try {
        localStorage.setItem(tfKey, JSON.stringify(tf.current));
      } catch {}
    }, 200);
  }, [tfKey]);
  React.useLayoutEffect(() => {
    const flush = () => {
      clearTimeout(saveT.current);
      try {
        localStorage.setItem(tfKey, JSON.stringify(tf.current));
      } catch {}
    };
    try {
      const s = JSON.parse(localStorage.getItem(tfKey) || 'null');
      if (s && Number.isFinite(s.x) && Number.isFinite(s.y) && Number.isFinite(s.scale)) {
        tf.current = {
          x: s.x,
          y: s.y,
          scale: Math.min(maxScale, Math.max(minScale, s.scale))
        };
        apply();
      }
    } catch {}
    // Flush on pagehide and unmount so a reload within the 200ms debounce
    // window doesn't drop the last pan/zoom.
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, []);
  React.useEffect(() => {
    const vp = vpRef.current;
    if (!vp) return;
    const zoomAt = (cx, cy, factor) => {
      const r = vp.getBoundingClientRect();
      const px = cx - r.left,
        py = cy - r.top;
      const t = tf.current;
      const next = Math.min(maxScale, Math.max(minScale, t.scale * factor));
      const k = next / t.scale;
      // --dc-inv-zoom consumers (.dc-sectionhead's CSS zoom, each section's
      // marginBottom) reflow on every scale change, vertically shifting the
      // world layout — so a world point mathematically pinned under the cursor
      // drifts as you zoom (content creeps up on zoom-in, down on zoom-out).
      // Anchor the DOM element under the cursor instead: record its screen Y,
      // apply the transform + --dc-inv-zoom, then cancel whatever vertical
      // drift the reflow introduced so it stays put on screen.
      let marker = null,
        markerY0 = 0;
      if (k !== 1) {
        const hit = document.elementFromPoint(cx, cy);
        marker = hit && hit.closest ? hit.closest('[data-dc-slot],[data-dc-section]') : null;
        if (marker) markerY0 = marker.getBoundingClientRect().top;
      }
      // keep the world point under the cursor fixed
      t.x = px - (px - t.x) * k;
      t.y = py - (py - t.y) * k;
      t.scale = next;
      apply();
      if (marker) {
        // A pure zoom around (cx, cy) maps screen Y → cy + (Y - cy) * k. Any
        // departure after the --dc-inv-zoom reflow is the layout drift.
        const drift = marker.getBoundingClientRect().top - (cy + (markerY0 - cy) * k);
        if (Math.abs(drift) > 0.1) {
          t.y -= drift;
          apply();
        }
      }
    };

    // Mouse-wheel vs trackpad-scroll heuristic. A physical wheel sends
    // line-mode deltas (Firefox) or large integer pixel deltas with no X
    // component (Chrome/Safari, typically multiples of 100/120). Trackpad
    // two-finger scroll sends small/fractional pixel deltas, often with
    // non-zero deltaX. ctrlKey is set by the browser for trackpad pinch.
    const isMouseWheel = e => e.deltaMode !== 0 || e.deltaX === 0 && Number.isInteger(e.deltaY) && Math.abs(e.deltaY) >= 40;
    const onWheel = e => {
      e.preventDefault();
      if (isGesturing) return; // Safari: gesture* owns the pinch — discard concurrent wheels
      if ((e.ctrlKey || e.metaKey) && !isMouseWheel(e)) {
        // trackpad pinch, or ctrl/cmd + smooth-scroll mouse. Notched
        // wheels fall through to the fixed-step branch below.
        zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.01));
      } else if (isMouseWheel(e)) {
        // notched mouse wheel — fixed-ratio step per click
        zoomAt(e.clientX, e.clientY, Math.exp(-Math.sign(e.deltaY) * 0.18));
      } else {
        // trackpad two-finger scroll — pan
        tf.current.x -= e.deltaX;
        tf.current.y -= e.deltaY;
        apply();
      }
    };

    // Safari sends native gesture* events for trackpad pinch with a smooth
    // e.scale; preferring these over the ctrl+wheel fallback gives a much
    // better feel there. No-ops on other browsers. Safari also fires
    // ctrlKey wheel events during the same pinch — isGesturing makes
    // onWheel drop those entirely so they neither zoom nor pan.
    let gsBase = 1;
    let isGesturing = false;
    const onGestureStart = e => {
      e.preventDefault();
      isGesturing = true;
      gsBase = tf.current.scale;
    };
    const onGestureChange = e => {
      e.preventDefault();
      zoomAt(e.clientX, e.clientY, gsBase * e.scale / tf.current.scale);
    };
    const onGestureEnd = e => {
      e.preventDefault();
      isGesturing = false;
    };

    // Drag-pan: middle button anywhere, or primary button on canvas
    // background (anything that isn't an artboard or an inline editor).
    let drag = null;
    const onPointerDown = e => {
      const onBg = !e.target.closest('[data-dc-slot], .dc-editable');
      if (!(e.button === 1 || e.button === 0 && onBg)) return;
      e.preventDefault();
      vp.setPointerCapture(e.pointerId);
      drag = {
        id: e.pointerId,
        lx: e.clientX,
        ly: e.clientY
      };
      vp.style.cursor = 'grabbing';
    };
    const onPointerMove = e => {
      if (!drag || e.pointerId !== drag.id) return;
      tf.current.x += e.clientX - drag.lx;
      tf.current.y += e.clientY - drag.ly;
      drag.lx = e.clientX;
      drag.ly = e.clientY;
      apply();
    };
    const onPointerUp = e => {
      if (!drag || e.pointerId !== drag.id) return;
      vp.releasePointerCapture(e.pointerId);
      drag = null;
      vp.style.cursor = '';
    };

    // Host-driven zoom (toolbar % menu). Zooms around viewport centre so the
    // visible midpoint stays fixed — matching the host's iframe-zoom feel.
    const onHostMsg = e => {
      const d = e.data;
      if (d && d.type === '__dc_set_zoom' && typeof d.scale === 'number') {
        const r = vp.getBoundingClientRect();
        zoomAt(r.left + r.width / 2, r.top + r.height / 2, d.scale / tf.current.scale);
      } else if (d && d.type === '__dc_probe') {
        // Host's [readyGen] reset asks whether a canvas is present; it
        // fires on the iframe's native 'load', which for canvases with
        // images/fonts is after our mount-time announce, so re-announce.
        // Clear the pan-tick guard so apply() re-posts the current scale
        // even if it's unchanged — the host just reset dcScale to 1.
        window.parent.postMessage({
          type: '__dc_present'
        }, '*');
        lastPostedScale.current = undefined;
        apply();
      }
    };
    window.addEventListener('message', onHostMsg);
    // Announce canvas mode so the host toolbar proxies its % control here
    // instead of scaling the iframe element (which would just shrink the
    // viewport window of an infinite canvas). The apply() that follows emits
    // the initial __dc_zoom so the toolbar % is correct before first pinch.
    // lastPostedScale reset mirrors the __dc_probe handler: the layout
    // effect's restore-path apply() may already have posted the restored
    // scale (before __dc_present), so clear the guard to re-post it in order.
    window.parent.postMessage({
      type: '__dc_present'
    }, '*');
    lastPostedScale.current = undefined;
    apply();
    vp.addEventListener('wheel', onWheel, {
      passive: false
    });
    vp.addEventListener('gesturestart', onGestureStart, {
      passive: false
    });
    vp.addEventListener('gesturechange', onGestureChange, {
      passive: false
    });
    vp.addEventListener('gestureend', onGestureEnd, {
      passive: false
    });
    vp.addEventListener('pointerdown', onPointerDown);
    vp.addEventListener('pointermove', onPointerMove);
    vp.addEventListener('pointerup', onPointerUp);
    vp.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('message', onHostMsg);
      vp.removeEventListener('wheel', onWheel);
      vp.removeEventListener('gesturestart', onGestureStart);
      vp.removeEventListener('gesturechange', onGestureChange);
      vp.removeEventListener('gestureend', onGestureEnd);
      vp.removeEventListener('pointerdown', onPointerDown);
      vp.removeEventListener('pointermove', onPointerMove);
      vp.removeEventListener('pointerup', onPointerUp);
      vp.removeEventListener('pointercancel', onPointerUp);
    };
  }, [apply, minScale, maxScale]);
  const gridSvg = `url("data:image/svg+xml,%3Csvg width='120' height='120' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M120 0H0v120' fill='none' stroke='${encodeURIComponent(DC.grid)}' stroke-width='1'/%3E%3C/svg%3E")`;
  return /*#__PURE__*/React.createElement("div", {
    ref: vpRef,
    className: "design-canvas",
    style: {
      height: '100vh',
      width: '100vw',
      background: DC.bg,
      overflow: 'hidden',
      overscrollBehavior: 'none',
      touchAction: 'none',
      position: 'relative',
      fontFamily: DC.font,
      boxSizing: 'border-box',
      ...style
    }
  }, /*#__PURE__*/React.createElement("div", {
    ref: worldRef,
    style: {
      position: 'absolute',
      top: 0,
      left: 0,
      transformOrigin: '0 0',
      willChange: 'transform',
      width: 'max-content',
      minWidth: '100%',
      minHeight: '100%',
      padding: '60px 0 80px'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      inset: -6000,
      backgroundImage: gridSvg,
      backgroundSize: '120px 120px',
      pointerEvents: 'none',
      zIndex: -1
    }
  }), children));
}

// ─────────────────────────────────────────────────────────────
// DCSection — editable title + h-row of artboards in persisted order
// ─────────────────────────────────────────────────────────────
function DCSection({
  id,
  title,
  subtitle,
  children,
  gap = 48
}) {
  const ctx = React.useContext(DCCtx);
  const sid = id ?? title;
  const all = React.Children.toArray(dcFlatten(children));
  const artboards = all.filter(c => c && c.type === DCArtboard);
  const rest = all.filter(c => !(c && c.type === DCArtboard));
  const sec = ctx && sid && ctx.section(sid) || {};
  // Must match DesignCanvas's srcKey computation exactly (it filters falsy
  // IDs), or onDelete persists a srcKey that DesignCanvas never recognizes.
  const allIds = artboards.map(a => a.props.id ?? a.props.label).filter(Boolean);
  const srcKey = allIds.join('\x1f');
  const hidden = sec.srcKey === srcKey ? sec.hidden || [] : [];
  const srcOrder = allIds.filter(k => !hidden.includes(k));
  const order = React.useMemo(() => {
    const kept = (sec.order || []).filter(k => srcOrder.includes(k));
    return [...kept, ...srcOrder.filter(k => !kept.includes(k))];
  }, [sec.order, srcOrder.join('|')]);
  const byId = Object.fromEntries(artboards.map(a => [a.props.id ?? a.props.label, a]));

  // marginBottom counter-scales so the on-screen gap between sections stays
  // constant — otherwise at low zoom the (world-space) gap collapses while
  // the screen-constant sectionhead below it doesn't, and the title reads as
  // belonging to the section above. paddingBottom below is just enough for
  // the 24px artboard-header (abs-positioned above each card) plus ~8px, so
  // the title sits tight against its own row at every zoom.
  return /*#__PURE__*/React.createElement("div", {
    "data-dc-section": sid,
    style: {
      marginBottom: 'calc(80px * var(--dc-inv-zoom, 1))',
      position: 'relative'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '0 60px'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "dc-sectionhead",
    style: {
      paddingBottom: 36
    }
  }, /*#__PURE__*/React.createElement(DCEditable, {
    tag: "div",
    value: sec.title ?? title,
    onChange: v => ctx && sid && ctx.patchSection(sid, {
      title: v
    }),
    style: {
      fontSize: 28,
      fontWeight: 600,
      color: DC.title,
      letterSpacing: -0.4,
      marginBottom: 6,
      display: 'inline-block'
    }
  }), subtitle && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 16,
      color: DC.subtitle
    }
  }, subtitle))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap,
      padding: '0 60px',
      alignItems: 'flex-start',
      width: 'max-content'
    }
  }, order.map(k => /*#__PURE__*/React.createElement(DCArtboardFrame, {
    key: k,
    sectionId: sid,
    artboard: byId[k],
    order: order,
    label: (sec.labels || {})[k] ?? byId[k].props.label,
    onRename: v => ctx && ctx.patchSection(sid, x => ({
      labels: {
        ...x.labels,
        [k]: v
      }
    })),
    onReorder: next => ctx && ctx.patchSection(sid, {
      order: next
    }),
    onDelete: () => ctx && ctx.patchSection(sid, x => ({
      hidden: [...(x.srcKey === srcKey ? x.hidden || [] : []), k],
      srcKey
    })),
    onFocus: () => ctx && ctx.setFocus(`${sid}/${k}`)
  }))), rest);
}

// DCArtboard — marker; rendered by DCArtboardFrame via DCSection.
function DCArtboard() {
  return null;
}

// Per-artboard export (kind: 'png' | 'html'). Both paths share the same
// self-contained clone: computed styles baked in, @font-face / <img> /
// inline-style background-image urls inlined as data URIs. PNG wraps the
// clone in foreignObject→canvas at 3× the artboard's natural width×height
// (same pipeline the host uses for page captures); HTML wraps it in a
// minimal standalone document. Both are independent of viewport zoom.
async function dcExport(node, w, h, name, kind) {
  try {
    await document.fonts.ready;
  } catch {}
  const toDataURL = url => fetch(url).then(r => r.blob()).then(b => new Promise(res => {
    const fr = new FileReader();
    fr.onload = () => res(fr.result);
    fr.onerror = () => res(url);
    fr.readAsDataURL(b);
  })).catch(() => url);

  // Collect @font-face rules. ss.cssRules throws SecurityError on
  // cross-origin sheets (e.g. fonts.googleapis.com) — in that case fetch
  // the CSS text directly (those endpoints send ACAO:*) and regex-extract
  // the blocks. @import and @media/@supports are walked so nested
  // @font-face rules aren't missed.
  const fontRules = [],
    pending = [],
    seen = new Set();
  const scrapeCss = href => {
    if (seen.has(href)) return;
    seen.add(href);
    pending.push(fetch(href).then(r => r.text()).then(css => {
      for (const m of css.match(/@font-face\s*{[^}]*}/g) || []) fontRules.push({
        css: m,
        base: href
      });
      for (const m of css.matchAll(/@import\s+(?:url\()?['"]?([^'")\s;]+)/g)) scrapeCss(new URL(m[1], href).href);
    }).catch(() => {}));
  };
  const walk = (rules, base) => {
    for (const r of rules) {
      if (r.type === CSSRule.FONT_FACE_RULE) fontRules.push({
        css: r.cssText,
        base
      });else if (r.type === CSSRule.IMPORT_RULE && r.styleSheet) {
        const ibase = r.styleSheet.href || base;
        try {
          walk(r.styleSheet.cssRules, ibase);
        } catch {
          scrapeCss(ibase);
        }
      } else if (r.cssRules) walk(r.cssRules, base);
    }
  };
  for (const ss of document.styleSheets) {
    const base = ss.href || location.href;
    try {
      walk(ss.cssRules, base);
    } catch {
      if (ss.href) scrapeCss(ss.href);
    }
  }
  while (pending.length) await pending.shift();
  const fontCss = (await Promise.all(fontRules.map(async rule => {
    let out = rule.css,
      m;
    const re = /url\((['"]?)([^'")]+)\1\)/g;
    while (m = re.exec(rule.css)) {
      if (m[2].indexOf('data:') === 0) continue;
      let abs;
      try {
        abs = new URL(m[2], rule.base).href;
      } catch {
        continue;
      }
      out = out.split(m[0]).join('url("' + (await toDataURL(abs)) + '")');
    }
    return out;
  }))).join('\n');
  const cloneStyled = src => {
    if (src.nodeType === 8 || src.nodeType === 1 && src.tagName === 'SCRIPT') return document.createTextNode('');
    const dst = src.cloneNode(false);
    if (src.nodeType === 1) {
      const cs = getComputedStyle(src);
      let txt = '';
      for (let i = 0; i < cs.length; i++) txt += cs[i] + ':' + cs.getPropertyValue(cs[i]) + ';';
      dst.setAttribute('style', txt + 'animation:none;transition:none;');
      if (src.tagName === 'CANVAS') try {
        const im = document.createElement('img');
        im.src = src.toDataURL();
        im.setAttribute('style', txt);
        return im;
      } catch {}
    }
    for (let c = src.firstChild; c; c = c.nextSibling) dst.appendChild(cloneStyled(c));
    return dst;
  };
  const clone = cloneStyled(node);
  clone.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
  // Drop the card's own shadow/radius so the export is a flush w×h rect;
  // the artboard's own background (if any) is already in the computed style.
  clone.style.boxShadow = 'none';
  clone.style.borderRadius = '0';
  const jobs = [];
  clone.querySelectorAll('img').forEach(el => {
    const s = el.getAttribute('src');
    if (s && s.indexOf('data:') !== 0) jobs.push(toDataURL(el.src).then(d => el.setAttribute('src', d)));
  });
  [clone, ...clone.querySelectorAll('*')].forEach(el => {
    const bg = el.style.backgroundImage;
    if (!bg) return;
    let m;
    const re = /url\(["']?([^"')]+)["']?\)/g;
    while (m = re.exec(bg)) {
      const tok = m[0],
        url = m[1];
      if (url.indexOf('data:') === 0) continue;
      jobs.push(toDataURL(url).then(d => {
        el.style.backgroundImage = el.style.backgroundImage.split(tok).join('url("' + d + '")');
      }));
    }
  });
  await Promise.all(jobs);
  const xml = new XMLSerializer().serializeToString(clone);
  const save = (blob, ext) => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name + '.' + ext;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  if (kind === 'html') {
    const html = '<!doctype html><html><head><meta charset="utf-8"><title>' + name + '</title>' + (fontCss ? '<style>' + fontCss + '</style>' : '') + '</head><body style="margin:0">' + xml + '</body></html>';
    return save(new Blob([html], {
      type: 'text/html'
    }), 'html');
  }

  // PNG: the SVG's own width/height must be the output resolution — an
  // <img>-loaded SVG rasterizes at its intrinsic size, so sizing it at 1×
  // and ctx.scale()-ing up would just upscale a 1× bitmap. viewBox maps the
  // w×h foreignObject onto the px·w × px·h SVG canvas so the browser renders
  // the HTML at full resolution.
  const px = 3;
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w * px + '" height="' + h * px + '" viewBox="0 0 ' + w + ' ' + h + '"><foreignObject width="' + w + '" height="' + h + '">' + (fontCss ? '<style><![CDATA[' + fontCss + ']]></style>' : '') + xml + '</foreignObject></svg>';
  const img = new Image();
  await new Promise((res, rej) => {
    img.onload = res;
    img.onerror = () => rej(new Error('svg load failed'));
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
  const cv = document.createElement('canvas');
  cv.width = w * px;
  cv.height = h * px;
  cv.getContext('2d').drawImage(img, 0, 0);
  cv.toBlob(blob => save(blob, 'png'), 'image/png');
}
function DCArtboardFrame({
  sectionId,
  artboard,
  label,
  order,
  onRename,
  onReorder,
  onFocus,
  onDelete
}) {
  const {
    id: rawId,
    label: rawLabel,
    width = 260,
    height = 480,
    children,
    style = {}
  } = artboard.props;
  const id = rawId ?? rawLabel;
  const ref = React.useRef(null);
  const cardRef = React.useRef(null);
  const menuRef = React.useRef(null);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [confirming, setConfirming] = React.useState(false);

  // ⋯ menu: close on any outside pointerdown. Two-click delete lives inside
  // the menu — first click arms the row, second commits; closing disarms.
  React.useEffect(() => {
    if (!menuOpen) {
      setConfirming(false);
      return;
    }
    const off = e => {
      if (!menuRef.current || !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('pointerdown', off, true);
    return () => document.removeEventListener('pointerdown', off, true);
  }, [menuOpen]);
  const doExport = kind => {
    setMenuOpen(false);
    if (!cardRef.current) return;
    const name = String(label || id || 'artboard').replace(/[^\w\s.-]+/g, '_');
    dcExport(cardRef.current, width, height, name, kind).catch(e => console.error('[design-canvas] export failed:', e));
  };

  // Live drag-reorder: dragged card sticks to cursor; siblings slide into
  // their would-be slots in real time via transforms. DOM order only
  // changes on drop.
  const onGripDown = e => {
    e.preventDefault();
    e.stopPropagation();
    const me = ref.current;
    // translateX is applied in local (pre-scale) space but pointer deltas and
    // getBoundingClientRect().left are screen-space — divide by the viewport's
    // current scale so the dragged card tracks the cursor at any zoom level.
    const scale = me.getBoundingClientRect().width / me.offsetWidth || 1;
    const peers = Array.from(document.querySelectorAll(`[data-dc-section="${sectionId}"] [data-dc-slot]`));
    const homes = peers.map(el => ({
      el,
      id: el.dataset.dcSlot,
      x: el.getBoundingClientRect().left
    }));
    const slotXs = homes.map(h => h.x);
    const startIdx = order.indexOf(id);
    const startX = e.clientX;
    let liveOrder = order.slice();
    me.classList.add('dc-dragging');
    const layout = () => {
      for (const h of homes) {
        if (h.id === id) continue;
        const slot = liveOrder.indexOf(h.id);
        h.el.style.transform = `translateX(${(slotXs[slot] - h.x) / scale}px)`;
      }
    };
    const move = ev => {
      const dx = ev.clientX - startX;
      me.style.transform = `translateX(${dx / scale}px)`;
      const cur = homes[startIdx].x + dx;
      let nearest = 0,
        best = Infinity;
      for (let i = 0; i < slotXs.length; i++) {
        const d = Math.abs(slotXs[i] - cur);
        if (d < best) {
          best = d;
          nearest = i;
        }
      }
      if (liveOrder.indexOf(id) !== nearest) {
        liveOrder = order.filter(k => k !== id);
        liveOrder.splice(nearest, 0, id);
        layout();
      }
    };
    const up = () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      const finalSlot = liveOrder.indexOf(id);
      me.classList.remove('dc-dragging');
      me.style.transform = `translateX(${(slotXs[finalSlot] - homes[startIdx].x) / scale}px)`;
      // After the settle transition, kill transitions + clear transforms +
      // commit the reorder in the same frame so there's no visual snap-back.
      setTimeout(() => {
        for (const h of homes) {
          h.el.style.transition = 'none';
          h.el.style.transform = '';
        }
        if (liveOrder.join('|') !== order.join('|')) onReorder(liveOrder);
        requestAnimationFrame(() => requestAnimationFrame(() => {
          for (const h of homes) h.el.style.transition = '';
        }));
      }, 180);
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
  };
  return /*#__PURE__*/React.createElement("div", {
    ref: ref,
    "data-dc-slot": id,
    style: {
      position: 'relative',
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "dc-header",
    "data-omelette-chrome": "",
    style: {
      color: DC.label
    },
    onPointerDown: e => e.stopPropagation()
  }, /*#__PURE__*/React.createElement("div", {
    className: "dc-labelrow"
  }, /*#__PURE__*/React.createElement("div", {
    className: "dc-grip",
    onPointerDown: onGripDown,
    title: "Drag to reorder"
  }, /*#__PURE__*/React.createElement("svg", {
    width: "9",
    height: "13",
    viewBox: "0 0 9 13",
    fill: "currentColor"
  }, /*#__PURE__*/React.createElement("circle", {
    cx: "2",
    cy: "2",
    r: "1.1"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "7",
    cy: "2",
    r: "1.1"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "2",
    cy: "6.5",
    r: "1.1"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "7",
    cy: "6.5",
    r: "1.1"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "2",
    cy: "11",
    r: "1.1"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "7",
    cy: "11",
    r: "1.1"
  }))), /*#__PURE__*/React.createElement("div", {
    className: "dc-labeltext",
    onClick: onFocus,
    title: "Click to focus"
  }, /*#__PURE__*/React.createElement(DCEditable, {
    value: label,
    onChange: onRename,
    onClick: e => e.stopPropagation(),
    style: {
      fontSize: 15,
      fontWeight: 500,
      color: DC.label,
      lineHeight: 1
    }
  }))), /*#__PURE__*/React.createElement("div", {
    className: "dc-btns"
  }, /*#__PURE__*/React.createElement("div", {
    ref: menuRef,
    style: {
      position: 'relative'
    }
  }, /*#__PURE__*/React.createElement("button", {
    className: "dc-kebab",
    title: "More",
    onClick: () => setMenuOpen(o => !o)
  }, /*#__PURE__*/React.createElement("svg", {
    width: "12",
    height: "12",
    viewBox: "0 0 12 12",
    fill: "currentColor"
  }, /*#__PURE__*/React.createElement("circle", {
    cx: "2.5",
    cy: "6",
    r: "1.1"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "6",
    cy: "6",
    r: "1.1"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "9.5",
    cy: "6",
    r: "1.1"
  }))), menuOpen && /*#__PURE__*/React.createElement("div", {
    className: "dc-menu",
    onPointerDown: e => e.stopPropagation()
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => doExport('png')
  }, "Download PNG"), /*#__PURE__*/React.createElement("button", {
    onClick: () => doExport('html')
  }, "Download HTML"), /*#__PURE__*/React.createElement("hr", null), /*#__PURE__*/React.createElement("button", {
    className: "dc-danger",
    onClick: () => {
      if (confirming) {
        setMenuOpen(false);
        onDelete();
      } else setConfirming(true);
    }
  }, confirming ? 'Click again to delete' : 'Delete'))), /*#__PURE__*/React.createElement("button", {
    className: "dc-expand",
    onClick: onFocus,
    title: "Focus"
  }, /*#__PURE__*/React.createElement("svg", {
    width: "12",
    height: "12",
    viewBox: "0 0 12 12",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.6",
    strokeLinecap: "round"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M7 1h4v4M5 11H1V7M11 1L7.5 4.5M1 11l3.5-3.5"
  }))))), /*#__PURE__*/React.createElement("div", {
    ref: cardRef,
    className: "dc-card",
    style: {
      borderRadius: 2,
      boxShadow: '0 1px 3px rgba(0,0,0,.08),0 4px 16px rgba(0,0,0,.06)',
      overflow: 'hidden',
      width,
      height,
      background: '#fff',
      ...style
    }
  }, children || /*#__PURE__*/React.createElement("div", {
    style: {
      height: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: '#bbb',
      fontSize: 13,
      fontFamily: DC.font
    }
  }, id)));
}

// Inline rename — commits on blur or Enter.
function DCEditable({
  value,
  onChange,
  style,
  tag = 'span',
  onClick
}) {
  const T = tag;
  return /*#__PURE__*/React.createElement(T, {
    className: "dc-editable",
    contentEditable: true,
    suppressContentEditableWarning: true,
    onClick: onClick,
    onPointerDown: e => e.stopPropagation(),
    onBlur: e => onChange && onChange(e.currentTarget.textContent),
    onKeyDown: e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.currentTarget.blur();
      }
    },
    style: style
  }, value);
}

// ─────────────────────────────────────────────────────────────
// Focus mode — overlay one artboard; ←/→ within section, ↑/↓ across
// sections, Esc or backdrop click to exit.
// ─────────────────────────────────────────────────────────────
function DCFocusOverlay({
  entry,
  sectionMeta,
  sectionOrder
}) {
  const ctx = React.useContext(DCCtx);
  const {
    sectionId,
    artboard
  } = entry;
  const sec = ctx.section(sectionId);
  const meta = sectionMeta[sectionId];
  const peers = meta.slotIds;
  const aid = artboard.props.id ?? artboard.props.label;
  const idx = peers.indexOf(aid);
  const secIdx = sectionOrder.indexOf(sectionId);
  const go = d => {
    const n = peers[(idx + d + peers.length) % peers.length];
    if (n) ctx.setFocus(`${sectionId}/${n}`);
  };
  const goSection = d => {
    // Sections whose artboards are all deleted have slotIds:[] — step past
    // them to the next non-empty section so ↑/↓ doesn't dead-end.
    const n = sectionOrder.length;
    for (let i = 1; i < n; i++) {
      const ns = sectionOrder[((secIdx + d * i) % n + n) % n];
      const first = sectionMeta[ns] && sectionMeta[ns].slotIds[0];
      if (first) {
        ctx.setFocus(`${ns}/${first}`);
        return;
      }
    }
  };
  React.useEffect(() => {
    const k = e => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        go(-1);
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        go(1);
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        goSection(-1);
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        goSection(1);
      }
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  });
  const {
    width = 260,
    height = 480,
    children
  } = artboard.props;
  const [vp, setVp] = React.useState({
    w: window.innerWidth,
    h: window.innerHeight
  });
  React.useEffect(() => {
    const r = () => setVp({
      w: window.innerWidth,
      h: window.innerHeight
    });
    window.addEventListener('resize', r);
    return () => window.removeEventListener('resize', r);
  }, []);
  const scale = Math.max(0.1, Math.min((vp.w - 200) / width, (vp.h - 260) / height, 2));
  const [ddOpen, setDd] = React.useState(false);
  const Arrow = ({
    dir,
    onClick
  }) => /*#__PURE__*/React.createElement("button", {
    onClick: e => {
      e.stopPropagation();
      onClick();
    },
    style: {
      position: 'absolute',
      top: '50%',
      [dir]: 28,
      transform: 'translateY(-50%)',
      border: 'none',
      background: 'rgba(255,255,255,.08)',
      color: 'rgba(255,255,255,.9)',
      width: 44,
      height: 44,
      borderRadius: 22,
      fontSize: 18,
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      transition: 'background .15s'
    },
    onMouseEnter: e => e.currentTarget.style.background = 'rgba(255,255,255,.18)',
    onMouseLeave: e => e.currentTarget.style.background = 'rgba(255,255,255,.08)'
  }, /*#__PURE__*/React.createElement("svg", {
    width: "18",
    height: "18",
    viewBox: "0 0 18 18",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2",
    strokeLinecap: "round"
  }, /*#__PURE__*/React.createElement("path", {
    d: dir === 'left' ? 'M11 3L5 9l6 6' : 'M7 3l6 6-6 6'
  })));

  // Portal to body so position:fixed is the real viewport regardless of any
  // transform on DesignCanvas's ancestors (including the canvas zoom itself).
  return ReactDOM.createPortal(/*#__PURE__*/React.createElement("div", {
    onClick: () => ctx.setFocus(null),
    onWheel: e => e.preventDefault(),
    style: {
      position: 'fixed',
      inset: 0,
      zIndex: 100,
      background: 'rgba(24,20,16,.6)',
      backdropFilter: 'blur(14px)',
      fontFamily: DC.font,
      color: '#fff'
    }
  }, /*#__PURE__*/React.createElement("div", {
    onClick: e => e.stopPropagation(),
    style: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: 72,
      display: 'flex',
      alignItems: 'flex-start',
      padding: '16px 20px 0',
      gap: 16
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative'
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => setDd(o => !o),
    style: {
      border: 'none',
      background: 'transparent',
      color: '#fff',
      cursor: 'pointer',
      padding: '6px 8px',
      borderRadius: 6,
      textAlign: 'left',
      fontFamily: 'inherit'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 18,
      fontWeight: 600,
      letterSpacing: -0.3
    }
  }, meta.title), /*#__PURE__*/React.createElement("svg", {
    width: "11",
    height: "11",
    viewBox: "0 0 11 11",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.8",
    strokeLinecap: "round",
    style: {
      opacity: .7
    }
  }, /*#__PURE__*/React.createElement("path", {
    d: "M2 4l3.5 3.5L9 4"
  }))), meta.subtitle && /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'block',
      fontSize: 13,
      opacity: .6,
      fontWeight: 400,
      marginTop: 2
    }
  }, meta.subtitle)), ddOpen && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      top: '100%',
      left: 0,
      marginTop: 4,
      background: '#2a251f',
      borderRadius: 8,
      boxShadow: '0 8px 32px rgba(0,0,0,.4)',
      padding: 4,
      minWidth: 200,
      zIndex: 10
    }
  }, sectionOrder.filter(sid => sectionMeta[sid].slotIds.length).map(sid => /*#__PURE__*/React.createElement("button", {
    key: sid,
    onClick: () => {
      setDd(false);
      const f = sectionMeta[sid].slotIds[0];
      if (f) ctx.setFocus(`${sid}/${f}`);
    },
    style: {
      display: 'block',
      width: '100%',
      textAlign: 'left',
      border: 'none',
      cursor: 'pointer',
      background: sid === sectionId ? 'rgba(255,255,255,.1)' : 'transparent',
      color: '#fff',
      padding: '8px 12px',
      borderRadius: 5,
      fontSize: 14,
      fontWeight: sid === sectionId ? 600 : 400,
      fontFamily: 'inherit'
    }
  }, sectionMeta[sid].title)))), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }), /*#__PURE__*/React.createElement("button", {
    onClick: () => ctx.setFocus(null),
    onMouseEnter: e => e.currentTarget.style.background = 'rgba(255,255,255,.12)',
    onMouseLeave: e => e.currentTarget.style.background = 'transparent',
    style: {
      border: 'none',
      background: 'transparent',
      color: 'rgba(255,255,255,.7)',
      width: 32,
      height: 32,
      borderRadius: 16,
      fontSize: 20,
      cursor: 'pointer',
      lineHeight: 1,
      transition: 'background .12s'
    }
  }, "\xD7")), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      top: 64,
      bottom: 56,
      left: 100,
      right: 100,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 16
    }
  }, /*#__PURE__*/React.createElement("div", {
    onClick: e => e.stopPropagation(),
    style: {
      width: width * scale,
      height: height * scale,
      position: 'relative'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width,
      height,
      transform: `scale(${scale})`,
      transformOrigin: 'top left',
      background: '#fff',
      borderRadius: 2,
      overflow: 'hidden',
      boxShadow: '0 20px 80px rgba(0,0,0,.4)'
    }
  }, children || /*#__PURE__*/React.createElement("div", {
    style: {
      height: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: '#bbb'
    }
  }, aid))), /*#__PURE__*/React.createElement("div", {
    onClick: e => e.stopPropagation(),
    style: {
      fontSize: 14,
      fontWeight: 500,
      opacity: .85,
      textAlign: 'center'
    }
  }, (sec.labels || {})[aid] ?? artboard.props.label, /*#__PURE__*/React.createElement("span", {
    style: {
      opacity: .5,
      marginLeft: 10,
      fontVariantNumeric: 'tabular-nums'
    }
  }, idx + 1, " / ", peers.length))), /*#__PURE__*/React.createElement(Arrow, {
    dir: "left",
    onClick: () => go(-1)
  }), /*#__PURE__*/React.createElement(Arrow, {
    dir: "right",
    onClick: () => go(1)
  }), /*#__PURE__*/React.createElement("div", {
    onClick: e => e.stopPropagation(),
    style: {
      position: 'absolute',
      bottom: 20,
      left: '50%',
      transform: 'translateX(-50%)',
      display: 'flex',
      gap: 8
    }
  }, peers.map((p, i) => /*#__PURE__*/React.createElement("button", {
    key: p,
    onClick: () => ctx.setFocus(`${sectionId}/${p}`),
    style: {
      border: 'none',
      padding: 0,
      cursor: 'pointer',
      width: 6,
      height: 6,
      borderRadius: 3,
      background: i === idx ? '#fff' : 'rgba(255,255,255,.3)'
    }
  })))), document.body);
}

// ─────────────────────────────────────────────────────────────
// Post-it — absolute-positioned sticky note
// ─────────────────────────────────────────────────────────────
function DCPostIt({
  children,
  top,
  left,
  right,
  bottom,
  rotate = -2,
  width = 180
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      top,
      left,
      right,
      bottom,
      width,
      background: DC.postitBg,
      padding: '14px 16px',
      fontFamily: '"Comic Sans MS", "Marker Felt", "Segoe Print", cursive',
      fontSize: 14,
      lineHeight: 1.4,
      color: DC.postitText,
      boxShadow: '0 2px 8px rgba(0,0,0,0.12), 0 1px 2px rgba(0,0,0,0.08)',
      transform: `rotate(${rotate}deg)`,
      zIndex: 5
    }
  }, children);
}
Object.assign(window, {
  DesignCanvas,
  DCSection,
  DCArtboard,
  DCPostIt
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "prototypes/variantes/design-canvas.jsx", error: String((e && e.message) || e) }); }

// prototypes/variantes/var-bento.jsx
try { (() => {
/* OtaBill — Direction 7 : Warm Bento (chaleur éditoriale + grille de tuiles). Scoped .bn-. */
const {
  useEffect: bnEffect,
  useState: bnState
} = React;
const BN_CSS = `
.bn{--paper:#EFE7D7; --tile:#FBF8F1; --ink:#221E18; --ink2:#4E4738; --mut:#938974; --line:#E4DBC9;
  --terra:#C5552D; --terra-tint:#F3E2D6; --gold:#B08828; --gold-tint:#F1E7CE; --sage:#5E7A5C; --sage-tint:#E0E8DC;
  --espresso:#241D16;
  width:100%; height:100%; background:radial-gradient(110% 80% at 100% 0%, #F1E9DA, transparent 55%), var(--paper);
  color:var(--ink2); font-family:'Geist',sans-serif; letter-spacing:-.011em; overflow:hidden; display:flex; flex-direction:column}
.bn *{box-sizing:border-box}
.bn-serif{font-family:'Newsreader',Georgia,serif}

.bn-top{flex:none; display:flex; align-items:center; gap:13px; padding:20px 24px 4px}
.bn-mark{width:34px; height:34px; border-radius:11px; background:linear-gradient(140deg,#D9663B,var(--terra) 60%,#9C3D1B);
  display:grid; place-items:center; box-shadow:0 6px 16px -5px rgba(197,85,45,.55)}
.bn-mark b{color:#FBEFE7; font-weight:800; font-size:17px}
.bn-top .wm{font-family:'Newsreader',serif; font-size:21px; font-weight:600; letter-spacing:-.02em; color:var(--ink)}
.bn-top .wm i{font-style:italic; color:var(--terra)}
.bn-top .sp{flex:1}
.bn-top .pill{display:flex; align-items:center; gap:7px; font-size:12px; color:var(--ink2); background:var(--tile);
  border:1px solid var(--line); border-radius:99px; padding:7px 13px}
.bn-top .pill .dot{width:6px; height:6px; border-radius:50%; background:var(--sage); box-shadow:0 0 7px var(--sage)}

.bn-grid{flex:1; min-height:0; display:grid; gap:12px; padding:14px 24px 22px;
  grid-template-columns:1.5fr 1fr 1fr;
  grid-template-rows:auto auto 1fr;
  grid-template-areas:"hi hi hi" "ca enc dev" "ai ai ai"}
.tile{background:var(--tile); border:1px solid var(--line); border-radius:20px; padding:18px 19px; position:relative; overflow:hidden;
  box-shadow:0 10px 26px -20px rgba(60,45,20,.5)}

.bn-hi{grid-area:hi; background:transparent; border:none; box-shadow:none; padding:4px 2px; display:flex; align-items:flex-end; justify-content:space-between; gap:16px}
.bn-hi .k{font-family:'Geist Mono',monospace; font-size:10.5px; letter-spacing:.16em; text-transform:uppercase; color:var(--terra)}
.bn-hi h1{font-family:'Newsreader',serif; font-weight:500; font-size:32px; letter-spacing:-.02em; color:var(--ink); margin:6px 0 0; line-height:1}
.bn-hi h1 i{font-style:italic; color:var(--terra)}
.bn-hi .date{font-size:12.5px; color:var(--mut)}

.bn-ca{grid-area:ca; background:linear-gradient(155deg,#D5663C,var(--terra) 55%,#A23E1C); border-color:transparent; color:#FCEFE7}
.bn-ca .l{font-size:12.5px; color:rgba(255,255,255,.82); display:flex; align-items:center; gap:7px}
.bn-ca .v{font-family:'Newsreader',serif; font-weight:600; font-size:46px; letter-spacing:-.03em; line-height:1; margin-top:12px; white-space:nowrap}
.bn-ca .v small{font-size:24px; opacity:.8}
.bn-ca .delta{display:inline-flex; align-items:center; gap:5px; font-size:12.5px; font-weight:600; margin-top:12px;
  background:rgba(255,255,255,.2); padding:5px 11px; border-radius:99px}
.bn-bars{display:flex; align-items:flex-end; gap:5px; height:40px; margin-top:16px}
.bn-bars i{flex:1; border-radius:4px 4px 2px 2px; background:rgba(255,255,255,.32)}
.bn-bars i:last-child{background:rgba(255,255,255,.95)}

.bn-mini .l{font-size:12px; color:var(--mut); display:flex; align-items:center; gap:7px}
.bn-mini .v{font-family:'Newsreader',serif; font-weight:600; font-size:30px; letter-spacing:-.02em; color:var(--ink); margin-top:10px; line-height:1; white-space:nowrap}
.bn-mini .v small{font-size:17px; color:var(--mut)}
.bn-mini .m{font-size:11.5px; color:var(--mut); margin-top:7px}
.bn-enc{grid-area:enc; background:var(--gold-tint); border-color:#E8DBB8}
.bn-enc .v{color:#7A5E11}
.bn-dev{grid-area:dev; background:var(--sage-tint); border-color:#D2DECB}
.bn-dev .v{color:#3E5A3C}
.bn-chip{position:absolute; top:14px; right:14px; font-family:'Geist Mono',monospace; font-size:10px; color:var(--mut)}

/* AI bento — espresso, the hero of the grid */
.bn-ai{grid-area:ai; background:radial-gradient(120% 130% at 0% 0%, #3A2C20, var(--espresso)); border-color:#3A2E22; color:#F3E9DD;
  display:flex; flex-direction:column}
.bn-ai-h{display:flex; align-items:center; gap:13px}
.bn-orb{width:42px; height:42px; flex:none; border-radius:50%; position:relative;
  background:radial-gradient(circle at 34% 28%, #FAD9C4, #E0793F 45%, var(--terra) 75%, #8A3417);
  box-shadow:0 6px 18px -4px rgba(197,85,45,.7), inset 4px 5px 10px rgba(255,255,255,.4)}
.bn-orb::after{content:""; position:absolute; inset:-7px; border-radius:50%; border:1px solid rgba(224,121,63,.5); animation:bnpulse 3s ease-in-out infinite}
@keyframes bnpulse{0%,100%{transform:scale(1);opacity:.6}50%{transform:scale(1.2);opacity:0}}
.bn-ai-h .t{flex:1}
.bn-ai-h .t b{font-family:'Newsreader',serif; font-style:italic; font-size:21px; font-weight:600; color:#FBF1E6; display:block; line-height:1}
.bn-ai-h .t span{font-size:12.5px; color:#B8A892}
.bn-ai-h .tag{font-family:'Geist Mono',monospace; font-size:9.5px; letter-spacing:.08em; padding:4px 9px; border-radius:99px;
  background:rgba(224,121,63,.22); border:1px solid rgba(224,121,63,.4); color:#F0BF9C}
.bn-prompt{display:flex; align-items:center; gap:11px; margin-top:15px; padding:12px 14px; border-radius:14px;
  background:rgba(255,255,255,.06); border:1px solid rgba(255,255,255,.12)}
.bn-prompt .q{flex:1; font-family:'Newsreader',serif; font-style:italic; font-size:15.5px; color:#E7D8C6}
.bn-prompt .q u{text-decoration:none; border-bottom:1.5px solid var(--terra); padding-bottom:1px}
.bn-prompt .go{flex:none; width:36px; height:36px; border-radius:10px; display:grid; place-items:center; color:#2A1F16;
  background:linear-gradient(140deg,#F0A06E,var(--terra)); box-shadow:0 6px 14px -5px rgba(197,85,45,.7)}
.bn-tiles{display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:13px}
.bn-act{display:flex; align-items:center; gap:11px; padding:12px 13px; border-radius:13px; cursor:pointer; transition:.16s;
  background:rgba(255,255,255,.05); border:1px solid rgba(255,255,255,.1)}
.bn-act:hover{background:rgba(255,255,255,.1); transform:translateY(-2px)}
.bn-act.primary{background:linear-gradient(140deg,#E07A3F,var(--terra)); border-color:transparent; color:#FBEFE7}
.bn-act .ic{width:30px; height:30px; flex:none; border-radius:9px; display:grid; place-items:center; background:rgba(255,255,255,.12); color:#F0BF9C}
.bn-act.primary .ic{background:rgba(255,255,255,.22); color:#FBEFE7}
.bn-act .lb{font-size:13.5px; font-weight:550; letter-spacing:-.01em; color:#EFE2D4}
.bn-act.primary .lb{color:#FBEFE7}
`;
function bnI(c) {
  return /*#__PURE__*/React.createElement("svg", {
    width: "16",
    height: "16",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.75",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }, c);
}
function BentoPreview() {
  bnEffect(() => {
    if (!document.getElementById("bn-css")) {
      const s = document.createElement("style");
      s.id = "bn-css";
      s.textContent = BN_CSS;
      document.head.appendChild(s);
    }
  }, []);
  const bars = [40, 52, 47, 64, 58, 78];
  const acts = [{
    p: true,
    lb: "Générer un devis",
    ic: bnI(/*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M6 2.75h7.5L19 8.25v11A2 2 0 0 1 17 21.25H6A2 2 0 0 1 4 19.25V4.75A2 2 0 0 1 6 2.75Z"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M13 2.75V8.25h5.5"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M8 13h6M8 16.5h4"
    })))
  }, {
    lb: "Générer une facture",
    ic: bnI(/*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M5 2.75h11A1.5 1.5 0 0 1 17.5 4.25V21.25l-2.4-1.6-2.4 1.6-2.4-1.6-2.4 1.6-2.4-1.6V4.25A1.5 1.5 0 0 1 5 2.75Z"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M8 8h6M8 11.5h6"
    })))
  }, {
    lb: "Devis → facture",
    ic: bnI(/*#__PURE__*/React.createElement("path", {
      d: "M7 4 3.5 7.5 7 11M3.5 7.5H17M17 20l3.5-3.5L17 13M20.5 16.5H7"
    }))
  }, {
    lb: "Résumer la journée",
    ic: bnI(/*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M4 7h10M4 12h7M4 17h5"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M17.5 13.5l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1 1-2.5Z"
    })))
  }];
  return /*#__PURE__*/React.createElement("div", {
    className: "bn"
  }, /*#__PURE__*/React.createElement("div", {
    className: "bn-top"
  }, /*#__PURE__*/React.createElement("span", {
    className: "bn-mark"
  }, /*#__PURE__*/React.createElement("b", null, "O")), /*#__PURE__*/React.createElement("span", {
    className: "wm"
  }, "Ota", /*#__PURE__*/React.createElement("i", null, "Bill")), /*#__PURE__*/React.createElement("span", {
    className: "sp"
  }), /*#__PURE__*/React.createElement("span", {
    className: "pill"
  }, /*#__PURE__*/React.createElement("span", {
    className: "dot"
  }), " Otarie \xB7 pr\xEAte")), /*#__PURE__*/React.createElement("div", {
    className: "bn-grid"
  }, /*#__PURE__*/React.createElement("div", {
    className: "bn-hi"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "k"
  }, "Atelier Dubois"), /*#__PURE__*/React.createElement("h1", null, "Bonjour ", /*#__PURE__*/React.createElement("i", null, "Charlie"))), /*#__PURE__*/React.createElement("div", {
    className: "date"
  }, "Lundi 9 juin 2026")), /*#__PURE__*/React.createElement("div", {
    className: "tile bn-ca"
  }, /*#__PURE__*/React.createElement("div", {
    className: "l"
  }, bnI(/*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("rect", {
    x: "2.5",
    y: "5",
    width: "19",
    height: "14",
    rx: "2.5"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M2.5 9.5h19"
  }))), " Chiffre d'affaires du mois"), /*#__PURE__*/React.createElement("div", {
    className: "v"
  }, "48 250", /*#__PURE__*/React.createElement("small", null, " \u20AC")), /*#__PURE__*/React.createElement("span", {
    className: "delta"
  }, "\u25B2 +18,4 %"), /*#__PURE__*/React.createElement("div", {
    className: "bn-bars"
  }, bars.map((b, i) => /*#__PURE__*/React.createElement("i", {
    key: i,
    style: {
      height: b + "%"
    }
  })))), /*#__PURE__*/React.createElement("div", {
    className: "tile bn-mini bn-enc"
  }, /*#__PURE__*/React.createElement("div", {
    className: "l"
  }, "\xC0 encaisser"), /*#__PURE__*/React.createElement("div", {
    className: "v"
  }, "12 480", /*#__PURE__*/React.createElement("small", null, " \u20AC")), /*#__PURE__*/React.createElement("div", {
    className: "m"
  }, "sur 4 factures")), /*#__PURE__*/React.createElement("div", {
    className: "tile bn-mini bn-dev"
  }, /*#__PURE__*/React.createElement("div", {
    className: "l"
  }, "Devis en attente"), /*#__PURE__*/React.createElement("div", {
    className: "v"
  }, "3"), /*#__PURE__*/React.createElement("div", {
    className: "m"
  }, "8 900 \u20AC \xB7 2 \xE0 relancer")), /*#__PURE__*/React.createElement("div", {
    className: "tile bn-ai"
  }, /*#__PURE__*/React.createElement("div", {
    className: "bn-ai-h"
  }, /*#__PURE__*/React.createElement("span", {
    className: "bn-orb"
  }), /*#__PURE__*/React.createElement("div", {
    className: "t"
  }, /*#__PURE__*/React.createElement("b", null, "Otarie"), /*#__PURE__*/React.createElement("span", null, "Votre copilote pour devis & factures")), /*#__PURE__*/React.createElement("span", {
    className: "tag"
  }, "COPILOTE")), /*#__PURE__*/React.createElement("div", {
    className: "bn-prompt"
  }, /*#__PURE__*/React.createElement("div", {
    className: "q"
  }, "\xAB Devis de ", /*#__PURE__*/React.createElement("u", null, "3 jours de design pour Studio Marius"), ", 650 \u20AC/j \xBB"), /*#__PURE__*/React.createElement("span", {
    className: "go"
  }, bnI(/*#__PURE__*/React.createElement("path", {
    d: "M21 3 10.5 13.5M21 3l-6.5 18-4-8-8-4L21 3Z"
  })))), /*#__PURE__*/React.createElement("div", {
    className: "bn-tiles"
  }, acts.map((a, i) => /*#__PURE__*/React.createElement("div", {
    className: "bn-act" + (a.p ? " primary" : ""),
    key: i
  }, /*#__PURE__*/React.createElement("span", {
    className: "ic"
  }, a.ic), /*#__PURE__*/React.createElement("span", {
    className: "lb"
  }, a.lb)))))));
}
window.BentoPreview = BentoPreview;
})(); } catch (e) { __ds_ns.__errors.push({ path: "prototypes/variantes/var-bento.jsx", error: String((e && e.message) || e) }); }

// prototypes/variantes/var-cockpit.jsx
try { (() => {
/* OtaBill — Direction 4 : Dark Cockpit / Command (Raycast/Arc). Self-contained, scoped .ck-. */
const {
  useState: ckState,
  useEffect: ckEffect
} = React;
const CK_CSS = `
.ck{--bg:#0A0B0F; --bg2:#101218; --surf:rgba(255,255,255,.04); --surf2:rgba(255,255,255,.06);
  --line:rgba(255,255,255,.08); --line2:rgba(255,255,255,.14); --txt:#EBEEF5; --mut:#7B8294; --dim:#565C6E;
  --neon:#42E8FF; --neon2:#3B82F6; --ok:#34E0A1; --warn:#FFB454; --grad:linear-gradient(135deg,#42E8FF,#3B82F6);
  width:100%; height:100%; background:radial-gradient(120% 90% at 50% -10%, #15171F, var(--bg)); color:var(--txt);
  font-family:'Geist',sans-serif; letter-spacing:-.011em; display:flex; flex-direction:column; overflow:hidden; position:relative}
.ck::before{content:""; position:absolute; inset:0; pointer-events:none; opacity:.5;
  background:radial-gradient(60% 50% at 80% 0%, rgba(66,232,255,.1), transparent 60%)}
.ck *{box-sizing:border-box}
.ck-mono{font-family:'Geist Mono',monospace}

/* top status rail */
.ck-rail{flex:none; display:flex; align-items:center; gap:14px; padding:14px 22px; border-bottom:1px solid var(--line);
  font-family:'Geist Mono',monospace; font-size:11px; color:var(--mut); position:relative; z-index:2}
.ck-rail .br{display:flex; align-items:center; gap:9px; color:var(--txt); font-family:'Geist',sans-serif; font-weight:600; font-size:14px; letter-spacing:-.02em}
.ck-logo{width:26px; height:26px; border-radius:8px; background:var(--grad); display:grid; place-items:center; box-shadow:0 0 18px -2px rgba(66,232,255,.5)}
.ck-logo b{color:#04121A; font-weight:800; font-size:14px}
.ck-rail .sp{flex:1}
.ck-stat{display:flex; align-items:center; gap:6px}
.ck-stat .dot{width:6px; height:6px; border-radius:50%; background:var(--ok); box-shadow:0 0 8px var(--ok)}
.ck-kbd{font-family:'Geist Mono',monospace; font-size:10.5px; color:var(--mut); border:1px solid var(--line2); border-radius:6px; padding:3px 7px; background:var(--surf)}

.ck-body{flex:1; overflow:hidden; padding:26px 26px 24px; display:flex; flex-direction:column; gap:18px; position:relative; z-index:1}

/* hero strip */
.ck-hero{display:flex; align-items:flex-end; justify-content:space-between; gap:20px}
.ck-eye{font-family:'Geist Mono',monospace; font-size:11px; letter-spacing:.16em; text-transform:uppercase; color:var(--dim)}
.ck-hi{margin:8px 0 0; font-size:26px; font-weight:600; letter-spacing:-.035em}
.ck-hi b{background:var(--grad); -webkit-background-clip:text; background-clip:text; -webkit-text-fill-color:transparent}
.ck-figs{display:flex; gap:26px}
.ck-fig .l{font-family:'Geist Mono',monospace; font-size:10.5px; letter-spacing:.1em; text-transform:uppercase; color:var(--dim)}
.ck-fig .v{font-family:'Geist Mono',monospace; font-weight:600; font-size:23px; letter-spacing:-.04em; margin-top:5px; white-space:nowrap}
.ck-fig .v.big{font-size:30px; color:var(--txt)}
.ck-fig .v .u{color:var(--neon)}
.ck-fig .d{font-size:11px; color:var(--ok); margin-top:3px}

/* COMMAND PALETTE — the heart */
.ck-cmd{border:1px solid var(--line2); border-radius:16px; background:linear-gradient(180deg, var(--surf2), var(--surf));
  box-shadow:0 30px 60px -30px #000, 0 0 0 1px rgba(66,232,255,.06), inset 0 1px 0 rgba(255,255,255,.05);
  overflow:hidden; backdrop-filter:blur(14px)}
.ck-cmd-in{display:flex; align-items:center; gap:13px; padding:16px 18px; border-bottom:1px solid var(--line)}
.ck-orb{width:26px; height:26px; flex:none; border-radius:50%; position:relative;
  background:radial-gradient(circle at 34% 30%, #BFF7FF, #42E8FF 42%, #2563EB); box-shadow:0 0 16px -1px rgba(66,232,255,.7)}
.ck-orb::after{content:""; position:absolute; inset:-5px; border-radius:50%; border:1px solid rgba(66,232,255,.4); animation:ckpulse 2.6s ease-in-out infinite}
@keyframes ckpulse{0%,100%{transform:scale(1);opacity:.7}50%{transform:scale(1.25);opacity:0}}
.ck-cmd-in input{flex:1; background:transparent; border:none; outline:none; color:var(--txt); font-family:'Geist',sans-serif;
  font-size:16px; letter-spacing:-.02em}
.ck-cmd-in input::placeholder{color:var(--dim)}
.ck-caret{width:2px; height:20px; background:var(--neon); animation:ckblink 1.1s steps(1) infinite; box-shadow:0 0 8px var(--neon)}
@keyframes ckblink{50%{opacity:0}}
.ck-cmd-grp{padding:9px 16px 4px; font-family:'Geist Mono',monospace; font-size:10px; letter-spacing:.14em; text-transform:uppercase; color:var(--dim)}
.ck-cmd-row{display:flex; align-items:center; gap:13px; padding:11px 16px; cursor:pointer; transition:.13s; position:relative}
.ck-cmd-row .ic{width:30px; height:30px; flex:none; border-radius:9px; display:grid; place-items:center; background:var(--surf2); border:1px solid var(--line); color:var(--neon)}
.ck-cmd-row .tx{flex:1; min-width:0}
.ck-cmd-row .tx b{display:block; font-size:14px; font-weight:500; letter-spacing:-.01em; color:var(--txt)}
.ck-cmd-row .tx span{font-size:12px; color:var(--mut)}
.ck-cmd-row .sk{font-family:'Geist Mono',monospace; font-size:10.5px; color:var(--mut); border:1px solid var(--line2); border-radius:6px; padding:3px 7px; background:var(--bg2)}
.ck-cmd-row.on, .ck-cmd-row:hover{background:linear-gradient(90deg, rgba(66,232,255,.1), transparent)}
.ck-cmd-row.on::before{content:""; position:absolute; left:0; top:6px; bottom:6px; width:3px; border-radius:0 3px 3px 0; background:var(--grad); box-shadow:0 0 12px var(--neon)}
.ck-cmd-row.on .ic{background:var(--grad); color:#04121A; border-color:transparent; box-shadow:0 0 16px -2px rgba(66,232,255,.6)}
.ck-cmd-foot{display:flex; align-items:center; gap:14px; padding:10px 16px; border-top:1px solid var(--line);
  font-family:'Geist Mono',monospace; font-size:10.5px; color:var(--dim)}
.ck-cmd-foot .sp{flex:1}
.ck-cmd-foot .k{color:var(--mut)}

.ck-sig{display:flex; align-items:center; gap:9px; font-family:'Geist Mono',monospace; font-size:11px; color:var(--dim); justify-content:center}
`;
function svgIcon(d, c) {
  return /*#__PURE__*/React.createElement("svg", {
    width: "17",
    height: "17",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.75",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }, c || /*#__PURE__*/React.createElement("path", {
    d: d
  }));
}
const ckIco = {
  devis: /*#__PURE__*/React.createElement(React.Fragment, null, svgIcon("", /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M6 2.75h7.5L19 8.25v11A2 2 0 0 1 17 21.25H6A2 2 0 0 1 4 19.25V4.75A2 2 0 0 1 6 2.75Z"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M13 2.75V8.25h5.5"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M8 13h6M8 16.5h4"
  })))),
  fact: svgIcon("", /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M5 2.75h11A1.5 1.5 0 0 1 17.5 4.25V21.25l-2.4-1.6-2.4 1.6-2.4-1.6-2.4 1.6-2.4-1.6V4.25A1.5 1.5 0 0 1 5 2.75Z"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M8 8h6M8 11.5h6"
  }))),
  swap: svgIcon("", /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M7 4 3.5 7.5 7 11M3.5 7.5H17M17 20l3.5-3.5L17 13M20.5 16.5H7"
  }))),
  sum: svgIcon("", /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
    d: "M4 7h10M4 12h7M4 17h5"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M17.5 13.5l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1 1-2.5Z"
  })))
};
function CockpitPreview() {
  ckEffect(() => {
    if (!document.getElementById("ck-css")) {
      const s = document.createElement("style");
      s.id = "ck-css";
      s.textContent = CK_CSS;
      document.head.appendChild(s);
    }
  }, []);
  const [sel, setSel] = ckState(0);
  const rows = [{
    ic: ckIco.devis,
    b: "Générer un devis",
    s: "À partir d'une description en langage naturel",
    k: "⏎"
  }, {
    ic: ckIco.fact,
    b: "Générer une facture",
    s: "Depuis un client ou un devis existant",
    k: "⌘F"
  }, {
    ic: ckIco.swap,
    b: "Transformer un devis en facture",
    s: "Convertir Q-2025-013 → facture",
    k: "⌘T"
  }, {
    ic: ckIco.sum,
    b: "Résumer l'activité du jour",
    s: "Synthèse + points d'attention",
    k: "⌘S"
  }];
  return /*#__PURE__*/React.createElement("div", {
    className: "ck"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ck-rail"
  }, /*#__PURE__*/React.createElement("div", {
    className: "br"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ck-logo"
  }, /*#__PURE__*/React.createElement("b", null, "O")), " OtaBill"), /*#__PURE__*/React.createElement("span", {
    className: "ck-stat"
  }, /*#__PURE__*/React.createElement("span", {
    className: "dot"
  }), " Otarie en ligne"), /*#__PURE__*/React.createElement("div", {
    className: "sp"
  }), /*#__PURE__*/React.createElement("span", null, "JUIN 2026"), /*#__PURE__*/React.createElement("span", null, "\xB7"), /*#__PURE__*/React.createElement("span", null, "v3.0"), /*#__PURE__*/React.createElement("span", {
    className: "ck-kbd"
  }, "\u2318K")), /*#__PURE__*/React.createElement("div", {
    className: "ck-body"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ck-hero"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "ck-eye"
  }, "Console \xB7 Atelier Dubois"), /*#__PURE__*/React.createElement("h1", {
    className: "ck-hi"
  }, "Bonjour ", /*#__PURE__*/React.createElement("b", null, "Charlie"))), /*#__PURE__*/React.createElement("div", {
    className: "ck-figs"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ck-fig"
  }, /*#__PURE__*/React.createElement("div", {
    className: "l"
  }, "CA du mois"), /*#__PURE__*/React.createElement("div", {
    className: "v big"
  }, "48 250", /*#__PURE__*/React.createElement("span", {
    className: "u"
  }, " \u20AC")), /*#__PURE__*/React.createElement("div", {
    className: "d"
  }, "\u25B2 +18,4 %")), /*#__PURE__*/React.createElement("div", {
    className: "ck-fig"
  }, /*#__PURE__*/React.createElement("div", {
    className: "l"
  }, "\xC0 encaisser"), /*#__PURE__*/React.createElement("div", {
    className: "v"
  }, "12 480 \u20AC")), /*#__PURE__*/React.createElement("div", {
    className: "ck-fig"
  }, /*#__PURE__*/React.createElement("div", {
    className: "l"
  }, "Devis attente"), /*#__PURE__*/React.createElement("div", {
    className: "v"
  }, "03")))), /*#__PURE__*/React.createElement("div", {
    className: "ck-cmd"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ck-cmd-in"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ck-orb"
  }), /*#__PURE__*/React.createElement("input", {
    defaultValue: "Devis 3 j design \u2014 Studio Marius, 650 \u20AC/j"
  }), /*#__PURE__*/React.createElement("span", {
    className: "ck-caret"
  })), /*#__PURE__*/React.createElement("div", {
    className: "ck-cmd-grp"
  }, "Actions Otarie IA"), rows.map((r, i) => /*#__PURE__*/React.createElement("div", {
    key: i,
    className: "ck-cmd-row" + (i === sel ? " on" : ""),
    onMouseEnter: () => setSel(i)
  }, /*#__PURE__*/React.createElement("span", {
    className: "ic"
  }, r.ic), /*#__PURE__*/React.createElement("span", {
    className: "tx"
  }, /*#__PURE__*/React.createElement("b", null, r.b), /*#__PURE__*/React.createElement("span", null, r.s)), /*#__PURE__*/React.createElement("span", {
    className: "sk"
  }, r.k))), /*#__PURE__*/React.createElement("div", {
    className: "ck-cmd-foot"
  }, /*#__PURE__*/React.createElement("span", {
    className: "k"
  }, "\u2191\u2193 naviguer"), /*#__PURE__*/React.createElement("span", {
    className: "k"
  }, "\u23CE ex\xE9cuter"), /*#__PURE__*/React.createElement("span", {
    className: "sp"
  }), /*#__PURE__*/React.createElement("span", null, "Otarie IA \xB7 mod\xE8le local"))), /*#__PURE__*/React.createElement("div", {
    className: "ck-sig"
  }, "\u2318K partout \xB7 l'IA pilote toute l'application")));
}
window.CockpitPreview = CockpitPreview;
})(); } catch (e) { __ds_ns.__errors.push({ path: "prototypes/variantes/var-cockpit.jsx", error: String((e && e.message) || e) }); }

// prototypes/variantes/var-editorial.jsx
try { (() => {
/* OtaBill — Direction 5 : Warm Editorial / Serif (Stripe × magazine). Scoped .ed-. */
const {
  useEffect: edEffect
} = React;
const ED_CSS = `
.ed{--paper:#F7F2E8; --paper2:#FBF8F1; --ink:#1E1B16; --ink2:#4A443A; --mut:#8A8275; --line:#E0D8C8;
  --terra:#C5552D; --terra-soft:#F0DDD2; --gold:#B08828;
  width:100%; height:100%; background:
    radial-gradient(120% 80% at 100% 0%, #F2EADB, transparent 50%), var(--paper);
  color:var(--ink2); font-family:'Geist',sans-serif; letter-spacing:-.01em; overflow:hidden; display:flex; flex-direction:column}
.ed *{box-sizing:border-box}
.ed-serif{font-family:'Newsreader',Georgia,serif}

/* masthead */
.ed-mast{flex:none; display:flex; align-items:center; gap:14px; padding:18px 30px; border-bottom:1.5px solid var(--ink)}
.ed-mast .wm{font-family:'Newsreader',serif; font-size:24px; font-weight:600; letter-spacing:-.02em; color:var(--ink)}
.ed-mast .wm i{font-style:italic; color:var(--terra)}
.ed-mast .sp{flex:1}
.ed-mast .meta{font-family:'Geist Mono',monospace; font-size:10.5px; letter-spacing:.12em; text-transform:uppercase; color:var(--mut)}
.ed-rule{flex:none; height:4px; border-top:1px solid var(--ink); border-bottom:1px solid var(--ink); margin:3px 30px 0}

.ed-body{flex:1; overflow:hidden; padding:26px 30px 24px; display:flex; flex-direction:column; gap:22px}

/* editorial hero */
.ed-hero{display:grid; grid-template-columns:1fr auto; gap:30px; align-items:start}
.ed-kicker{font-family:'Geist Mono',monospace; font-size:11px; letter-spacing:.18em; text-transform:uppercase; color:var(--terra); display:flex; align-items:center; gap:10px}
.ed-kicker::before{content:""; width:24px; height:1.5px; background:var(--terra)}
.ed-hi{font-family:'Newsreader',serif; font-weight:500; font-size:46px; line-height:1.02; letter-spacing:-.02em; color:var(--ink); margin:12px 0 0}
.ed-hi i{font-style:italic; color:var(--terra)}
.ed-lede{font-family:'Newsreader',serif; font-size:16.5px; line-height:1.5; color:var(--ink2); margin:14px 0 0; max-width:42ch}
.ed-lede b{font-weight:600; color:var(--ink)}
.ed-figbox{border-left:1.5px solid var(--ink); padding-left:22px; min-width:200px}
.ed-fig{padding:2px 0 14px}
.ed-fig + .ed-fig{border-top:1px solid var(--line); padding-top:14px}
.ed-fig .l{font-family:'Geist Mono',monospace; font-size:10px; letter-spacing:.12em; text-transform:uppercase; color:var(--mut)}
.ed-fig .v{font-family:'Newsreader',serif; font-weight:600; font-size:34px; letter-spacing:-.02em; color:var(--ink); line-height:1; margin-top:6px; white-space:nowrap}
.ed-fig .v small{font-size:18px; color:var(--mut); font-weight:500}
.ed-fig .d{font-size:12px; color:var(--terra); margin-top:5px; font-weight:500}

/* AI zone — "L'assistant" editorial column */
.ed-ai{border:1.5px solid var(--ink); border-radius:4px; background:var(--paper2); overflow:hidden}
.ed-ai-h{display:flex; align-items:center; gap:14px; padding:16px 20px; border-bottom:1px solid var(--line); background:linear-gradient(90deg, var(--terra-soft), transparent 70%)}
.ed-orb{width:34px; height:34px; flex:none; border-radius:50%; background:radial-gradient(circle at 35% 30%, #E8895F, var(--terra) 55%, #8A3417); box-shadow:0 4px 12px -3px rgba(197,85,45,.5)}
.ed-ai-h .t{flex:1}
.ed-ai-h .t b{font-family:'Newsreader',serif; font-style:italic; font-size:20px; font-weight:600; color:var(--ink); display:block; line-height:1}
.ed-ai-h .t span{font-size:12px; color:var(--mut)}
.ed-ai-h .by{font-family:'Geist Mono',monospace; font-size:10px; letter-spacing:.12em; text-transform:uppercase; color:var(--terra); border:1px solid var(--terra); border-radius:99px; padding:4px 10px}
.ed-prompt{display:flex; align-items:center; gap:12px; padding:14px 20px; border-bottom:1px solid var(--line)}
.ed-prompt .q{font-family:'Newsreader',serif; font-style:italic; font-size:17px; color:var(--ink2); flex:1}
.ed-prompt .q .cur{border-bottom:2px solid var(--terra); padding-bottom:1px}
.ed-prompt .go{flex:none; font-family:'Geist Mono',monospace; font-size:11px; color:#fff; background:var(--ink); border-radius:3px; padding:8px 13px; letter-spacing:.04em}
.ed-acts{display:grid; grid-template-columns:1fr 1fr; gap:0}
.ed-act{display:flex; align-items:baseline; gap:13px; padding:15px 20px; border-top:1px solid var(--line); cursor:pointer; transition:.15s}
.ed-act:nth-child(even){border-left:1px solid var(--line)}
.ed-act:hover{background:var(--terra-soft)}
.ed-act .n{font-family:'Newsreader',serif; font-style:italic; font-size:20px; color:var(--terra); font-weight:600; line-height:1; flex:none; width:24px}
.ed-act .tx b{font-size:14.5px; font-weight:600; color:var(--ink); letter-spacing:-.01em; display:block}
.ed-act .tx span{font-size:12px; color:var(--mut); line-height:1.4; display:block; margin-top:2px}

.ed-foot{font-family:'Geist Mono',monospace; font-size:10.5px; letter-spacing:.1em; text-transform:uppercase; color:var(--mut); text-align:center}
`;
function EditorialPreview() {
  edEffect(() => {
    if (!document.getElementById("ed-css")) {
      const s = document.createElement("style");
      s.id = "ed-css";
      s.textContent = ED_CSS;
      document.head.appendChild(s);
    }
  }, []);
  const acts = [{
    n: "I",
    b: "Générer un devis",
    s: "Dicté en une phrase, rédigé proprement"
  }, {
    n: "II",
    b: "Générer une facture",
    s: "Depuis un client ou un devis"
  }, {
    n: "III",
    b: "Convertir devis → facture",
    s: "En un geste, numérotation comprise"
  }, {
    n: "IV",
    b: "Résumer la journée",
    s: "L'essentiel, et ce qui mérite l'œil"
  }];
  return /*#__PURE__*/React.createElement("div", {
    className: "ed"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-mast"
  }, /*#__PURE__*/React.createElement("span", {
    className: "wm"
  }, "Ota", /*#__PURE__*/React.createElement("i", null, "Bill")), /*#__PURE__*/React.createElement("span", {
    className: "sp"
  }), /*#__PURE__*/React.createElement("span", {
    className: "meta"
  }, "Lundi 9 juin 2026 \xB7 \xC9dition du jour")), /*#__PURE__*/React.createElement("div", {
    className: "ed-rule"
  }), /*#__PURE__*/React.createElement("div", {
    className: "ed-body"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-hero"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "ed-kicker"
  }, "Le journal de l'atelier"), /*#__PURE__*/React.createElement("h1", {
    className: "ed-hi"
  }, "Bonjour Charlie,", /*#__PURE__*/React.createElement("br", null), "votre mois est ", /*#__PURE__*/React.createElement("i", null, "au beau fixe.")), /*#__PURE__*/React.createElement("p", {
    className: "ed-lede"
  }, "Le chiffre d'affaires progresse de ", /*#__PURE__*/React.createElement("b", null, "18,4 %"), ". Il reste ", /*#__PURE__*/React.createElement("b", null, "12 480 \u20AC"), " \xE0 encaisser et ", /*#__PURE__*/React.createElement("b", null, "trois devis"), " attendent une r\xE9ponse \u2014 dont deux \xE0 relancer.")), /*#__PURE__*/React.createElement("div", {
    className: "ed-figbox"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-fig"
  }, /*#__PURE__*/React.createElement("div", {
    className: "l"
  }, "Chiffre d'affaires"), /*#__PURE__*/React.createElement("div", {
    className: "v"
  }, "48 250", /*#__PURE__*/React.createElement("small", null, " \u20AC")), /*#__PURE__*/React.createElement("div", {
    className: "d"
  }, "\u25B2 +18,4 % vs mai")), /*#__PURE__*/React.createElement("div", {
    className: "ed-fig"
  }, /*#__PURE__*/React.createElement("div", {
    className: "l"
  }, "\xC0 encaisser"), /*#__PURE__*/React.createElement("div", {
    className: "v"
  }, "12 480", /*#__PURE__*/React.createElement("small", null, " \u20AC"))), /*#__PURE__*/React.createElement("div", {
    className: "ed-fig"
  }, /*#__PURE__*/React.createElement("div", {
    className: "l"
  }, "Devis en attente"), /*#__PURE__*/React.createElement("div", {
    className: "v"
  }, "3")))), /*#__PURE__*/React.createElement("div", {
    className: "ed-ai"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-ai-h"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ed-orb"
  }), /*#__PURE__*/React.createElement("div", {
    className: "t"
  }, /*#__PURE__*/React.createElement("b", null, "Otarie"), /*#__PURE__*/React.createElement("span", null, "Votre assistante de r\xE9daction commerciale")), /*#__PURE__*/React.createElement("span", {
    className: "by"
  }, "L'assistant")), /*#__PURE__*/React.createElement("div", {
    className: "ed-prompt"
  }, /*#__PURE__*/React.createElement("div", {
    className: "q"
  }, "\xAB R\xE9dige un ", /*#__PURE__*/React.createElement("span", {
    className: "cur"
  }, "devis de 3 jours de design pour Studio Marius"), " \xBB"), /*#__PURE__*/React.createElement("span", {
    className: "go"
  }, "R\xE9diger \u23CE")), /*#__PURE__*/React.createElement("div", {
    className: "ed-acts"
  }, acts.map(a => /*#__PURE__*/React.createElement("div", {
    className: "ed-act",
    key: a.n
  }, /*#__PURE__*/React.createElement("span", {
    className: "n"
  }, a.n), /*#__PURE__*/React.createElement("span", {
    className: "tx"
  }, /*#__PURE__*/React.createElement("b", null, a.b), /*#__PURE__*/React.createElement("span", null, a.s)))))), /*#__PURE__*/React.createElement("div", {
    className: "ed-foot"
  }, "Devis & factures, \xE9crits avec soin \xB7 OtaBill")));
}
window.EditorialPreview = EditorialPreview;
})(); } catch (e) { __ds_ns.__errors.push({ path: "prototypes/variantes/var-editorial.jsx", error: String((e && e.message) || e) }); }

// prototypes/variantes/var-spatial.jsx
try { (() => {
/* OtaBill — Direction 6 : Spatial / 3D Glass (visionOS). Scoped .sp-. */
const {
  useEffect: spEffect,
  useRef: spRef
} = React;
const SP_CSS = `
.sp{--txt:#F4F6FF; --mut:#AEB6D6; --dim:#7E87AD; --grad:linear-gradient(135deg,#5B8CFF,#A06BFF);
  width:100%; height:100%; position:relative; overflow:hidden; color:var(--txt); font-family:'Geist',sans-serif;
  letter-spacing:-.012em; perspective:1600px;
  background:
    radial-gradient(80% 60% at 18% 8%, #2A3170, transparent 55%),
    radial-gradient(70% 60% at 88% 22%, #5B2E8A, transparent 55%),
    radial-gradient(90% 80% at 60% 118%, #1B3A8A, transparent 55%),
    linear-gradient(160deg, #0A0E22, #0D0A1E 60%, #07060F)}
.sp *{box-sizing:border-box}
.sp-orbz{position:absolute; border-radius:50%; filter:blur(60px); opacity:.5; pointer-events:none}
.sp-o1{width:46%; padding-bottom:46%; left:-8%; top:-10%; background:#4F6BFF; animation:spd1 16s ease-in-out infinite alternate}
.sp-o2{width:40%; padding-bottom:40%; right:-6%; top:6%; background:#9B5BFF; animation:spd2 19s ease-in-out infinite alternate}
@keyframes spd1{to{transform:translate(8%,6%)}}
@keyframes spd2{to{transform:translate(-6%,8%)}}

.sp-stage{position:relative; z-index:1; height:100%; padding:30px 30px 26px; display:flex; flex-direction:column; gap:20px;
  transform-style:preserve-3d}

/* floating chip top */
.sp-top{display:flex; align-items:center; gap:13px}
.sp-mark{width:38px; height:38px; border-radius:13px; background:var(--grad); display:grid; place-items:center;
  box-shadow:0 10px 26px -6px rgba(91,108,255,.7), inset 0 1px 0 rgba(255,255,255,.4); transform:translateZ(40px)}
.sp-mark b{font-weight:800; font-size:19px; color:#0B1030}
.sp-top .wm{font-weight:700; font-size:17px; letter-spacing:-.03em}
.sp-top .sp1{flex:1}
.sp-pill{display:flex; align-items:center; gap:8px; font-size:12px; color:var(--mut); padding:8px 14px; border-radius:99px;
  background:rgba(255,255,255,.07); border:1px solid rgba(255,255,255,.14); backdrop-filter:blur(20px); box-shadow:inset 0 1px 0 rgba(255,255,255,.18)}
.sp-pill .dot{width:7px; height:7px; border-radius:50%; background:#5BE7B0; box-shadow:0 0 10px #5BE7B0}

/* glass hero slab — floats */
.glass{position:relative; border-radius:26px; background:linear-gradient(155deg, rgba(255,255,255,.16), rgba(255,255,255,.05));
  border:1px solid rgba(255,255,255,.22); backdrop-filter:blur(26px) saturate(150%);
  box-shadow:0 40px 80px -36px rgba(0,0,0,.8), 0 8px 30px -14px rgba(80,107,255,.5), inset 0 1px 0 rgba(255,255,255,.3), inset 0 -20px 40px -30px rgba(120,80,255,.4)}
.glass::after{content:""; position:absolute; inset:0; border-radius:26px; pointer-events:none;
  background:linear-gradient(120deg, rgba(255,255,255,.25), transparent 30%)}
.sp-hero{padding:24px 26px; transform:translateZ(24px)}
.sp-eye{font-size:12.5px; color:var(--mut); display:flex; align-items:center; gap:9px}
.sp-eye .o{width:6px; height:6px; border-radius:50%; background:#5BE7B0; box-shadow:0 0 8px #5BE7B0}
.sp-hi{margin:11px 0 0; font-size:28px; font-weight:700; letter-spacing:-.04em}
.sp-hi b{background:linear-gradient(135deg,#9FC0FF,#D5B8FF); -webkit-background-clip:text; background-clip:text; -webkit-text-fill-color:transparent}
.sp-figs{display:flex; gap:14px; margin-top:20px}
.sp-fig{flex:1; border-radius:18px; padding:15px 16px; background:linear-gradient(160deg, rgba(255,255,255,.12), rgba(255,255,255,.04));
  border:1px solid rgba(255,255,255,.16); box-shadow:inset 0 1px 0 rgba(255,255,255,.2)}
.sp-fig.lead{background:linear-gradient(150deg, rgba(120,150,255,.34), rgba(150,90,255,.18)); border-color:rgba(180,200,255,.4)}
.sp-fig .l{font-size:11.5px; color:var(--mut); display:flex; align-items:center; gap:6px}
.sp-fig .v{font-family:'Geist Mono',monospace; font-weight:600; font-size:24px; letter-spacing:-.04em; margin-top:8px; white-space:nowrap}
.sp-fig.lead .v{font-size:30px}
.sp-fig .d{font-size:11px; color:#7FF0C0; margin-top:4px}

/* AI zone — orb floats above a glass tray */
.sp-ai{position:relative; transform:translateZ(36px); padding:22px 24px 24px}
.sp-aiorb-wrap{position:absolute; top:-34px; left:50%; transform:translateX(-50%) translateZ(60px)}
.sp-aiorb{width:72px; height:72px; border-radius:50%; position:relative;
  background:radial-gradient(circle at 32% 26%, #EAF0FF 2%, #6E8CFF 40%, #8A4FE0 78%, #5B2E9E);
  box-shadow:0 20px 44px -10px rgba(120,90,255,.8), inset -6px -10px 22px rgba(40,20,90,.6), inset 6px 8px 18px rgba(255,255,255,.6)}
.sp-aiorb::before{content:""; position:absolute; top:13%; left:20%; width:34%; height:24%; border-radius:50%;
  background:radial-gradient(circle, rgba(255,255,255,.95), transparent 70%); filter:blur(2px)}
.sp-aiorb::after{content:""; position:absolute; inset:-14px; border-radius:50%; border:1px solid rgba(150,170,255,.4);
  animation:sphalo 3s ease-in-out infinite}
@keyframes sphalo{0%,100%{transform:scale(1);opacity:.6}50%{transform:scale(1.18);opacity:0}}
.sp-ai-t{text-align:center; margin-top:42px}
.sp-ai-t b{font-size:19px; font-weight:700; letter-spacing:-.03em; display:flex; align-items:center; justify-content:center; gap:9px}
.sp-ai-t .tag{font-family:'Geist Mono',monospace; font-size:9.5px; letter-spacing:.08em; padding:3px 8px; border-radius:99px; background:rgba(150,120,255,.3); border:1px solid rgba(180,160,255,.4); color:#D9CCFF}
.sp-ai-t span{display:block; font-size:13px; color:var(--mut); margin-top:5px}
.sp-tiles{display:grid; grid-template-columns:1fr 1fr; gap:11px; margin-top:18px}
.sp-tile{display:flex; align-items:center; gap:11px; padding:13px 14px; border-radius:15px; cursor:pointer; transition:.18s;
  background:linear-gradient(160deg, rgba(255,255,255,.12), rgba(255,255,255,.04)); border:1px solid rgba(255,255,255,.16);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.18)}
.sp-tile:hover{transform:translateY(-3px) translateZ(10px); border-color:rgba(180,200,255,.5); box-shadow:0 18px 30px -16px rgba(91,108,255,.7), inset 0 1px 0 rgba(255,255,255,.25)}
.sp-tile.primary{background:var(--grad); border-color:transparent; box-shadow:0 16px 32px -12px rgba(120,90,255,.7), inset 0 1px 0 rgba(255,255,255,.3)}
.sp-tile .ic{width:32px; height:32px; flex:none; border-radius:10px; display:grid; place-items:center; background:rgba(255,255,255,.14); border:1px solid rgba(255,255,255,.2)}
.sp-tile.primary .ic{background:rgba(255,255,255,.22)}
.sp-tile .lb{font-size:13.5px; font-weight:550; letter-spacing:-.01em}
.sp-foot{text-align:center; font-size:11.5px; color:var(--dim); letter-spacing:.02em}
`;
function spI(c) {
  return /*#__PURE__*/React.createElement("svg", {
    width: "17",
    height: "17",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.75",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }, c);
}
function SpatialPreview() {
  spEffect(() => {
    if (!document.getElementById("sp-css")) {
      const s = document.createElement("style");
      s.id = "sp-css";
      s.textContent = SP_CSS;
      document.head.appendChild(s);
    }
  }, []);
  const ref = spRef(null);
  const onMove = e => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const rx = ((e.clientY - r.top) / r.height - 0.5) * -6;
    const ry = ((e.clientX - r.left) / r.width - 0.5) * 6;
    el.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
  };
  const reset = () => {
    if (ref.current) ref.current.style.transform = "rotateX(0deg) rotateY(0deg)";
  };
  const tiles = [{
    p: true,
    lb: "Générer un devis",
    ic: spI(/*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M6 2.75h7.5L19 8.25v11A2 2 0 0 1 17 21.25H6A2 2 0 0 1 4 19.25V4.75A2 2 0 0 1 6 2.75Z"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M13 2.75V8.25h5.5"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M8 13h6M8 16.5h4"
    })))
  }, {
    lb: "Générer une facture",
    ic: spI(/*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M5 2.75h11A1.5 1.5 0 0 1 17.5 4.25V21.25l-2.4-1.6-2.4 1.6-2.4-1.6-2.4 1.6-2.4-1.6V4.25A1.5 1.5 0 0 1 5 2.75Z"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M8 8h6M8 11.5h6"
    })))
  }, {
    lb: "Devis → facture",
    ic: spI(/*#__PURE__*/React.createElement("path", {
      d: "M7 4 3.5 7.5 7 11M3.5 7.5H17M17 20l3.5-3.5L17 13M20.5 16.5H7"
    }))
  }, {
    lb: "Résumer la journée",
    ic: spI(/*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("path", {
      d: "M4 7h10M4 12h7M4 17h5"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M17.5 13.5l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1 1-2.5Z"
    })))
  }];
  return /*#__PURE__*/React.createElement("div", {
    className: "sp"
  }, /*#__PURE__*/React.createElement("span", {
    className: "sp-orbz sp-o1"
  }), /*#__PURE__*/React.createElement("span", {
    className: "sp-orbz sp-o2"
  }), /*#__PURE__*/React.createElement("div", {
    className: "sp-stage",
    ref: ref,
    onMouseMove: onMove,
    onMouseLeave: reset
  }, /*#__PURE__*/React.createElement("div", {
    className: "sp-top"
  }, /*#__PURE__*/React.createElement("span", {
    className: "sp-mark"
  }, /*#__PURE__*/React.createElement("b", null, "O")), /*#__PURE__*/React.createElement("span", {
    className: "wm"
  }, "OtaBill"), /*#__PURE__*/React.createElement("span", {
    className: "sp1"
  }), /*#__PURE__*/React.createElement("span", {
    className: "sp-pill"
  }, /*#__PURE__*/React.createElement("span", {
    className: "dot"
  }), " Otarie \xB7 pr\xEAte")), /*#__PURE__*/React.createElement("div", {
    className: "glass sp-hero"
  }, /*#__PURE__*/React.createElement("div", {
    className: "sp-eye"
  }, /*#__PURE__*/React.createElement("span", {
    className: "o"
  }), " Lundi 9 juin \xB7 Atelier Dubois"), /*#__PURE__*/React.createElement("h1", {
    className: "sp-hi"
  }, "Bonjour ", /*#__PURE__*/React.createElement("b", null, "Charlie")), /*#__PURE__*/React.createElement("div", {
    className: "sp-figs"
  }, /*#__PURE__*/React.createElement("div", {
    className: "sp-fig lead"
  }, /*#__PURE__*/React.createElement("div", {
    className: "l"
  }, "Chiffre d'affaires"), /*#__PURE__*/React.createElement("div", {
    className: "v"
  }, "48 250 \u20AC"), /*#__PURE__*/React.createElement("div", {
    className: "d"
  }, "\u25B2 +18,4 %")), /*#__PURE__*/React.createElement("div", {
    className: "sp-fig"
  }, /*#__PURE__*/React.createElement("div", {
    className: "l"
  }, "\xC0 encaisser"), /*#__PURE__*/React.createElement("div", {
    className: "v"
  }, "12 480 \u20AC")), /*#__PURE__*/React.createElement("div", {
    className: "sp-fig"
  }, /*#__PURE__*/React.createElement("div", {
    className: "l"
  }, "Devis attente"), /*#__PURE__*/React.createElement("div", {
    className: "v"
  }, "3")))), /*#__PURE__*/React.createElement("div", {
    className: "glass sp-ai"
  }, /*#__PURE__*/React.createElement("div", {
    className: "sp-aiorb-wrap"
  }, /*#__PURE__*/React.createElement("div", {
    className: "sp-aiorb"
  })), /*#__PURE__*/React.createElement("div", {
    className: "sp-ai-t"
  }, /*#__PURE__*/React.createElement("b", null, "Otarie IA ", /*#__PURE__*/React.createElement("span", {
    className: "tag"
  }, "COPILOTE")), /*#__PURE__*/React.createElement("span", null, "Demandez \u2014 je fa\xE7onne le document, vous validez.")), /*#__PURE__*/React.createElement("div", {
    className: "sp-tiles"
  }, tiles.map((t, i) => /*#__PURE__*/React.createElement("div", {
    className: "sp-tile" + (t.p ? " primary" : ""),
    key: i
  }, /*#__PURE__*/React.createElement("span", {
    className: "ic"
  }, t.ic), /*#__PURE__*/React.createElement("span", {
    className: "lb"
  }, t.lb))))), /*#__PURE__*/React.createElement("div", {
    className: "sp-foot"
  }, "Bougez la souris \u2014 les couches de verre r\xE9agissent en profondeur")));
}
window.SpatialPreview = SpatialPreview;
})(); } catch (e) { __ds_ns.__errors.push({ path: "prototypes/variantes/var-spatial.jsx", error: String((e && e.message) || e) }); }

// prototypes/variantes/variantes-app.jsx
try { (() => {
/* OtaBill — Variantes : comparison canvas mounting the 3 directions. */
function VariantesApp() {
  const W = 620,
    H = 760;
  return /*#__PURE__*/React.createElement(DesignCanvas, null, /*#__PURE__*/React.createElement(DCSection, {
    id: "dirs",
    title: "OtaBill \u2014 3 directions artistiques",
    subtitle: "Aper\xE7u hero + zone IA \xB7 libert\xE9 totale de structure"
  }, /*#__PURE__*/React.createElement(DCArtboard, {
    id: "cockpit",
    label: "4 \xB7 Dark Cockpit / Command",
    width: W,
    height: H
  }, /*#__PURE__*/React.createElement(CockpitPreview, null)), /*#__PURE__*/React.createElement(DCArtboard, {
    id: "editorial",
    label: "5 \xB7 Warm Editorial / Serif",
    width: W,
    height: H
  }, /*#__PURE__*/React.createElement(EditorialPreview, null)), /*#__PURE__*/React.createElement(DCArtboard, {
    id: "spatial",
    label: "6 \xB7 Spatial / 3D Glass",
    width: W,
    height: H
  }, /*#__PURE__*/React.createElement(SpatialPreview, null)), /*#__PURE__*/React.createElement(DCArtboard, {
    id: "bento",
    label: "7 \xB7 Warm Bento",
    width: W,
    height: H
  }, /*#__PURE__*/React.createElement(BentoPreview, null))));
}
ReactDOM.createRoot(document.getElementById("root")).render(/*#__PURE__*/React.createElement(VariantesApp, null));
})(); } catch (e) { __ds_ns.__errors.push({ path: "prototypes/variantes/variantes-app.jsx", error: String((e && e.message) || e) }); }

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
