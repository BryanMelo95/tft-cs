"use client";

import { createContext, useCallback, useContext, useEffect, useId, useState } from "react";
import { motion, type HTMLMotionProps } from "motion/react";
import { safeUrl, type GameMap, type Player, type Tournament } from "@/lib/tft";
import type { Side } from "@/lib/tactics";
import { cx } from "@/components/ui";

/* ---------- Tipos e estado comum ---------- */
export type Fb = typeof import("@/lib/firebase");
export type Tab = "campeonatos" | "jogos" | "elenco" | "posicionamento";
export const TABS: Tab[] = ["campeonatos", "jogos", "elenco", "posicionamento"];

export type VetoStep = { map: string; mode: "ban" | "try" };
export type Veto = { banOrder: VetoStep[]; keep: string[] };
export type VetoNotes = { pick: string; open: string; ban: string };

export type Data = {
  tours: Tournament[];
  players: Player[];
  maps: GameMap[];
  mapsInDb: boolean;
  vetoNotes: VetoNotes;
  missingMaps: GameMap[];
  vetoPlan: Veto;
};

type Set<T> = React.Dispatch<React.SetStateAction<T>>;

export type Admin = {
  fb: Fb;
  data: Data;
  version: number; // muda a cada leitura do banco: os formulários voltam ao que está salvo
  say: (text: string, isErr?: boolean) => void;
  oops: (err: unknown) => void;
  reload: () => Promise<void>;
  goTab: (t: Tab, focus?: boolean) => void;
  curTour: string;
  setCurTour: Set<string>;
  tourNew: boolean;
  setTourNew: Set<boolean>;
  matchMode: string | null; // null | "new" | id do jogo
  setMatchMode: Set<string | null>;
  playerMode: string | null; // null | "new" | id do player
  setPlayerMode: Set<string | null>;
  posMap: string; // id do mapa ou "__veto"
  setPosMap: Set<string>;
  posSide: Side;
  setPosSide: Set<Side>;
  drafts: Record<string, GameMap>; // rascunho por mapa, enquanto não salva
  setDrafts: Set<Record<string, GameMap>>;
  vetoDraft: Veto | null;
  setVetoDraft: Set<Veto | null>;
};

export const AdminCtx = createContext<Admin | null>(null);
export const useAdmin = () => useContext(AdminCtx)!;

// Estratégia padrão do capitão: tirar Mirage, Nuke e Ancient; depois tentar Dust2 e Inferno; sobrar Anubis e Cache.
export const DEFAULT_VETO: Veto = {
  banOrder: [
    { map: "mirage", mode: "ban" },
    { map: "nuke", mode: "ban" },
    { map: "ancient", mode: "ban" },
    { map: "dust2", mode: "try" },
    { map: "inferno", mode: "try" },
  ],
  keep: ["anubis", "cache"],
};

/* ---------- Ajudantes ---------- */
export const newId = () => Math.random().toString(36).slice(2, 10);
export const slug = (s: string) =>
  String(s)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
export const val = (f: HTMLFormElement, name: string) =>
  String((f.elements.namedItem(name) as HTMLInputElement | RadioNodeList | null)?.value ?? "").trim();
export const num = (v?: string | null) => (v === "" || v == null ? null : Number.isFinite(+v) ? +v : null);
export const httpsOrEmpty = (v: string) => (v && !safeUrl(v) ? null : v);
export const isAvatar = (v: string) =>
  !v || !!safeUrl(v) || /^assets\/avatars\/[\w-]+\.(jpg|png|webp)$/.test(v) || /^data:image\/(webp|jpeg|png);base64,/.test(v);
export const clone = <T,>(o: T): T => JSON.parse(JSON.stringify(o)) as T;

// Corta a imagem em quadrado (centro) e reduz para size px, em WebP.
export const shrink = (file: File, size: number) =>
  new Promise<string>((ok, no) => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = size;
      const s = Math.min(im.naturalWidth, im.naturalHeight);
      c.getContext("2d")!.drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, size, size);
      URL.revokeObjectURL(url);
      ok(c.toDataURL("image/webp", 0.85));
    };
    im.onerror = () => {
      URL.revokeObjectURL(url);
      no(new Error("imagem inválida"));
    };
    im.src = url;
  });

// Botão ocupado enquanto grava; erro vira mensagem.
export function useBusy() {
  const { oops } = useAdmin();
  const [busy, setBusy] = useState<string | null>(null);
  const run = useCallback(
    async (key: string, fn: () => Promise<void>) => {
      setBusy(key);
      try {
        await fn();
      } catch (err) {
        oops(err);
      } finally {
        setBusy(null);
      }
    },
    [oops],
  );
  return [busy, run] as const;
}

/* ---------- Peças de tela ---------- */
export const FIELD = "flex flex-col gap-[5px] text-sm font-semibold text-mute";
export const INPUT =
  "min-h-11 w-full rounded-lg border border-line bg-bg px-3 py-2 text-base font-normal text-ink outline-none transition-colors focus:border-brand";
export const NUMBER =
  "text-center text-lg font-bold [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none";
