// Formulaire de connexion / inscription unique, utilisé par la page /connexion
// et par la fenêtre modale déclenchée au moment de la souscription.

import { useState } from "react";
import { usePrefs } from "@/lib/prefs";
import { useAuth } from "@/hooks/auth";
import { Button } from "@/design-system/ui/Button";
import { Input } from "@/design-system/ui/Form";
import { Alert } from "@/design-system/ui/primitives";

export function AuthForm({ initialMode = "login", onSuccess }) {
  const { t } = usePrefs();
  const { login, register } = useAuth();
  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    city: "",
    password: "",
  });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const u =
        mode === "login"
          ? await login({ email: form.email, password: form.password })
          : await register(form);
      onSuccess(u);
    } catch (err) {
      setError(t(err.message, err.params));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <div
        role="tablist"
        className="grid grid-cols-2 rounded-control bg-surface-alt p-1 text-sm"
      >
        {["login", "register"].map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => {
              setMode(m);
              setError(null);
            }}
            className={`rounded-control py-2 font-medium transition ${mode === m ? "bg-card text-ink shadow-sm" : "text-muted"}`}
          >
            {m === "login" ? t("Connexion") : t("Créer un compte")}
          </button>
        ))}
      </div>

      {mode === "register" && (
        <div className="grid grid-cols-2 gap-3">
          <Input
            label={t("Prénom")}
            value={form.firstName}
            onChange={set("firstName")}
            autoComplete="given-name"
            required
          />
          <Input
            label={t("Nom")}
            value={form.lastName}
            onChange={set("lastName")}
            autoComplete="family-name"
            required
          />
          <Input label={t("Téléphone")} type="tel" value={form.phone} onChange={set("phone")} autoComplete="tel" />
          <Input label={t("Ville")} value={form.city} onChange={set("city")} autoComplete="address-level2" />
        </div>
      )}
      <Input
        label={mode === "login" ? t("E-mail ou téléphone") : t("E-mail")}
        type={mode === "login" ? "text" : "email"}
        icon="mail"
        value={form.email}
        onChange={set("email")}
        autoComplete="email"
        required
      />
      <Input
        label={t("Mot de passe")}
        type="password"
        icon="lock"
        value={form.password}
        onChange={set("password")}
        autoComplete={mode === "login" ? "current-password" : "new-password"}
        hint={mode === "register" ? t("8 caractères minimum.") : undefined}
        required
      />
      {error && <Alert>{error}</Alert>}
      <Button type="submit" loading={loading} block size="lg">
        {mode === "login" ? t("Se connecter") : t("Créer mon compte")}
      </Button>
      <p className="text-center text-xs text-muted">{t("Un seul compte Housing and Hosting pour HotelHub, House Renting et Room Renting.")}</p>
      
    </form>
  );
}
