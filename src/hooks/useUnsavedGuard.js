import { useEffect } from "react";

// Etat module-level : le routeur maison (App.go) doit pouvoir verifier
// l'etat dirty de l'editeur courant de maniere synchrone, hors React.
let _dirty = false;

export function isEditorDirty() {
  return _dirty;
}

export function clearEditorDirty() {
  _dirty = false;
}

export function useUnsavedGuard(dirty) {
  useEffect(() => {
    _dirty = dirty;
    return () => { _dirty = false; };
  }, [dirty]);

  useEffect(() => {
    const handler = (e) => {
      if (_dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);
}
