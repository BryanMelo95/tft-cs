"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { FORMAT_LABEL, byMatchDate, fmtDate, series, type Match, type MapScore, type Tournament } from "@/lib/tft";
import { Select } from "@/components/select";
import { cx } from "@/components/ui";
import {
  Btn,
  COL,
  DangerBtn,
  EDITOR,
  EMPTY,
  FIELD,
  Group,
  INPUT,
  M2,
  NUMBER,
  SPLIT_WIDE,
  Seg,
  formMotion,
  httpsOrEmpty,
  newId,
  num,
  useAdmin,
  useBusy,
  val,
  type Fb,
} from "./shared";

const MAPS_FOR: Record<string, number> = { md1: 1, md3: 3, md5: 5 };
const RES_TEXT = { v: "Vitória", d: "Derrota", e: "Empate" } as const;
const RES_BG = { v: "bg-win", d: "bg-loss", e: "bg-mute" } as const;
const FORMAT_OPTIONS = Object.entries(FORMAT_LABEL);

type Row = { map: string; us: string; them: string };
type Raw = { map: string; us: number | null; them: number | null };

// Linhas de mapa do formulário: tantas quanto o formato pede, mantendo o que já foi digitado.
const sizeRows = (fmt: string, list: Row[]): Row[] =>
  Array.from({ length: MAPS_FOR[fmt] || 1 }, (_, i) => list[i] || { map: "", us: "", them: "" });
const fromSeries = (list: MapScore[] = []): Row[] =>
  list.map((m) => ({
    map: m.map || "",
    us: Number.isFinite(m.us) ? String(m.us) : "",
    them: Number.isFinite(m.them) ? String(m.them) : "",
  }));
const readRaw = (rows: Row[]): Raw[] => rows.map((r) => ({ map: r.map.trim(), us: num(r.us.trim()), them: num(r.them.trim()) }));

// Linhas de mapa para salvar: ignora mapa vazio sem placar; exige os dois placares juntos.
const readMaps = (rows: Row[]) =>
  readRaw(rows).filter((m, i) => {
    if ((m.us === null) !== (m.them === null)) throw new Error(`Mapa ${i + 1}: preencha os dois placares, ou deixe os dois vazios.`);
    return m.map || m.us !== null;
  });

// Altera a lista de jogos dentro de uma transação.
const changeMatches = (fb: Fb, tourId: string, fn: (list: Match[]) => Match[]) =>
  fb.runTransaction(fb.db, async (tx) => {
    const ref = fb.doc(fb.db, "tournaments", tourId);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error("Esse campeonato não existe mais.");
    const list = ((snap.data().matches || []) as Match[]).map((x) => (x.id ? x : { ...x, id: newId() }));
    tx.update(ref, { matches: fn(list) });
  });

