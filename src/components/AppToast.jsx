import React, { useEffect } from "react";

export function AppToast({ message, tone = "success", onDismiss }) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onDismiss, 3200);
    return () => clearTimeout(timer);
  }, [message, onDismiss]);

  if (!message) return null;

  return (
    <div className="otb-app-toast" role="status" data-tone={tone}>
      <span className="otb-app-toast__icon">
        {tone === "success" && (
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3.5 8.5l3 3 6-6.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
        )}
        {tone === "danger" && (
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M8 4.5v4M8 11h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>
        )}
        {tone === "info" && (
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M8 7.5v4M8 5h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>
        )}
      </span>
      <span className="otb-app-toast__text">{message}</span>
    </div>
  );
}
