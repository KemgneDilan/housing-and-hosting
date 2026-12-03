import { PageShell } from "@/design-system/patterns/PageShell";
import { usePrefs } from "@/lib/prefs";
import { Button } from "@/design-system/ui/Button";
import { Container, EmptyState } from "@/design-system/ui/primitives";

/** Message seul, pour une page déjà dans un gabarit. */
export function NotFound() {
  const { t } = usePrefs();
  return (
    <Container className="py-24">
      <EmptyState
        icon="compass"
        title={t("Page introuvable")}
        text={t("Cette page n'existe pas ou a été déplacée.")}
        action={<Button href="/">{t("Retour à l'accueil")}</Button>}
      />
    </Container>
  );
}

export default function NotFoundPage() {
  return (
    <PageShell>
      <NotFound />
    </PageShell>
  );
}
