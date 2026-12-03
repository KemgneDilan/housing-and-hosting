/** N'accepte que les chemins internes (évite les redirections ouvertes vers un autre site). */
export function safeNext(next, fallback = "/compte") {
  return typeof next === "string" &&
    next.startsWith("/") &&
    !next.startsWith("//") &&
    !next.startsWith("/\\")
    ? next
    : fallback;
}
