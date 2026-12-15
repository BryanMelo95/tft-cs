"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { User } from "firebase/auth";
import { useHash } from "@/lib/use-hash";
import { byName, byOrder, safeUrl, type GameMap, type Player, type Tournament } from "@/lib/tft";
import type { Side } from "@/lib/tactics";
import { Skeleton, cx } from "@/components/ui";
import {
  AdminCtx,
  Btn,
  DEFAULT_VETO,
  TABS,
  newId,
  useAdmin,
  type Admin as AdminState,
  type Data,
  type Fb,
  type Tab,
  type Veto,
} from "./shared";
import { TournamentsTab } from "./tournaments-tab";
import { MatchesTab } from "./matches-tab";
import { RosterTab } from "./roster-tab";
import { PositionsTab } from "./positions-tab";

const TAB_LABEL: Record<Tab, string> = {
  campeonatos: "Campeonatos",
  jogos: "Jogos",
  elenco: "Elenco",
  posicionamento: "Posicionamento",
};

type MapsFile = { veto_notes?: Partial<Data["vetoNotes"]>; maps?: GameMap[] };

export function Admin() {
  const [fb, setFb] = useState<Fb | null>(null);
  const [fbFail, setFbFail] = useState(false);
  const [auth, setAuth] = useState<{ user: User | null; isAdmin: boolean } | null>(null);
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<Data | null>(null);
  const [version, setVersion] = useState(0);
  const [msg, setMsg] = useState({ text: "", err: false, n: 0 });
  const [busy, setBusy] = useState(false);

  const [curTour, setCurTour] = useState("");
  const [tourNew, setTourNew] = useState(false);
  const [matchMode, setMatchMode] = useState<string | null>(null);
  const [playerMode, setPlayerMode] = useState<string | null>(null);
  const [posMap, setPosMap] = useState("");
  const [posSide, setPosSide] = useState<Side>("ct");
  const [drafts, setDrafts] = useState<Record<string, GameMap>>({});
  const [vetoDraft, setVetoDraft] = useState<Veto | null>(null);

  /* ---------- Mensagens ---------- */
  const say = useCallback((text: string, isErr = false) => setMsg((m) => ({ text, err: isErr, n: m.n + 1 })), []);
  useEffect(() => {
    if (!msg.text || msg.err) return;
    const t = setTimeout(() => setMsg((m) => ({ ...m, text: "" })), 5000);
    return () => clearTimeout(t);
  }, [msg]);
  const oops = useCallback(
    (err: unknown) => {
      console.error(err);
      const e = err as { code?: string; message?: string };
      say(e.code === "permission-denied" ? "O banco recusou: esta conta não tem permissão de admin." : `Não deu certo: ${e.message}`, true);
    },
    [say],
  );

  /* ---------- Dados ---------- */
  const reloadWith = useCallback(
    async (f: Fb) => {
      try {
        const [t, p, mDb] = await Promise.all([f.readAll<Tournament>("tournaments"), f.readAll<Player>("players"), f.readAll<GameMap>("maps")]);
        const tours = t.sort((a, b) => String(b.date).localeCompare(String(a.date)));
        const players = p.sort(byOrder);
        // Mapas: do banco; enquanto não forem importados, do arquivo data/maps.json.
        const dbMaps = mDb.filter((x) => x.id !== "_veto").sort(byName);
        const file = (await fetch("/data/maps.json", { cache: "no-cache" }).then((r) => r.json())) as MapsFile;
        const mapsInDb = dbMaps.length > 0;
        const v = (mDb.find((x) => x.id === "_veto") || {}) as Partial<Data["vetoNotes"] & Veto>;
        const maps = mapsInDb ? dbMaps : (file.maps || []).sort(byName);
        const vetoNotes = mapsInDb
          ? { pick: v.pick || "", open: v.open || "", ban: v.ban || "" }
          : { pick: "", open: "", ban: "", ...(file.veto_notes || {}) };
        // Mapas do arquivo que ainda não estão no banco (ex.: Train, Overpass, Vertigo, Cobblestone).
        const missingMaps = mapsInDb ? (file.maps || []).filter((fm) => !dbMaps.some((x) => x.id === fm.id)) : [];
        const vetoPlan: Veto = {
          banOrder: v.banOrder?.length ? v.banOrder : DEFAULT_VETO.banOrder,
          keep: v.keep?.length ? v.keep : DEFAULT_VETO.keep,
        };
        setData({ tours, players, maps, mapsInDb, vetoNotes, missingMaps, vetoPlan });
        setVetoDraft(null);
        setCurTour((c) => (tours.some((x) => x.id === c) ? c : tours[0]?.id || ""));
        if (!tours.length) setTourNew(true);
      } catch (err) {
        oops(err);
      }
      setVersion((n) => n + 1);
    },
    [oops],
  );
  const reload = useCallback(async () => {
    if (fb) await reloadWith(fb);
  }, [fb, reloadWith]);

  /* ---------- Login ---------- */
  useEffect(() => {
    let alive = true;
    let off = () => {};
    let token = 0;
    import("@/lib/firebase")
      .then((f) => {
        if (!alive) return;
        setFb(f);
        off = f.onAuthStateChanged(f.auth, async (u) => {
          const my = ++token;
          setReady(false);
          let admin = false;
          if (u) {
            try {
              admin = (await f.getDoc(f.doc(f.db, "admins", u.uid))).exists();
            } catch (err) {
              oops(err);
            }
          }
          if (!alive || my !== token) return;
          // Marca este navegador como do admin, para a página Demos mostrar o botão de importar.
          try {
            localStorage.setItem("tft-admin", admin ? "1" : "0");
          } catch {}
          setAuth({ user: u, isAdmin: admin });
          if (admin) {
            await reloadWith(f);
            if (alive && my === token) setReady(true);
          }
        });
      })
      .catch((err) => {
        console.error(err);
        if (alive) setFbFail(true);
      });
    return () => {
      alive = false;
      off();
    };
  }, [oops, reloadWith]);

  const signIn = async () => {
    if (!fb) return;
    setBusy(true);
    try {
      await fb.signInWithPopup(fb.auth, new fb.GoogleAuthProvider());
    } catch (err) {
      oops(err);
    } finally {
      setBusy(false);
    }
  };
  const signOut = async () => {
    if (!fb) return;
    setBusy(true);
    try {
      await fb.signOut(fb.auth);
    } catch (err) {
      oops(err);
    } finally {
      setBusy(false);
    }
  };

  /* ---------- Abas ---------- */
  const hash = useHash();
  const [hTab, hMap, hSide] = hash.split("-");
  const tab: Tab = (TABS as string[]).includes(hTab) ? (hTab as Tab) : "campeonatos";
  // Atalho do Posicionamento: #posicionamento-<mapa>-<lado> já abre o mapa e o lado.
  const [seenHash, setSeenHash] = useState("");
  if (hash !== seenHash) {
    setSeenHash(hash);
    if (hTab === "posicionamento" && hMap) {
      setPosMap(hMap);
      setPosSide(hSide === "tr" ? "tr" : "ct");
    }
  }
  useEffect(() => {
    const cur = location.hash.slice(1);
    // Na primeira exibição a aba ainda não leu o endereço: não apaga uma aba válida que veio no link.
    const t = cur.split("-")[0];
    if ((TABS as string[]).includes(t) && t !== tab) return;
    if (cur !== tab) history.replaceState(null, "", `#${tab}`);
  }, [tab]);
  const goTab = useCallback((t: Tab, focus = false) => {
    history.replaceState(null, "", `#${t}`);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    if (focus) requestAnimationFrame(() => document.getElementById(`t-${t}`)?.focus());
  }, []);
  const onTabKey = (e: React.KeyboardEvent) => {
    const i = TABS.indexOf(tab);
    if (e.key === "ArrowRight") {
      e.preventDefault();
      goTab(TABS[(i + 1) % TABS.length], true);
    }
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      goTab(TABS[(i + TABS.length - 1) % TABS.length], true);
    }
  };

  const user = auth?.user || null;
  const isAdmin = !!auth?.isAdmin;
  const show = isAdmin && ready && !!data && !!fb;
  const tour = data?.tours.find((t) => t.id === curTour);
  const counts: Record<Tab, number> = {
    campeonatos: data?.tours.length || 0,
    jogos: tour?.matches?.length || 0,
    elenco: data?.players.length || 0,
    posicionamento: data?.maps.length || 0,
  };

  const ctx: AdminState | null =
    show && fb && data
      ? {
          fb,
          data,
          version,
          say,
          oops,
          reload,
          goTab,
          curTour,
          setCurTour,
          tourNew,
          setTourNew,
          matchMode,
          setMatchMode,
          playerMode,
          setPlayerMode,
          posMap,
          setPosMap,
          posSide,
          setPosSide,
          drafts,
          setDrafts,
          vetoDraft,
          setVetoDraft,
        }
      : null;

  return (
    <>
      <div className="mt-1.5 mb-[18px] flex flex-wrap items-end gap-x-6 gap-y-2.5 border-b border-line">
        <h1 className="pb-2.5">Admin</h1>
        {show && (
          <div role="tablist" aria-label="Seções do admin" className="flex gap-1 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {TABS.map((k) => (
              <button
                key={k}
                role="tab"
                id={`t-${k}`}
                aria-controls={`p-${k}`}
                aria-selected={k === tab}
                tabIndex={k === tab ? 0 : -1}
                onClick={() => goTab(k)}
                onKeyDown={onTabKey}
                className={cx(
                  "relative -mb-px min-h-12 flex-none px-[18px] font-display text-xl font-bold transition-colors",
                  k === tab ? "text-ink" : "text-mute hover:text-ink",
                )}
              >
                {TAB_LABEL[k]}
                {!!counts[k] && <span className="ms-1.5 font-sans text-[13px] font-semibold text-mute">{counts[k]}</span>}
                {k === tab && <motion.span layoutId="admin-tab" aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-brand" />}
              </button>
            ))}
          </div>
        )}
        <div className="ms-auto pb-2.5">
          {user && (
            <div className="flex items-center gap-2.5">
              {safeUrl(user.photoURL || "") && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.photoURL!} alt="" referrerPolicy="no-referrer" className="size-9 rounded-full" />
              )}
              <b className="text-[15px]">
                {user.displayName || user.email}
                {isAdmin ? " · admin" : ""}
              </b>
              <Btn small disabled={busy} onClick={signOut}>
                Sair
              </Btn>
            </div>
          )}
        </div>
      </div>

      <div role="status" aria-live="polite" className="sticky top-[calc(var(--head)+8px)] z-50">
        <AnimatePresence>
          {msg.text && (
            <motion.p
              key={msg.n}
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6, transition: { duration: 0.15 } }}
              className={cx(
                "mt-3 rounded-[10px] border px-3.5 py-2.5 font-semibold shadow-[0_6px_18px_rgba(0,0,0,.35)]",
                msg.err ? "border-loss bg-[#fde8e6] text-[#7a1610]" : "border-brand bg-card",
              )}
            >
              {msg.text}
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      {/* Portão: sem login, conta sem admin ou banco fora do ar */}
      {fbFail ? (
        <p className="rounded-[10px] bg-[#fde8e6] px-4 py-3 text-[#7a1610]">Não foi possível conectar ao banco. Confira a internet e recarregue a página.</p>
      ) : auth && !user ? (
        <motion.section {...gateMotion} className="mt-4 rounded-xl border border-line bg-card p-4">
          <h2 className="mb-3">Entrar</h2>
          <Btn variant="main" disabled={busy} onClick={signIn}>
            Entrar com Google
          </Btn>
        </motion.section>
      ) : auth && !isAdmin ? (
        <motion.section {...gateMotion} className="mt-4 rounded-xl border border-line bg-card p-4">
          <p>Você não tem permissão para mexer aqui.</p>
        </motion.section>
      ) : isAdmin && !show ? (
        <div className="grid gap-[18px] min-[861px]:grid-cols-[minmax(240px,320px)_minmax(0,1fr)]">
          <div className="grid content-start gap-2">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-14" />
            ))}
          </div>
          <Skeleton className="h-[420px]" />
        </div>
      ) : null}

      {ctx && (
        <AdminCtx.Provider value={ctx}>
          <ImportSection />
          {TABS.map((k) => (
            <motion.section
              key={k}
              role="tabpanel"
              id={`p-${k}`}
              aria-labelledby={`t-${k}`}
              hidden={k !== tab}
              initial={false}
              animate={k === tab ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
              transition={{ duration: 0.22 }}
            >
              {k === "campeonatos" && <TournamentsTab />}
              {k === "jogos" && <MatchesTab />}
              {k === "elenco" && <RosterTab />}
              {k === "posicionamento" && <PositionsTab />}
            </motion.section>
          ))}
        </AdminCtx.Provider>
      )}
    </>
  );
}

