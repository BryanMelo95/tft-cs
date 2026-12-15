"use client";

import { Fragment, useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion, useAnimate } from "motion/react";
import { fmtDate, type Player } from "@/lib/tft";
import { Avatar, Tag, cx, rise, stagger } from "@/components/ui";
import { Replay } from "./replay";
import {
  SPEEDS,
  WEAPON,
  clock,
  deadAt,
  events,
  getRound,
  mapName,
  scoreParts,
  type FeedItem,
  type MatchDoc,
  type PlayerStat,
  type RoundDoc,
  type RoundSummary,
  type Track,
} from "./data";

const BTN =
  "min-h-10 rounded-lg border border-[#2a2f36] bg-[#15181c] px-3.5 text-sm font-semibold text-[#d9dde3] transition-colors hover:border-brand hover:text-white aria-pressed:border-brand aria-pressed:text-white";
const MAIN = "border-brand bg-brand text-[#111] hover:bg-brand-hi hover:text-[#111]";
const PANEL = "min-h-0 overflow-auto rounded-xl border border-[#232830] bg-[#111418] p-3";
const H2 = "mb-2 text-xl";
const US = "text-[#ffb070]";
const THEM = "text-[#ff8a8a]";
const PLAY = "M7 4l13 8-13 8z";
const PAUSE = "M6 4h4v16H6zM14 4h4v16h-4z";

// Lê um pedaço do estado do motor; o componente só redesenha quando esse pedaço muda.
function useReplay<T>(eng: Replay, sel: (e: Replay) => T) {
  return useSyncExternalStore(
    eng.subscribe,
    () => sel(eng),
    () => sel(eng),
  );
}

type Round = { n: number; doc: RoundDoc | null; err: string };
type Stat = Partial<PlayerStat> & Pick<PlayerStat, "name" | "k" | "d" | "a">;

