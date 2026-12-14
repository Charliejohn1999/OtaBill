import React, { useState } from "react";
import { clientInitial, clientTone } from "../data/clientColors";
import "../styles/client-logo.css";

// Logo d'un client : son vrai logo quand OtaBill en a un (`src`), sinon une
// tuile générique à son initiale, d'une teinte stable tirée de son nom.
export function ClientLogo({ name, src = null, size = 28, className = "" }) {
  const [broken, setBroken] = useState(false);
  const showImage = src && !broken;
  return (
    <span
      className={`otb-clogo ${className}`.trim()}
      data-tone={showImage ? undefined : clientTone(name)}
      style={{ "--clogo-size": `${size}px` }}
      aria-hidden="true"
    >
      {showImage
        ? <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} />
        : clientInitial(name)}
    </span>
  );
}