export const COL = { 2: "sm:col-span-2", 3: "sm:col-span-3", 4: "sm:col-span-4", 6: "col-span-full" } as const;
export const M2 = "max-sm:col-span-full";
export const SPLIT = "grid items-start gap-[18px] min-[861px]:grid-cols-[minmax(240px,320px)_minmax(0,1fr)]";
export const SPLIT_WIDE = "grid items-start gap-[18px] min-[861px]:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]";
export const EDITOR = "rounded-xl border border-line bg-card p-[18px]";
export const EMPTY = "rounded-[10px] border border-dashed border-line p-[22px] text-center text-mute";

type BtnProps = HTMLMotionProps<"button"> & { variant?: "main" | "plain"; small?: boolean; block?: boolean };
export function Btn({ variant = "plain", small, block, className, type = "button", disabled, ...rest }: BtnProps) {
  return (
    <motion.button
      type={type}
      disabled={disabled}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      className={cx(
        "inline-flex items-center justify-center rounded-lg border font-semibold transition-colors disabled:cursor-default disabled:opacity-50",
        small ? "min-h-[38px] px-3 text-[15px]" : "min-h-11 px-[18px]",
        variant === "main" ? "border-brand bg-brand text-[#111] enabled:hover:bg-brand-hi" : "border-line bg-bg text-ink enabled:hover:border-brand",
        block && "w-full",
        className,
      )}
      {...rest}
    />
  );
}

// Excluir em dois toques, sem janela de confirmação: o primeiro arma (4 s), o segundo apaga.
export function DangerBtn({
  children,
  onConfirm,
  disabled,
  small,
  className,
}: {
  children: React.ReactNode;
  onConfirm: () => void;
  disabled?: boolean;
  small?: boolean;
  className?: string;
}) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <motion.button
      type="button"
      disabled={disabled}
      onClick={() => (armed ? onConfirm() : setArmed(true))}
      animate={armed ? { x: [0, -4, 4, -3, 3, 0] } : { x: 0 }}
      transition={{ duration: 0.35 }}
      className={cx(
        "inline-flex items-center justify-center rounded-lg border border-loss font-semibold transition-colors disabled:cursor-default disabled:opacity-50",
        small ? "min-h-[38px] px-3 text-[15px]" : "min-h-11 px-[18px]",
        armed ? "bg-loss text-white" : "bg-bg text-loss",
        className,
      )}
    >
      {armed ? "Confirmar exclusão" : children}
    </motion.button>
  );
}

// Grupo de campos com título; dentro, grade de 6 colunas (2 no celular).
export function Group({ legend, children }: { legend: string; children: React.ReactNode }) {
  return (
    <fieldset className="m-0 mt-4 min-w-0 border-0 border-t border-line p-0 pt-3.5">
      <legend className="float-left mb-3 w-full p-0 font-display text-lg font-bold text-ink">{legend}</legend>
      <div className="clear-both grid grid-cols-2 gap-3 sm:grid-cols-6">{children}</div>
    </fieldset>
  );
}

// Escolha curta em botões lado a lado (rádio por baixo); o fundo laranja desliza até a escolha.
export function Seg({
  name,
  options,
  value,
  defaultValue,
  onChange,
  small,
  label,
}: {
  name: string;
  options: readonly (readonly [string, string])[];
  value?: string;
  defaultValue?: string;
  onChange?: (v: string) => void;
  small?: boolean;
  label?: string;
}) {
  const uid = useId();
  const [own, setOwn] = useState(defaultValue ?? "");
  const cur = value ?? own;
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={label}>
      {options.map(([v, l]) => (
        <motion.label key={v} className="relative" whileTap={{ scale: 0.96 }}>
          <input
            type="radio"
            name={name}
            value={v}
            checked={cur === v}
            onChange={() => {
              setOwn(v);
              onChange?.(v);
            }}
            className="peer absolute inset-0 z-10 m-0 cursor-pointer opacity-0"
          />
          <span
            className={cx(
              "relative inline-flex items-center justify-center rounded-lg border font-semibold transition-colors peer-hover:border-brand peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus",
              small ? "min-h-[38px] px-3 text-sm" : "min-h-11 min-w-16 px-4 text-[15px]",
              cur === v ? "border-brand text-[#111]" : "border-line bg-bg text-ink",
            )}
          >
            {cur === v && (
              <motion.span
                layoutId={`${uid}-pill`}
                aria-hidden
                className="absolute -inset-px rounded-lg bg-brand"
                transition={{ type: "spring", stiffness: 500, damping: 38 }}
              />
            )}
            <span className="relative">{l}</span>
          </span>
        </motion.label>
      ))}
    </div>
  );
}

// Botão da lista à esquerda; a marca laranja da escolha desliza entre os itens.
export function Item({
  current,
  group,
  onClick,
  children,
}: {
  current: boolean;
  group: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <motion.button
      type="button"
      aria-current={current}
      onClick={onClick}
      whileHover={{ x: 2 }}
      whileTap={{ scale: 0.98 }}
      className={cx(
        "relative flex min-h-14 w-full items-center gap-3 overflow-hidden rounded-[10px] border bg-card px-3.5 py-3 text-left text-ink transition-colors",
        current ? "border-brand" : "border-line hover:border-brand",
      )}
    >
      {current && <motion.span layoutId={`${group}-cur`} aria-hidden className="absolute inset-y-0 left-0 w-1 bg-brand" />}
      {children}
    </motion.button>
  );
}

// Formulário que entra e sai com animação.
export const formMotion = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 8, transition: { duration: 0.12 } },
} as const;
