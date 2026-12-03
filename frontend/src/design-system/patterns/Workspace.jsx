// Espace de travail : menu groupé à gauche sur grand écran, bouton + panneau sur petit écran.
import { useState } from "react";
import { cn } from "@shared/format.js";
import { usePrefs } from "@/lib/prefs";
import { Container } from "@/design-system/ui/primitives";
import { Icon } from "@/design-system/ui/Icon";
import { Sheet } from "@/design-system/ui/Menu";

/** groups : [[titre, [[id, libellé, icône, compteur]…]]…] */
export function Workspace({ title, subtitle, groups, value, onChange, action, children }) {
  const { t } = usePrefs();
  const [open, setOpen] = useState(false);
  const clean = groups.map(([g, items]) => [g, items.filter(Boolean)]).filter(([, items]) => items.length);
  const all = clean.flatMap(([, i]) => i);
  const current = all.find(([id]) => id === value) ?? all[0];
  const waiting = all.filter(([id]) => id !== value).reduce((s, i) => s + (i[3] || 0), 0);
  const list = (
    <nav aria-label={title} className="grid gap-5">
      {clean.map(([g, items]) => (
        <div key={g}>
          <p className="mb-1 px-3 text-xs font-semibold text-muted">{t(g)}</p>
          {items.map(([id, label, icon, badge]) => (
            <button key={id} type="button" aria-current={value === id ? "page" : undefined} onClick={() => { setOpen(false); onChange(id); }} className={cn("flex min-h-11 w-full items-center gap-3 rounded-control px-3 py-2 text-left text-sm", value === id ? "bg-primary font-semibold text-on-primary" : "text-ink hover:bg-surface-alt")}>
              <Icon name={icon} /><span className="flex-1">{t(label)}</span>{badge > 0 && <span className="rounded-full bg-accent px-2 text-xs text-on-accent">{badge}</span>}
            </button>
          ))}
        </div>
      ))}
    </nav>
  );
  return (
    <Container className="py-5 lg:py-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 lg:mb-8"><div className="min-w-0"><h1 className="font-display text-2xl font-semibold text-ink sm:text-3xl lg:text-4xl">{title}</h1>{subtitle && <div className="mt-1 text-sm text-muted">{subtitle}</div>}</div>{action}</div>
      <div className="grid gap-5 lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-8">
        <aside className="hidden lg:block"><div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto">{list}</div></aside>
        <button type="button" onClick={() => setOpen(true)} aria-label={`${t("Changer de rubrique")} : ${t(current[1])}`} className="sticky top-[4.5rem] z-30 flex min-h-12 items-center gap-3 rounded-control border border-line bg-card px-4 text-left text-ink shadow-sm lg:hidden">
          <Icon name={current[2]} className="text-primary" /><span className="flex-1 font-semibold">{t(current[1])}</span>{waiting > 0 && <span className="rounded-full bg-accent px-2 text-xs text-on-accent">{waiting}</span>}<Icon name="chevron-down" size={16} className="text-muted" />
        </button>
        <div className="min-w-0">{children}</div>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title={title}>{list}</Sheet>
    </Container>
  );
}
