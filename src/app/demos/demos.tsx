"use client";

import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { fmtDate, load, norm, type Player } from "@/lib/tft";
import { ErrorBox, Skeleton, Tag, cx, rise, stagger } from "@/components/ui";
import { Select } from "@/components/select";
import { Viewer } from "./viewer";
import { getMatch, haystack, mapName, scoreParts, type DemoEntry, type MatchDoc } from "./data";

type State =
  | { status: "loading" }
  | { status: "ready"; index: DemoEntry[]; P: Record<string, Player> }
  | { status: "error"; error: Error };

const FIELD = "flex flex-col gap-1 text-sm font-semibold text-mute";

function ImportButton({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.97 }}
      className={cx("inline-flex min-h-11 items-center rounded-lg bg-brand px-4.5 font-bold text-[#111] hover:bg-brand-hi", className)}
    >
      Importar demo
    </motion.button>
  );
}

export function Demos() {
  const [s, setS] = useState<State>({ status: "loading" });
  const [q, setQ] = useState("");
  const [fm, setFm] = useState("");
  const [ft, setFt] = useState("");
  const [open, setOpen] = useState<{ match: MatchDoc; start: number } | null>(null);
  const [imp, setImp] = useState(false);

  // Abre o replay de uma partida; sem match.json, abre só com o resumo do índice.
  const openMatch = useCallback(async (index: DemoEntry[], id: string, n = 1) => {
    const entry = index.find((m) => m.id === id);
    if (!entry) return;
    let match: MatchDoc;
    try {
      match = await getMatch(id);
    } catch {
      match = { ...entry, players: [] };
    }
    setOpen({ match: { ...match, id }, start: n });
  }, []);

  useEffect(() => {
    let alive = true;
    Promise.all([
      load("team").catch(() => ({ players: [] as Player[] })),
      fetch("/data/demos/index.json", { cache: "no-cache" }).then((r) => (r.ok ? (r.json() as Promise<DemoEntry[]>) : [])),
    ])
      .then(([team, index]) => {
        if (!alive) return;
        setS({ status: "ready", index, P: Object.fromEntries(team.players.map((p) => [p.id, p])) });
        // Endereço antigo: #<id>-r<n> abre direto o replay.
        const [, id, n] = location.hash.match(/^#(.+)-r(\d+)$/) || [];
        if (id && index.some((m) => m.id === id)) openMatch(index, id, +n || 1);
      })
      .catch((error: Error) => alive && setS({ status: "error", error }));
    return () => {
      alive = false;
    };
  }, [openMatch]);

  const index = useMemo(() => (s.status === "ready" ? s.index : []), [s]);
  const maps = useMemo(() => [...new Set(index.map((m) => m.map))].sort(), [index]);
  const tours = useMemo(() => [...new Set(index.map((m) => m.tournament).filter((t): t is string => !!t))].sort(), [index]);
  const list = useMemo(() => {
    const nq = norm(q.trim());
    return index.filter((m) => (!fm || m.map === fm) && (!ft || m.tournament === ft) && (!nq || haystack(m).includes(nq)));
  }, [index, q, fm, ft]);

  if (s.status === "loading")
    return (
      <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3.5">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-[190px]" />
        ))}
      </div>
    );
  if (s.status === "error") return <ErrorBox error={s.error} />;

  const has = index.length > 0;

  return (
    <>
      {has && (
        <div className="mb-4 flex flex-wrap items-end gap-2.5">
          <div role="search" className="mb-1.5 flex flex-[1_1_600px] flex-wrap gap-2.5">
            <label className={cx(FIELD, "min-w-[200px] flex-[1_1_320px]")}>
              Buscar
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Adversário, campeonato, mapa ou data (ex.: 15/12)"
                autoComplete="off"
                className="min-h-11 rounded-lg border border-line bg-bg px-3 text-base font-normal text-ink transition-colors outline-none hover:border-brand/60 focus:border-brand"
              />
            </label>
            <div className={cx(FIELD, "min-w-[200px]")}>
              <span aria-hidden>Mapa</span>
              <Select
                label="Mapa"
                value={fm}
                onChange={setFm}
                options={[{ value: "", label: "Todos" }, ...maps.map((m) => ({ value: m, label: mapName(m) }))]}
                className="text-base font-normal text-ink"
              />
            </div>
            {!!tours.length && (
              <div className={cx(FIELD, "min-w-[200px]")}>
                <span aria-hidden>Campeonato</span>
                <Select
                  label="Campeonato"
                  value={ft}
                  onChange={setFt}
                  options={[{ value: "", label: "Todos" }, ...tours.map((t) => ({ value: t, label: t }))]}
                  className="text-base font-normal text-ink"
                />
              </div>
            )}
          </div>
          <ImportButton onClick={() => setImp(true)} className="ms-auto" />
        </div>
      )}

      {has && (
        <p className="mt-1.5 mb-3 text-sm text-mute" aria-live="polite">
          {`${list.length} de ${index.length} partida${index.length === 1 ? "" : "s"}`}
        </p>
      )}

      <motion.div initial="hidden" animate="show" variants={stagger} className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3.5">
        <AnimatePresence mode="popLayout">
          {!has ? (
            <motion.div key="empty" variants={rise} className="col-span-full rounded-[14px] border border-dashed border-line px-6 py-10 text-center text-mute">
              <p className="m-0">Nenhuma demo importada ainda.</p>
              <ImportButton onClick={() => setImp(true)} className="mx-auto mt-4" />
            </motion.div>
          ) : !list.length ? (
            <motion.div
              key="none"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="col-span-full rounded-[14px] border border-dashed border-line px-6 py-10 text-center text-mute"
            >
              Nenhuma partida encontrada com essa busca.
            </motion.div>
          ) : (
            list.map((m) => (
              <motion.div key={m.id} layout variants={rise} exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.15 } }}>
                <MatchCard m={m} onOpen={() => openMatch(index, m.id, 1)} />
              </motion.div>
            ))
          )}
        </AnimatePresence>
      </motion.div>

      <AnimatePresence>
        {imp && (
          <ImportModal
            onClose={() => setImp(false)}
            onDone={(id, idx) => {
              setS((x) => (x.status === "ready" ? { ...x, index: idx } : x));
              setImp(false);
              openMatch(idx, id, 1);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && <Viewer key={open.match.id} match={open.match} start={open.start} P={s.P} onClose={() => setOpen(null)} />}
      </AnimatePresence>
    </>
  );
}

function MatchCard({ m, onOpen }: { m: DemoEntry; onOpen: () => void }) {
  const [a, b] = scoreParts(m.score);
  return (
    <motion.button
      type="button"
      onClick={onOpen}
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.98 }}
      className="group relative flex h-full min-h-[190px] w-full flex-col gap-1.5 overflow-hidden rounded-[14px] border border-line bg-[#111418] p-4.5 text-left text-[#eceef1] transition-[border-color,box-shadow] duration-200 hover:border-brand hover:shadow-[0_12px_30px_-12px_rgba(252,96,0,.45)]"
    >
      <span
        aria-hidden
        className="absolute inset-0 bg-cover bg-center opacity-[.22] transition-[opacity,transform] duration-500 ease-out group-hover:scale-[1.06] group-hover:opacity-[.32]"
        style={{ backgroundImage: `url(/assets/maps/${m.map}.webp)` }}
      />
      <span className="relative text-[15px] font-bold tracking-[.06em] text-[#9aa4b1] uppercase">{mapName(m.map)}</span>
      <span className="relative font-display text-[32px] leading-none font-bold">
        {m.team || "TFT"} {a} × {b} {m.opponent}
      </span>
      {m.tournament && <span className="relative text-sm font-semibold text-[#d9dde3]">{m.tournament}</span>}
      <span className="relative text-[15px] text-[#9aa4b1]">
        {fmtDate(m.date)} · {m.rounds.length} rounds{" "}
        <Tag color={m.won ? "var(--color-win)" : "var(--color-loss)"} className="align-middle font-bold">
          {m.won ? "Vitória" : "Derrota"}
        </Tag>
      </span>
      <span className="relative mt-auto inline-flex min-h-11 items-center self-start rounded-lg bg-brand px-4.5 font-bold text-[#111] transition-colors group-hover:bg-brand-hi">
        Ver demo
      </span>
    </motion.button>
  );
}

