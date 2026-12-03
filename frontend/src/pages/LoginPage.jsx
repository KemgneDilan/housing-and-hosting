import { Navigate, useSearchParams } from "react-router-dom";
import { usePrefs } from "@/lib/prefs";
import { useAuth } from "@/hooks/auth";
import { safeNext } from "@/lib/safe-redirect";
import { PageShell } from "@/design-system/patterns/PageShell";
import { PLATFORMS, PLATFORM_IDS } from "@/config/platforms";
import { AuthForm } from "@/design-system/patterns/AuthForm";
import { Card, Container } from "@/design-system/ui/primitives";
import { Icon } from "@/design-system/ui/Icon";
import { ThemeScope } from "@/theme/ThemeScope";

export default function LoginPage() {
  const { t } = usePrefs();
  const [sp] = useSearchParams();
  const { user, ready } = useAuth();
  const mode = sp.get("mode") === "register" ? "register" : "login";
  // Déjà connecté (sur n'importe quel service) : inutile de se reconnecter.
  if (user) return <Navigate to={safeNext(sp.get("next"))} replace />;
  if (!ready) return null;
  return (
    <PageShell>
    <Container className="grid items-center gap-12 py-12 sm:py-20 lg:grid-cols-2">
      <div>
        <p className="mb-3 text-xs font-semibold tracking-[0.18em] text-accent uppercase">{t("Compte unique")}</p>
        <h1 className="font-display text-4xl leading-tight font-semibold text-ink sm:text-5xl">{t("Une connexion, trois services")}</h1>
        <p className="mt-4 max-w-md text-muted">{t("Connectez-vous une seule fois : vous restez identifié sur les trois services, et retrouvez toutes vos réservations au même endroit.")}</p>
        <ul className="mt-8 flex flex-col gap-3">
          {PLATFORM_IDS.map((id) => (
            <ThemeScope key={id} platform={id}>
              <li className="flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-control bg-primary text-on-primary">
                  <Icon name={PLATFORMS[id].logo} size={17} />
                </span>
                <span className="font-medium text-ink">
                  {PLATFORMS[id].name}
                </span>
                <span className="text-sm text-muted">
                  — {t(PLATFORMS[id].hero.eyebrow)}
                </span>
              </li>
            </ThemeScope>
          ))}
        </ul>
      </div>
      <Card className="mx-auto w-full max-w-md p-6 sm:p-8">
        <AuthForm
          initialMode={mode}
          onSuccess={() => {}}
        />
      </Card>
    </Container>
    </PageShell>
  );
}