/* ---------- Replay (ocupa o navegador inteiro) ---------- */
export function Viewer({ match, start, P, onClose }: { match: MatchDoc; start: number; P: Record<string, Player>; onClose: () => void }) {
  const [eng] = useState(() => new Replay());
  const root = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const backBtn = useRef<HTMLButtonElement>(null);
  const sbBtn = useRef<HTMLButtonElement>(null);
  const req = useRef(0);
  const [scope, animate] = useAnimate<HTMLDivElement>();

  const [round, setRound] = useState<Round>({ n: start, doc: null, err: "" });
  const [focus, setFocusState] = useState<string | null>(null);
  const [sb, setSb] = useState(false);
  const [full, setFull] = useState(false);
  const [trail, setTrail] = useState(true);
  const [names, setNames] = useState(true);
  const playing = useReplay(eng, (e) => e.playing);
  const speed = useReplay(eng, (e) => e.speed);

  const team = match.team || "TFT";
  const [a, b] = scoreParts(match.score);
  const { doc, n: rn } = round;

  // O motor nasce com o canvas e morre com o replay.
  useEffect(() => eng.attach(canvas.current!, box.current!), [eng]);
  useEffect(() => eng.setPlayers(P), [eng, P]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    backBtn.current?.focus();
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    const onFs = () => {
      setFull(!!document.fullscreenElement);
      requestAnimationFrame(eng.resize);
    };
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, [eng]);

  // Abre um round; o endereço guarda a partida e o round (#<id>-r<n>).
  const show = (n: number, d: RoundDoc, keepPlaying: boolean) => {
    setRound({ n, doc: d, err: "" });
    eng.load(d, keepPlaying);
    history.replaceState(null, "", `#${match.id}-r${n}`);
    if (scope.current) animate(scope.current, { opacity: [0.35, 1], scale: [0.985, 1] }, { duration: 0.35 });
  };
  const fail = (n: number, err: Error) => {
    setRound({ n, doc: null, err: err.message });
    eng.load(null);
  };
  const go = (n: number, keepPlaying = false) => {
    if (!match.rounds.some((x) => x.n === n)) return;
    const id = ++req.current;
    getRound(match.id, n).then(
      (d) => id === req.current && show(n, d, keepPlaying),
      (err: Error) => id === req.current && fail(n, err),
    );
  };
  const onFirst = useEffectEvent((n: number, d: RoundDoc | null, err?: Error) => (d ? show(n, d, false) : fail(n, err!)));
  useEffect(() => {
    if (!match.rounds.some((x) => x.n === start)) return;
    const id = ++req.current;
    getRound(match.id, start).then(
      (d) => id === req.current && onFirst(start, d),
      (err: Error) => id === req.current && onFirst(start, null, err),
    );
  }, [match, start]);

  const setFocus = (name: string | null) => {
    setFocusState(name);
    eng.setFocus(name);
  };
  const seek = (v: number) => eng.seek(v);

  const openSb = () => {
    setSb(true);
    eng.setPlaying(false);
  };
  const closeSb = () => {
    setSb(false);
    sbBtn.current?.focus();
  };
  const toggleFull = () => {
    const p = document.fullscreenElement ? document.exitFullscreen() : root.current?.requestFullscreen?.();
    p?.catch(() => {});
  };
  const close = () => {
    eng.setPlaying(false);
    setSb(false);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    history.replaceState(null, "", location.pathname);
    onClose();
  };

  // Atalhos: espaço toca/pausa, ←/→ 5 s, ↑/↓ round, F tela cheia, Esc fecha o placar.
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (!doc || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Escape" && sb) {
      e.preventDefault();
      closeSb();
      return;
    }
    const el = e.target instanceof Element ? e.target : null;
    if (sb || el?.closest("input:not([type=range]), textarea, select")) return;
    if (e.key === " ") {
      e.preventDefault();
      eng.toggle();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      seek(eng.t + 5);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      seek(eng.t - 5);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      go(Math.min(match.rounds.length, rn + 1), eng.playing);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      go(Math.max(1, rn - 1), eng.playing);
    } else if (e.key.toLowerCase() === "f") {
      e.preventDefault();
      toggleFull();
    }
  });
  useEffect(() => {
    const h = (e: KeyboardEvent) => onKey(e);
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, []);

  const evs = doc ? events(doc) : [];

  return (
    <motion.div
      ref={root}
      role="region"
      aria-label="Replay da partida"
      initial={{ opacity: 0, scale: 0.985 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.985, transition: { duration: 0.15 } }}
      className="fixed inset-0 z-100 grid grid-rows-[auto_auto_minmax(0,1fr)] gap-2 bg-[#0b0d10] px-3 py-2.5 text-[#eceef1] max-[980px]:grid-rows-[auto_auto_auto] max-[980px]:overflow-auto"
    >
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
        <button ref={backBtn} type="button" className={BTN} onClick={close}>
          Voltar às partidas
        </button>
        <div className="me-auto flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <b className="font-display text-[26px] leading-tight font-bold">
            {team} {a} × {b} {match.opponent}
          </b>
          <span className="text-[#9aa4b1]">
            {mapName(match.map)} · {fmtDate(match.date)}
          </span>
        </div>
        <motion.button ref={sbBtn} type="button" whileTap={{ scale: 0.96 }} className={cx(BTN, MAIN)} onClick={openSb}>
          Placar da partida
        </motion.button>
        <button
          type="button"
          aria-pressed={trail}
          className={BTN}
          onClick={() => {
            setTrail(!trail);
            eng.setTrail(!trail);
          }}
        >
          Rastro
        </button>
        <button
          type="button"
          aria-pressed={names}
          className={BTN}
          onClick={() => {
            setNames(!names);
            eng.setNames(!names);
          }}
        >
          Nomes
        </button>
        <button type="button" className={BTN} onClick={toggleFull}>
          {full ? "Sair da tela cheia" : "Tela cheia"}
        </button>
      </div>

      <Rounds rounds={match.rounds} cur={rn} onPick={(n) => go(n)} />

      <div className="grid min-h-0 grid-cols-[300px_minmax(0,1fr)_320px] gap-3 max-[1180px]:grid-cols-[260px_minmax(0,1fr)_280px] max-[980px]:grid-cols-1">
        <aside className={PANEL} aria-label="Resumo do round">
          {round.err ? (
            <p className="rounded-lg bg-[#3a1512] px-3 py-2 text-sm text-[#ffb3ad]">{round.err}</p>
          ) : (
            doc && (
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={rn}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10, transition: { duration: 0.12 } }}
                >
                  <RoundInfo eng={eng} doc={doc} rn={rn} team={team} opponent={match.opponent} />
                  <h2 className={H2}>Eventos</h2>
                  <Feed eng={eng} evs={evs} onSeek={(t) => seek(t - 2)} />
                </motion.div>
              </AnimatePresence>
            )
          )}
        </aside>

        <section className="flex min-h-0 min-w-0 flex-col items-center gap-2 max-[980px]:-order-1">
          <div ref={box} className="flex min-h-0 w-full flex-1 items-center justify-center max-[980px]:flex-none">
            <div ref={scope}>
              <canvas
                ref={canvas}
                role="img"
                aria-label="Replay do round"
                onClick={() => eng.toggle()}
                className="block cursor-pointer rounded-xl bg-radar"
              />
            </div>
          </div>
          <div className="flex w-full max-w-[1100px] flex-wrap items-center gap-x-3 gap-y-2">
            <motion.button
              type="button"
              aria-label={playing ? "Pausar" : "Tocar"}
              onClick={() => eng.toggle()}
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.92 }}
              className="grid size-[46px] flex-none place-items-center rounded-full bg-brand text-[#111]"
            >
              <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
                <path d={playing ? PAUSE : PLAY} fill="currentColor" />
              </svg>
            </motion.button>
            <Clock eng={eng} end={doc?.end || 0} />
            <Timeline eng={eng} end={doc?.end || 0} evs={evs} />
            <div role="group" aria-label="Velocidade" className="flex overflow-hidden rounded-lg border border-[#2a2f36]">
              {SPEEDS.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={s === speed}
                  onClick={() => eng.setSpeed(s)}
                  className={cx("relative min-h-10 min-w-11 bg-[#15181c] text-sm font-bold transition-colors", s === speed ? "text-[#111]" : "text-[#d9dde3] hover:text-white")}
                >
                  {s === speed && <motion.span layoutId="demo-speed" className="absolute inset-0 bg-brand" />}
                  <span className="relative">{String(s).replace(".", ",")}×</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        <aside className={PANEL} aria-label="Jogadores">
          {doc && (
            <AnimatePresence mode="wait" initial={false}>
              {focus ? (
                <motion.div key={`p:${focus}`} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12, transition: { duration: 0.12 } }}>
                  <PlayerCard
                    name={focus}
                    match={match}
                    doc={doc}
                    rn={rn}
                    P={P}
                    team={team}
                    onBack={() => setFocus(null)}
                    onRound={(n) => go(n)}
                  />
                </motion.div>
              ) : (
                <motion.div key="list" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12, transition: { duration: 0.12 } }}>
                  <PlayerList eng={eng} match={match} doc={doc} P={P} team={team} onPick={setFocus} />
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </aside>
      </div>

      <Scoreboard
        open={sb}
        match={match}
        team={team}
        onClose={closeSb}
        onPick={(name) => {
          setFocus(name);
          closeSb();
        }}
      />
    </motion.div>
  );
}

