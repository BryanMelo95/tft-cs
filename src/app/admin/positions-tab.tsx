"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { MAP_STATUS, inRotation, mapStatus, type GameMap, type Player, type Spot } from "@/lib/tft";
import { Avatar, Tag, cx } from "@/components/ui";
import { SideToggle } from "@/components/maps";
import {
  Btn,
  COL,
  EDITOR,
  EMPTY,
  FIELD,
  Group,
  INPUT,
  Item,
  SPLIT,
  Seg,
  clone,
  formMotion,
  useAdmin,
  useBusy,
  val,
  type Veto,
} from "./shared";

type SpawnTag = { side: string; x: number; y: number };

const VETO_OPTIONS = Object.entries(MAP_STATUS).map(([k, s]) => [k, s.label] as const);
const ROTATION_OPTIONS = [
  ["1", "Na rotação"],
  ["0", "Fora da rotação"],
] as const;
// Ordem do veto: cada mapa da rotação é Banir, Tentar banir, Manter (para sobrar) ou Fora do plano.
const ROLES = [
  ["ban", "Banir"],
  ["try", "Tentar banir"],
  ["keep", "Manter"],
  ["none", "Fora do plano"],
] as const;

const Thumb = ({ id }: { id: string }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img src={`/assets/maps/${id}.webp`} alt="" className="h-8 w-14 flex-none rounded-[5px] object-cover" />
);

export function PositionsTab() {
  const { fb, data, say, reload, posMap, setPosMap, drafts } = useAdmin();
  const [busy, run] = useBusy();
  const { maps, mapsInDb, missingMaps, vetoNotes } = data;

  if (!maps.length) return <p className={EMPTY}>Nenhum mapa encontrado.</p>;

  if (!mapsInDb) {
    const importMaps = () =>
      run("import", async () => {
        const b = fb.writeBatch(fb.db);
        maps.forEach((m, i) => {
          const { id, ...rest } = m;
          b.set(fb.doc(fb.db, "maps", id), { ...rest, order: i });
        });
        b.set(fb.doc(fb.db, "maps", "_veto"), vetoNotes);
        await b.commit();
        say("Mapas importados. Agora é só editar.");
        await reload();
      });
    return (
      <section className="rounded-xl border border-line bg-card p-4">
        <h2 className="mb-3">Trazer os mapas para o banco</h2>
        <Btn variant="main" disabled={busy === "import"} onClick={importMaps}>
          Importar mapas
        </Btn>
      </section>
    );
  }

  const cur = posMap === "__veto" || maps.some((m) => m.id === posMap) ? posMap : maps[0].id;
  const isDirty = (id: string) => !!drafts[id] && JSON.stringify(drafts[id]) !== JSON.stringify(maps.find((m) => m.id === id));
  const addMaps = () =>
    run("add", async () => {
      const b = fb.writeBatch(fb.db);
      missingMaps.forEach((m) => {
        const { id, ...rest } = m;
        b.set(fb.doc(fb.db, "maps", id), { ...rest, rotation: false });
      });
      await b.commit();
      say(`${missingMaps.map((m) => m.name).join(", ")} adicionados, fora da rotação.`);
      await reload();
    });

  return (
    <div className={SPLIT}>
      <div className="grid gap-2">
        {!!missingMaps.length && (
          <Btn variant="main" block disabled={busy === "add"} onClick={addMaps}>
            Adicionar {missingMaps.map((m) => m.name).join(", ")}
          </Btn>
        )}
        <Item group="pos" current={cur === "__veto"} onClick={() => setPosMap("__veto")}>
          <span className="min-w-0 flex-1">
            <b className="block leading-tight">Ordem do veto</b>
          </span>
        </Item>
        {maps.map((m) => {
          const d = drafts[m.id] || m;
          const st = mapStatus(d.status);
          return (
            <Item key={m.id} group="pos" current={m.id === cur} onClick={() => setPosMap(m.id)}>
              <Thumb id={m.id} />
              <span className="min-w-0 flex-1">
                <b className="block leading-tight">
                  {m.name}
                  <AnimatePresence>
                    {isDirty(m.id) && (
                      <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-sm font-normal text-mute">
                        {" "}
                        · não salvo
                      </motion.span>
                    )}
                  </AnimatePresence>
                </b>
                <small className="block text-sm text-mute">{inRotation(d) ? "Na rotação" : "Fora da rotação"}</small>
              </span>
              {st && <Tag color={st.k}>{st.short}</Tag>}
            </Item>
          );
        })}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        {cur === "__veto" ? <VetoEditor key="__veto" /> : <MapEditor key={cur} id={cur} dirty={isDirty(cur)} />}
      </AnimatePresence>
    </div>
  );
}

