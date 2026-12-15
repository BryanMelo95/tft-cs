"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useData } from "@/lib/use-data";
import { FORMAT_LABEL, TOURNAMENT_STATUS, fmtDate, nextMatch, period, safeUrl, series, today } from "@/lib/tft";
import { Avatar, ButtonLink, Card, Chip, ErrorBox, Skeleton, Tag, rise, stagger } from "@/components/ui";

export function Hero() {
  return (
    <div className="relative overflow-hidden bg-band pt-7 pb-6.5 text-[#f4f7fb]">
      {/* brilho laranja atrás do escudo */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -top-24 left-[max(0px,calc(4vw-60px))] size-[340px] rounded-full bg-brand/25 blur-[90px]"
        animate={{ opacity: [0.55, 0.9, 0.55], scale: [1, 1.08, 1] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
      />
      <div className="wrap relative flex items-center gap-[clamp(14px,3vw,28px)]">
        <motion.img
          src="/assets/tft.webp"
          alt="Escudo do time TFT"
          width={150}
          height={150}
          className="h-auto w-[clamp(88px,14vw,150px)] flex-none drop-shadow-[0_8px_24px_rgba(252,96,0,.35)]"
          initial={{ scale: 0.6, rotate: -12, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 16 }}
          whileHover={{ rotate: [0, -6, 6, 0], transition: { duration: 0.5 } }}
        />
        <motion.div initial="hidden" animate="show" variants={stagger}>
          <motion.h1 variants={rise}>TFT</motion.h1>
          <motion.p variants={rise} className="mt-1.5 font-display text-[clamp(18px,2.4vw,24px)] font-bold text-brand">
            Tá Faltando Treino
          </motion.p>
        </motion.div>
      </div>
    </div>
  );
}

// "Hoje", "Amanhã" ou nada, para o próximo jogo.
const when = (iso?: string) => {
  if (!iso) return "";
  if (iso === today()) return "Hoje";
  const t = new Date();
  t.setDate(t.getDate() + 1);
  return iso === t.toLocaleDateString("sv") ? "Amanhã" : "";
};

export function HomeNow() {
  const s = useData("tournaments");
  if (s.status === "loading") return <Skeleton className="h-44" />;
  if (s.status === "error") return <ErrorBox error={s.error} />;

  const t = s.data.tournaments
    .filter((x) => x.status !== "encerrado")
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))[0];
  if (!t) return <Card lift={false}>Nenhum campeonato em andamento ou agendado.</Card>;

  const hub = safeUrl(t.hub);
  const next = nextMatch(t);
  const st = t.status ? TOURNAMENT_STATUS[t.status] : null;
  const tag = when(next?.date);

  return (
    <Card initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="relative overflow-hidden">
      <h3 className="flex flex-wrap items-center gap-2.5 text-[30px]">
        {t.name} {st && <Tag color={st.k}>{st.label}</Tag>}
      </h3>
      <div className="mt-1 mb-3 text-mute">
        {period(t)}
        {t.organizer ? ` · ${t.organizer}` : ""}
      </div>
      {next && (
        <motion.p
          className="mb-3.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-lg"
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0, transition: { delay: 0.15 } }}
        >
          Próximo jogo:
          <b className="text-brand">TFT × {next.opponent}</b>· {FORMAT_LABEL[series(next).fmt]} · {fmtDate(next.date)}
          {next.time ? ` às ${next.time}` : ""}
          {tag && (
            <motion.span
              className="rounded-full bg-brand px-2.5 py-px text-sm font-bold text-[#111]"
              animate={{ scale: [1, 1.08, 1] }}
              transition={{ duration: 1.6, repeat: Infinity }}
            >
              {tag}
            </motion.span>
          )}
        </motion.p>
      )}
      {hub ? (
        <ButtonLink href={hub} external>
          Abrir hub do campeonato
        </ButtonLink>
      ) : (
        <Chip>Link do hub a preencher</Chip>
      )}
    </Card>
  );
}

const MotionLink = motion.create(Link);

export function HomeRoster() {
  const s = useData("team");
  if (s.status === "loading")
    return (
      <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-2">
        {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-16" />)}
      </div>
    );
  if (s.status === "error") return <ErrorBox error={s.error} />;
  return (
    <motion.div initial="hidden" animate="show" variants={stagger} className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-2">
      {s.data.team.players
        .filter((p) => p.status === "titular")
        .map((p) => (
          <MotionLink
            key={p.id}
            href={`/elenco#${p.id}`}
            variants={rise}
            whileHover={{ x: 4 }}
            style={{ "--c": p.color } as React.CSSProperties}
            className="group flex items-center gap-3 rounded-[10px] border-s-[5px] border-(--c) bg-card px-3.5 py-2.5 transition-[border-width,background-color] hover:border-s-8 hover:bg-card-hi"
          >
            <motion.span className="block" whileHover={{ scale: 1.12, rotate: -4 }}>
              <Avatar p={p} size={40} />
            </motion.span>
            <div>
              <b className="block text-[17px] leading-tight">{p.name}</b>
              <span className="block text-[15px] text-mute">{p.role}</span>
            </div>
          </MotionLink>
        ))}
    </motion.div>
  );
}
