// Regras e dados comuns a todas as páginas (versão tipada do antigo assets/site.js).

export type Player = {
  id: string;
  name: string;
  aka?: string;
  role?: string;
  weapon?: "rifle" | "awp" | string; // arma do player (mostrada no Posicionamento)
  color: string;
  status?: "titular" | "reserva" | "coach" | string;
  avatar?: string;
  order?: number;
  links?: { faceit?: string; steam?: string };
};

export type Team = { name: string; tagline: string; players: Player[] };

export type MapScore = { map?: string; us?: number; them?: number };

export type Match = {
  id?: string;
  date?: string;
  time?: string;
  opponent?: string;
  format?: "md1" | "md3" | "md5" | string;
  maps?: MapScore[];
  // formato antigo
  map?: string;
  us?: number;
  them?: number;
  link?: string;
  notes?: string;
  good?: string;
  bad?: string;
};

export type Tournament = {
  id: string;
  name: string;
  date?: string;
  end?: string;
  status?: string;
  organizer?: string;
  hub?: string;
  lineup?: string[];
  notes?: string;
  matches?: Match[];
};

export type Spot = { p: string; x: number; y: number; pos?: string; rotacao?: boolean; weapon?: string };

export type GameMap = {
  id: string;
  name: string;
  status?: MapStatusKey | string;
  order?: number;
  rotation?: boolean;
  ct?: Spot[];
  tr?: Spot[];
  note_ct?: string;
  note_tr?: string;
  [k: string]: unknown;
};

export type Maps = {
  veto_notes: { pick: string; open: string; ban: string };
  maps: GameMap[];
  veto?: Record<string, unknown>;
};

export type Collections = { team: Team; tournaments: Tournament[]; maps: Maps };

// Classificação do mapa no veto (o capitão escolhe no Admin). "short" é a etiqueta curta dos menus.
export const MAP_STATUS = {
  open: { label: "Em aberto", short: "Semi-pick", k: "var(--color-open)" },
  pick: { label: "Jogamos bem", short: "Pick", k: "var(--color-pick)" },
  meh: { label: "Jogamos mais ou menos", short: "Semi-pick", k: "#b5651d" },
  ban: { label: "Somos uma bosta", short: "Ban", k: "var(--color-ban)" },
  insta: { label: "Insta-ban", short: "Insta-ban", k: "#7a1610" },
} as const;
export type MapStatusKey = keyof typeof MAP_STATUS;
export const mapStatus = (s?: string) => (s && s in MAP_STATUS ? MAP_STATUS[s as MapStatusKey] : null);

export const TOURNAMENT_STATUS: Record<string, { label: string; k: string }> = {
  agendado: { label: "Agendado", k: "var(--color-open)" },
  "em andamento": { label: "Em andamento", k: "var(--color-brand)" },
  encerrado: { label: "Encerrado", k: "#5b626c" },
};

export const PLAYER_STATUS: Record<string, string> = { titular: "Titular", reserva: "Reserva", coach: "Coach" };

// Arma de cada player, escolhida no Admin (Elenco). Enquanto não for salva lá, vale o que o capitão
// passou em 15/12/2026: DON- de AWP; Kant, ElvisAplica, sbn-zoio e Paradiseg00d de rifle.
export const WEAPON_LABEL: Record<string, string> = { rifle: "Rifle", awp: "AWP" };
const WEAPON_DEFAULT: Record<string, string> = { don: "awp", ferked: "rifle", elvis: "rifle", zoio: "rifle", paradise: "rifle" };
export const weaponOf = (p: Player) => p.weapon || WEAPON_DEFAULT[p.id] || "";
// Arma no mapa: a escolhida no editor de posições (por mapa e lado); sem ela, a do Elenco.
export const spotWeapon = (s: Spot, p: Player) => s.weapon || weaponOf(p);

export const FORMAT_LABEL: Record<string, string> = { md1: "MD1", md3: "MD3", md5: "MD5" };

export const inRotation = (m: GameMap) => m.rotation !== false;
export const byName = (a: { name: string }, b: { name: string }) =>
  String(a.name).localeCompare(String(b.name), "pt-BR");
export const byOrder = (a: Player, b: Player) =>
  (a.order ?? 99) - (b.order ?? 99) || String(a.name).localeCompare(String(b.name));
// Menu de mapas: primeiro os do map pool, depois os de fora; cada grupo em ordem alfabética.
export const poolFirst = (maps: GameMap[]) => [
  ...maps.filter(inRotation).sort(byName),
  ...maps.filter((m) => !inRotation(m)).sort(byName),
];