/* ---------- Editor do mapa ---------- */
function MapEditor({ id, dirty }: { id: string; dirty: boolean }) {
  const { fb, data, version, say, reload, posSide: side, setPosSide, drafts, setDrafts } = useAdmin();
  const [busy, run] = useBusy();
  const radar = useRef<HTMLDivElement>(null);
  const { maps, players, vetoNotes } = data;
  const saved = maps.find((m) => m.id === id)!;
  const d = drafts[id] || saved;
  const spots = (d[side] || []) as Spot[];
  const P = (pid: string) => players.find((p) => p.id === pid);
  const inMap = (pid: string) => spots.find((s) => s.p === pid);

  // Toda mudança vai para o rascunho do mapa, que fica até salvar ou descartar.
  const edit = (fn: (x: GameMap) => void) =>
    setDrafts((ds) => {
      const x = clone(ds[id] || saved);
      fn(x);
      return { ...ds, [id]: x };
    });
  const sideSpots = (x: GameMap) => (x[side] as Spot[] | undefined) || (x[side] = []);
  const editSpot = (pid: string, fn: (s: Spot) => void) =>
    edit((x) => {
      const s = sideSpots(x).find((y) => y.p === pid);
      if (s) fn(s);
    });

  const togglePlayer = (pid: string, on: boolean) =>
    edit((x) => {
      if (on) sideSpots(x).push({ p: pid, x: 50, y: 50, pos: "" });
      else x[side] = sideSpots(x).filter((s) => s.p !== pid);
    });

  const discard = () => {
    setDrafts((ds) => {
      const rest = { ...ds };
      delete rest[id];
      return rest;
    });
    say("Alterações descartadas.");
  };

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = e.currentTarget;
    const missing = spots
      .filter((s) => !String(s.pos || "").trim())
      .map((s) => P(s.p)?.name)
      .filter(Boolean);
    if (missing.length) return say(`Escreva a posição de ${missing.join(", ")} no ${side.toUpperCase()}.`, true);
    const veto = { pick: val(f, "vpick"), open: val(f, "vopen"), ban: val(f, "vban") };
    run("save", async () => {
      const x = clone(d);
      sideSpots(x);
      const { id: _id, ...rest } = x;
      void _id;
      const b = fb.writeBatch(fb.db);
      b.set(fb.doc(fb.db, "maps", id), rest);
      b.set(fb.doc(fb.db, "maps", "_veto"), veto, { merge: true });
      await b.commit();
      setDrafts((ds) => {
        const r = { ...ds };
        delete r[id];
        return r;
      });
      say(`${d.name} salvo. O site e o Livro de jogadas já usam as posições novas.`);
      await reload();
    });
  };

  return (
    <motion.form {...formMotion} className={EDITOR} onSubmit={submit}>
      <h2 className="mb-1">{d.name}</h2>
      <Group legend="Classificação">
        <div className={`${FIELD} ${COL[6]}`}>
          <Seg name="status" label="Classificação" options={VETO_OPTIONS} value={String(d.status || "")} onChange={(v) => edit((x) => (x.status = v))} />
        </div>
        <div className={`${FIELD} ${COL[6]}`}>
          <Seg
            name="rotation"
            label="Rotação"
            options={ROTATION_OPTIONS}
            value={inRotation(d) ? "1" : "0"}
            onChange={(v) => edit((x) => (x.rotation = v === "1"))}
          />
        </div>
      </Group>
      <Group legend="Posições">
        <div className={`${FIELD} ${COL[6]}`}>
          <SideToggle side={side} onChange={setPosSide} />
        </div>
        <div className={`grid items-start gap-3.5 min-[1101px]:grid-cols-[minmax(0,1fr)_minmax(240px,300px)] ${COL[6]}`}>
          <div ref={radar} className="relative aspect-square w-full max-w-[620px] touch-none overflow-hidden rounded-xl bg-radar select-none">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/assets/radars/${d.id}.webp`} alt="" draggable={false} className="pointer-events-none absolute inset-0 size-full" />
            {((d.tags || []) as SpawnTag[]).map((t, i) => (
              <b
                key={i}
                className={cx("absolute -translate-1/2 rounded-[5px] px-1.5 py-px text-xs font-bold text-white", t.side === "tr" ? "bg-tr" : "bg-ct")}
                style={{ left: `${+t.x}%`, top: `${+t.y}%` }}
              >
                {String(t.side).toUpperCase()}
              </b>
            ))}
            <AnimatePresence>
              {spots
                .filter((s) => P(s.p))
                .map((s) => (
                  <Marker
                    key={`${side}-${s.p}`}
                    s={s}
                    p={P(s.p)!}
                    radar={radar}
                    onDrop={(x, y) =>
                      editSpot(s.p, (sp) => {
                        sp.x = x;
                        sp.y = y;
                      })
                    }
                  />
                ))}
            </AnimatePresence>
          </div>
          <div className="grid gap-1.5">
            {players.map((p) => {
              const s = inMap(p.id);
              return (
                <motion.div
                  key={p.id}
                  layout
                  className={cx("grid gap-1.5 rounded-[10px] border bg-bg px-2.5 py-2 transition-colors", s ? "border-brand" : "border-line")}
                >
                  <label className="flex min-h-9 cursor-pointer items-center gap-2 font-semibold text-ink">
                    <input type="checkbox" checked={!!s} onChange={(e) => togglePlayer(p.id, e.target.checked)} className="size-[18px] accent-brand" />
                    <Avatar p={p} size={28} />
                    <b>{p.name}</b>
                  </label>
                  <AnimatePresence initial={false}>
                    {s && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="grid gap-1.5 overflow-hidden"
                      >
                        <input
                          maxLength={60}
                          value={s.pos || ""}
                          onChange={(e) => {
                            const v = e.target.value;
                            editSpot(p.id, (sp) => (sp.pos = v));
                          }}
                          placeholder="Posição (ex.: B fixo)"
                          aria-label={`Posição de ${p.name}`}
                          className="min-h-10 w-full rounded-lg border border-line bg-card px-2.5 py-1.5 text-[15px] text-ink outline-none focus:border-brand"
                        />
                        <label className="flex min-h-7 cursor-pointer items-center gap-2 text-sm font-semibold text-mute">
                          <input
                            type="checkbox"
                            checked={!!s.rotacao}
                            onChange={(e) => {
                              const on = e.target.checked;
                              editSpot(p.id, (sp) => {
                                if (on) sp.rotacao = true;
                                else delete sp.rotacao;
                              });
                            }}
                            className="size-[18px] accent-brand"
                          />
                          Rotação
                        </label>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </div>
        </div>
        <label className={`${FIELD} ${COL[6]}`}>
          Observação deste lado
          <textarea
            name="note"
            maxLength={600}
            value={String(d[`note_${side}`] || "")}
            onChange={(e) => {
              const v = e.target.value;
              edit((x) => (x[`note_${side}`] = v));
            }}
            className={`${INPUT} min-h-[88px] resize-y`}
          />
        </label>
      </Group>
      <Group legend="Observações do veto (valem para todos os mapas)">
        <VetoNote key={`p-${version}`} name="vpick" label="Pick" value={vetoNotes.pick} />
        <VetoNote key={`o-${version}`} name="vopen" label="Em aberto" value={vetoNotes.open} />
        <VetoNote key={`b-${version}`} name="vban" label="Ban" value={vetoNotes.ban} />
      </Group>
      <div className="mt-[18px] flex flex-wrap items-center gap-2">
        <Btn variant="main" type="submit" disabled={busy === "save"}>
          Salvar {d.name}
        </Btn>
        <Btn disabled={!dirty} onClick={discard}>
          Descartar alterações
        </Btn>
      </div>
    </motion.form>
  );
}

function VetoNote({ name, label, value }: { name: string; label: string; value: string }) {
  return (
    <label className={`${FIELD} ${COL[2]}`}>
      {label}
      <input name={name} maxLength={200} defaultValue={value} className={INPUT} />
    </label>
  );
}

// Player no radar: arrasta com o mouse ou o dedo; a posição (x/y em % do radar) vai para o rascunho ao soltar.
function Marker({
  s,
  p,
  radar,
  onDrop,
}: {
  s: Spot;
  p: Player;
  radar: React.RefObject<HTMLDivElement | null>;
  onDrop: (x: number, y: number) => void;
}) {
  const [drag, setDrag] = useState<{ x: number; y: number; moved: boolean } | null>(null);
  const x = drag ? drag.x : +s.x;
  const y = drag ? drag.y : +s.y;

  const move = (e: React.PointerEvent) => {
    if (!drag || !radar.current) return;
    const r = radar.current.getBoundingClientRect();
    setDrag({
      x: Math.min(98, Math.max(2, ((e.clientX - r.left) / r.width) * 100)),
      y: Math.min(98, Math.max(2, ((e.clientY - r.top) / r.height) * 100)),
      moved: true,
    });
  };
  const stop = () => {
    if (!drag) return;
    if (drag.moved) onDrop(Math.round(drag.x * 10) / 10, Math.round(drag.y * 10) / 10);
    setDrag(null);
  };

  return (
    <motion.div
      title="Arraste para mudar a posição"
      initial={{ opacity: 0, scale: 0.4 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.4 }}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        setDrag({ x: +s.x, y: +s.y, moved: false });
      }}
      onPointerMove={move}
      onPointerUp={stop}
      onPointerCancel={stop}
      className={cx("absolute flex -translate-1/2 touch-none flex-col items-center gap-0.5", drag ? "z-10 cursor-grabbing" : "cursor-grab")}
      style={{ left: `${x}%`, top: `${y}%` }}
    >
      <motion.span
        animate={{ scale: drag ? 1.2 : 1 }}
        whileHover={{ scale: drag ? 1.2 : 1.08 }}
        className={cx("rounded-full shadow-[0_2px_6px_rgba(0,0,0,.6)]", s.rotacao && "outline-2 outline-offset-[3px] outline-[#f2c623] outline-dashed")}
      >
        <Avatar p={p} size={32} className="pointer-events-none" />
      </motion.span>
      <span className="rounded-[5px] bg-[rgba(10,12,15,.85)] px-1.5 text-xs font-semibold whitespace-nowrap text-white">{p.name}</span>
    </motion.div>
  );
}

/* ---------- Ordem do veto ---------- */
function VetoEditor() {
  const { fb, data, say, reload, vetoDraft, setVetoDraft } = useAdmin();
  const [busy, run] = useBusy();
  const { maps, vetoPlan } = data;
  const d = vetoDraft || vetoPlan;
  const rot = maps.filter(inRotation);
  const inRot = (id: string) => rot.some((m) => m.id === id);
  const role = (id: string) => (d.keep.includes(id) ? "keep" : d.banOrder.find((s) => s.map === id)?.mode || "none");
  const ordered = [
    ...d.banOrder.map((s) => s.map).filter(inRot),
    ...d.keep.filter(inRot),
    ...rot.map((m) => m.id).filter((id) => role(id) === "none"),
  ];
  const name = (id: string) => maps.find((m) => m.id === id)?.name || id;
  const dirty = JSON.stringify(d) !== JSON.stringify(vetoPlan);

  const change = (fn: (x: Veto) => void) => {
    const x = clone(d);
    fn(x);
    setVetoDraft(x);
  };
  const setRole = (id: string, r: string) =>
    change((x) => {
      x.keep = x.keep.filter((k) => k !== id);
      const at = x.banOrder.findIndex((s) => s.map === id);
      if (r === "ban" || r === "try") {
        if (at >= 0) x.banOrder[at].mode = r;
        else x.banOrder.push({ map: id, mode: r });
      } else {
        if (at >= 0) x.banOrder.splice(at, 1);
        if (r === "keep") x.keep.push(id);
      }
    });
  const swap = (id: string, dir: -1 | 1) =>
    change((x) => {
      const i = x.banOrder.findIndex((s) => s.map === id);
      const j = i + dir;
      if (j >= 0 && j < x.banOrder.length) [x.banOrder[i], x.banOrder[j]] = [x.banOrder[j], x.banOrder[i]];
    });
  const save = () =>
    run("save", async () => {
      await fb.setDoc(fb.doc(fb.db, "maps", "_veto"), { banOrder: d.banOrder, keep: d.keep }, { merge: true });
      say("Ordem do veto salva. O Livro de jogadas já mostra a nova ordem.");
      await reload();
    });

  return (
    <motion.div {...formMotion} className={EDITOR}>
      <h2 className="mb-1">Ordem do veto</h2>
      <div className="mt-3 grid gap-2">
        {ordered.map((id) => {
          const i = d.banOrder.findIndex((s) => s.map === id);
          return (
            <motion.div
              key={id}
              layout
              transition={{ type: "spring", stiffness: 420, damping: 34 }}
              className="flex flex-wrap items-center gap-x-3 gap-y-2.5 rounded-[10px] border border-line bg-bg px-3 py-2.5"
            >
              <span className={cx("grid size-7 place-items-center rounded-full font-bold text-[#111]", i >= 0 && "bg-brand")}>{i >= 0 ? i + 1 : ""}</span>
              <Thumb id={id} />
              <b className="min-w-[110px] text-[17px]">{name(id)}</b>
              <Seg name={`role-${id}`} label={name(id)} small options={ROLES} value={role(id)} onChange={(v) => setRole(id, v)} />
              {i >= 0 && (
                <span className="ms-auto flex gap-1.5">
                  <Btn small disabled={i === 0} onClick={() => swap(id, -1)}>
                    Subir
                  </Btn>
                  <Btn small disabled={i === d.banOrder.length - 1} onClick={() => swap(id, 1)}>
                    Descer
                  </Btn>
                </span>
              )}
            </motion.div>
          );
        })}
      </div>
      <div className="mt-[18px] flex flex-wrap items-center gap-2">
        <Btn variant="main" disabled={!dirty || busy === "save"} onClick={save}>
          Salvar ordem do veto
        </Btn>
        <Btn disabled={!dirty} onClick={() => setVetoDraft(null)}>
          Descartar alterações
        </Btn>
      </div>
    </motion.div>
  );
}
