// Messagerie : la même pour clients, hôtes, directeurs et PDG.
import { useEffect, useRef, useState } from "react";
import { api } from "@/services/api";
import { usePrefs } from "@/lib/prefs";
import { useAuth } from "@/hooks/auth";
import { useAction } from "@/hooks/useAction";
import { useAsync } from "@/hooks/useAsync";
import { Icon } from "@/design-system/ui/Icon";
import { Button } from "@/design-system/ui/Button";
import { EmptyState } from "@/design-system/ui/primitives";

export function Conversation({ contactId, onRead, onBack }) {
  const { t, date } = usePrefs();
  const { user, loadNotifications } = useAuth();
  const { data, error, reload } = useAsync(() => api.get(`/messages/${contactId}`), `chat:${contactId}`);
  const [text, setText] = useState("");
  const [run, busy] = useAction();
  const list = useRef(null);
  const count = data?.messages.length ?? 0;
  useEffect(() => { const id = setInterval(() => !document.hidden && reload(), 10000); return () => clearInterval(id); }, [reload]);
  useEffect(() => { if (list.current) list.current.scrollTop = list.current.scrollHeight; loadNotifications(); onRead?.(); }, [count]);
  if (error && !data) return <p className="p-6 text-sm text-muted">{t(error.message)}</p>;
  return (
    <div className="flex h-[min(34rem,calc(100dvh-21rem))] min-h-64 flex-col">
      <p className="flex items-center gap-2 border-b border-line px-4 py-2 font-semibold text-ink">{onBack && <button type="button" aria-label={t("Retour aux contacts")} onClick={onBack} className="-ml-2 grid size-11 place-items-center md:hidden"><Icon name="left" /></button>}<span className="py-1.5">{data?.contact.name ?? "…"}</span></p>
      <div ref={list} className="flex flex-1 flex-col gap-2 overflow-y-auto p-4">
        {data && !count && <p className="m-auto text-sm text-muted">{t("Écrivez le premier message.")}</p>}
        {data?.messages.map((m) => (
          <div key={m.id} className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm ${m.fromId === user?.id ? "self-end bg-primary text-on-primary" : "self-start bg-surface-alt text-ink"}`}>
            <p className="break-words whitespace-pre-wrap">{m.content}</p>
            <p className="mt-1 text-[10px] opacity-70">{date(m.createdAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p>
          </div>
        ))}
      </div>
      <form className="flex gap-2 border-t border-line p-3" onSubmit={async (e) => { e.preventDefault(); if (text.trim() && (await run(() => api.post(`/messages/${contactId}`, { content: text })))) { setText(""); reload(); } }}>
        <input aria-label={t("Votre message")} placeholder={t("Votre message")} value={text} onChange={(e) => setText(e.target.value)} className="h-11 min-w-0 flex-1 rounded-control border border-line bg-card px-3 text-sm text-ink" />
        <Button type="submit" icon="send" loading={busy}><span className="sr-only sm:not-sr-only">{t("Envoyer")}</span></Button>
      </form>
    </div>
  );
}
export function Inbox({ initial }) {
  const { t } = usePrefs();
  const { data, reload } = useAsync(() => api.get("/messages"), "contacts");
  const [active, setActive] = useState(initial ?? null);
  const [q, setQ] = useState("");
  const contacts = (data?.contacts ?? []).filter((c) => c.name.toLowerCase().includes(q.toLowerCase()));
  if (data && !data.contacts.length && !active) return <EmptyState icon="message" title={t("Aucun message")} text={t("Écrivez à un hôte ou à un hôtel depuis sa page.")} />;
  return (
    <div className="grid overflow-hidden rounded-card border border-line bg-card md:grid-cols-[260px_1fr]">
      <div className={`${active ? "hidden md:block" : ""} md:border-r md:border-line`}>
        <input aria-label={t("Rechercher un contact")} placeholder={t("Rechercher un contact")} value={q} onChange={(e) => setQ(e.target.value)} className="h-12 w-full border-b border-line bg-transparent px-4 text-sm text-ink" />
        <ul className="max-h-[60dvh] overflow-y-auto md:max-h-96">
          {contacts.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => setActive(c.id)} className={`flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left ${active === c.id ? "bg-surface-alt" : ""}`}>
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-on-primary">{c.name[0]}</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-ink">{c.name}</span><span className="block truncate text-xs text-muted">{c.last?.content ?? t(c.role)}</span></span>
                {c.unread > 0 && <span className="rounded-full bg-accent px-2 text-xs text-on-accent">{c.unread}</span>}
              </button>
            </li>
          ))}
        </ul>
      </div>
      {active ? <Conversation key={active} contactId={active} onRead={reload} onBack={() => setActive(null)} /> : <p className="m-auto hidden p-10 text-sm md:block text-muted">{t("Choisissez un contact.")}</p>}
    </div>
  );
}
