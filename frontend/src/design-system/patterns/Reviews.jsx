import { useState } from "react";
import { api } from "@/services/api";
import { usePrefs } from "@/lib/prefs";
import { useAction } from "@/hooks/useAction";
import { Button } from "@/design-system/ui/Button";
import { Modal } from "@/design-system/ui/Modal";
import { Textarea } from "@/design-system/ui/Form";
import { EmptyState, StarInput, Rating } from "@/design-system/ui/primitives";

export function ReviewList({ reviews, onReply, onDelete, showTarget }) {
  const { t, date } = usePrefs();
  const [texts, setTexts] = useState({});
  const [run, busy] = useAction();
  if (!reviews.length) return <EmptyState icon="star" title={t("Aucun avis pour l'instant")} />;
  return (
    <ul className="grid gap-4">
      {reviews.map((r) => (
        <li key={r.id} className="rounded-card border border-line bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-ink">{showTarget ? (r.hotelName ?? r.offerTitle) : r.author}</p>
            <span className="flex items-center gap-3 text-xs text-muted"><Rating value={r.rating} />{date(r.createdAt)}</span>
          </div>
          {showTarget && onDelete && <p className="text-xs text-muted">{r.author}</p>}
          <p className="mt-2 text-sm text-ink">{r.comment}</p>
          {r.reply && <p className="mt-3 rounded-control bg-surface-alt p-3 text-sm text-ink"><strong>{t("Réponse :")}</strong> {r.reply}</p>}
          {onReply && !r.reply && (
            <form className="mt-3 flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); run(async () => { await api.post(`/reviews/${r.id}/reply`, { reply: texts[r.id] }); onReply(); }, "Réponse envoyée"); }}>
              <input aria-label={t("Votre réponse")} placeholder={t("Votre réponse")} value={texts[r.id] ?? ""} onChange={(e) => setTexts({ ...texts, [r.id]: e.target.value })} className="h-10 flex-1 rounded-control border border-line bg-card px-3 text-sm text-ink" />
              <Button type="submit" size="sm" loading={busy}>{t("Répondre")}</Button>
            </form>
          )}
          {onDelete && <Button className="mt-3" variant="ghost" size="sm" icon="trash" onClick={() => onDelete(r)}>{t("Supprimer")}</Button>}
        </li>
      ))}
    </ul>
  );
}
export function ReviewModal({ booking, onClose, onDone }) {
  const { t } = usePrefs();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [run, busy] = useAction();
  return (
    <Modal open={!!booking} onClose={onClose} title={t("Votre avis")}>
      <form className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); if (await run(() => api.post("/reviews", { bookingId: booking.id, rating, comment }), "Merci pour votre avis !")) onDone(); }}>
        <StarInput value={rating} onChange={setRating} />
        <Textarea label={t("Commentaire")} value={comment} onChange={(e) => setComment(e.target.value)} required />
        <Button type="submit" loading={busy}>{t("Publier mon avis")}</Button>
      </form>
    </Modal>
  );
}
