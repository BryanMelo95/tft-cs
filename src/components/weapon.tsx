"use client";

import { motion } from "motion/react";
import { WEAPON_LABEL } from "@/lib/tft";
import { cx } from "./ui";

// Silhuetas simples das armas (rifle e AWP), na cor do texto.
const PATHS: Record<string, React.ReactNode> = {
  rifle: (
    <>
      {/* coronha, corpo, cano e carregador curvo */}
      <path d="M2 8.5h9l2-1.5h21l1.5-1h12v2.5H58V10H38l-2 1.2h-4.5l-2.6 6.3h-4.4l1.8-6.3h-8.2l-4.6 4.8H6.8l2.7-4.8H2z" />
      <path d="M44 5.2h3V7h-3z" />
    </>
  ),
  awp: (
    <>
      {/* coronha longa, corpo, luneta e cano comprido */}
      <path d="M2 10.5 7.5 7H27V8.5h33V10.6H31l-2.5 6.4h-4.3l1.7-5.6H13l-3.8 4.2H3.4l2.3-4.2z" />
      <path d="M21 3.2h15v2.6H21zM24.5 5.8h2v1.3h-2zM31 5.8h2v1.3h-2z" />
    </>
  ),
};

export function WeaponIcon({ kind, className }: { kind: string; className?: string }) {
  if (!PATHS[kind]) return null;
  return (
    <svg viewBox="0 0 62 20" aria-hidden className={cx("h-3.5 w-auto fill-current", className)}>
      {PATHS[kind]}
    </svg>
  );
}

// Escolha da arma (Rifle / AWP) com o símbolo; o fundo laranja desliza para a escolhida.
export function WeaponPicker({ value, onChange, group, label }: { value: string; onChange: (v: string) => void; group: string; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex overflow-hidden rounded-lg border border-line bg-card">
      {Object.entries(WEAPON_LABEL).map(([k, l]) => (
        <button
          key={k}
          type="button"
          role="radio"
          aria-checked={value === k}
          onClick={() => onChange(k)}
          className={cx(
            "relative inline-flex min-h-9 items-center gap-2 px-3 text-sm font-semibold transition-colors",
            value === k ? "text-[#111]" : "text-ink hover:bg-card-hi",
          )}
        >
          {value === k && <motion.span layoutId={`weapon-${group}`} className="absolute inset-0 bg-brand" />}
          <WeaponIcon kind={k} className="relative h-3 sm:h-3.5" />
          <span className="relative">{l}</span>
        </button>
      ))}
    </div>
  );
}
