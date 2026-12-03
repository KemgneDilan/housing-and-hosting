// Primitives de mise en page et d'affichage, toutes pilotées par le thème courant.
import { cn } from "@shared/format.js";
import { usePrefs } from "@/lib/prefs";
import { Icon } from "./Icon";

export function Container({ className, children }) {
  return (
    <div
      className={cn("mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8", className)}
    >
      {children}
    </div>
  );
}

export function Section({
  eyebrow,
  title,
  subtitle,
  action,
  alt,
  className,
  children,
}) {
  return (
    <section
      className={cn("py-10 sm:py-16 lg:py-20", alt && "bg-surface-alt", className)}
    >
      <Container>
        {(title || eyebrow) && (
          <div className="mb-6 flex flex-col gap-4 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              {eyebrow && (
                <p className="mb-2 text-xs font-semibold tracking-[0.18em] text-accent uppercase">
                  {eyebrow}
                </p>
              )}
              {title && (
                <h2 className="font-display text-2xl leading-tight text-ink sm:text-4xl">
                  {title}
                </h2>
              )}
              {subtitle && <p className="mt-3 text-muted">{subtitle}</p>}
            </div>
            {action}
          </div>
        )}
        {children}
      </Container>
    </section>
  );
}

export function Card({ className, children, ...rest }) {
  return (
    <div
      className={cn(
        "rounded-card border border-line bg-card shadow-[0_1px_2px_rgba(0,0,0,.04)]",
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

const BADGE_TONES = {
  primary: "bg-primary text-on-primary",
  accent: "bg-accent text-on-accent",
  neutral: "bg-surface-alt text-ink",
  success: "bg-emerald-100 text-emerald-800",
  danger: "bg-red-100 text-red-800",
  glass: "bg-black/45 text-white backdrop-blur-sm",
};

export function Badge({ tone = "neutral", icon, children, className }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
        BADGE_TONES[tone],
        className,
      )}
    >
      {icon && <Icon name={icon} size={13} />}
      {children}
    </span>
  );
}

export function Rating({ value, reviews, light }) {
  const { t } = usePrefs();
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-sm",
        light ? "text-white" : "text-ink",
      )}
    >
      <Icon name="star" size={15} className="fill-accent text-accent" />
      <span className="font-semibold">{value.toFixed(1)}</span>
      {reviews !== undefined && (
        <span className={light ? "text-white/75" : "text-muted"}>
          ({reviews} {t("avis")})
        </span>
      )}
    </span>
  );
}

export function Stars({ count }) {
  return (
    <span className="inline-flex" aria-label={`${count} étoiles`}>
      {Array.from({ length: count }, (_, i) => (
        <Icon
          key={i}
          name="star"
          size={13}
          className="fill-accent text-accent"
        />
      ))}
    </span>
  );
}

export function Price({ amount, unit, size = "md", light }) {
  const { money } = usePrefs();
  return (
    <span className={light ? "text-white" : "text-ink"}>
      <span className={cn("font-semibold", size === "lg" ? "text-2xl" : "text-lg")}>{money(amount)}</span>
      {unit && <span className={cn("text-sm", light ? "text-white/80" : "text-muted")}> / {unit}</span>}
    </span>
  );
}

export function Skeleton({ className }) {
  return (
    <div
      className={cn("animate-pulse rounded-card bg-surface-alt", className)}
    />
  );
}

export function EmptyState({ icon = "search", title, text, action }) {
  return (
    <div className="flex flex-col items-center rounded-card border border-dashed border-line px-6 py-8 text-center sm:py-12">
      <span className="mb-4 grid size-12 place-items-center rounded-full bg-surface-alt text-primary">
        <Icon name={icon} size={22} />
      </span>
      <h2 className="font-display text-xl text-ink">{title}</h2>
      {text && <p className="mt-2 max-w-md text-sm text-muted">{text}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function Alert({ children, tone = "danger" }) {
  return (
    <div
      role="alert"
      className={cn(
        "flex items-start gap-2 rounded-control px-3.5 py-2.5 text-sm",
        tone === "danger"
          ? "bg-red-50 text-red-800"
          : "bg-surface-alt text-ink",
      )}
    >
      <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
      <span>{children}</span>
    </div>
  );
}

export function Stat({ icon, label, value, onClick }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag type={onClick ? "button" : undefined} onClick={onClick} className="flex items-center gap-3 rounded-card border border-line bg-card p-3 text-left sm:gap-4 sm:p-5">
      <span className="hidden size-11 shrink-0 place-items-center rounded-control bg-surface-alt text-primary sm:grid"><Icon name={icon} size={20} /></span>
      <span className="min-w-0">
        <span className="block truncate text-lg font-semibold text-ink sm:text-xl">{value}</span>
        <span className="block text-xs text-muted">{label}</span>
      </span>
    </Tag>
  );
}


/** Tableau sur grand écran, fiches empilées sur petit écran. */
export function Table({ head, rows, empty }) {
  if (!rows.length) return <EmptyState title={empty} />;
  return (
    <>
      <div className="hidden overflow-x-auto rounded-card border border-line bg-card md:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface-alt text-xs text-muted"><tr>{head.map((h, i) => <th key={i} className="px-4 py-3 font-semibold whitespace-nowrap">{h}</th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r.key} className="border-t border-line">{r.cells.map((c, i) => <td key={i} className="px-4 py-3 align-top text-ink">{c}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <ul className="grid gap-3 md:hidden">
        {rows.map((r) => (
          <li key={r.key} className="rounded-card border border-line bg-card p-4 text-sm text-ink">
            <div className="mb-2 font-semibold">{r.cells[0]}</div>
            <dl className="grid gap-2">{r.cells.slice(1).map((c, i) => c === "" || c == null ? null : r.actions && i === r.cells.length - 2 ? <div key={i} className="border-t border-line pt-3">{c}</div> : <div key={i} className="flex items-start justify-between gap-4"><dt className="shrink-0 text-muted">{head[i + 1]}</dt><dd className="min-w-0 text-right break-words">{c}</dd></div>)}</dl>
          </li>
        ))}
      </ul>
    </>
  );
}

export function Bar({ value }) {
  return <div className="h-2 w-full overflow-hidden rounded-full bg-surface-alt"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} /></div>;
}

const STATUS = { PENDING: ["En attente", "accent"], UNPAID: ["À payer", "accent"], PAID: ["Payée, en attente", "neutral"], CONFIRMED: ["Confirmée", "success"], COMPLETED: ["Terminée", "neutral"], CANCELLED: ["Annulée", "danger"], REFUSED: ["Refusée", "danger"], EXPIRED: ["Expirée", "danger"] };
export function StatusBadge({ status }) {
  const { t } = usePrefs();
  return <Badge tone={STATUS[status][1]}>{t(STATUS[status][0])}</Badge>;
}
export const statusLabel = (s) => STATUS[s][0];

export function StarInput({ value, onChange }) {
  const { t } = usePrefs();
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" aria-label={t("{n} sur 5", { n })} onClick={() => onChange(n)}><Icon name="star" size={26} className={n <= value ? "fill-accent text-accent" : "text-line"} /></button>
      ))}
    </div>
  );
}
