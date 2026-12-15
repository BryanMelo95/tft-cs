"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { TOURNAMENT_STATUS, fmtDate, period, type Tournament } from "@/lib/tft";
import { Avatar, Tag } from "@/components/ui";
import {
  Btn,
  COL,
  DangerBtn,
  EDITOR,
  FIELD,
  Group,
  INPUT,
  Item,
  M2,
  SPLIT,
  Seg,
  formMotion,
  httpsOrEmpty,
  newId,
  slug,
  useAdmin,
  useBusy,
  val,
} from "./shared";

const STATUS_OPTIONS = Object.entries(TOURNAMENT_STATUS).map(([k, s]) => [k, s.label] as const);

export function TournamentsTab() {
  const { data, version, curTour, setCurTour, tourNew, setTourNew, setMatchMode } = useAdmin();
  const [nonce, setNonce] = useState(0);
  const { tours } = data;
  const t = tourNew ? null : tours.find((x) => x.id === curTour) || null;

  return (
    <div className={SPLIT}>
      <div className="grid gap-2">
        <Btn
          variant="main"
          block
          onClick={() => {
            setTourNew(true);
            setNonce((n) => n + 1);
          }}
        >
          Novo campeonato
        </Btn>
        {tours.map((x) => {
          const n = (x.matches || []).length;
          const st = x.status ? TOURNAMENT_STATUS[x.status] : null;
          return (
            <Item
              key={x.id}
              group="tours"
              current={!tourNew && x.id === curTour}
              onClick={() => {
                setTourNew(false);
                setCurTour(x.id);
                setMatchMode(null);
              }}
            >
              <span className="min-w-0 flex-1">
                <b className="block leading-tight">{x.name}</b>
                <small className="block text-sm text-mute">
                  {fmtDate(x.date)} · {n} jogo{n === 1 ? "" : "s"}
                </small>
              </span>
              {st && <Tag color={st.k}>{st.label}</Tag>}
            </Item>
          );
        })}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <TourForm key={`${t?.id || "new"}-${version}-${nonce}`} t={t} focusName={tourNew && nonce > 0} />
      </AnimatePresence>
    </div>
  );
}

function TourForm({ t, focusName }: { t: Tournament | null; focusName: boolean }) {
  const { fb, data, say, reload, goTab, setCurTour, setTourNew } = useAdmin();
  const [busy, run] = useBusy();
  const nameRef = useRef<HTMLInputElement>(null);
  const { players, tours } = data;
  const lineup = new Set(t?.lineup || players.filter((p) => p.status === "titular").map((p) => p.id));

  useEffect(() => {
    if (focusName) nameRef.current?.focus();
  }, [focusName]);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = e.currentTarget;
    const hub = httpsOrEmpty(val(f, "hub"));
    if (hub === null) return say("O link do hub precisa começar com https://", true);
    const fd = new FormData(f);
    const body = {
      name: val(f, "name"),
      date: val(f, "date"),
      end: val(f, "end"),
      status: val(f, "status"),
      organizer: val(f, "organizer"),
      hub,
      notes: val(f, "notes"),
      lineup: fd.getAll("lineup").map(String),
    };
    if (body.end && body.end < body.date) return say("A data de fim não pode ser antes do início.", true);
    run("save", async () => {
      if (!t) {
        let id = `${slug(body.name)}-${body.date}`;
        if (tours.some((x) => x.id === id)) id += `-${newId().slice(0, 4)}`;
        await fb.setDoc(fb.doc(fb.db, "tournaments", id), { ...body, matches: [] });
        setCurTour(id);
        setTourNew(false);
        say("Campeonato criado. Agora é só lançar os jogos na aba Jogos.");
      } else {
        await fb.updateDoc(fb.doc(fb.db, "tournaments", t.id), body);
        say("Campeonato salvo.");
      }
      await reload();
    });
  };

  const del = () =>
    run("del", async () => {
      await fb.deleteDoc(fb.doc(fb.db, "tournaments", t!.id));
      setCurTour("");
      say("Campeonato excluído.");
      await reload();
    });

  return (
    <motion.form {...formMotion} className={EDITOR} onSubmit={submit}>
      <h2 className="mb-1">{t ? t.name : "Novo campeonato"}</h2>
      {t && <p className="mb-1.5 text-mute">{period(t)}</p>}
      <Group legend="Informações">
        <label className={`${FIELD} ${COL[4]}`}>
          Nome
          <input ref={nameRef} name="name" required maxLength={120} defaultValue={t?.name} placeholder="Ex.: Gold Cup · Season 10" className={INPUT} />
        </label>
        <label className={`${FIELD} ${COL[2]}`}>
          Organização
          <input name="organizer" maxLength={120} defaultValue={t?.organizer} placeholder="Ex.: Avelar Copas CS2" className={INPUT} />
        </label>
        <label className={`${FIELD} ${COL[6]}`}>
          Link do hub
          <input name="hub" type="url" placeholder="https://www.faceit.com/..." defaultValue={t?.hub} className={INPUT} />
        </label>
      </Group>
      <Group legend="Datas e situação">
        <label className={`${FIELD} ${COL[2]} ${M2}`}>
          Início
          <input name="date" type="date" required defaultValue={t?.date} className={INPUT} />
        </label>
        <label className={`${FIELD} ${COL[2]} ${M2}`}>
          Fim
          <input name="end" type="date" defaultValue={t?.end} className={INPUT} />
        </label>
        <div className={`${FIELD} ${COL[6]}`}>
          <span>Situação</span>
          <Seg name="status" label="Situação" options={STATUS_OPTIONS} defaultValue={t?.status || "agendado"} />
        </div>
      </Group>
      <Group legend="Line">
        <div className={`flex flex-wrap gap-2 ${COL[6]}`}>
          {players.map((p) => (
            <motion.label key={p.id} className="relative" whileTap={{ scale: 0.95 }} whileHover={{ y: -2 }}>
              <input type="checkbox" name="lineup" value={p.id} defaultChecked={lineup.has(p.id)} className="peer absolute inset-0 z-10 m-0 cursor-pointer opacity-0" />
              <span className="inline-flex min-h-11 items-center gap-2 rounded-3xl border border-line bg-bg py-1 ps-[5px] pe-3.5 text-[15px] font-semibold text-mute transition-colors peer-checked:border-brand peer-checked:bg-[light-dark(#fff3ea,#2a1b10)] peer-checked:text-ink peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus [&>span:first-child]:opacity-50 [&>span:first-child]:transition-opacity peer-checked:[&>span:first-child]:opacity-100">
                <Avatar p={p} size={32} />
                {p.name}
              </span>
            </motion.label>
          ))}
        </div>
      </Group>
      <Group legend="Observações">
        <label className={`${FIELD} ${COL[6]}`}>
          <textarea name="notes" aria-label="Observações" maxLength={2000} defaultValue={t?.notes} className={`${INPUT} min-h-[88px] resize-y`} />
        </label>
      </Group>
      <div className="mt-[18px] flex flex-wrap items-center gap-2">
        <Btn variant="main" type="submit" disabled={busy === "save"}>
          {t ? "Salvar campeonato" : "Criar campeonato"}
        </Btn>
        {t && (
          <>
            <Btn onClick={() => goTab("jogos", true)}>Ver jogos</Btn>
            <DangerBtn className="ms-auto" disabled={busy === "del"} onConfirm={del}>
              Excluir campeonato
            </DangerBtn>
          </>
        )}
      </div>
    </motion.form>
  );
}
