"use client";

import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useData } from "@/lib/use-data";
import {
  FORMAT_LABEL,
  TOURNAMENT_STATUS,
  byMatchDate,
  fmtDate,
  norm,
  period,
  safeUrl,
  series,
  type Match,
  type Player,
  type Series,
  type Tournament,
} from "@/lib/tft";
import { Avatar, ButtonLink, Card, Chip, ErrorBox, Skeleton, Tag, cx, rise, stagger } from "@/components/ui";
import { Select } from "@/components/select";

const PER_PAGE = 5;
const RESULT_LABEL = { v: "V", d: "D", e: "E" } as const;
const RESULT_BG = { v: "bg-win", d: "bg-loss", e: "bg-mute" } as const;
const RESULT_FG = { v: "text-win", d: "text-loss", e: "text-mute" } as const;

const record = (matches: Match[]) => {
  const rs = matches.map((x) => series(x).r).filter(Boolean);
  const n = (k: string) => rs.filter((r) => r === k).length;
  return rs.length ? `${n("v")}V · ${n("d")}D${n("e") ? ` · ${n("e")}E` : ""}` : "";
};

// Mapas do jogo: em MD1 só o nome; em MD3/MD5 cada mapa com o placar de rounds.
function MapsCell({ s, mapName }: { s: Series; mapName: (id?: string) => string }) {
  if (!s.maps.length || s.maps.every((m) => !m.map)) return <span className="text-sm text-mute">a definir</span>;
  return (
    <>
      {s.maps.map((m, i) => (
        <span key={i} className="block whitespace-nowrap">
          {m.map ? mapName(m.map) : "a definir"}
          {s.fmt !== "md1" && m.r && (
            <b className={cx("ms-1", RESULT_FG[m.r])}>
              {m.us}–{m.them}
            </b>
          )}
        </span>
      ))}
    </>
  );
}

function MatchRows({ x, mapName }: { x: Match; mapName: (id?: string) => string }) {
  const s = series(x);
  const link = safeUrl(x.link);
  const extra = x.notes || x.good || x.bad;
  const td = cx("border-b border-line px-2.5 py-2.5 align-top", extra && "border-b-0");
  return (
    <>
      <motion.tr variants={rise} className="transition-colors hover:bg-card-hi">
        <td className={td}>
          {x.date ? fmtDate(x.date) : ""}
          {x.time && <small className="block text-sm text-mute">{x.time}</small>}
        </td>
        <td className={cx(td, "font-semibold")}>{x.opponent}</td>
        <td className={td}>
          <span className="rounded-[5px] border border-line px-[7px] py-px text-[13px] font-bold whitespace-nowrap">{FORMAT_LABEL[s.fmt]}</span>
        </td>
        <td className={td}>
          <MapsCell s={s} mapName={mapName} />
        </td>
        <td className={cx(td, "font-bold whitespace-nowrap")}>
          {s.us !== null ? (
            <>
              {s.us} × {s.them}
              {!s.r && <small className="block text-sm font-normal text-mute">em andamento</small>}
            </>
          ) : (
            <span className="text-sm font-normal text-mute">a jogar</span>
          )}
        </td>
        <td className={td}>
          {s.r && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className={cx("inline-block rounded-[5px] px-2 py-px font-bold text-white", RESULT_BG[s.r])}
            >
              {RESULT_LABEL[s.r]}
            </motion.span>
          )}
        </td>
        <td className={td}>
          {link && (
            <a href={link} target="_blank" rel="noopener" className="font-semibold underline-offset-4 hover:text-brand hover:underline">
              Ver partida
            </a>
          )}
        </td>
      </motion.tr>
      {extra && (
        <tr>
          <td colSpan={7} className="border-b border-line px-2.5 pb-2.5 text-sm whitespace-pre-line text-mute">
            {x.notes && <p className="mb-1">{x.notes}</p>}
            {x.good && (
              <p className="mb-1">
                <b className="text-win">Pontos positivos:</b> {x.good}
              </p>
            )}
            {x.bad && (
              <p className="mb-1">
                <b className="text-loss">A melhorar:</b> {x.bad}
              </p>
            )}
          </td>
        </tr>
      )}
    </>
  );
}

