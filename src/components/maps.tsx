"use client";

import { motion } from "motion/react";
import { inRotation, mapStatus, type GameMap } from "@/lib/tft";
import type { Side } from "@/lib/tactics";
import { SIDES } from "@/lib/tactics";
import { Tag, cx } from "./ui";

// Etiqueta da classificação: curta nos menus, completa no título do mapa aberto.
export function MapTag({ m, full = false, className }: { m: GameMap; full?: boolean; className?: string }) {
  if (!inRotation(m)) return <Tag color="#5b626c" className={className}>{full ? "Fora do map pool" : "Fora do pool"}</Tag>;
  const s = mapStatus(m.status);
  return s ? <Tag color={s.k} className={className}>{full ? s.label : s.short}</Tag> : null;
}

// Card de mapa com a imagem do jogo. A moldura laranja da seleção desliza entre os cards.
export function MapCard({
  m,
  selected,
  onSelect,
  group,
  extra,
}: {
  m: GameMap;
  selected: boolean;
  onSelect: () => void;
  group: string;
  extra?: React.ReactNode;
}) {
  const out = !inRotation(m);
  return (
    <motion.button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onSelect}
      whileHover={{ x: 3 }}
      whileTap={{ scale: 0.97 }}
      className={cx(
        "group relative flex min-h-[66px] w-full flex-none items-end justify-between gap-2 overflow-hidden rounded-[10px] bg-[#111418] px-3 py-2 text-left font-display text-xl font-bold text-white [text-shadow:0_1px_3px_rgba(0,0,0,.85)] transition-[filter,opacity] duration-300",
        out && !selected && "opacity-75 grayscale-[.85] hover:opacity-100 hover:grayscale-0",
      )}
    >
      <span
        aria-hidden
        className="absolute inset-0 bg-cover bg-center transition-transform duration-500 ease-out group-hover:scale-110"
        style={{ backgroundImage: `url(/assets/maps/${m.id}.webp)` }}
      />
      <span aria-hidden className="absolute inset-0 bg-linear-to-r from-[rgba(8,9,11,.78)] from-10% to-[rgba(8,9,11,.15)] transition-opacity group-hover:opacity-80" />
      <span aria-hidden className="absolute inset-0 rounded-[10px] border-2 border-transparent transition-colors group-hover:border-brand/60" />
      {selected && (
        <motion.span
          layoutId={`${group}-ring`}
          aria-hidden
          className="absolute inset-0 rounded-[10px] border-2 border-brand shadow-[0_0_0_1px_var(--color-brand),0_0_18px_rgba(252,96,0,.45)]"
        />
      )}
      <span className="relative">
        {m.name}
        {extra}
      </span>
      <MapTag m={m} className="relative font-bold [text-shadow:none] text-xs" />
    </motion.button>
  );
}

// Coluna dos mapas, presa abaixo do topo; no celular vira uma fila com rolagem lateral.
export function MapNav({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <nav
      aria-label={label}
      role="tablist"
      aria-orientation="vertical"
      onKeyDown={(e) => {
        if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
        e.preventDefault();
        const tabs = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("[role=tab]")];
        const i = tabs.findIndex((b) => b.getAttribute("aria-selected") === "true");
        const n = tabs[(i + (e.key === "ArrowDown" ? 1 : -1) + tabs.length) % tabs.length];
        n.focus();
        n.click();
      }}
      className="grid content-start gap-1.5 max-md:auto-cols-[180px] max-md:grid-flow-col max-md:overflow-x-auto max-md:pb-1 md:sticky md:top-[calc(var(--head)+14px)] md:max-h-[calc(100dvh-var(--head)-28px)] md:overflow-y-auto md:pe-1"
    >
      {children}
    </nav>
  );
}

// Botões CT / TR com o símbolo oficial; o fundo colorido desliza para o lado escolhido.
export function SideToggle({ side, onChange, className, dark, compact }: { side: Side; onChange: (s: Side) => void; className?: string; dark?: boolean; compact?: boolean }) {
  return (
    <div role="group" aria-label="Lado" className={cx("inline-flex overflow-hidden rounded-[10px] border", dark ? "border-[#2a2f36] bg-[#15181c] text-[#d9dde3]" : "border-line bg-card", className)}>
      {(["ct", "tr"] as const).map((s) => (
        <button
          key={s}
          type="button"
          aria-pressed={side === s}
          onClick={() => onChange(s)}
          className={cx("relative inline-flex items-center gap-2 font-bold transition-colors", compact ? "min-h-10 min-w-[54px] px-3 text-[15px]" : "min-h-11 min-w-[76px] px-4", side === s ? "text-white" : dark ? "hover:bg-[#1c2026]" : "hover:bg-card-hi")}
        >
          {side === s && (
            <motion.span layoutId="side-pill" aria-hidden className={cx("absolute inset-0", s === "ct" ? "bg-ct" : "bg-tr")} />
          )}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={SIDES[s].logo} alt="" className={cx("relative", compact ? "size-[22px]" : "size-6")} />
          <span className="relative">{SIDES[s].label}</span>
        </button>
      ))}
    </div>
  );
}
