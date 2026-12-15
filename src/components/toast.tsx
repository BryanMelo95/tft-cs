"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cx } from "./ui";

// Avisos do site: sempre no rodapé da tela, nunca no topo (pedido do capitão).
// Qualquer parte do site chama toast("Salvo.") ou toast("Deu errado...", "error").
type Tone = "ok" | "error" | "info";
type Item = { id: number; text: string; tone: Tone };
const EVENT = "tft-toast";
let seq = 0;

export function toast(text: string, tone: Tone = "ok") {
  if (typeof window === "undefined" || !text) return;
  window.dispatchEvent(new CustomEvent<Item>(EVENT, { detail: { id: ++seq, text, tone } }));
}

export function Toaster() {
  const [items, setItems] = useState<Item[]>([]);
  useEffect(() => {
    const on = (e: Event) => {
      const it = (e as CustomEvent<Item>).detail;
      // Mesmo aviso repetido em seguida não empilha: só renova o tempo.
      setItems((xs) => [...xs.filter((x) => x.text !== it.text), it].slice(-3));
      setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== it.id)), it.tone === "error" ? 7000 : 3500);
    };
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);

  return (
    <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-4 z-[200] flex flex-col items-center gap-2 px-4">
      <AnimatePresence initial={false}>
        {items.map((it) => (
          <motion.div
            key={it.id}
            layout
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96, transition: { duration: 0.18 } }}
            className={cx(
              "pointer-events-auto flex max-w-[560px] items-center gap-2.5 rounded-xl border px-4 py-2.5 font-semibold shadow-[0_12px_32px_rgba(0,0,0,.45)]",
              it.tone === "error" ? "border-loss bg-[#2a1312] text-[#ffb3ad]" : "border-brand bg-[#15181c] text-[#eceef1]",
            )}
            onClick={() => setItems((xs) => xs.filter((x) => x.id !== it.id))}
          >
            <span
              aria-hidden
              className={cx("grid size-5 flex-none place-items-center rounded-full text-xs font-bold", it.tone === "error" ? "bg-loss text-white" : it.tone === "ok" ? "bg-win text-white" : "bg-brand text-[#111]")}
            >
              {it.tone === "error" ? "!" : it.tone === "ok" ? "✓" : "i"}
            </span>
            {it.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
