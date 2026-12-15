"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useData } from "@/lib/use-data";
import { setHash, useHash } from "@/lib/use-hash";
import { mapStatus, poolFirst, readCollection, type GameMap, type Player } from "@/lib/tft";
import { KIND, SIDES, drawTactic, kindOf, sideOf, uses, usesText, type Kind, type Side, type Tactic } from "@/lib/tactics";
import { ErrorBox, Skeleton, Tag, cx, rise, stagger } from "@/components/ui";
import { MapCard, MapNav, MapTag } from "@/components/maps";

type VetoStep = { map: string; mode: "ban" | "try" };
type Veto = { banOrder: VetoStep[]; keep: string[] };

// Estratégia padrão do capitão: tirar Mirage, Nuke e Ancient; tentar Dust2 e Inferno; sobrar Anubis e Cache.
const DEFAULT_VETO: Veto = {
  banOrder: [
    { map: "mirage", mode: "ban" },
    { map: "nuke", mode: "ban" },
    { map: "ancient", mode: "ban" },
    { map: "dust2", mode: "try" },
    { map: "inferno", mode: "try" },
  ],
  keep: ["anubis", "cache"],
};

const GRID = "grid items-start gap-5 md:grid-cols-[230px_minmax(0,1fr)]";
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// Táticas do banco, lidas uma vez por visita.
function useTactics() {
  const [state, setState] = useState<{ list: Tactic[]; error: Error | null; ready: boolean }>({ list: [], error: null, ready: false });
  const remove = useCallback((id: string) => setState((x) => ({ ...x, list: x.list.filter((t) => t.id !== id) })), []);
  useEffect(() => {
    let alive = true;
    readCollection<Tactic>("tactics")
      .then((l) => alive && setState({ list: l.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))), error: null, ready: true }))
      .catch((error: Error) => alive && setState({ list: [], error, ready: true }));
    return () => {
      alive = false;
    };
  }, []);
  return { ...state, remove };
}

export function Book() {
  const s = useData("maps", "team");
  const tac = useTactics();
  const hash = useHash();
  const [open, setOpen] = useState<Tactic | null>(null);
  const [size, setSize] = useState(600);
  const close = useCallback(() => setOpen(null), []);
  // Tamanho da tática aberta: o maior quadrado que cabe ao lado das informações.
  const openTactic = useCallback((t: Tactic) => {
    setSize(Math.max(280, Math.min(window.innerHeight - 64, window.innerWidth - 420, 860)));
    setOpen(t);
  }, []);

  if (s.status === "loading" || !tac.ready)
    return (
      <div className={GRID}>
        <div className="grid gap-1.5">
          <Skeleton className="h-[46px]" />
          {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-[66px]" />)}
        </div>
        <Skeleton className="h-[480px]" />
      </div>
    );
  if (s.status === "error") return <ErrorBox error={s.error} />;

  const MAPS = poolFirst(s.data.maps.maps);
  const P = Object.fromEntries(s.data.team.players.map((p) => [p.id, p]));
  const mapName = (id: string) => MAPS.find((m) => m.id === id)?.name || id;
  const raw = (s.data.maps.veto || {}) as Partial<Veto>;
  const veto: Veto = {
    banOrder: raw.banOrder?.length ? raw.banOrder : DEFAULT_VETO.banOrder,
    keep: raw.keep?.length ? raw.keep : DEFAULT_VETO.keep,
  };
  const tactics = tac.list;
  const count = (id: string) => tactics.filter((t) => t.map === id).length;
  const m = MAPS.find((x) => x.id === hash);

  return (
    <div className={GRID}>
      <MapNav label="Livro de jogadas">
        <motion.button
          type="button"
          role="tab"
          aria-selected={!m}
          onClick={() => setHash("veto")}
          whileHover={{ x: 3 }}
          whileTap={{ scale: 0.97 }}
          className={cx(
            "relative flex min-h-[46px] w-full flex-none items-center rounded-lg border px-3.5 text-left text-[17px] font-semibold transition-colors",
            !m ? "border-brand bg-brand text-[#111]" : "border-line bg-card hover:border-brand",
          )}
        >
          Veto
        </motion.button>
        <span aria-hidden className="my-2 h-px bg-line max-md:mx-1 max-md:my-0 max-md:h-auto max-md:w-px" />
        {MAPS.map((x) => (
          <MapCard
            key={x.id}
            m={x}
            group="book"
            selected={x.id === m?.id}
            onSelect={() => setHash(x.id)}
            extra={count(x.id) ? <small className="ms-1.5 font-sans text-[13px] font-semibold text-[#c9ced6]">{plural(count(x.id), "tática", "táticas")}</small> : null}
          />
        ))}
      </MapNav>
      <section aria-live="polite">
        {tac.error && <ErrorBox error={tac.error} />}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={m?.id || "veto"}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8, transition: { duration: 0.12 } }}
          >
            {m ? (
              <MapView m={m} tactics={tactics.filter((t) => t.map === m.id)} P={P} onOpen={openTactic} />
            ) : (
              <VetoView veto={veto} MAPS={MAPS} mapName={mapName} notes={s.data.maps.veto_notes} />
            )}
          </motion.div>
        </AnimatePresence>
      </section>
      <TacticModal t={open} size={size} P={P} mapName={mapName} onClose={close} onDeleted={(id) => { tac.remove(id); close(); }} />
    </div>
  );
}