const gateMotion = { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 } } as const;

/* ---------- Importação inicial ---------- */
function ImportSection() {
  const { fb, data, say, oops, reload, setCurTour, setTourNew } = useAdmin();
  const [busy, setBusy] = useState(false);
  if (data.tours.length > 0 || data.players.length > 0) return null;
  const run = async () => {
    setBusy(true);
    try {
      const [team, ts] = (await Promise.all(
        ["team", "tournaments"].map((n) => fetch(`/data/${n}.json`, { cache: "no-cache" }).then((r) => r.json())),
      )) as [{ players: Player[] }, Tournament[]];
      const b = fb.writeBatch(fb.db);
      team.players.forEach((p, i) => {
        const { id, ...rest } = p;
        b.set(fb.doc(fb.db, "players", id), { ...rest, order: i });
      });
      ts.forEach((t) => {
        const { id, ...rest } = t;
        b.set(fb.doc(fb.db, "tournaments", id), { ...rest, matches: (t.matches || []).map((m) => ({ id: newId(), ...m })) });
      });
      await b.commit();
      setCurTour("");
      setTourNew(false);
      say("Elenco e campeonatos importados.");
      await reload();
    } catch (err) {
      oops(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <motion.section {...gateMotion} className="mb-4 rounded-xl border border-line bg-card p-4">
      <h2 className="mb-3">Começar</h2>
      <Btn variant="main" disabled={busy} onClick={run}>
        Importar elenco e campeonatos
      </Btn>
    </motion.section>
  );
}
