// Compte unique pour les trois services (SSO), favoris, notifications et mode hôte.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/services/api";
import { usePrefs } from "@/lib/prefs";
import { AuthForm } from "@/design-system/patterns/AuthForm";
import { Modal } from "@/design-system/ui/Modal";

const Ctx = createContext(null);
const EMPTY = { items: [], unread: 0, unreadMessages: 0 };

export function AuthProvider({ children }) {
  const { t } = usePrefs();
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [gate, setGate] = useState(null);
  const [favorites, setFavorites] = useState(() => new Set());
  const [notifications, setNotifications] = useState(EMPTY);
  const [hostMode, setHostMode] = useState(false);
  const pending = useRef(null);
  const channel = useRef(null);

  useEffect(() => {
    api.get("/auth/me").then((r) => setUser((c) => c ?? r.user)).catch(() => {}).finally(() => setReady(true));
    if (typeof BroadcastChannel === "undefined") return undefined;
    const ch = new BroadcastChannel("hh-auth");
    ch.onmessage = (e) => setUser(e.data.user);
    channel.current = ch;
    return () => ch.close();
  }, []);
  const publish = useCallback((u) => { setUser(u); channel.current?.postMessage({ user: u }); return u; }, []);
  const login = useCallback(async (c) => publish((await api.post("/auth/login", c)).user), [publish]);
  const register = useCallback(async (c) => publish((await api.post("/auth/register", c)).user), [publish]);
  const updateProfile = useCallback(async (p) => publish((await api.patch("/auth/me", p)).user), [publish]);
  const refresh = useCallback(async () => publish((await api.get("/auth/me")).user), [publish]);
  const logout = useCallback(async () => { await api.post("/auth/logout"); publish(null); }, [publish]);

  const id = user?.id;
  const loadNotifications = useCallback(() => api.get("/notifications").then(setNotifications).catch(() => {}), []);
  useEffect(() => {
    setHostMode(false);
    if (!id) { setFavorites(new Set()); setNotifications(EMPTY); return undefined; }
    api.get("/favorites").then((r) => setFavorites(new Set(r.items.map((o) => o.id)))).catch(() => {});
    loadNotifications();
    const timer = setInterval(() => !document.hidden && loadNotifications(), 20_000);
    return () => clearInterval(timer);
  }, [id, loadNotifications]);

  /** Fait l'action si on est connecté, sinon demande la connexion puis reprend. */
  const requireAuth = useCallback((action, reason) => {
    if (user) return action(user);
    pending.current = action;
    setGate({ reason });
    return undefined;
  }, [user]);
  const close = useCallback(() => { pending.current = null; setGate(null); }, []);
  const done = useCallback((u) => { const a = pending.current; close(); a?.(u); }, [close]);

  const toggleFavorite = useCallback((offerId) => requireAuth(async () => {
    const on = !favorites.has(offerId);
    const flip = (add) => setFavorites((s) => { const n = new Set(s); add ? n.add(offerId) : n.delete(offerId); return n; });
    flip(on);
    try { await (on ? api.put(`/favorites/${offerId}`) : api.del(`/favorites/${offerId}`)); } catch { flip(!on); }
  }, "Connectez-vous pour enregistrer vos favoris."), [favorites, requireAuth]);

  const value = useMemo(() => ({
    user, ready, login, register, logout, updateProfile, refresh, requireAuth, favorites, toggleFavorite, notifications, loadNotifications,
    hostMode: hostMode && !!user?.isHost, setHostMode,
    isManager: !!user && (user.isHost || user.role === "PDG" || user.role === "DIRECTEUR"), isAdmin: !!user && (user.role === "ADMIN" || user.role === "SUPERADMIN"),
  }), [user, ready, login, register, logout, updateProfile, refresh, requireAuth, favorites, toggleFavorite, notifications, loadNotifications, hostMode]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <Modal open={!!gate} onClose={close} title={t("Identifiez-vous")}>
        <p className="mb-5 text-sm text-muted">{t(gate?.reason ?? "Connectez-vous pour continuer.")} {t("Votre compte est valable sur les trois services.")}</p>
        <AuthForm onSuccess={done} />
      </Modal>
    </Ctx.Provider>
  );
}
export const useAuth = () => useContext(Ctx);
