"use client";

import { useEffect } from "react";

export interface ConfirmLine {
  label: string;
  value: string;
  highlight?: boolean;
}

interface ConfirmSignModalProps {
  open: boolean;
  title: string;
  description?: string;
  lines: ConfirmLine[];
  confirmLabel?: string;
  confirmDisabled?: boolean;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmSignModal({
  open,
  title,
  description,
  lines,
  confirmLabel = "Confirm and sign",
  confirmDisabled = false,
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmSignModalProps) {
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(8,63,63,0.55)" }}
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-2xl shadow-2xl overflow-hidden"
        style={{ background: "#fff", borderColor: "rgba(17,17,16,0.12)" }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-sign-title"
      >
        <div className="px-6 py-5 border-b" style={{ borderColor: "#E8EEED" }}>
          <h2 id="confirm-sign-title" className="text-lg font-bold" style={{ color: "#083F3F" }}>
            {title}
          </h2>
          {description && (
            <p className="mt-1 text-sm" style={{ color: "rgba(17,17,16,0.65)" }}>
              {description}
            </p>
          )}
        </div>

        <div className="px-6 py-5 space-y-3">
          {lines.map((line, i) => (
            <div key={i} className="flex items-baseline justify-between gap-4">
              <span className="text-sm" style={{ color: "rgba(17,17,16,0.55)" }}>
                {line.label}
              </span>
              <span
                className="text-sm font-mono text-right"
                style={{
                  color: line.highlight ? "#0D7170" : "#111110",
                  fontWeight: line.highlight ? 700 : 500,
                }}
              >
                {line.value}
              </span>
            </div>
          ))}
        </div>

        <div className="px-6 py-4 border-t flex gap-3" style={{ borderColor: "#E8EEED", background: "#FAFAF8" }}>
          <button
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-xl text-sm font-bold transition-colors"
            style={{
              background: "transparent",
              border: "1px solid rgba(17,17,16,0.15)",
              color: "#111110",
            }}
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={confirmDisabled}
            className="flex-1 py-2.5 rounded-xl text-sm font-bold"
            style={{
              background: destructive ? "#F3521B" : "#083F3F",
              color: destructive ? "#F2E0BC" : "#F6E7C8",
              opacity: confirmDisabled ? 0.5 : 1,
              cursor: confirmDisabled ? "default" : "pointer",
            }}
          >
            {confirmLabel}
          </button>
        </div>

        <div
          className="px-6 py-3 text-xs"
          style={{ background: "#FAFAF8", borderTop: "1px solid #E8EEED", color: "rgba(17,17,16,0.55)" }}
        >
          Clicking {confirmLabel} will open your wallet for signature. No funds move until you approve it there.
        </div>
      </div>
    </div>
  );
}
