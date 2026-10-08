import { useEffect, useState } from "react";

// Suit une media query CSS. Sert à ne construire qu'une seule variante d'un
// écran (bureau ou mobile) au lieu des deux, l'une masquée en CSS : sur les
// listes, la double construction doublait le DOM et le temps de rendu.
export function useMediaQuery(query) {
  const get = () => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(query).matches : false);
  const [matches, setMatches] = useState(get);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return undefined;
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    onChange();
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [query]);

  return matches;
}