/* ---------- Rounds ---------- */
function Rounds({ rounds, cur, onPick }: { rounds: RoundSummary[]; cur: number; onPick: (n: number) => void }) {
  return (
    <div role="group" aria-label="Rounds" className="flex flex-wrap gap-1">
      {rounds.map((x) => (
        <Fragment key={x.n}>
          {(x.n === 13 || x.n === 25) && <span aria-hidden className="mx-1 w-px bg-[#3a4049]" />}
          <button
            type="button"
            aria-current={x.n === cur}
            aria-label={`Round ${x.n}, ${x.side}, ${x.won ? "vitória" : "derrota"}`}
            onClick={() => onPick(x.n)}
            className={cx(
              "relative min-h-[34px] min-w-[34px] rounded-md border bg-[#15181c] text-[13px] font-bold transition-colors",
              x.won ? "shadow-[inset_0_-3px_0_var(--color-win)]" : "shadow-[inset_0_-3px_0_var(--color-loss)]",
              x.n === cur ? "border-brand text-[#111]" : "border-[#2a2f36] text-[#d9dde3] hover:border-brand",
            )}
          >
            {x.n === cur && <motion.span layoutId="demo-round" className="absolute inset-0 rounded-[5px] bg-brand" />}
            <span className="relative">{x.n}</span>
          </button>
        </Fragment>
      ))}
    </div>
  );
}

/* ---------- Tempo ---------- */
function Clock({ eng, end }: { eng: Replay; end: number }) {
  const s = useReplay(eng, (e) => Math.floor(e.t));
  return (
    <span className="min-w-[92px] font-display text-lg font-bold tabular-nums">
      {clock(s)} / {clock(end)}
    </span>
  );
}

