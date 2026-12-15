"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { PLAYER_STATUS, type Player, WEAPON_LABEL, weaponOf } from "@/lib/tft";
import { Avatar, cx } from "@/components/ui";
import {
  Btn,
  COL,
  DangerBtn,
  EDITOR,
  FIELD,
  Group,
  INPUT,
  Item,
  NUMBER,
  SPLIT,
  Seg,
  formMotion,
  httpsOrEmpty,
  isAvatar,
  newId,
  num,
  shrink,
  slug,
  useAdmin,
  useBusy,
  val,
} from "./shared";

const STATUS_OPTIONS = Object.entries(PLAYER_STATUS);
const WEAPON_OPTIONS = Object.entries(WEAPON_LABEL);

export function RosterTab() {
  const { data, version, playerMode, setPlayerMode } = useAdmin();
  const [nonce, setNonce] = useState(0);
  const { players } = data;
  const p = playerMode && playerMode !== "new" ? players.find((x) => x.id === playerMode) || null : null;

  return (
    <div className={SPLIT}>
      <div className="grid gap-2">
        <Btn
          variant="main"
          block
          onClick={() => {
            setPlayerMode("new");
            setNonce((n) => n + 1);
          }}
        >
          Novo player
        </Btn>
        {players.map((x) => (
          <Item key={x.id} group="players" current={x.id === playerMode} onClick={() => setPlayerMode(x.id)}>
            <Avatar p={x} size={36} />
            <span className="min-w-0 flex-1">
              <b className="block leading-tight">{x.name}</b>
              <small className="block text-sm text-mute">
                {x.role || ""}
                {x.role ? " · " : ""}
                {PLAYER_STATUS[x.status || ""] || x.status}
              </small>
            </span>
          </Item>
        ))}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        {playerMode && <PlayerForm key={`${playerMode}-${version}-${nonce}`} p={p} />}
      </AnimatePresence>
    </div>
  );
}

