"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useData } from "@/lib/use-data";
import { setHash, useHash } from "@/lib/use-hash";
import { WEAPON_LABEL, poolFirst, spotWeapon, type GameMap, type Player, type Spot } from "@/lib/tft";
import { WeaponIcon } from "@/components/weapon";
import type { Side } from "@/lib/tactics";
import { Avatar, ErrorBox, Skeleton, cx } from "@/components/ui";
import { MapCard, MapNav, MapTag, SideToggle } from "@/components/maps";

type SpawnTag = { side: string; x: number; y: number };

const GRID = "grid items-start gap-5 md:grid-cols-[230px_minmax(0,1fr)]";

export function Positions() {
  const s = useData("team", "maps");
  const hash = useHash();
  const [hover, setHover] = useState<string | null>(null);

  const ready = s.status === "ready";
  const MAPS = ready ? poolFirst(s.data.maps.maps) : [];
  const [hid, hs] = hash.split("-");
  const side: Side = hs === "tr" ? "tr" : "ct";
  const picked = MAPS.find((m) => m.id === hid);
  const m = picked || MAPS[0];

  // Mapa escolhido aqui: a Mesa tática abre nele (só nesta aba do navegador).
  useEffect(() => {
    if (picked)
      try {
        sessionStorage.setItem("tft-pos", `${picked.id}-${side}`);
      } catch {}
  }, [picked, side]);

  if (s.status === "loading")
    return (
      <div className={GRID}>
        <div className="grid gap-1.5">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-[66px]" />)}</div>
        <Skeleton className="aspect-square max-h-[calc(100dvh-var(--head)-110px)]" />
      </div>
    );
  if (s.status === "error") return <ErrorBox error={s.error} />;
  if (!m) return <p className="text-mute">Nenhum mapa cadastrado.</p>;

  const P = Object.fromEntries(s.data.team.players.map((p) => [p.id, p]));
  const notes = s.data.maps.veto_notes;
  const vetoNote = notes?.[(m.status === "insta" ? "ban" : m.status) as keyof typeof notes] || "";

  return (
    <div className={GRID}>
      <MapNav label="Mapas">
        {MAPS.map((x) => (
          <MapCard key={x.id} m={x} group="pos" selected={x.id === m.id} onSelect={() => setHash(`${x.id}-${side}`)} />
        ))}
      </MapNav>
      <section aria-live="polite">
        <div className="mb-3.5 flex flex-wrap items-center gap-x-3.5 gap-y-2.5">
          <AnimatePresence mode="wait" initial={false}>
            <motion.h2
              key={m.id}
              className="text-[clamp(30px,3vw,40px)]"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8, transition: { duration: 0.12 } }}
            >
              {m.name}
            </motion.h2>
          </AnimatePresence>
          <MapTag m={m} full className="px-2.5 py-[3px] text-[15px]" />
          <SideToggle side={side} onChange={(sd) => setHash(`${m.id}-${sd}`)} className="ms-auto" />
          <motion.a
            href={`/mesa#${m.id}-${side}`}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            className="inline-flex min-h-11 items-center rounded-lg border border-brand px-3.5 font-semibold whitespace-nowrap transition-colors hover:bg-brand hover:text-[#111]"
          >
            Abrir na mesa tática
          </motion.a>
          <motion.a
            href={`/admin#posicionamento-${m.id}-${side}`}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            className="inline-flex min-h-11 items-center rounded-lg border border-line px-3.5 font-semibold whitespace-nowrap transition-colors hover:border-brand hover:text-brand"
          >
            Editar no admin
          </motion.a>
        </div>
        <View m={m} side={side} P={P} hover={hover} setHover={setHover} vetoNote={vetoNote} />
      </section>
    </div>
  );
}

