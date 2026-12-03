// Menu déroulant (ordinateur) et panneau glissant (téléphone), utilisés partout.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { cn } from "@shared/format.js";
import { usePrefs } from "@/lib/prefs";
import { Icon } from "./Icon";

/** Bouton + panneau. Se ferme avec Échap, un clic dehors ou un changement de page. */
export function Dropdown({ label, button, buttonClass, panelClass, children, onOpen }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const btn = useRef(null);
  const { pathname, search } = useLocation();
  useEffect(() => setOpen(false), [pathname, search]);
  useEffect(() => {
    if (!open) return undefined;
    const out = (e) => !box.current?.contains(e.target) && setOpen(false);
    const key = (e) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } };
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", out); document.removeEventListener("keydown", key); };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button ref={btn} type="button" aria-label={label} aria-expanded={open} onClick={() => { if (!open) onOpen?.(); setOpen(!open); }} className={cn("inline-flex h-10 items-center gap-2 rounded-control px-3 text-sm text-ink hover:bg-surface-alt", open && "bg-surface-alt", buttonClass)}>{button}</button>
      {open && <div className={cn("absolute top-12 z-50 rounded-card border border-line bg-card p-2 shadow-xl", panelClass ?? "right-0 w-64")}>{typeof children === "function" ? children(() => setOpen(false)) : children}</div>}
    </div>
  );
}

/** Panneau plein écran sur téléphone : depuis le bas (sheet) ou la droite (drawer). */
export function Sheet({ open, onClose, title, side = "bottom", footer, children }) {
  const { t } = usePrefs();
  const panel = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return undefined;
    const before = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    const key = (e) => {
      if (e.key === "Escape") close.current();
      if (e.key !== "Tab") return;
      const f = [...panel.current.querySelectorAll("a[href],button:not([disabled]),input,select,textarea")];
      if (!f.length) return;
      if (e.shiftKey && (document.activeElement === f[0] || document.activeElement === panel.current)) { e.preventDefault(); f.at(-1).focus(); }
      else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
    };
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("keydown", key); document.body.style.overflow = overflow; before?.focus?.(); };
  }, [open]);
  if (!open) return null;
  const right = side === "right";
  const root = document.querySelector("[data-shell]") ?? document.body;
  return createPortal(
    <div className={cn("fixed inset-0 z-[55] flex bg-black/50", right ? "justify-end" : "items-end")} onClick={onClose}>
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} className={cn("flex flex-col bg-card text-ink shadow-2xl outline-none", right ? "h-full w-[min(88vw,22rem)]" : "max-h-[88dvh] w-full rounded-t-3xl")}>
        <div className="flex shrink-0 items-center justify-between border-b border-line px-5 py-3"><p className="font-display text-xl">{title}</p><button type="button" aria-label={t("Fermer")} onClick={onClose} className="grid size-11 place-items-center rounded-full text-muted hover:bg-surface-alt"><Icon name="x" /></button></div>
        <div className="flex-1 overflow-y-auto overscroll-contain p-5">{children}</div>
        {footer && <div className="shrink-0 border-t border-line p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>,
    root,
  );
}

/** Choix exclusif sous forme de boutons côte à côte. */
export function Segmented({ label, options, value, onChange }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-xs font-semibold text-muted">{label}</legend>
      <div className="flex rounded-control bg-surface-alt p-1">
        {options.map(([v, l, icon]) => <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)} className={cn("flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-control px-2 text-sm", value === v ? "bg-card font-semibold text-ink shadow-sm" : "text-muted")}>{icon && <Icon name={icon} size={15} />}{l}</button>)}
      </div>
    </fieldset>
  );
}