// Só aceita links https, para um dado mal preenchido não virar um link perigoso.
export const safeUrl = (u?: string) => (/^https:\/\//i.test(u || "") ? u! : "");

// Caminho de imagem salvo no banco ("assets/x.jpg") vira absoluto; data: e https: ficam como estão.
export const asset = (src?: string) => (!src ? "" : /^(data:|https?:|\/)/i.test(src) ? src : `/${src}`);

// Busca sem diferenciar maiúscula nem acento.
export const norm = (s: unknown) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

// Data "AAAA-MM-DD" lida como data local (sem deslocar o dia por fuso).
export const fmtDate = (iso?: string) => {
  const [y, m, d] = String(iso).split("-").map(Number);
  if (!y || !m || !d) return String(iso ?? "");
  return new Date(y, m - 1, d).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
};
export const period = (t: Tournament) =>
  t.end && t.end !== t.date ? `${fmtDate(t.date)} a ${fmtDate(t.end)}` : fmtDate(t.date);
export const today = () => new Date().toLocaleDateString("sv");

export type Result = "v" | "d" | "e";
export const result = (us?: number, them?: number): Result | null => {
  if (!Number.isFinite(us) || !Number.isFinite(them)) return null;
  return us! > them! ? "v" : us! < them! ? "d" : "e";
};

export type Series = {
  fmt: string;
  maps: (MapScore & { r: Result | null })[];
  us: number | null;
  them: number | null;
  r: Result | null;
};

// Resultado de um jogo (série). MD1: o placar é o do mapa. MD3/MD5: mapas ganhos, e a série
// só tem resultado quando alguém fecha (2 em MD3, 3 em MD5). Aceita o formato antigo map/us/them.
export const series = (x: Match): Series => {
  const fmt = x.format && FORMAT_LABEL[x.format] ? x.format : "md1";
  const raw = x.maps || (x.map || Number.isFinite(x.us) ? [{ map: x.map, us: x.us, them: x.them }] : []);
  const maps = raw.map((m) => ({ ...m, r: result(m.us, m.them) }));
  const played = maps.filter((m) => m.r);
  if (fmt === "md1") {
    const m = played[0];
    return { fmt, maps, us: m ? m.us! : null, them: m ? m.them! : null, r: m ? m.r : null };
  }
  const w = played.filter((m) => m.r === "v").length;
  const l = played.filter((m) => m.r === "d").length;
  const need = fmt === "md5" ? 3 : 2;
  return { fmt, maps, us: played.length ? w : null, them: played.length ? l : null, r: w >= need ? "v" : l >= need ? "d" : null };
};

const matchKey = (x: Match) => `${x.date} ${x.time || ""}`;
export const byMatchDate = (a: Match, b: Match) => matchKey(a).localeCompare(matchKey(b));

// Próximo jogo ainda sem resultado, de hoje em diante.
export const nextMatch = (t: Tournament) =>
  (t.matches || []).filter((x) => (x.date || "") >= today() && !series(x).r).sort(byMatchDate)[0];

/* ---------- Banco ---------- */
// Firestore (projeto tft-cs) lido pela API REST pública, sem baixar o SDK.
// Banco vazio ou fora do ar: o site usa public/data/*.json, que ficam de reserva.
const DB_URL = "https://firestore.googleapis.com/v1/projects/tft-cs/databases/(default)/documents/";
const DB_KEY = "AIzaSyCxVPw2HdXgZ6tNOv9EEvyMhbkpSThgR3I";
const FROM_DB = { team: "players", tournaments: "tournaments", maps: "maps" } as const;

type FsValue = Record<string, unknown>;
const fsValue = (v: FsValue): unknown => {
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("nullValue" in v) return null;
  if ("timestampValue" in v) return v.timestampValue;
  if ("arrayValue" in v) return (((v.arrayValue as FsValue).values as FsValue[]) || []).map(fsValue);
  if ("mapValue" in v) return fsFields(((v.mapValue as FsValue).fields as Record<string, FsValue>) || {});
  return null;
};
const fsFields = (f: Record<string, FsValue>) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, fsValue(v)]));

type Doc = { id: string } & Record<string, unknown>;

// Lê uma coleção pública do banco (lista vazia se não houver nada).
export const readCollection = async <T = Doc>(name: string, signal?: AbortSignal): Promise<T[]> => {
  const res = await fetch(`${DB_URL}${name}?pageSize=300&key=${DB_KEY}`, { cache: "no-cache", signal });
  if (!res.ok) throw new Error(`Não consegui ler ${name} do banco (${res.status}).`);
  const body = (await res.json()) as { documents?: { name: string; fields?: Record<string, FsValue> }[] };
  return (body.documents || []).map((d) => ({ id: d.name.split("/").pop()!, ...fsFields(d.fields || {}) }) as T);
};

const fromDb = async <K extends keyof Collections>(name: K): Promise<Collections[K] | null> => {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 6000);
  try {
    const rows = await readCollection(FROM_DB[name], ctl.signal);
    if (!rows.length) return null;
    if (name === "team")
      return { name: "TFT", tagline: "Tá Faltando Treino", players: (rows as unknown as Player[]).sort(byOrder) } as Collections[K];
    if (name === "maps") {
      // Cada mapa é um documento; as observações e a ordem do veto ficam no documento "_veto".
      const veto = (rows.find((r) => r.id === "_veto") || {}) as Record<string, string>;
      const maps = (rows.filter((r) => r.id !== "_veto") as unknown as GameMap[]).sort(byName);
      return maps.length
        ? ({ veto_notes: { pick: veto.pick || "", open: veto.open || "", ban: veto.ban || "" }, veto, maps } as Collections[K])
        : null;
    }
    return rows as unknown as Collections[K];
  } finally {
    clearTimeout(timer);
  }
};

const loadOne = async <K extends keyof Collections>(name: K): Promise<Collections[K]> => {
  try {
    const data = await fromDb(name);
    if (data) return data;
  } catch (err) {
    console.warn("Banco indisponível; usando os arquivos de reserva.", err);
  }
  const res = await fetch(`/data/${name}.json`, { cache: "no-cache" });
  if (!res.ok) throw new Error(`Não foi possível carregar data/${name}.json (${res.status}).`);
  const data = (await res.json()) as Collections[K];
  if (name === "maps") (data as Maps).maps.sort(byName);
  return data;
};

// Uma leitura por coleção enquanto a página estiver aberta: trocar de página não baixa de novo.
const cache = new Map<keyof Collections, Promise<unknown>>();
export const load = <K extends keyof Collections>(name: K): Promise<Collections[K]> => {
  if (!cache.has(name)) {
    const p = loadOne(name);
    p.catch(() => cache.delete(name));
    cache.set(name, p);
  }
  return cache.get(name) as Promise<Collections[K]>;
};
