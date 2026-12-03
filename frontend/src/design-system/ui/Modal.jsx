import { useEffect } from "react";
import { usePrefs } from "@/lib/prefs";
import { Icon } from "./Icon";

/** Fenêtre modale générique (Échap / clic extérieur pour fermer). */
export function Modal({ open, onClose, title, children, wide }) {
  const { t } = usePrefs();
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[56] flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`max-h-[92dvh] w-full ${wide ? "max-w-2xl" : "max-w-md"} overflow-y-auto rounded-t-3xl bg-card p-5 shadow-2xl sm:p-6 sm:rounded-card`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          {title && <h2 className="font-display text-2xl text-ink">{title}</h2>}
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Fermer")}
            className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-alt"
          >
            <Icon name="x" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
