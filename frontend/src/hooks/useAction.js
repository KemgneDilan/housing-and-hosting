import { useState } from "react";
import { usePrefs } from "@/lib/prefs";
import { useToast } from "@/design-system/ui/Toast";

/** Lance une action (clic), affiche l'erreur ou le succès, et évite les doubles clics. */
export function useAction() {
  const { t } = usePrefs();
  const notify = useToast();
  const [busy, setBusy] = useState(false);
  async function run(fn, success) {
    if (busy) return undefined;
    setBusy(true);
    try {
      const r = await fn();
      if (success) notify(t(success));
      return r ?? true;
    } catch (e) {
      notify(t(e.message, e.params), "error");
      return undefined;
    } finally { setBusy(false); }
  }
  return [run, busy];
}
