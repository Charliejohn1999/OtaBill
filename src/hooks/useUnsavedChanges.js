import { useEffect } from "react";

export function useUnsavedChanges(active) {
  useEffect(() => {
    if (!active) return undefined;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [active]);
}

export function confirmDiscardChanges(active) {
  return !active || window.confirm("Des modifications ne sont pas encore enregistrées. Quitter quand même ?");
}