export function MatchesTab() {
  const { fb, data, curTour, setCurTour, matchMode, setMatchMode, say, reload } = useAdmin();
  const [busy, run] = useBusy();
  const [nonce, setNonce] = useState(0);
  const { tours, maps } = data;
  if (!tours.length) return <p className={EMPTY}>Crie um campeonato na aba Campeonatos para lançar os jogos.</p>;

  const t = tours.find((x) => x.id === curTour);
  const list = [...(t?.matches || [])].sort(byMatchDate);
  const m = matchMode && matchMode !== "new" ? list.find((x) => x.id === matchMode) || null : null;
  const mapName = (id?: string) => maps.find((x) => x.id === id)?.name || id || "A definir";

  const del = (id: string) =>
    run(`del-${id}`, async () => {
      await changeMatches(fb, t!.id, (ls) => ls.filter((x) => x.id !== id));
      if (matchMode === id) setMatchMode(null);
      say("Jogo excluído.");
      await reload();
    });

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className={cx(FIELD, "flex-[1_1_280px]")}>
          <span>Campeonato</span>
          <Select
            label="Campeonato"
            value={curTour}
            options={tours.map((x) => ({ value: x.id, label: x.name }))}
            onChange={(v) => {
              setCurTour(v);
              setMatchMode(null);
            }}
          />
        </div>
        <Btn
          variant="main"
          onClick={() => {
            setMatchMode("new");
            setNonce((n) => n + 1);
          }}
        >
          Lançar jogo
        </Btn>
      </div>
      <div className={matchMode ? SPLIT_WIDE : ""}>
        <motion.div layout className="grid gap-2.5">
          {list.length ? (
            <AnimatePresence initial={false}>
              {list.map((x) => {
                const s = series(x);
                const played = Number.isFinite(s.us);
                return (
                  <motion.div
                    key={x.id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -16, transition: { duration: 0.15 } }}
                    aria-current={x.id === matchMode}
                    className={cx(
                      "grid grid-cols-[110px_minmax(0,1fr)_auto_auto] items-center gap-x-4 gap-y-1.5 rounded-[10px] border bg-card px-3.5 py-3 transition-colors max-sm:grid-cols-[1fr_auto]",
                      x.id === matchMode ? "border-brand" : "border-line",
                    )}
                  >
                    <div className="max-sm:col-span-full">
                      <b className="block">{x.date ? fmtDate(x.date) : "Sem data"}</b>
                      <small className="text-sm text-mute">{x.time || ""}</small>
                    </div>
                    <div>
                      <span className="text-[17px] font-bold">TFT × {x.opponent}</span>
                      <span className="ms-1.5 inline-block rounded-[5px] border border-line px-1.5 align-middle text-xs font-bold text-mute">{FORMAT_LABEL[s.fmt]}</span>
                      <div className="text-sm text-mute">
                        {s.maps.length ? s.maps.map((mm) => `${mapName(mm.map)}${mm.r ? ` ${mm.us}–${mm.them}` : ""}`).join(" · ") : "Mapa a definir"}
                      </div>
                    </div>
                    <div className="font-display text-2xl font-bold whitespace-nowrap">
                      {played ? `${s.us} × ${s.them}` : "–"}
                      <small className="block font-sans text-xs font-semibold text-mute">{s.r ? RES_TEXT[s.r] : played ? "em andamento" : "a jogar"}</small>
                    </div>
                    <div className="flex gap-1.5 max-sm:col-span-full">
                      <Btn small onClick={() => setMatchMode(x.id!)}>
                        Editar
                      </Btn>
                      <DangerBtn small disabled={busy === `del-${x.id}`} onConfirm={() => del(x.id!)}>
                        Excluir
                      </DangerBtn>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          ) : (
            <p className={EMPTY}>Nenhum jogo lançado neste campeonato.</p>
          )}
        </motion.div>
        <AnimatePresence mode="wait">
          {matchMode && t && <MatchForm key={`${matchMode}-${curTour}-${nonce}`} t={t} m={m} />}
        </AnimatePresence>
      </div>
    </>
  );
}

function MatchForm({ t, m }: { t: Tournament; m: Match | null }) {
  const { fb, data, say, reload, setMatchMode } = useAdmin();
  const [busy, run] = useBusy();
  const ms = m ? series(m) : null;
  const [fmt, setFmt] = useState(ms?.fmt || "md1");
  const [rows, setRows] = useState<Row[]>(() => sizeRows(ms?.fmt || "md1", fromSeries(ms?.maps)));
  const ref = useRef<HTMLFormElement>(null);
  const opponent = useRef<HTMLInputElement>(null);
  const mapOptions = [{ value: "", label: "A definir" }, ...data.maps.map((x) => ({ value: x.id, label: x.name }))];

  // Novo jogo: cursor no adversário. Editar: o formulário aparece na tela.
  const editing = !!m;
  useEffect(() => {
    if (editing) ref.current?.scrollIntoView({ block: "start" });
    else opponent.current?.focus();
  }, [editing]);

  const setRow = (i: number, k: keyof Row, v: string) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: v } : r)));

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = e.currentTarget;
    const link = httpsOrEmpty(val(f, "link"));
    if (link === null) return say("O link da partida precisa começar com https://", true);
    let mapsList: Raw[];
    try {
      mapsList = readMaps(rows);
    } catch (err) {
      return say((err as Error).message, true);
    }
    const body = {
      date: val(f, "date"),
      time: val(f, "time"),
      opponent: val(f, "opponent"),
      format: val(f, "format"),
      // Mapa sem placar fica com us/them null no banco, como sempre foi.
      maps: mapsList as unknown as MapScore[],
      link,
      notes: val(f, "notes"),
      good: val(f, "good"),
      bad: val(f, "bad"),
    };
    const id = m?.id;
    run("save", async () => {
      // O formato novo substitui os campos antigos (map/us/them) de jogos importados.
      const clean = (x: Match) => {
        const { map: _map, us: _us, them: _them, ...rest } = x;
        void _map;
        void _us;
        void _them;
        return rest;
      };
      await changeMatches(fb, t.id, (ls) =>
        id ? ls.map((x) => (x.id === id ? { ...clean(x), ...body } : x)) : [...ls, { id: newId(), ...body }],
      );
      setMatchMode(null);
      say(id ? "Jogo salvo." : "Jogo lançado.");
      await reload();
    });
  };

  return (
    <motion.form ref={ref} {...formMotion} className={cx(EDITOR, "max-[860px]:mt-[18px]")} onSubmit={submit}>
      <h2 className="mb-1">{m ? `TFT × ${m.opponent}` : "Lançar jogo"}</h2>
      <p className="mb-1.5 text-mute">{t.name}</p>
      <Group legend="Jogo">
        <label className={`${FIELD} ${COL[6]}`}>
          Adversário
          <input ref={opponent} name="opponent" required maxLength={80} defaultValue={m?.opponent} placeholder="Nome do time adversário" className={INPUT} />
        </label>
        <label className={`${FIELD} ${COL[3]} ${M2}`}>
          Data
          <input name="date" type="date" required defaultValue={m?.date || t.date} className={INPUT} />
        </label>
        <label className={`${FIELD} ${COL[3]} ${M2}`}>
          Horário
          <input name="time" type="time" defaultValue={m?.time} className={INPUT} />
        </label>
        <div className={`${FIELD} ${COL[6]}`}>
          <span>Formato</span>
          <Seg
            name="format"
            label="Formato"
            options={FORMAT_OPTIONS}
            value={fmt}
            onChange={(v) => {
              setFmt(v);
              setRows((rs) => sizeRows(v, rs));
            }}
          />
        </div>
      </Group>
      <Group legend="Mapas e placar">
        <div className={`grid gap-2.5 ${COL[6]}`}>
          <AnimatePresence initial={false}>
            {rows.map((r, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="grid grid-cols-[minmax(0,1fr)_84px_20px_84px] items-end gap-2 max-[520px]:grid-cols-[minmax(0,1fr)_64px_14px_64px]"
              >
                <div className={FIELD}>
                  <span>Mapa {i + 1}</span>
                  <Select
                    label={`Mapa ${i + 1}`}
                    value={r.map}
                    options={
                      // Mapa salvo que saiu da lista: aparece com o próprio id, para a tela mostrar o que está no banco.
                      r.map && !mapOptions.some((o) => o.value === r.map) ? [...mapOptions, { value: r.map, label: r.map }] : mapOptions
                    }
                    onChange={(v) => setRow(i, "map", v)}
                  />
                </div>
                <label className={FIELD}>
                  TFT
                  <input
                    type="number"
                    min={0}
                    max={99}
                    inputMode="numeric"
                    placeholder="–"
                    value={r.us}
                    onChange={(e) => setRow(i, "us", e.target.value)}
                    className={cx(INPUT, NUMBER)}
                  />
                </label>
                <span aria-hidden className="self-center pt-[22px] text-center font-bold text-mute">
                  ×
                </span>
                <label className={FIELD}>
                  Adv.
                  <input
                    type="number"
                    min={0}
                    max={99}
                    inputMode="numeric"
                    placeholder="–"
                    value={r.them}
                    onChange={(e) => setRow(i, "them", e.target.value)}
                    className={cx(INPUT, NUMBER)}
                  />
                </label>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
        <Preview fmt={fmt} raw={readRaw(rows)} />
      </Group>
      <Group legend="Partida">
        <label className={`${FIELD} ${COL[6]}`}>
          Link da sala (FACEIT)
          <input name="link" type="url" placeholder="https://www.faceit.com/..." defaultValue={m?.link} className={INPUT} />
        </label>
      </Group>
      <Group legend="Análise">
        <label className={`${FIELD} ${COL[6]}`}>
          O que rolou
          <textarea name="notes" maxLength={2000} defaultValue={m?.notes} className={`${INPUT} min-h-[88px] resize-y`} />
        </label>
        <label className={`${FIELD} ${COL[3]}`}>
          Pontos positivos
          <textarea name="good" maxLength={2000} defaultValue={m?.good} className={`${INPUT} min-h-[88px] resize-y`} />
        </label>
        <label className={`${FIELD} ${COL[3]}`}>
          A melhorar
          <textarea name="bad" maxLength={2000} defaultValue={m?.bad} className={`${INPUT} min-h-[88px] resize-y`} />
        </label>
      </Group>
      <div className="mt-[18px] flex flex-wrap items-center gap-2">
        <Btn variant="main" type="submit" disabled={busy === "save"}>
          {m ? "Salvar jogo" : "Lançar jogo"}
        </Btn>
        <Btn onClick={() => setMatchMode(null)}>Cancelar</Btn>
      </div>
    </motion.form>
  );
}

// Placar da série enquanto digita.
function Preview({ fmt, raw }: { fmt: string; raw: Raw[] }) {
  const s = series({ format: fmt, maps: raw.filter((m) => m.us !== null && m.them !== null) as MapScore[] });
  const played = Number.isFinite(s.us);
  return (
    <div className={`flex items-center gap-3 rounded-[10px] border border-line bg-bg px-3.5 py-3 font-semibold ${COL[6]}`}>
      <motion.span key={played ? `${s.us}-${s.them}` : "none"} initial={{ scale: 0.9, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} className="font-display text-[28px] font-bold">
        {played ? `TFT ${s.us} × ${s.them}` : "TFT – × –"}
      </motion.span>
      {played && (
        <span>
          {s.r ? <b className={cx("rounded-[5px] px-2 py-px font-bold text-white", RES_BG[s.r])}>{RES_TEXT[s.r]}</b> : "série em andamento"}
        </span>
      )}
    </div>
  );
}
