"use client";

import { motion, type HTMLMotionProps } from "motion/react";
import { asset, type Player } from "@/lib/tft";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
export { cx };

// Foto do player com a borda na cor dele; sem foto, a inicial no círculo colorido.
export function Avatar({ p, size = 34, photo = true, className }: { p: Player; size?: number; photo?: boolean; className?: string }) {
  const style = { width: size, height: size, "--c": p.color } as React.CSSProperties;
  if (photo && p.avatar)
    return (
      <span aria-hidden style={style} className={cx("block flex-none overflow-hidden rounded-full border-[3px] border-(--c) bg-card", className)}>
        {/* data URL ou arquivo local: <img> simples, sem o otimizador de imagens */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={asset(p.avatar)} alt="" loading="lazy" className="size-full object-cover" />
      </span>
    );
  return (
    <span
      aria-hidden
      style={{ ...style, fontSize: size * 0.46 }}
      className={cx("grid flex-none place-items-center rounded-full border-2 border-white/85 bg-(--c) font-display font-bold text-[#101215]", className)}
    >
      {p.name[0]?.toUpperCase()}
    </span>
  );
}

// Etiqueta colorida (situação do campeonato, classificação do mapa).
export function Tag({ color, children, className }: { color: string; children: React.ReactNode; className?: string }) {
  return (
    <span style={{ background: color }} className={cx("inline-block rounded-[5px] px-[7px] py-px text-[13px] font-semibold whitespace-nowrap text-white", className)}>
      {children}
    </span>
  );
}

// Cartão que sobe um pouco e acende a borda quando o mouse passa.
export function Card({ className, lift = true, children, ...rest }: HTMLMotionProps<"article"> & { lift?: boolean }) {
  return (
    <motion.article
      whileHover={lift ? { y: -3 } : undefined}
      className={cx("rounded-xl border border-line bg-card p-4 transition-[border-color,box-shadow] duration-200", lift && "hover:border-brand/60 hover:shadow-[0_10px_30px_-12px_rgba(252,96,0,.35)]", className)}
      {...rest}
    >
      {children}
    </motion.article>
  );
}

// Botão ou link laranja.
export function ButtonLink({ href, children, external, className }: { href: string; children: React.ReactNode; external?: boolean; className?: string }) {
  return (
    <motion.a
      href={href}
      {...(external ? { target: "_blank", rel: "noopener" } : {})}
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.97 }}
      className={cx("inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand px-4 font-semibold text-[#111] hover:bg-brand-hi", className)}
    >
      {children}
    </motion.a>
  );
}

// Link pequeno com contorno (FACEIT, Steam). Sem endereço: tracejado, "a preencher".
export function Chip({ href, children }: { href?: string; children: React.ReactNode }) {
  const base = "inline-flex min-h-9 items-center rounded-md border px-2.5 py-1.5 text-sm";
  if (!href) return <span className={cx(base, "border-dashed border-line text-mute")}>{children}</span>;
  return (
    <motion.a
      href={href}
      target="_blank"
      rel="noopener"
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.96 }}
      className={cx(base, "border-line bg-bg font-semibold hover:border-brand hover:text-brand")}
    >
      {children}
    </motion.a>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cx("shimmer rounded-xl", className)} />;
}

export function ErrorBox({ error }: { error: Error }) {
  return <p className="rounded-xl bg-[#fde8e6] px-4 py-3 text-[#7a1610]">{error.message}</p>;
}

// Grupo que faz os filhos entrarem um depois do outro.
export const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05 } },
};
export const rise = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 380, damping: 30 } },
};
