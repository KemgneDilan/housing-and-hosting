// Photos : on les fait glisser du doigt, ou avec les flèches.
import { useRef, useState } from "react";
import { usePrefs } from "@/lib/prefs";
import { Icon } from "@/design-system/ui/Icon";

export function Gallery({ images, alt, actions }) {
  const { t } = usePrefs();
  const box = useRef(null);
  const [active, setActive] = useState(0);
  const go = (i) => box.current.scrollTo({ left: i * box.current.clientWidth, behavior: "smooth" });
  const arrow = "absolute top-1/2 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-slate-800 shadow sm:grid";
  return (
    <div className="relative -mx-4 sm:mx-0">
      <div ref={box} onScroll={(e) => setActive(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))} className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] sm:rounded-card">
        {images.map((src, i) => <img key={src} src={src} alt={i ? "" : alt} loading={i ? "lazy" : undefined} className="aspect-[4/3] w-full shrink-0 snap-center bg-surface-alt object-cover sm:aspect-[16/10]" />)}
      </div>
      {actions && <div className="absolute top-3 right-4 flex gap-2">{actions}</div>}
      {images.length > 1 && <>
        {active > 0 && <button type="button" aria-label={t("Photo précédente")} onClick={() => go(active - 1)} className={`${arrow} left-3`}><Icon name="left" /></button>}
        {active < images.length - 1 && <button type="button" aria-label={t("Photo suivante")} onClick={() => go(active + 1)} className={`${arrow} right-3`}><Icon name="right" /></button>}
        <span className="absolute right-4 bottom-3 rounded-full bg-black/60 px-3 py-1 text-xs text-white">{active + 1} / {images.length}</span>
      </>}
    </div>
  );
}