/* ---------- Importar demo ---------- */
// O botão aparece para todos (pedido do capitão). O navegador não lê .dem; quem lê é o importador local
// (ferramentas/servidor_demos.py), ligado pelo "Abrir importador de demos.bat" no computador do capitão.
const HELPER = "http://127.0.0.1:8766";

type ImportResult = { ok?: boolean; erro?: string; resumo?: string; id?: string };

function ImportModal({ onClose, onDone }: { onClose: () => void; onDone: (id: string, index: DemoEntry[]) => void }) {
  const [busy, setBusy] = useState(false);
  const [prog, setProg] = useState<{ text: string; pct: number | null } | null>(null);
  const [err, setErr] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const alive = useRef(true);

  const close = () => {
    if (!busy) onClose();
  };
  const say = (text: string, pct: number | null = null) => setProg({ text, pct });
  const fail = (text: string) => {
    setErr(text);
    setProg(null);
    setBusy(false);
  };

  // Abre com o foco no arquivo; ao fechar, o foco volta para o botão que abriu.
  useEffect(() => {
    alive.current = true;
    const back = document.activeElement as HTMLElement | null;
    fileRef.current?.focus();
    return () => {
      alive.current = false;
      back?.focus?.();
    };
  }, []);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") close();
  });
  useEffect(() => {
    const h = (e: KeyboardEvent) => onKey(e);
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) return;
    setBusy(true);
    setErr("");
    say("Conectando ao importador…");
    try {
      const ctl = new AbortController();
      setTimeout(() => ctl.abort(), 2500);
      const st = (await fetch(`${HELPER}/status`, { signal: ctl.signal }).then((r) => r.json())) as { ocupado?: boolean };
      if (st.ocupado) return fail("O importador já está lendo outra demo. Espere terminar.");
    } catch {
      return fail('O importador não está ligado neste computador. Abra "Abrir importador de demos.bat" na pasta do projeto e tente de novo.');
    }
    // Só o arquivo: times, adversário e campeonato o importador descobre sozinho.
    // A data vai junto porque, no importador, o arquivo recebido ganha a data do envio.
    const params = new URLSearchParams({ nome: file.name, data: new Date(file.lastModified).toLocaleDateString("sv") });
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${HELPER}/importar?${params}`);
    xhr.upload.onprogress = (ev) => {
      if (!ev.lengthComputable) return;
      const p = Math.round((ev.loaded / ev.total) * 100);
      say(`Enviando a demo… ${p}%`, p);
    };
    xhr.upload.onload = () => say("Lendo a demo e publicando… (leva uns segundos)");
    xhr.onerror = () => fail("A conexão com o importador caiu. Confira a janela dele e tente de novo.");
    xhr.onload = async () => {
      let res: ImportResult = {};
      try {
        res = JSON.parse(xhr.responseText) as ImportResult;
      } catch {}
      if (!res.ok || !res.id) return fail(res.erro || `O importador respondeu com erro (${xhr.status}).`);
      say(`${res.resumo || "Demo importada"}. Esperando o site atualizar…`);
      // A publicação leva cerca de um minuto; quando a partida aparecer no índice, o replay abre.
      for (let i = 0; i < 40; i++) {
        await new Promise((r) => setTimeout(r, 8000));
        if (!alive.current) return;
        const idx = await fetch(`/data/demos/index.json?v=${Date.now()}`, { cache: "no-store" })
          .then((r) => r.json() as Promise<DemoEntry[]>)
          .catch(() => [] as DemoEntry[]);
        if (Array.isArray(idx) && idx.some((m) => m.id === res.id)) {
          setBusy(false);
          onDone(res.id, idx);
          return;
        }
      }
      setBusy(false);
      say("A demo foi publicada. Se ainda não apareceu, recarregue a página em instantes.", 100);
    };
    xhr.send(file);
  };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="impTitle"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={(e) => e.target === e.currentTarget && close()}
      className="fixed inset-0 z-[130] grid place-items-center bg-[rgba(5,6,8,.75)] p-4 backdrop-blur-sm"
    >
      <motion.form
        onSubmit={submit}
        initial={{ opacity: 0, scale: 0.95, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 8, transition: { duration: 0.15 } }}
        className="grid w-[min(560px,100%)] gap-3 rounded-[14px] border border-line bg-card p-5"
      >
        <h2 id="impTitle" className="text-[28px]">
          Importar demo
        </h2>
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-mute">
          Arquivo (.dem ou .dem.gz)
          <input
            ref={fileRef}
            type="file"
            accept=".dem,.gz"
            required
            className="min-h-11 rounded-lg border border-line bg-bg px-3 py-2 text-base font-normal text-ink outline-none file:me-3 file:rounded-md file:border-0 file:bg-card-hi file:px-3 file:py-1 file:font-semibold file:text-ink focus:border-brand"
          />
        </label>
        <AnimatePresence initial={false}>
          {prog && (
            <motion.div key="prog" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="grid gap-1.5 overflow-hidden">
              <div className="h-2 overflow-hidden rounded-lg bg-line">
                {prog.pct === null ? (
                  <motion.i
                    key="busy"
                    className="block h-full w-[35%] bg-brand"
                    initial={{ x: "-100%" }}
                    animate={{ x: "300%" }}
                    transition={{ repeat: Infinity, duration: 1.2, ease: "easeInOut" }}
                  />
                ) : (
                  <motion.i key="pct" className="block h-full bg-brand" initial={false} animate={{ width: `${prog.pct}%` }} transition={{ duration: 0.2 }} />
                )}
              </div>
              <span aria-live="polite">{prog.text}</span>
            </motion.div>
          )}
        </AnimatePresence>
        {err && (
          <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="rounded-lg bg-[#fde8e6] px-4 py-3 text-[#7a1610]">
            {err}
          </motion.p>
        )}
        <div className="flex gap-2">
          <motion.button
            type="submit"
            disabled={busy}
            whileTap={{ scale: 0.97 }}
            className="min-h-11 rounded-lg bg-brand px-5 font-bold text-[#111] hover:bg-brand-hi disabled:opacity-50"
          >
            Importar
          </motion.button>
          <button type="button" onClick={close} className="min-h-11 rounded-lg border border-line bg-bg px-4.5 font-semibold text-ink hover:border-brand">
            Cancelar
          </button>
        </div>
      </motion.form>
    </motion.div>
  );
}
