import { createContext, useCallback, useContext, useState } from "react";
import { cn } from "@shared/format.js";
import { Icon } from "./Icon";

const ToastContext = createContext(() => {});

let nextId = 1;

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);

  const notify = useCallback((message, tone = "success") => {
    const id = nextId++;
    setItems((list) => [...list, { id, tone, message }]);
    setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), 4000);
  }, []);

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed right-4 bottom-20 left-4 lg:bottom-4 z-[60] flex flex-col items-center gap-2 sm:left-auto sm:items-end"
      >
        {items.map((t) => (
          <div
            key={t.id}
            className={cn(
              "pointer-events-auto flex max-w-sm items-center gap-2 rounded-xl px-4 py-3 text-sm text-white shadow-lg",
              t.tone === "success" && "bg-emerald-700",
              t.tone === "error" && "bg-red-700",
              t.tone === "info" && "bg-slate-800",
            )}
          >
            <Icon name={t.tone === "error" ? "alert" : "check"} size={16} />
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
