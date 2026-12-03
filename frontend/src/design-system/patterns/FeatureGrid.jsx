import { usePrefs } from "@/lib/prefs";
import { Icon } from "@/design-system/ui/Icon";

export function FeatureGrid({ features }) {
  const { t } = usePrefs();
  return (
    <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {features.map((f) => (
        <li key={f.title} className="flex gap-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-control bg-primary text-on-primary">
            <Icon name={f.icon} size={20} />
          </span>
          <div>
            <p className="font-semibold text-ink">{t(f.title)}</p>
            <p className="mt-1 text-sm text-muted">{t(f.text)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
