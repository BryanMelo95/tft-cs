"use client";

import { motion } from "motion/react";
import { useData } from "@/lib/use-data";
import { PLAYER_STATUS, safeUrl, type Player } from "@/lib/tft";
import { Avatar, Card, Chip, ErrorBox, Skeleton, rise, stagger } from "@/components/ui";

const PLATFORMS = [
  ["faceit", "FACEIT"],
  ["steam", "Steam"],
] as const;

const GRID = "grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] auto-rows-fr gap-3";

function PlayerCard({ p }: { p: Player }) {
  const facts = [p.role, p.status ? PLAYER_STATUS[p.status] || p.status : ""].filter((v, i, a) => v && a.indexOf(v) === i);
  return (
    <motion.div variants={rise} className="h-full" id={p.id}>
      <Card
        style={{ "--c": p.color } as React.CSSProperties}
        className="group relative flex h-full items-start gap-3.5 overflow-hidden border-t-[5px] border-t-(--c)"
      >
        {/* faixa da cor do player que cresce no hover */}
        <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-0 bg-(--c)/12 transition-[height] duration-300 group-hover:h-full" />
        <motion.span className="relative block" whileHover={{ scale: 1.08, rotate: -5 }}>
          <Avatar p={p} size={64} />
        </motion.span>
        <div className="relative flex flex-1 flex-col self-stretch">
          <h3>{p.name}</h3>
          <p className="mt-0.5 text-mute">
            {facts.join(" · ")}
            {p.aka ? ` · FACEIT: ${p.aka}` : ""}
          </p>
          <div className="mt-auto flex flex-wrap gap-1.5 pt-2.5">
            {PLATFORMS.map(([key, label]) => {
              const url = safeUrl(p.links?.[key]);
              return <Chip key={key} href={url || undefined}>{url ? label : `${label} a preencher`}</Chip>;
            })}
          </div>
        </div>
      </Card>
    </motion.div>
  );
}

export function Roster() {
  const s = useData("team");
  if (s.status === "loading")
    return <div className={GRID}>{Array.from({ length: 7 }, (_, i) => <Skeleton key={i} className="h-36" />)}</div>;
  if (s.status === "error") return <ErrorBox error={s.error} />;
  return (
    <motion.div initial="hidden" animate="show" variants={stagger} className={GRID}>
      {s.data.team.players.map((p) => <PlayerCard key={p.id} p={p} />)}
    </motion.div>
  );
}