// Linha do tempo: o desenho é nosso; um range invisível por cima cuida do mouse e do teclado.
function Timeline({ eng, end, evs }: { eng: Replay; end: number; evs: FeedItem[] }) {
  const t = useReplay(eng, (e) => e.t);
  const p = end ? (t / end) * 100 : 0;
  return (
    <div className="relative flex h-10 flex-[1_1_240px] items-center rounded-md has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus">
      <div aria-hidden className="pointer-events-none absolute inset-x-[9px] top-1/2 h-1.5 -translate-y-1/2 rounded-md bg-[#2a2f36]">
        <div className="h-full rounded-md bg-brand" style={{ width: `${p}%` }} />
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-x-[9px] top-1 h-2">
        {evs.map((e, i) => (
          <i
            key={i}
            className="absolute top-0 h-2 w-[3px] -translate-x-1/2 rounded-xs"
            style={{ left: `${end ? (e.t / end) * 100 : 0}%`, background: e.plant ? "#ffd166" : "#ff7a7a" }}
          />
        ))}
      </div>
      <span
        aria-hidden
        className="pointer-events-none absolute top-1/2 size-[18px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-brand bg-white"
        style={{ left: `calc(9px + (100% - 18px) * ${p / 100})` }}
      />
      <input
        type="range"
        min={0}
        max={100}
        step={0.1}
        value={p}
        aria-label="Tempo do round"
        onChange={(e) => eng.seek((+e.target.value / 100) * end)}
        className="relative z-2 h-10 w-full cursor-pointer appearance-none bg-transparent opacity-0 outline-none [&::-moz-range-thumb]:size-[18px] [&::-webkit-slider-thumb]:size-[18px] [&::-webkit-slider-thumb]:appearance-none"
      />
    </div>
  );
}

/* ---------- Esquerda: resumo do round ---------- */
function RoundInfo({ eng, doc, rn, team, opponent }: { eng: Replay; doc: RoundDoc; rn: number; team: string; opponent: string }) {
  return (
    <div className="mb-3 grid gap-2">
      <span className="font-display text-2xl font-bold">Round {rn}</span>
      <div className="flex flex-wrap gap-1.5">
        <Tag color={doc.side === "CT" ? "var(--color-ct)" : "var(--color-tr)"} className="font-bold">
          {team} de {doc.side}
        </Tag>
        <Tag color={doc.won ? "var(--color-win)" : "var(--color-loss)"} className="font-bold">
          {doc.won ? "Vitória" : "Derrota"}
        </Tag>
      </div>
      <span className="text-[#9aa4b1]">
        {doc.reason} · placar antes {doc.score.replace("-", " × ")}
      </span>
      <Alive eng={eng} doc={doc} team={team} opponent={opponent} />
    </div>
  );
}

function Count({ n, label, className }: { n: number; label: string; className: string }) {
  return (
    <div>
      <motion.b key={n} initial={{ scale: 1.35 }} animate={{ scale: 1 }} className={cx("block font-display text-[30px] leading-none font-bold", className)}>
        {n}
      </motion.b>
      <small className="block text-xs text-[#9aa4b1]">{label}</small>
    </div>
  );
}

function Alive({ eng, doc, team, opponent }: { eng: Replay; doc: RoundDoc; team: string; opponent: string }) {
  const us = useReplay(eng, (e) => doc.players.filter((p) => !deadAt(doc, p.name, e.t)).length);
  const them = useReplay(eng, (e) => doc.enemies.filter((p) => !deadAt(doc, p.name, e.t)).length);
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-[10px] bg-[#15181c] p-2.5 text-center">
      <Count n={us} label={`${team} vivos`} className={US} />
      <span className="font-bold text-[#5b626c]">×</span>
      <Count n={them} label={`${opponent} vivos`} className={THEM} />
    </div>
  );
}

