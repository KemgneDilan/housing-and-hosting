// Champs de formulaire génériques (libellé + contrôle + erreur).
import { useId } from "react";
import { cn } from "@shared/format.js";
import { usePrefs } from "@/lib/prefs";
import { api } from "@/services/api";
import { useAction } from "@/hooks/useAction";
import { Icon } from "./Icon";

const CONTROL =
  "w-full h-11 rounded-control border border-line bg-card px-3.5 text-sm text-ink placeholder:text-muted/70 " +
  "focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition";

function FieldShell({ id, label, error, hint, children }) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label
          htmlFor={id}
          className="text-xs font-semibold tracking-wide text-ink uppercase"
        >
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-xs text-red-700">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export function Input({ label, error, hint, icon, className, id, ...rest }) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <FieldShell id={inputId} label={label} error={error} hint={hint}>
      <div className="relative">
        {icon && (
          <Icon
            name={icon}
            size={16}
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted"
          />
        )}
        <input
          id={inputId}
          aria-invalid={!!error}
          className={cn(
            CONTROL,
            icon && "pl-10",
            error && "border-red-500",
            className,
          )}
          {...rest}
        />
      </div>
    </FieldShell>
  );
}

export function Select({
  label,
  error,
  hint,
  options,
  placeholder,
  className,
  id,
  ...rest
}) {
  const autoId = useId();
  const selectId = id ?? autoId;
  return (
    <FieldShell id={selectId} label={label} error={error} hint={hint}>
      <div className="relative">
        <select
          id={selectId}
          className={cn(CONTROL, "appearance-none pr-9", className)}
          {...rest}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <Icon
          name="chevron-down"
          size={16}
          className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted"
        />
      </div>
    </FieldShell>
  );
}

export function Textarea({ label, hint, className, id, ...rest }) {
  const auto = useId();
  return <FieldShell id={id ?? auto} label={label} hint={hint}><textarea id={id ?? auto} rows={4} className={cn(CONTROL, "h-auto py-2.5", className)} {...rest} /></FieldShell>;
}

/** Cases à cocher présentées comme des étiquettes. */
export function Chips({ label, options, value, onChange }) {
  const { t } = usePrefs();
  return (
    <fieldset>
      {label && <legend className="mb-2 text-xs font-semibold tracking-wide text-ink uppercase">{label}</legend>}
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = value.includes(o);
          return <button key={o} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== o) : [...value, o])} className={cn("rounded-full border px-3 py-1.5 text-xs", on ? "border-primary bg-primary text-on-primary" : "border-line bg-card text-ink")}>{t(o)}</button>;
        })}
      </div>
    </fieldset>
  );
}

/** Envoi de fichiers, avec aperçu et suppression. */
export function FileInput({ label, hint, value, onChange, max = 5, accept = "image/jpeg,image/png,image/webp", isPrivate }) {
  const { t } = usePrefs();
  const [run, busy] = useAction();
  async function pick(e) {
    const files = [...e.target.files].slice(0, max - value.length);
    e.target.value = "";
    await run(async () => {
      const urls = [];
      try { for (const f of files) urls.push(await api.upload(f, isPrivate)); } finally { onChange([...value, ...urls]); }
    });
  }
  return (
    <div>
      {label && <p className="mb-2 text-xs font-semibold tracking-wide text-ink uppercase">{label} ({value.length}/{max})</p>}
      <div className="flex flex-wrap gap-3">
        {value.map((u) => (
          <div key={u} className="relative size-24 overflow-hidden rounded-control border border-line bg-surface-alt">
            {accept.startsWith("video") ? <video src={u} className="h-full w-full object-cover" /> : <img src={u} alt="" className="h-full w-full object-cover" />}
            <button type="button" aria-label={t("Supprimer")} onClick={() => onChange(value.filter((x) => x !== u))} className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-black/60 text-white"><Icon name="x" size={14} /></button>
          </div>
        ))}
        {value.length < max && (
          <label className="grid size-24 cursor-pointer place-items-center rounded-control border-2 border-dashed border-line text-muted hover:border-primary">
            <Icon name={busy ? "loader" : "upload"} className={busy ? "animate-spin" : ""} />
            <span className="sr-only">{label ?? t("Ajouter un fichier")}</span>
            <input type="file" className="sr-only" accept={accept} multiple={max > 1} disabled={busy} onChange={pick} />
          </label>
        )}
      </div>
      {hint && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}