/* ---------- Veto ---------- */
function VetoView({ veto, MAPS, mapName, notes }: { veto: Veto; MAPS: GameMap[]; mapName: (id: string) => string; notes: Record<string, string> }) {
  const steps = veto.banOrder.filter((x) => MAPS.some((m) => m.id === x.map));
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3.5">
        <h2 className="text-[clamp(30px,3vw,40px)]">Veto</h2>
      </div>
      <motion.ol initial="hidden" animate="show" variants={stagger} className="m-0 grid max-w-[760px] list-none gap-2 p-0">
        {steps.map((x, i) => {
          const k = x.mode === "try" ? "var(--color-open)" : "var(--color-ban)";
          const st = mapStatus(MAPS.find((m) => m.id === x.map)?.status);
          return (
            <motion.li
              key={x.map}
              variants={rise}
              whileHover={{ x: 6 }}
              style={{ "--k": k } as React.CSSProperties}
              className="grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3.5 rounded-xl border border-s-[5px] border-line border-s-(--k) bg-card px-4 py-3"
            >
              <span className="grid size-11 place-items-center rounded-full bg-(--k) font-display text-[22px] font-bold text-white">{i + 1}</span>
              <b className="font-display text-2xl">
                {x.mode === "try" ? "Tentar banir" : "Banir"} {mapName(x.map)}
              </b>
              {st && <Tag color={st.k}>{st.label}</Tag>}
            </motion.li>
          );
        })}
      </motion.ol>
      {!!veto.keep.length && (
        <div className="mt-5.5 flex max-w-[760px] flex-wrap gap-3">
          <h3 className="w-full text-[22px]">Para sobrar</h3>
          {veto.keep.map((id, i) => (
            <motion.a
              key={id}
              href={`#${id}`}
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1, transition: { delay: 0.25 + i * 0.08 } }}
              whileHover={{ y: -4 }}
              className="group relative flex min-h-[130px] flex-[1_1_200px] items-end overflow-hidden rounded-xl border-2 border-pick bg-[#111418] p-4 text-white"
            >
              <span aria-hidden className="absolute inset-0 bg-cover bg-center transition-transform duration-500 group-hover:scale-110" style={{ backgroundImage: `url(/assets/maps/${id}.webp)` }} />
              <span aria-hidden className="absolute inset-0 bg-linear-to-t from-[rgba(8,9,11,.85)] to-[rgba(8,9,11,.1)]" />
              <b className="relative font-display text-[32px]">{mapName(id)}</b>
            </motion.a>
          ))}
        </div>
      )}
      {[notes.pick, notes.open, notes.ban].filter(Boolean).map((n, i) => (
        <p key={i} className="mt-4 max-w-[760px] text-[15px] text-mute">
          {n}
        </p>
      ))}
    </>
  );
}

/* ---------- Mapa: CT e TR sempre separados, por classe ---------- */
function SideHead({ sd, count }: { sd: Side; count?: number }) {
  return (
    <div className="mb-2.5 flex items-center gap-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={SIDES[sd].logo} alt="" className="size-10" />
      <h3 className="text-[28px]" style={{ color: SIDES[sd].color }}>
        {SIDES[sd].label}
      </h3>
      {count != null && <small className="ms-auto text-mute">{plural(count, "tática", "táticas")}</small>}
    </div>
  );
}