function Feed({ eng, evs, onSeek }: { eng: Replay; evs: FeedItem[]; onSeek: (t: number) => void }) {
  // Eventos já em ordem de tempo: os "past" primeiros já aconteceram.
  const past = useReplay(eng, (e) => evs.filter((x) => x.t <= e.t).length);
  if (!evs.length) return <p className="text-[#9aa4b1]">Sem kills neste round.</p>;
  return (
    <div>
      {evs.map((e, i) => {
        const k = e.kill;
        return (
          <button
            key={i}
            type="button"
            onClick={() => onSeek(e.t)}
            className={cx(
              "grid w-full grid-cols-[40px_minmax(0,1fr)] gap-2 rounded-[7px] p-1.5 text-left text-sm transition-[opacity,background-color] duration-300 hover:bg-[#1c2026]",
              i < past ? "opacity-100" : "opacity-40",
              e.plant ? "text-[#ffd166]" : "text-[#d9dde3]",
            )}
          >
            <time className="font-semibold text-[#8b939e] tabular-nums">{clock(e.t)}</time>
            {k ? (
              <span>
                <b className={k.us ? THEM : US}>{k.attacker || "—"}</b> matou <b className={k.us ? US : THEM}>{k.victim}</b>{" "}
                <span className="text-xs text-[#8b939e]">
                  {WEAPON[k.weapon] || k.weapon}
                  {k.hs ? " · HS" : ""}
                </span>
              </span>
            ) : (
              <span>Bomba plantada</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Direita: jogadores ---------- */
// Foto do player do site; sem cadastro, a inicial no círculo (laranja do nosso lado, vermelho do adversário).
function Dot({ pl, us, P, size }: { pl: Pick<Track, "name" | "pid">; us: boolean; P: Record<string, Player>; size: number }) {
  const site = us && pl.pid ? P[pl.pid] : null;
  if (site) return <Avatar p={site} size={size} className="border-2" />;
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: Math.round(size * 0.43) }}
      className={cx(
        "grid flex-none place-items-center rounded-full border-2 font-bold",
        us ? "border-[#ffb070] bg-[#fc6000] text-[#111]" : "border-[#ff8a8a] bg-[#d62828] text-white",
      )}
    >
      {(pl.name || "?")[0].toUpperCase()}
    </span>
  );
}

function PlayerRow({ eng, doc, pl, us, s, P, onPick }: { eng: Replay; doc: RoundDoc; pl: Track; us: boolean; s?: PlayerStat; P: Record<string, Player>; onPick: (name: string) => void }) {
  const dead = useReplay(eng, (e) => deadAt(doc, pl.name, e.t));
  const diff = s ? s.k - s.d : 0;
  return (
    <motion.button
      type="button"
      variants={rise}
      whileHover={{ x: 3 }}
      whileTap={{ scale: 0.98 }}
      onClick={() => onPick(pl.name)}
      className={cx(
        "mb-1 grid w-full grid-cols-[30px_minmax(0,1fr)_auto] items-center gap-2 rounded-lg border border-transparent bg-[#15181c] px-2 py-[7px] text-left text-sm text-[#eceef1] transition-[opacity,border-color] duration-300 hover:border-brand",
        dead && "opacity-45",
      )}
    >
      <Dot pl={pl} us={us} P={P} size={30} />
      <span className="min-w-0">
        <b className="block truncate text-[15px]">
          {pl.name}
          {dead && <span className="text-xs font-semibold text-[#ff8a8a]"> · morto</span>}
        </b>
        <small className="text-[#9aa4b1]">{s ? `ADR ${s.adr} · HS ${s.hsp}%` : ""}</small>
      </span>
      <span className="text-right font-bold tabular-nums">
        {s ? `${s.k} / ${s.d} / ${s.a}` : ""}
        <small className="block font-semibold text-[#9aa4b1]">{s ? `${diff >= 0 ? "+" : ""}${diff}` : ""}</small>
      </span>
    </motion.button>
  );
}

function PlayerList({ eng, match, doc, P, team, onPick }: { eng: Replay; match: MatchDoc; doc: RoundDoc; P: Record<string, Player>; team: string; onPick: (name: string) => void }) {
  const stat = (name: string) => match.players.find((p) => p.name === name);
  const byK = (list: Track[]) => [...list].sort((a, b) => (stat(b.name)?.k || 0) - (stat(a.name)?.k || 0));
  const group = (list: Track[], us: boolean, title: string) => (
    <motion.div initial="hidden" animate="show" variants={stagger} className={us ? "" : "mt-3"}>
      <h3 className="mx-0.5 mt-1 mb-1.5 flex justify-between text-[17px] text-[#9aa4b1]">
        <span>{title}</span>
        <span>K / D / A</span>
      </h3>
      {byK(list).map((pl) => (
        <PlayerRow key={pl.name} eng={eng} doc={doc} pl={pl} us={us} s={stat(pl.name)} P={P} onPick={onPick} />
      ))}
    </motion.div>
  );
  return (
    <>
      <h2 className={H2}>Jogadores</h2>
      {group(doc.players, true, team)}
      {group(doc.enemies, false, match.opponent)}
    </>
  );
}

function PlayerCard({
  name,
  match,
  doc,
  rn,
  P,
  team,
  onBack,
  onRound,
}: {
  name: string;
  match: MatchDoc;
  doc: RoundDoc;
  rn: number;
  P: Record<string, Player>;
  team: string;
  onBack: () => void;
  onRound: (n: number) => void;
}) {
  const s: Stat = match.players.find((p) => p.name === name) || { name, k: 0, d: 0, a: 0, per: [] };
  const us = s.us ?? doc.players.some((p) => p.name === name);
  const pl = [...doc.players, ...doc.enemies].find((p) => p.name === name) || { name, pid: s.pid };
  const kd = s.d ? (s.k / s.d).toFixed(2) : String(s.k);
  const util = s.util ? Object.values(s.util).reduce((x, y) => x + y, 0) : 0;
  const tiles: [React.ReactNode, string][] = [
    [s.k, "Kills"],
    [s.d, "Mortes"],
    [s.a, "Assist."],
    [kd, "K/D"],
    [s.adr ?? "—", "ADR"],
    [s.hsp != null ? `${s.hsp}%` : "—", "HS"],
    [s.kast != null ? `${s.kast}%` : "—", "KAST"],
    [s.fk ?? "—", "1ª kill"],
    [s.fd ?? "—", "1ª morte"],
    [s.fa ?? "—", "Assist. flash"],
    [match.hasBlind ? (s.flashed ?? "—") : "—", "Cegou"],
    [util, "Utilitárias"],
  ];
  return (
    <>
      <button type="button" className={BTN} onClick={onBack}>
        Voltar aos jogadores
      </button>
      <div className="mt-1.5 mb-3 flex items-center gap-2.5">
        <Dot pl={pl} us={us} P={P} size={48} />
        <span>
          <b className="block font-display text-[22px] font-bold">{name}</b>
          <span className="text-[#9aa4b1]">{us ? team : match.opponent}</span>
        </span>
      </div>
      <motion.div initial="hidden" animate="show" variants={stagger} className="mb-3 grid grid-cols-3 gap-1.5">
        {tiles.map(([v, l]) => (
          <motion.div key={l} variants={rise} className="rounded-lg bg-[#15181c] p-2 text-center">
            <b className="block font-display text-[22px] font-bold">{v}</b>
            <small className="text-xs text-[#9aa4b1]">{l}</small>
          </motion.div>
        ))}
      </motion.div>
      {s.util && (
        <p className="mx-0.5 -mt-1 mb-2.5 text-[13px] text-[#9aa4b1]">
          Smoke {s.util.smoke} · Flash {s.util.flash} · HE {s.util.he} · Molotov {s.util.molotov}
          {s.mk ? ` · 3K ${s.mk["3"]} · 4K ${s.mk["4"]} · 5K ${s.mk["5"]}` : ""}
        </p>
      )}
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr>
            {["Round", "K", "Morreu", "A", "Dano"].map((h) => (
              <th key={h} className="border-b border-[#232830] p-1 text-center text-[13px] font-bold text-[#9aa4b1]">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {(s.per || []).map((r) => (
            <tr
              key={r.n}
              tabIndex={0}
              onClick={() => onRound(r.n)}
              onKeyDown={(e) => e.key === "Enter" && onRound(r.n)}
              className={cx("cursor-pointer [&>td]:border-b [&>td]:border-[#1c2026] [&>td]:px-1 [&>td]:py-[5px] [&>td]:text-center hover:[&>td]:bg-[#1c2026]", r.n === rn && "bg-[#1c2026]")}
            >
              <td>{r.n}</td>
              <td className={cx(r.k >= 3 && "font-bold text-[#ffd166]")}>{r.k || ""}</td>
              <td>{r.d ? "✕" : ""}</td>
              <td>{r.a || ""}</td>
              <td>{r.dmg || ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

/* ---------- Placar da partida ---------- */
const COLS: [string, string?][] = [
  ["Jogador"],
  ["K"],
  ["D"],
  ["A"],
  ["+/−"],
  ["K/D"],
  ["ADR", "Dano médio por round"],
  ["HS%"],
  ["KAST", "Rounds com kill, assistência, sobrevivência ou morte trocada"],
  ["1ª kill"],
  ["1ª morte"],
  ["Assist. flash"],
  ["Cegou"],
  ["Util."],
  ["3K"],
  ["4K"],
  ["5K"],
];

function ScoreTable({ list, title, us, hasBlind, onPick }: { list: PlayerStat[]; title: string; us: boolean; hasBlind?: boolean; onPick: (name: string) => void }) {
  return (
    <table className="mb-4 w-full min-w-[900px] border-collapse text-[15px]">
      <caption className={cx("px-0.5 pt-1 pb-2 text-left font-display text-xl font-bold", us && US)}>{title}</caption>
      <thead>
        <tr>
          {COLS.map(([h, tip], i) => (
            <th key={h} title={tip} className={cx("border-b border-[#2a2f36] p-1.5 text-sm font-bold whitespace-nowrap text-[#9aa4b1]", i ? "text-center" : "text-left")}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <motion.tbody initial="hidden" animate="show" variants={stagger}>
        {list.map((s) => {
          const diff = s.k - s.d;
          const util = Object.values(s.util || {}).reduce((x, y) => x + y, 0);
          const cells: React.ReactNode[] = [
            s.k,
            s.d,
            s.a,
            <span key="diff" className={diff >= 0 ? "text-win" : "text-loss"}>
              {diff >= 0 ? "+" : ""}
              {diff}
            </span>,
            s.d ? (s.k / s.d).toFixed(2) : s.k,
            s.adr,
            `${s.hsp}%`,
            `${s.kast}%`,
            s.fk,
            s.fd,
            s.fa,
            hasBlind ? s.flashed : "—",
            util,
            s.mk?.["3"] ?? 0,
            s.mk?.["4"] ?? 0,
            s.mk?.["5"] ?? 0,
          ];
          return (
            <motion.tr key={s.name} variants={rise} onClick={() => onPick(s.name)} className="cursor-pointer hover:[&>td]:bg-[#1a1e24]">
              <td className="border-b border-[#1c2026] px-1.5 py-[7px] text-left">{s.name}</td>
              {cells.map((c, i) => (
                <td key={i} className="border-b border-[#1c2026] px-1.5 py-[7px] text-center tabular-nums">
                  {c}
                </td>
              ))}
            </motion.tr>
          );
        })}
      </motion.tbody>
    </table>
  );
}

function Scoreboard({ open, match, team, onClose, onPick }: { open: boolean; match: MatchDoc; team: string; onClose: () => void; onPick: (name: string) => void }) {
  const closeBtn = useRef<HTMLButtonElement>(null);
  const [a, b] = scoreParts(match.score);
  useEffect(() => {
    if (open) closeBtn.current?.focus();
  }, [open]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sbTitle"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={(e) => e.target === e.currentTarget && onClose()}
          className="fixed inset-0 z-[120] grid place-items-center bg-[rgba(5,6,8,.78)] p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8, transition: { duration: 0.15 } }}
            className="max-h-full w-[min(1200px,100%)] overflow-auto rounded-[14px] border border-[#2a2f36] bg-[#111418] p-4"
          >
            <div className="mb-2.5 flex flex-wrap items-center gap-2.5">
              <h2 id="sbTitle" className="me-auto text-[28px]">
                {team} {a} × {b} {match.opponent}
              </h2>
              <span className="text-[#9aa4b1]">
                {mapName(match.map)} · {fmtDate(match.date)} · {match.rounds.length} rounds
              </span>
              <button ref={closeBtn} type="button" className={BTN} onClick={onClose}>
                Fechar placar
              </button>
            </div>
            {match.players.length ? (
              <>
                <ScoreTable list={match.players.filter((p) => p.us)} title={team} us hasBlind={match.hasBlind} onPick={onPick} />
                <ScoreTable list={match.players.filter((p) => !p.us)} title={match.opponent} us={false} hasBlind={match.hasBlind} onPick={onPick} />
              </>
            ) : (
              <p>As estatísticas desta partida não foram geradas. Importe a demo de novo para ver o placar.</p>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
