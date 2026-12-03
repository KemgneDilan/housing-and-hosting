// Hero générique à 3 dispositions (centered / split / banner).
// La plateforme choisit sa disposition dans sa config ; le contenu est identique.
import { Container } from "@/design-system/ui/primitives";

export function Hero({ variant, eyebrow, title, subtitle, image, children }) {
  if (variant === "split") {
    return (
      <section className="bg-surface">
        <Container className="grid items-center gap-8 py-8 lg:grid-cols-2 lg:py-20">
          <div>
            {eyebrow && (
              <p className="mb-3 text-xs font-semibold tracking-[0.2em] text-accent uppercase">
                {eyebrow}
              </p>
            )}
            <h1 className="font-display text-3xl leading-[1.05] font-semibold text-primary sm:text-6xl">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-3 max-w-lg text-base sm:mt-5 sm:text-lg text-muted">{subtitle}</p>
            )}
            {children && <div className="mt-6">{children}</div>}
          </div>
          <div className="relative isolate lg:pb-4 lg:pl-4">
            <div className="absolute inset-0 top-4 right-4 -z-10 hidden rounded-card border-2 border-accent lg:block" />
            <img
              src={image}
              alt=""
              className="aspect-[4/3] w-full rounded-card object-cover shadow-xl"
            />
          </div>
        </Container>
      </section>
    );
  }

  const centered = variant === "centered";
  return (
    <section className="relative isolate overflow-hidden">
      <img
        src={image}
        alt=""
        className="absolute inset-0 -z-20 h-full w-full object-cover"
      />
      <div
        className="absolute inset-0 -z-10"
        style={{ background: "var(--hh-hero-overlay)" }}
      />
      <Container
        className={
          centered
            ? "flex min-h-[420px] lg:min-h-[560px] flex-col items-center justify-center py-10 text-center sm:py-20"
            : "flex min-h-[360px] flex-col justify-center py-10 lg:min-h-[480px] lg:py-16"
        }
      >
        {eyebrow && (
          <p className="mb-3 text-xs font-semibold tracking-[0.2em] text-accent uppercase">
            {eyebrow}
          </p>
        )}
        <h1
          className={`font-display text-3xl leading-[1.08] font-semibold text-white sm:text-6xl ${centered ? "max-w-3xl" : "max-w-2xl"}`}
        >
          {title}
        </h1>
        {subtitle && (
          <p
            className={`mt-3 text-base sm:mt-5 sm:text-lg text-white/85 ${centered ? "max-w-2xl" : "max-w-xl"}`}
          >
            {subtitle}
          </p>
        )}
        {children && (
          <div
            className={`mt-6 w-full sm:mt-9 ${centered ? "max-w-3xl" : "max-w-2xl"}`}
          >
            {children}
          </div>
        )}
      </Container>
    </section>
  );
}