function PlayerForm({ p }: { p: Player | null }) {
  const { fb, data, say, reload, setPlayerMode } = useAdmin();
  const [busy, run] = useBusy();
  const { players } = data;
  const [name, setName] = useState(p?.name || "");
  const [color, setColor] = useState(p?.color || "#9aa4b1");
  const [avatar, setAvatar] = useState(p?.avatar || "");
  const ref = useRef<HTMLFormElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  // Novo player: cursor no nick. Editar no celular: o formulário aparece na tela.
  const isNew = !p;
  useEffect(() => {
    if (isNew) nameRef.current?.focus();
    else if (matchMedia("(max-width:860px)").matches) ref.current?.scrollIntoView({ block: "start" });
  }, [isNew]);

  const preview: Player = { id: "", name: name.trim() || "?", color, avatar: isAvatar(avatar) ? avatar : "" };

  // Foto: reduzida para 160 px no navegador e guardada no próprio cadastro (sem serviço de arquivos).
  const onPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try {
      setAvatar(await shrink(file, 160));
    } catch {
      say("Não consegui ler essa imagem. Tente um JPG ou PNG.", true);
    }
    input.value = "";
  };

  const del = () =>
    run("del", async () => {
      await fb.deleteDoc(fb.doc(fb.db, "players", p!.id));
      setPlayerMode(null);
      say("Player excluído.");
      await reload();
    });

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = e.currentTarget;
    const faceit = httpsOrEmpty(val(f, "faceit"));
    const steam = httpsOrEmpty(val(f, "steam"));
    if (faceit === null || steam === null) return say("Os links precisam começar com https://", true);
    const av = val(f, "avatar");
    if (!isAvatar(av)) return say("Foto inválida. Envie a imagem de novo.", true);
    const body = {
      name: val(f, "name"),
      aka: val(f, "aka"),
      role: val(f, "role"),
      weapon: val(f, "weapon"),
      status: val(f, "status"),
      color: val(f, "color"),
      order: num(val(f, "order")) ?? players.length,
      avatar: av,
      links: { faceit, steam },
    };
    let id = p?.id || slug(body.name);
    if (!id) return say("Escolha um nick com letras ou números.", true);
    if (!p && players.some((x) => x.id === id)) id += `-${newId().slice(0, 4)}`;
    run("save", async () => {
      await fb.setDoc(fb.doc(fb.db, "players", id), body);
      setPlayerMode(null);
      say(p ? "Player salvo." : "Player adicionado.");
      await reload();
    });
  };

  return (
    <motion.form ref={ref} {...formMotion} className={EDITOR} onSubmit={submit}>
      <h2 className="mb-1">{p ? p.name : "Novo player"}</h2>
      <Group legend="Perfil">
        <label className={`${FIELD} ${COL[3]}`}>
          Nick
          <input ref={nameRef} name="name" required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} className={INPUT} />
        </label>
        <label className={`${FIELD} ${COL[3]}`}>
          Nick na FACEIT (se for outro)
          <input name="aka" maxLength={40} defaultValue={p?.aka} className={INPUT} />
        </label>
        <label className={`${FIELD} ${COL[4]}`}>
          Função
          <input name="role" maxLength={60} defaultValue={p?.role} placeholder="Ex.: Entry, AWP, Suporte" className={INPUT} />
        </label>
        <label className={`${FIELD} ${COL[2]}`}>
          Ordem no elenco
          <input name="order" type="number" min={0} max={99} defaultValue={p?.order ?? players.length} className={cx(INPUT, NUMBER)} />
        </label>
        <div className={`${FIELD} ${COL[6]}`}>
          <span>Situação</span>
          <Seg name="status" label="Situação" options={STATUS_OPTIONS} defaultValue={p?.status || "titular"} />
        </div>
        <div className={`${FIELD} ${COL[4]}`}>
          <span>Arma</span>
          <Seg name="weapon" label="Arma" options={WEAPON_OPTIONS} defaultValue={p ? weaponOf(p) : "rifle"} />
        </div>
      </Group>
      <Group legend="Foto e cor">
        <div className={`flex flex-wrap items-center gap-3 ${COL[4]}`}>
          <motion.span key={preview.avatar || "none"} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
            <Avatar p={preview} size={56} />
          </motion.span>
          <motion.label
            whileTap={{ scale: 0.97 }}
            className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-line bg-bg px-[18px] font-semibold text-ink transition-colors hover:border-brand has-focus-visible:outline-[3px] has-focus-visible:outline-offset-2 has-focus-visible:outline-focus"
          >
            Enviar foto
            <input type="file" accept="image/*" className="sr-only" onChange={onPhoto} />
          </motion.label>
          <AnimatePresence>
            {avatar && (
              <motion.span initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -6 }}>
                <Btn onClick={() => setAvatar("")}>Remover foto</Btn>
              </motion.span>
            )}
          </AnimatePresence>
          <input type="hidden" name="avatar" value={avatar} />
        </div>
        <label className={`${FIELD} ${COL[2]}`}>
          Cor
          <input name="color" type="color" value={color} onChange={(e) => setColor(e.target.value)} className={cx(INPUT, "cursor-pointer p-1")} />
        </label>
      </Group>
      <Group legend="Perfis">
        <label className={`${FIELD} ${COL[6]}`}>
          FACEIT
          <input name="faceit" type="url" placeholder="https://www.faceit.com/pt/players/..." defaultValue={p?.links?.faceit} className={INPUT} />
        </label>
        <label className={`${FIELD} ${COL[6]}`}>
          Steam
          <input name="steam" type="url" placeholder="https://steamcommunity.com/id/..." defaultValue={p?.links?.steam} className={INPUT} />
        </label>
      </Group>
      <div className="mt-[18px] flex flex-wrap items-center gap-2">
        <Btn variant="main" type="submit" disabled={busy === "save"}>
          {p ? "Salvar player" : "Adicionar player"}
        </Btn>
        <Btn onClick={() => setPlayerMode(null)}>Cancelar</Btn>
        {p && (
          <DangerBtn className="ms-auto" disabled={busy === "del"} onConfirm={del}>
            Excluir player
          </DangerBtn>
        )}
      </div>
    </motion.form>
  );
}