function TournamentCard({ t, P, mapName }: { t: Tournament; P: Record<string, Player>; mapName: (id?: string) => string }) {
  const hub = safeUrl(t.hub);
  const matches = t.matches || [];
  const rec = record(matches);
  const st = t.status ? TOURNAMENT_STATUS[t.status] : null;
  return (
    <Card lift={false} id={t.id} className="mt-4.5 hover:border-brand/40">
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
        <h2 className="me-auto">{t.name}</h2>
        {st && <Tag color={st.k}>{st.label}</Tag>}
      </div>
      <div className="mt-2 mb-3 flex flex-wrap gap-x-4.5 gap-y-1.5 text-mute">
        <span>
          Data: <b className="text-ink">{period(t)}</b>
        </span>
        {t.organizer && (
          <span>
            Organização: <b className="text-ink">{t.organizer}</b>
          </span>
        )}
        {rec && (
          <span>
            Campanha: <b className="font-display text-[28px] text-ink">{rec}</b>
          </span>
        )}
      </div>
      {hub ? <ButtonLink href={hub} external>Abrir hub do campeonato</ButtonLink> : <Chip>Link do hub a preencher</Chip>}
      {!!t.lineup?.length && (
        <div className="my-2.5 flex flex-wrap gap-1.5">
          {t.lineup
            .filter((id) => P[id])
            .map((id) => (
              <motion.span
                key={id}
                whileHover={{ y: -2 }}
                style={{ "--c": P[id].color } as React.CSSProperties}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-bg py-[3px] ps-1 pe-2.5 text-sm font-semibold hover:border-(--c)"
              >
                <Avatar p={P[id]} size={26} className="border-2" />
                {P[id].name}
              </motion.span>
            ))}
        </div>
      )}
      {t.notes && <p className="my-2">{t.notes}</p>}
      {matches.length ? (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-[15px]">
            <thead>
              <tr className="font-display text-[17px]">
                {["Data", "Adversário", "Formato", "Mapa", "TFT × Adv.", "Resultado", "Link"].map((h) => (
                  <th key={h} className="border-b border-line px-2.5 py-2 text-left">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <motion.tbody initial="hidden" animate="show" variants={stagger}>
              {[...matches].sort(byMatchDate).map((x, i) => (
                <MatchRows key={x.id || i} x={x} mapName={mapName} />
              ))}
            </motion.tbody>
          </table>
        </div>
      ) : (
        <p className="mt-2 text-[15px] text-mute">Nenhuma partida registrada ainda.</p>
      )}
    </Card>
  );
}

export function Tournaments() {
  const s = useData("tournaments", "team", "maps");
  const [q, setQ] = useState("");
  const [st, setSt] = useState("");
  const [page, setPage] = useState(1);
  const listRef = useRef<HTMLDivElement>(null);

  const sorted = useMemo(
    () => (s.status === "ready" ? [...s.data.tournaments].sort((a, b) => String(b.date).localeCompare(String(a.date))) : []),
    [s],
  );
  const found = useMemo(() => {
    const nq = norm(q.trim());
    return sorted.filter(
      (t) =>
        (!st || t.status === st) &&
        (!nq || norm([t.name, t.organizer, ...(t.matches || []).map((x) => x.opponent)].join(" ")).includes(nq)),
    );
  }, [sorted, q, st]);

  const pages = Math.max(1, Math.ceil(found.length / PER_PAGE));
  const cur = Math.min(page, pages);
  const slice = found.slice((cur - 1) * PER_PAGE, cur * PER_PAGE);

  const go = (n: number) => {
    setPage(n);
    listRef.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  };

  const tools = (
    <div className="mt-4.5 mb-1 flex flex-wrap gap-2.5" role="search">
      <label className="flex flex-[1_1_260px] flex-col gap-1 text-sm font-semibold text-mute">
        Buscar
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder="Nome do campeonato ou adversário"
          autoComplete="off"
          className="min-h-11 rounded-lg border border-line bg-bg px-3 text-base font-normal text-ink transition-colors outline-none hover:border-brand/60 focus:border-brand"
        />
      </label>
      <div className="flex min-w-48 flex-col gap-1 text-sm font-semibold text-mute">
        <span aria-hidden>Situação</span>
        <Select
          label="Situação"
          value={st}
          onChange={(v) => {
            setSt(v);
            setPage(1);
          }}
          options={[{ value: "", label: "Todas" }, ...Object.entries(TOURNAMENT_STATUS).map(([k, x]) => ({ value: k, label: x.label }))]}
          className="text-base font-normal text-ink"
        />
      </div>
    </div>
  );

  if (s.status === "loading")
    return (
      <>
        {tools}
        <Skeleton className="mt-4.5 h-80" />
      </>
    );
  if (s.status === "error")
    return (
      <>
        {tools}
        <ErrorBox error={s.error} />
      </>
    );

  const P = Object.fromEntries(s.data.team.players.map((p) => [p.id, p]));
  const mapName = (id?: string) => s.data.maps.maps.find((m) => m.id === id)?.name || id || "";

  return (
    <>
      {tools}
      <p className="mt-2.5 text-[15px] text-mute" aria-live="polite">
        {sorted.length ? `${found.length} de ${sorted.length} campeonato${sorted.length === 1 ? "" : "s"}` : ""}
      </p>
      <div ref={listRef} className="scroll-mt-[calc(var(--head)+12px)]">
        <AnimatePresence mode="popLayout" initial={false}>
          {!sorted.length ? (
            <Card key="empty" lift={false} className="mt-4.5">Nenhum campeonato cadastrado ainda.</Card>
          ) : !found.length ? (
            <Card key="none" lift={false} className="mt-4.5">Nenhum campeonato encontrado com esse filtro.</Card>
          ) : (
            slice.map((t) => (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.15 } }}
              >
                <TournamentCard t={t} P={P} mapName={mapName} />
              </motion.div>
            ))
          )}
        </AnimatePresence>
      </div>
      {pages > 1 && (
        <nav className="mt-5.5 flex flex-wrap items-center justify-center gap-1.5" aria-label="Páginas">
          <PagerButton disabled={cur === 1} onClick={() => go(cur - 1)}>
            Anterior
          </PagerButton>
          {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
            <PagerButton key={n} current={n === cur} onClick={() => go(n)} aria-label={`Página ${n}`}>
              {n}
            </PagerButton>
          ))}
          <PagerButton disabled={cur === pages} onClick={() => go(cur + 1)}>
            Próxima
          </PagerButton>
        </nav>
      )}
    </>
  );
}

function PagerButton({ current, children, ...rest }: { current?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-current={current ? "page" : undefined}
      {...rest}
      className={cx(
        "relative min-h-11 min-w-11 rounded-lg border px-3 font-semibold transition-colors disabled:cursor-default disabled:opacity-45",
        current ? "border-brand text-[#111]" : "border-line bg-bg hover:border-brand",
      )}
    >
      {current && <motion.span layoutId="pager-dot" className="absolute inset-0 rounded-[7px] bg-brand" />}
      <span className="relative">{children}</span>
    </button>
  );
}
