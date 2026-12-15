"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useData } from "@/lib/use-data";
import { poolFirst, readCollection, type GameMap } from "@/lib/tft";
import { KIND, kindOf, parseBoard, sideOf, type Kind, type Side, type Tactic } from "@/lib/tactics";
import { ErrorBox, cx } from "@/components/ui";
import { MapCard, MapTag, SideToggle } from "@/components/maps";
import { Engine, type Tool } from "./engine";
import { COLORS, ICON, TOOLS } from "./icons";

const ACT = "min-h-10 rounded-lg border border-[#2a2f36] bg-[#15181c] px-3 text-sm font-semibold text-[#d9dde3] transition-colors hover:border-brand";
const PRIMARY = "min-h-10 rounded-lg border border-brand bg-brand px-3 text-sm font-bold text-[#111] transition-colors hover:bg-brand-hi";

// Lousa em dois modos:
// - "mesa" (Mesa tática): rabiscar ideias ao vivo, todo mundo nascendo no spawn; não salva nada.
// - "jogada" (Livro de jogadas > Desenhar tática): um mapa, peças nas posições combinadas, salva no livro.
//   Para editar, a tática vem do livro (livro/desenhar?t=<id>#<mapa>-<lado>) e a tela entra em edição.
export function Board({ mode }: { mode: "mesa" | "jogada" }) {
  const mesa = mode === "mesa";
  const s = useData("team", "maps");
  const stage = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine | null>(null);
  const opened = useRef(false);

  const [mapId, setMapId] = useState("");
  const [side, setSide] = useState<Side>("ct");
  const [tool, setToolState] = useState<Tool>("pen");
  const [color, setColorState] = useState(COLORS[0][0]);
  const [zoom, setZoom] = useState(1);
  const [status, setStatus] = useState({ text: "", n: 0 });
  const [full, setFull] = useState(false);
  const [editing, setEditing] = useState<Tactic | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);

  const say = useCallback((text: string) => setStatus((x) => ({ text, n: x.n + 1 })), []);
  useEffect(() => {
    if (!status.text) return;
    const t = setTimeout(() => setStatus((x) => ({ ...x, text: "" })), 3000);
    return () => clearTimeout(t);
  }, [status]);

  const MAPS = s.status === "ready" ? poolFirst(s.data.maps.maps) : [];
  const cur = MAPS.find((m) => m.id === mapId);

  // O motor nasce com o canvas e morre com a página.
  useEffect(() => {
    if (!canvas.current || !wrap.current) return;
    const e = new Engine(
      canvas.current,
      wrap.current,
      { status: say, zoom: setZoom, change: () => {} },
      mesa ? { storage: "tft-mesa", start: "spawn" } : { storage: "tft-tatico", start: "spots" },
    );
    e.setTool("pen");
    e.setColor(COLORS[0][0]);
    engine.current = e;
    return () => e.destroy();
  }, [say, mesa]);

  const open = useCallback(
    (m: GameMap | null, sd: Side) => {
      engine.current?.open(m, sd);
      setMapId(m?.id || "");
      setSide(sd);
      setEditing(null);
      setSaveOpen(false);
      if (m) history.replaceState(null, "", `${location.pathname}#${m.id}-${sd}`);
    },
    [],
  );

  // Primeira abertura: o endereço manda. Na mesa, sem nada nele, vale o mapa escolhido no Posicionamento; senão, nenhum.
  useEffect(() => {
    if (s.status !== "ready" || !engine.current || opened.current) return;
    opened.current = true;
    // Lido antes de abrir o mapa, que reescreve o endereço.
    const want = mesa ? null : new URLSearchParams(location.search).get("t");
    const maps = poolFirst(s.data.maps.maps);
    engine.current.setPlayers(Object.fromEntries(s.data.team.players.map((p) => [p.id, p])));
    let pick = location.hash.slice(1);
    if (!pick && mesa)
      try {
        pick = sessionStorage.getItem("tft-pos") || "";
      } catch {}
    const [h, hs] = pick.split("-");
    const sd: Side = hs === "tr" ? "tr" : "ct";
    const m = maps.find((x) => x.id === h) || null;
    open(m, sd);
    if (!m) setSide(sd);

    // Vindo do Livro tático: abre a tática pedida já em edição.
    if (want)
      readCollection<Tactic>("tactics")
        .then((list) => {
          const t = list.find((x) => x.id === want);
          if (!t) return say("Essa tática não existe mais no livro.");
          const tm = maps.find((x) => x.id === t.map) || null;
          open(tm, sideOf(t));
          engine.current?.apply(parseBoard(t));
          setEditing(t);
        })
        .catch((err: Error) => say(err.message))
        .finally(() => history.replaceState(null, "", `${location.pathname}${location.hash}`));
  }, [s, open, say, mesa]);

  const setTool = useCallback((t: Tool) => {
    setToolState(t);
    engine.current?.setTool(t);
  }, []);
  const setColor = (c: string) => {
    setColorState(c);
    engine.current?.setColor(c);
  };
  const toggleFull = useCallback(() => {
    const p = document.fullscreenElement ? document.exitFullscreen() : stage.current?.requestFullscreen();
    p?.catch(() => {});
  }, []);

  useEffect(() => {
    const onFs = () => {
      setFull(!!document.fullscreenElement);
      requestAnimationFrame(() => engine.current?.resize());
    };
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  // Atalhos: V mover, D desenhar, S seta, E apagar, 1-4 utilitárias, Backspace apaga o último,
  // Ctrl+Z desfaz, F tela cheia, 0 volta o zoom.
  useEffect(() => {
    const KEYS = Object.fromEntries(TOOLS.map(([id, k]) => [k.toLowerCase(), id]));
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, select, [contenteditable]")) return;
      const en = engine.current;
      if (!en) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        return en.undo();
      }
      if (e.key === "Backspace" || e.key === "Delete") {
        e.preventDefault();
        return en.deleteLast();
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (KEYS[k]) {
        e.preventDefault();
        setTool(KEYS[k]);
      } else if (k === "f") {
        e.preventDefault();
        toggleFull();
      } else if (k === "0") {
        e.preventDefault();
        en.resetZoom();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [setTool, toggleFull]);

  // Faixa de edição e formulário mudam a altura livre: a lousa se ajusta depois da animação.
  useEffect(() => {
    const t = setTimeout(() => engine.current?.resize(), 380);
    return () => clearTimeout(t);
  }, [editing, saveOpen]);

  const startSave = () => {
    const en = engine.current;
    if (!en?.state) return say("Escolha um mapa.");
    if (!en.hasDrawing) return say("Desenhe a ideia antes de salvar a tática.");
    setSaveOpen(true);
  };

  if (s.status === "error") return <ErrorBox error={s.error} />;

  return (
    <div
      ref={stage}
      className={cx(
        "grid min-h-[calc(100dvh-var(--head)-20px)] content-start gap-3.5 rounded-xl bg-band p-3 text-[#eceef1] max-[1000px]:p-2 [&:fullscreen]:h-dvh [&:fullscreen]:rounded-none [&:fullscreen]:px-4",
        mesa ? "min-[1001px]:grid-cols-[220px_minmax(0,1fr)_88px]" : "min-[1001px]:grid-cols-[minmax(0,1fr)_88px]",
      )}
    >
      {/* Mapas (só na mesa; a jogada é sempre de um mapa) */}
      {mesa && (
      <nav
        role="tablist"
        aria-label="Mapa"
        className="grid content-start gap-1.5 max-[1000px]:auto-cols-[170px] max-[1000px]:grid-flow-col max-[1000px]:overflow-x-auto min-[1001px]:max-h-[calc(100dvh-var(--head)-44px)] min-[1001px]:overflow-y-auto min-[1001px]:pe-1 in-[:fullscreen]:max-h-[calc(100dvh-24px)]"
      >
        {s.status === "loading"
          ? Array.from({ length: 8 }, (_, i) => <div key={i} className="h-14 animate-pulse rounded-[10px] bg-[#15181c]" />)
          : MAPS.map((m) => <MapCard key={m.id} m={m} group="mesa" selected={m.id === mapId} onSelect={() => open(m, side)} />)}
      </nav>
      )}

      {/* Barra de cima e lousa */}
      <div className="flex min-w-0 flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-center gap-2">
          {!mesa && (
            <div className="me-auto flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <Link href={mapId ? `/livro#${mapId}` : "/livro"} className={ACT + " inline-flex items-center"}>
                Voltar ao livro de jogadas
              </Link>
              {cur && (
                <>
                  <h2 className="text-[26px]">{cur.name}</h2>
                  <MapTag m={cur} className="text-xs" />
                </>
              )}
            </div>
          )}
          <SideToggle dark compact side={side} onChange={(sd) => (mapId ? open(MAPS.find((m) => m.id === mapId)!, sd) : setSide(sd))} />
          <div className="flex flex-wrap justify-center gap-1.5">
            {!mesa && (
              <motion.button type="button" className={PRIMARY} whileTap={{ scale: 0.95 }} onClick={startSave}>
                {editing ? "Salvar edição" : "Salvar tática"}
              </motion.button>
            )}
            <Act onClick={() => engine.current?.deleteLast()} title="Backspace">Apagar último ⌫</Act>
            <Act onClick={() => engine.current?.undo()} title="Ctrl+Z">Desfazer</Act>
            <Act onClick={() => engine.current?.clear()}>Limpar desenhos</Act>
            <Act onClick={() => engine.current?.reset()}>Restaurar posições</Act>
            <Act onClick={() => engine.current?.png(`tft-${mapId}-${side}.png`)}>Baixar imagem</Act>
            <Act onClick={toggleFull} title="F">{full ? "Sair da tela cheia" : "Tela cheia"}</Act>
            <AnimatePresence>
              {zoom > 1.001 && (
                <motion.button
                  type="button"
                  title="0"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  onClick={() => engine.current?.resetZoom()}
                  className={cx(ACT, "border-brand text-white tabular-nums")}
                >
                  Zoom {Math.round(zoom * 100)}% · voltar ao normal
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        </div>

        <AnimatePresence>
          {editing && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="flex flex-wrap items-center justify-center gap-2.5 rounded-[10px] border border-brand bg-[#2a1b10] px-3 py-2 font-semibold text-[#ffd9bf]">
                Editando a tática <b className="text-white">{editing.name}</b>
                <Act
                  onClick={() => {
                    setEditing(null);
                    setSaveOpen(false);
                    say("Fora da edição. Salvar agora cria uma tática nova.");
                  }}
                >
                  Sair da edição
                </Act>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {saveOpen && (
            <SaveBox
              key={editing?.id || "new"}
              editing={editing}
              onCancel={() => setSaveOpen(false)}
              onSaved={(t, msg) => {
                setEditing(t);
                setSaveOpen(false);
                say(msg);
              }}
              onError={say}
              collect={() => ({ map: mapId, side, board: JSON.stringify(engine.current?.boardData || {}) })}
            />
          )}
        </AnimatePresence>

        <div ref={wrap} className="relative flex justify-center">
          <canvas
            ref={canvas}
            role="img"
            aria-label={mapId ? `Lousa da ${MAPS.find((m) => m.id === mapId)?.name}, TFT de ${side.toUpperCase()}` : "Lousa sem mapa escolhido"}
            className="block cursor-crosshair touch-none rounded-xl bg-radar [&.erase]:cursor-not-allowed [&.grab]:cursor-grab [&.grabbing]:cursor-grabbing [&.pan]:cursor-move"
          />
          {/* Jogada sem mapa no endereço: escolhe o mapa aqui. */}
          <AnimatePresence>
            {!mesa && !mapId && s.status === "ready" && (
              <motion.div
                role="tablist"
                aria-label="Mapa"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 grid content-center justify-center gap-2 p-6 [grid-template-columns:repeat(auto-fill,minmax(200px,240px))]"
              >
                {MAPS.map((m) => (
                  <MapCard key={m.id} m={m} group="jogada" selected={false} onSelect={() => open(m, side)} />
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <AnimatePresence mode="wait">
          <motion.p
            key={status.n}
            aria-live="polite"
            className="min-h-[18px] text-[13px] text-[#8b939e]"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: status.text ? 1 : 0, y: 0 }}
            exit={{ opacity: 0 }}
          >
            {status.text}
          </motion.p>
        </AnimatePresence>
      </div>

      {/* Ferramentas */}
      <div
        role="toolbar"
        aria-label="Ferramentas"
        className="flex flex-col gap-1.5 self-start max-[1000px]:-order-1 max-[1000px]:flex-row max-[1000px]:overflow-x-auto"
      >
        {[TOOLS.slice(0, 4), TOOLS.slice(4)].map((grp, gi) => (
          <div key={gi} className="flex flex-col gap-1.5 border-b border-[#2a2f36] pb-2 max-[1000px]:flex-none max-[1000px]:flex-row max-[1000px]:border-r max-[1000px]:border-b-0 max-[1000px]:pe-1.5 max-[1000px]:pb-0">
            {grp.map(([id, k, label]) => (
              <motion.button
                key={id}
                type="button"
                aria-pressed={tool === id}
                title={`${label} (${k})`}
                onClick={() => setTool(id)}
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.92 }}
                className={cx(
                  "relative flex min-h-[58px] w-full flex-col items-center justify-center gap-0.5 rounded-[10px] border px-1 py-1.5 text-xs leading-tight font-semibold transition-colors max-[1000px]:w-[62px] max-[1000px]:flex-none",
                  tool === id ? "border-brand text-[#111]" : "border-[#2a2f36] bg-[#15181c] text-[#d9dde3] hover:border-brand",
                )}
              >
                {tool === id && <motion.span layoutId="tool-pill" className="absolute inset-0 rounded-[9px] bg-brand" />}
                <span className="relative size-6 [&>svg]:size-6">{ICON[id]}</span>
                <span className="relative">{label}</span>
                <kbd className={cx("absolute top-[3px] right-[5px] font-sans text-[11px] font-bold", tool === id ? "text-[#3a1a00]" : "text-[#8b939e]")}>{k}</kbd>
              </motion.button>
            ))}
          </div>
        ))}
        <div role="group" aria-label="Cor do desenho" className="grid grid-cols-3 gap-1.5 max-[1000px]:flex-none max-[1000px]:grid-cols-[repeat(6,28px)]">
          {COLORS.map(([c, label]) => (
            <motion.button
              key={c}
              type="button"
              aria-label={label}
              aria-pressed={color === c}
              onClick={() => setColor(c)}
              whileHover={{ scale: 1.15 }}
              whileTap={{ scale: 0.9 }}
              animate={{ scale: color === c ? 1.08 : 1 }}
              style={{ background: c }}
              className={cx(
                "aspect-square min-h-6 w-full rounded-full border-2",
                color === c ? "border-white shadow-[0_0_0_2px_var(--color-brand)]" : "border-[#2a2f36]",
              )}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function Act({ children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <motion.button type="button" whileTap={{ scale: 0.95 }} className={ACT} {...(rest as object)}>
      {children}
    </motion.button>
  );
}

// Formulário de salvar: nome, classe e observação. Em edição já vem preenchido.
function SaveBox({
  editing,
  onCancel,
  onSaved,
  onError,
  collect,
}: {
  editing: Tactic | null;
  onCancel: () => void;
  onSaved: (t: Tactic, msg: string) => void;
  onError: (msg: string) => void;
  collect: () => { map: string; side: Side; board: string };
}) {
  const [name, setName] = useState(editing?.name || "");
  const [notes, setNotes] = useState(editing?.notes || "");
  const [kind, setKind] = useState<Kind>(editing ? kindOf(editing) : "armada");
  const [busy, setBusy] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  useEffect(() => nameRef.current?.focus(), []);

  const persist = async (asNew: boolean) => {
    const n = name.trim();
    if (!n) return nameRef.current?.focus();
    const data = { name: n, notes: notes.trim(), kind, ...collect() };
    setBusy(true);
    try {
      const fb = await import("@/lib/firebase");
      await fb.adminSession();
      if (editing && !asNew) {
        const updatedAt = new Date().toISOString();
        await fb.updateDoc(fb.doc(fb.db, "tactics", editing.id), { ...data, updatedAt });
        onSaved({ ...editing, ...data, updatedAt }, `Edição de "${n}" salva no livro.`);
      } else {
        const ref = fb.doc(fb.collection(fb.db, "tactics"));
        const created = { ...data, createdAt: new Date().toISOString() };
        await fb.setDoc(ref, created);
        onSaved({ id: ref.id, ...created }, `Tática "${n}" salva no livro.`);
      }
    } catch (err) {
      const e = err as { code?: string; message?: string };
      onError(e.code === "auth/popup-closed-by-user" ? "Login cancelado. Nada foi salvo." : e.message || "Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  };

  const field = "min-h-10 rounded-lg border border-[#2a2f36] bg-[#0d0f12] px-2.5 text-[15px] text-[#eceef1] outline-none focus:border-brand";
  const label = "flex flex-col gap-1 text-[13px] font-semibold text-[#9aa4b1]";

  return (
    <motion.form
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      className="overflow-hidden"
      onSubmit={(e) => {
        e.preventDefault();
        persist(false);
      }}
    >
      <div className="flex flex-wrap items-end gap-2 rounded-[10px] border border-brand bg-[#15181c] p-2.5">
        <label className={cx(label, "min-w-[220px]")}>
          Nome da tática
          <input ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required placeholder="Ex.: Execução B com 3 smokes" autoComplete="off" className={field} />
        </label>
        <div role="radiogroup" aria-label="Classe" className="flex overflow-hidden rounded-lg border border-[#2a2f36]">
          {(Object.keys(KIND) as Kind[]).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => setKind(k)}
              className={cx("relative min-h-10 px-3 text-sm font-semibold transition-colors", kind === k ? "text-[#111]" : "bg-[#15181c] text-[#d9dde3] hover:bg-[#1c2026]")}
            >
              {kind === k && <motion.span layoutId="kind-pill" className="absolute inset-0 bg-brand" />}
              <span className="relative">{KIND[k]}</span>
            </button>
          ))}
        </div>
        <label className={cx(label, "min-w-[220px] flex-[1_1_260px]")}>
          Observação
          <input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={400} autoComplete="off" className={field} />
        </label>
        <button type="submit" disabled={busy} className={cx(PRIMARY, "disabled:opacity-60")}>
          {editing ? "Salvar edição" : "Salvar no livro"}
        </button>
        {editing && (
          <button type="button" disabled={busy} onClick={() => persist(true)} className={cx(ACT, "disabled:opacity-60")}>
            Salvar como nova
          </button>
        )}
        <button type="button" onClick={onCancel} className={ACT}>
          Cancelar
        </button>
      </div>
    </motion.form>
  );
}
