// Formato dos arquivos gerados por ferramentas/importar_demo.py (public/data/demos).

import { fmtDate, norm } from "@/lib/tft";

export type Side = "CT" | "TR";
export type RoundSummary = { n: number; side: Side; won: boolean; reason?: string };

// Linha de data/demos/index.json
export type DemoEntry = {
  id: string;
  map: string;
  date: string;
  team?: string;
  opponent: string;
  tournament?: string;
  score: string;
  won: boolean;
  startSide?: Side;
  rounds: RoundSummary[];
  file?: string;
};

export type PerRound = { n: number; k: number; d: number; a: number; dmg: number };
export type Util = { smoke: number; flash: number; he: number; molotov: number };

export type PlayerStat = {
  name: string;
  pid?: string | null;
  us: boolean;
  k: number;
  d: number;
  a: number;
  fa: number;
  hs: number;
  dmg: number;
  kast: number;
  fk: number;
  fd: number;
  flashed: number;
  util: Util;
  mk: { "3": number; "4": number; "5": number };
  per: PerRound[];
  adr: number;
  hsp: number;
};

// data/demos/<id>/match.json
export type MatchDoc = Omit<DemoEntry, "won" | "tournament" | "startSide" | "file"> & {
  players: PlayerStat[];
  hasBlind?: boolean;
};

// [t, x, y] a cada 0,5 s, só enquanto vivo; x/y no radar 0..1000.
export type Point = [number, number, number];
export type Track = { name: string; pid?: string | null; path: Point[] };
export type Kill = { t: number; victim: string; attacker: string; us: boolean; weapon: string; hs: boolean; x: number; y: number };
export type NadeType = "smoke" | "flash" | "he" | "molotov";
export type Nade = { t: number; type: NadeType; by?: string; us: boolean; x: number; y: number };

// data/demos/<id>/rNN.json
export type RoundDoc = {
  match: string;
  map: string;
  round: number;
  side: Side;
  won: boolean;
  reason: string;
  score: string;
  end: number;
  plant: { t: number; x: number; y: number } | null;
  players: Track[];
  enemies: Track[];
  kills: Kill[];
  nades: Nade[];
};

export const SPEEDS = [0.5, 1, 2, 4];
export const MAPNAME: Record<string, string> = {
  anubis: "Anubis",
  cache: "Cache",
  dust2: "Dust2",
  inferno: "Inferno",
  ancient: "Ancient",
  nuke: "Nuke",
  mirage: "Mirage",
  overpass: "Overpass",
  train: "Train",
  vertigo: "Vertigo",
};
export const WEAPON: Record<string, string> = {
  ak47: "AK-47",
  m4a1: "M4A4",
  m4a1_silencer: "M4A1-S",
  awp: "AWP",
  deagle: "Desert Eagle",
  usp_silencer: "USP-S",
  glock: "Glock",
  hkp2000: "P2000",
  galilar: "Galil",
  famas: "FAMAS",
  mac10: "MAC-10",
  mp9: "MP9",
  ssg08: "Scout",
  hegrenade: "HE",
  inferno: "Molotov",
  knife: "Faca",
  p250: "P250",
  tec9: "Tec-9",
  fiveseven: "Five-SeveN",
  cz75a: "CZ75",
  ump45: "UMP-45",
  p90: "P90",
  sg556: "SG 553",
  aug: "AUG",
  mp7: "MP7",
  mp5sd: "MP5",
  revolver: "R8",
  elite: "Dual Berettas",
  xm1014: "XM1014",
  nova: "Nova",
  mag7: "MAG-7",
  world: "Mundo",
};

export const mapName = (id: string) => MAPNAME[id] || id;
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export const scoreParts = (score: string) => score.split("-");

export const fetchJson = async <T>(url: string): Promise<T> => {
  const r = await fetch(url, { cache: "no-cache" });
  if (!r.ok) throw new Error(`Não encontrei ${url} (${r.status}).`);
  return r.json() as Promise<T>;
};

// Uma leitura por arquivo enquanto a página estiver aberta.
const files = new Map<string, Promise<unknown>>();
const once = <T>(url: string) => {
  if (!files.has(url)) {
    const p = fetchJson<T>(url);
    p.catch(() => files.delete(url));
    files.set(url, p);
  }
  return files.get(url) as Promise<T>;
};
export const getMatch = (id: string) => once<MatchDoc>(`/data/demos/${id}/match.json`);
export const getRound = (id: string, n: number) => once<RoundDoc>(`/data/demos/${id}/r${String(n).padStart(2, "0")}.json`);

// Busca sem diferenciar maiúscula nem acento; a data entra em vários formatos (2026-12-15, 15/12, 15 de dez.).
export const haystack = (m: DemoEntry) => {
  const [y, mo, d] = String(m.date).split("-");
  return norm([m.opponent, m.team, m.tournament, mapName(m.map), m.date, `${d}/${mo}`, `${d}/${mo}/${y}`, fmtDate(m.date)].join(" "));
};

export const deadAt = (doc: RoundDoc, name: string, time: number) => doc.kills.some((k) => k.victim === name && k.t <= time);

export type FeedItem = { t: number; plant?: boolean; kill?: Kill };
export const events = (doc: RoundDoc): FeedItem[] =>
  [...doc.kills.map((k) => ({ t: k.t, kill: k })), ...(doc.plant ? [{ t: doc.plant.t, plant: true }] : [])].sort((a, b) => a.t - b.t);