function Thumb({ t, P }: { t: Tactic; P: Record<string, Player> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) drawTactic(ref.current, t, P);
  }, [t, P]);
  return <canvas ref={ref} aria-hidden className="block aspect-square w-full bg-radar transition-transform duration-500 group-hover:scale-105" />;
}

function MapView({ m, tactics, P, onOpen }: { m: GameMap; tactics: Tactic[]; P: Record<string, Player>; onOpen: (t: Tactic) => void }) {
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-x-3.5 gap-y-2.5">
        <h2 className="text-[clamp(30px,3vw,40px)]">{m.name}</h2>
        <MapTag m={m} full className="px-2.5 py-[3px] text-[15px]" />
        <motion.a
          href={`/livro/desenhar#${m.id}-ct`}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.96 }}
          className="ms-auto inline-flex min-h-11 items-center rounded-lg bg-brand px-4 font-bold text-[#111] hover:bg-brand-hi"
        >
          Desenhar tática
        </motion.a>
      </div>
      <div className="grid items-start gap-4 min-[1100px]:grid-cols-2">
        {(["ct", "tr"] as const).map((sd, ci) => {
          const list = tactics.filter((t) => sideOf(t) === sd);
          return (
            <motion.section
              key={sd}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0, transition: { delay: ci * 0.08 } }}
              className="rounded-[14px] border border-t-4 border-line bg-card p-3.5"
              style={{ borderTopColor: SIDES[sd].color }}
            >
              <SideHead sd={sd} count={list.length} />
              {list.length ? (
                (Object.keys(KIND) as Kind[]).map((k) => {
                  const g = list.filter((t) => kindOf(t) === k);
                  if (!g.length) return null;
                  return (
                    <div key={k} className="mt-3.5 first:mt-0">
                      <h4 className="mb-2 text-base font-bold tracking-[.05em] text-mute uppercase">{KIND[k]}</h4>
                      <motion.div initial="hidden" animate="show" variants={stagger} className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-2.5">
                        {g.map((t) => (
                          <motion.button
                            key={t.id}
                            type="button"
                            variants={rise}
                            whileHover={{ y: -4 }}
                            whileTap={{ scale: 0.97 }}
                            onClick={() => onOpen(t)}
                            className="group flex flex-col overflow-hidden rounded-[10px] border border-line bg-bg text-left transition-[border-color,box-shadow] hover:border-brand hover:shadow-[0_10px_24px_-10px_rgba(252,96,0,.45)] focus-visible:border-brand"
                          >
                            <span className="block overflow-hidden">
                              <Thumb t={t} P={P} />
                            </span>
                            <span className="flex flex-col gap-0.5 px-2.5 py-2">
                              <b className="font-display text-[19px] leading-[1.1]">{t.name}</b>
                              {usesText(t) && <small className="text-[13px] text-mute">{usesText(t)}</small>}
                              {t.notes && <small className="line-clamp-2 text-[13px] text-mute">{t.notes}</small>}
                            </span>
                          </motion.button>
                        ))}
                      </motion.div>
                    </div>
                  );
                })
              ) : (
                <p className="mt-1 text-mute">
                  Nenhuma tática de {SIDES[sd].label}.{" "}
                  <a href={`/livro/desenhar#${m.id}-${sd}`} className="font-semibold text-ink underline-offset-4 hover:text-brand hover:underline">
                    Desenhar
                  </a>
                </p>
              )}
            </motion.section>
          );
        })}
      </div>
    </>
  );
}