function View({
  m,
  side,
  P,
  hover,
  setHover,
  vetoNote,
}: {
  m: GameMap;
  side: Side;
  P: Record<string, Player>;
  hover: string | null;
  setHover: (p: string | null) => void;
  vetoNote: string;
}) {
  const spots = ((m[side] || []) as Spot[]).filter((x) => P[x.p]);
  const tags = (m.tags || []) as SpawnTag[];
  const note = m[`note_${side}`] as string | undefined;

  return (
    <div className="grid items-start gap-4.5 min-[1100px]:grid-cols-[minmax(0,1fr)_minmax(260px,340px)]">
      <div className="relative aspect-square max-h-[calc(100dvh-var(--head)-110px)] overflow-hidden rounded-[14px] bg-radar">
        <AnimatePresence initial={false}>
          { }
          <motion.img
            key={m.id}
            src={`/assets/radars/${m.id}.webp`}
            alt={`Radar da ${m.name} com as posições de ${side.toUpperCase()}`}
            className="absolute inset-0 size-full"
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
          />
        </AnimatePresence>
        <AnimatePresence>
          {tags.map((t, i) => (
            <motion.b
              key={`${m.id}-${i}`}
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className={cx("absolute -translate-1/2 rounded-[5px] px-[7px] py-px text-[13px] font-bold text-white", t.side === "tr" ? "bg-tr" : "bg-ct")}
              style={{ left: `${+t.x}%`, top: `${+t.y}%` }}
            >
              {String(t.side).toUpperCase()}
            </motion.b>
          ))}
        </AnimatePresence>
        {/* Cada player é a mesma peça em todos os mapas e lados: troca e ela desliza até a nova posição. */}
        <AnimatePresence>
          {spots.map((x) => (
            <motion.div
              key={x.p}
              className="absolute z-10 flex -translate-1/2 flex-col items-center gap-0.5"
              initial={{ opacity: 0, scale: 0.4, left: `${+x.x}%`, top: `${+x.y}%` }}
              animate={{ opacity: 1, scale: hover === x.p ? 1.25 : 1, left: `${+x.x}%`, top: `${+x.y}%` }}
              exit={{ opacity: 0, scale: 0.4 }}
              transition={{ type: "spring", stiffness: 170, damping: 22 }}
              onPointerEnter={() => setHover(x.p)}
              onPointerLeave={() => setHover(null)}
            >
              <span className={cx("rounded-full shadow-[0_2px_6px_rgba(0,0,0,.6)]", x.rotacao && "outline-2 outline-offset-4 outline-[#f2c623] outline-dashed")}>
                <Avatar p={P[x.p]} size={34} />
              </span>
              <span className="rounded-[5px] bg-[rgba(10,12,15,.85)] px-1.5 text-[13px] font-semibold whitespace-nowrap text-white">{P[x.p].name}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <motion.div key={`${m.id}-${side}`} className="grid content-start gap-2" initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.04 } } }}>
        {spots.length ? (
          spots.map((x) => (
            <motion.div
              key={x.p}
              variants={{ hidden: { opacity: 0, x: 14 }, show: { opacity: 1, x: 0 } }}
              onPointerEnter={() => setHover(x.p)}
              onPointerLeave={() => setHover(null)}
              style={{ "--c": P[x.p].color } as React.CSSProperties}
              className={cx(
                "flex items-center gap-3 rounded-[10px] border-s-[5px] border-(--c) px-3.5 py-2.5 transition-[background-color,border-width]",
                hover === x.p ? "border-s-8 bg-card-hi" : "bg-card",
              )}
            >
              <Avatar p={P[x.p]} size={34} />
              <div>
                <b className="block text-[17px] leading-tight">{P[x.p].name}</b>
                <span className="flex items-center gap-1.5 text-[15px] text-mute">
                  {/* Só a AWP leva o símbolo; rifle fica só no texto (pedido do capitão). */}
                  {spotWeapon(x, P[x.p]) === "awp" && <WeaponIcon kind="awp" />}
                  {WEAPON_LABEL[spotWeapon(x, P[x.p])] || ""}
                </span>
              </div>
            </motion.div>
          ))
        ) : (
          <p className="text-mute">Nenhuma posição cadastrada neste lado.</p>
        )}
        {note && <p className="mt-1 text-[15px] text-mute">{note}</p>}
        {vetoNote && <p className="mt-1 text-[15px] text-mute">{vetoNote}</p>}
      </motion.div>
    </div>
  );
}