/* ---------- Tática aberta ---------- */
function TacticModal({
  t,
  size,
  P,
  mapName,
  onClose,
  onDeleted,
}: {
  t: Tactic | null;
  size: number;
  P: Record<string, Player>;
  mapName: (id: string) => string;
  onClose: () => void;
  onDeleted: (id: string) => void;
}) {
  // Excluir em dois toques: o primeiro arma, o segundo (em até 4 s) apaga. Só o admin consegue.
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  // Outra tática aberta: desarma e limpa o erro.
  const [lastT, setLastT] = useState(t);
  if (lastT !== t) {
    setLastT(t);
    setArmed(false);
    setErr("");
  }
  useEffect(() => {
    if (!armed) return;
    const x = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(x);
  }, [armed]);
  const del = async () => {
    if (!t) return;
    if (!armed) return setArmed(true);
    setBusy(true);
    setErr("");
    try {
      const fb = await import("@/lib/firebase");
      await fb.adminSession();
      await fb.deleteDoc(fb.doc(fb.db, "tactics", t.id));
      onDeleted(t.id);
    } catch (e) {
      const x = e as { code?: string; message?: string };
      setErr(x.code === "auth/popup-closed-by-user" ? "Login cancelado. Nada foi excluído." : x.message || "Não foi possível excluir.");
      setArmed(false);
    } finally {
      setBusy(false);
    }
  };
  const cv = useRef<HTMLCanvasElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const back = useRef<Element | null>(null);

  useEffect(() => {
    if (!t) return;
    back.current = document.activeElement;
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      (back.current as HTMLElement | null)?.focus?.();
    };
  }, [t, onClose]);

  useEffect(() => {
    if (t && cv.current) drawTactic(cv.current, t, P, true);
  }, [t, P, size]);

  return (
    <AnimatePresence>
      {t && (
        <motion.div
          className="fixed inset-0 z-[120] grid place-items-center bg-[rgba(5,6,8,.85)] p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ttitle"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8, transition: { duration: 0.15 } }}
            className="grid max-h-full max-w-full gap-4.5 overflow-auto rounded-[14px] border border-[#2a2f36] bg-[#111418] p-4 text-[#eceef1] min-[900px]:grid-cols-[auto_minmax(260px,340px)]"
          >
            <canvas ref={cv} role="img" aria-label={`Tática ${t.name}`} className="block rounded-[10px] bg-radar" style={{ width: size, height: size }} />
            <div className="flex flex-col gap-2.5">
              <SideHead sd={sideOf(t)} />
              <h2 id="ttitle" className="text-[30px]">
                {t.name}
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {[mapName(t.map), KIND[kindOf(t)]].map((x) => (
                  <span key={x} className="rounded-[5px] bg-[#d9dde3] px-2 py-0.5 text-[13px] font-bold text-[#111]">
                    {x}
                  </span>
                ))}
              </div>
              {t.notes && <p className="whitespace-pre-line text-[#c9ced6]">{t.notes}</p>}
              {err && <p className="rounded-lg bg-[#3a1512] px-3 py-2 text-sm text-[#ffb3ad]">{err}</p>}
              {!!uses(t).length && (
                <div className="grid gap-1.5 text-[15px] text-[#d9dde3]">
                  <b className="font-display text-base tracking-[.05em] text-[#9aa4b1] uppercase">Na tática</b>
                  {uses(t).map((u, i) => (
                    <motion.span key={u.label} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0, transition: { delay: 0.1 + i * 0.05 } }} className="flex items-center gap-2">
                      <i className="inline-block size-3.5 rounded-full" style={{ background: u.color }} />
                      {u.n} {u.label}
                    </motion.span>
                  ))}
                </div>
              )}
              <div className="mt-auto flex flex-wrap gap-2">
                <motion.a
                  href={`/livro/desenhar?t=${encodeURIComponent(t.id)}#${t.map}-${sideOf(t)}`}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-[15px] font-bold text-[#111] hover:bg-brand-hi"
                >
                  Editar tática
                </motion.a>
                <motion.button
                  type="button"
                  disabled={busy}
                  onClick={del}
                  animate={armed ? { x: [0, -4, 4, -3, 3, 0] } : { x: 0 }}
                  transition={{ duration: 0.35 }}
                  className={cx(
                    "inline-flex min-h-11 items-center rounded-lg border px-4 text-[15px] font-bold disabled:opacity-60",
                    armed ? "border-loss bg-loss text-white" : "border-[#6b2a26] text-[#ff8a8a] hover:border-loss",
                  )}
                >
                  {armed ? "Confirmar exclusão" : "Excluir"}
                </motion.button>
                <button
                  ref={closeBtn}
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-11 items-center rounded-lg border border-[#2a2f36] bg-[#15181c] px-4 text-[15px] font-bold hover:border-brand"
                >
                  Fechar
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
