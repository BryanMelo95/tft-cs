// Táticas do Livro de jogadas (coleção "tactics") e o desenho delas num canvas.
import { asset, type Player } from "./tft";

export type Side = "ct" | "tr";
export type Kind = "pistol" | "armada" | "semi" | "eco";

export type BoardItem =
  | { type: "stroke"; color: string; pts: [number, number][] }
  | { type: "arrow"; color: string; a: [number, number]; b: [number, number] }
  | { type: "util"; kind: "smoke" | "molly" | "flash" | "he"; x: number; y: number };

export type Board = { players?: { p: string; x: number; y: number }[]; items?: BoardItem[] };

export type Tactic = {
  id: string;
  name: string;
  map: string;
  side?: Side | string;
  kind?: Kind | string;
  notes?: string;
  board?: string; // JSON em texto (o Firestore não aceita lista dentro de lista)
  createdAt?: string;
  updatedAt?: string;
};

export const KIND: Record<Kind, string> = { pistol: "Pistol", armada: "Armada", semi: "Semi", eco: "Eco" };
export const sideOf = (t: Tactic): Side => (t.side === "tr" ? "tr" : "ct");
export const kindOf = (t: Tactic): Kind => (t.kind && t.kind in KIND ? (t.kind as Kind) : "armada");

export const SIDES: Record<Side, { label: string; logo: string; color: string }> = {
  ct: { label: "CT", logo: "/assets/sides/ct.svg", color: "#5d79ae" },
  tr: { label: "TR", logo: "/assets/sides/tr.svg", color: "#d4a84b" },
};

export const parseBoard = (t: Tactic): Board => {
  try {
    return JSON.parse(t.board || "{}") as Board;
  } catch {
    return {};
  }
};

// O que a tática usa: utilitárias por tipo e setas de movimento.
const UTIL = [
  ["smoke", "smoke", "smokes", "#d5d9de"],
  ["molly", "molotov", "molotovs", "#ff6a1f"],
  ["flash", "flash", "flashes", "#ffe14d"],
  ["he", "HE", "HEs", "#2f8f52"],
] as const;
export type Use = { n: number; label: string; color: string };
export const uses = (t: Tactic): Use[] => {
  const items = parseBoard(t).items || [];
  const out: Use[] = [];
  for (const [k, one, many, color] of UTIL) {
    const n = items.filter((i) => i.type === "util" && i.kind === k).length;
    if (n) out.push({ n, label: n === 1 ? one : many, color });
  }
  const arrows = items.filter((i) => i.type === "arrow").length;
  if (arrows) out.push({ n: arrows, label: arrows === 1 ? "seta" : "setas", color: "#ffffff" });
  return out;
};
export const usesText = (t: Tactic) => uses(t).map((u) => `${u.n} ${u.label}`).join(" · ");

/* ---------- Desenho ---------- */
const imgs = new Map<string, HTMLImageElement>();
const img = (src?: string) =>
  new Promise<HTMLImageElement | null>((ok) => {
    if (!src) return ok(null);
    let i = imgs.get(src);
    if (!i) {
      i = new Image();
      i.src = src;
      imgs.set(src, i);
    }
    const im = i;
    if (im.complete) ok(im.naturalWidth ? im : null);
    else {
      im.addEventListener("load", () => ok(im), { once: true });
      im.addEventListener("error", () => ok(null), { once: true });
    }
  });

// Fonte do site no canvas (o next/font dá um nome próprio à Barlow, guardado na variável CSS).
const font = () => getComputedStyle(document.documentElement).getPropertyValue("--font-barlow").trim() || "sans-serif";

const UR = { smoke: 0.04, molly: 0.03, flash: 0.025, he: 0.017 };

// Miniatura (big = false) ou visualização grande, com fotos e nomes (big = true).
export async function drawTactic(cv: HTMLCanvasElement, t: Tactic, P: Record<string, Player>, big = false) {
  const S = Math.round(cv.clientWidth) || 300;
  const dpr = window.devicePixelRatio || 1;
  const b = parseBoard(t);
  const radar = await img(`/assets/radars/${t.map}.webp`);
  const faces = big ? await Promise.all((b.players || []).map((s) => img(asset(P[s.p]?.avatar)))) : [];
  cv.width = cv.height = Math.round(S * dpr);
  const ctx = cv.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#1a1d21";
  ctx.fillRect(0, 0, S, S);
  if (radar) ctx.drawImage(radar, 0, 0, S, S);
  const lw = Math.max(1.5, S * (big ? 0.0045 : 0.006));
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const it of b.items || []) {
    if (it.type === "stroke") {
      ctx.strokeStyle = it.color;
      ctx.lineWidth = lw;
      ctx.beginPath();
      it.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * S, y * S) : ctx.moveTo(x * S, y * S)));
      ctx.stroke();
    } else if (it.type === "arrow") {
      const [x1, y1] = [it.a[0] * S, it.a[1] * S];
      const [x2, y2] = [it.b[0] * S, it.b[1] * S];
      const a = Math.atan2(y2 - y1, x2 - x1);
      const h = S * 0.026;
      ctx.strokeStyle = ctx.fillStyle = it.color;
      ctx.lineWidth = lw * 1.15;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2 - Math.cos(a) * h * 0.6, y2 - Math.sin(a) * h * 0.6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - h * Math.cos(a - 0.45), y2 - h * Math.sin(a - 0.45));
      ctx.lineTo(x2 - h * Math.cos(a + 0.45), y2 - h * Math.sin(a + 0.45));
      ctx.fill();
    }
  }
  for (const it of b.items || []) {
    if (it.type !== "util") continue;
    const x = it.x * S;
    const y = it.y * S;
    const r = S * (UR[it.kind] || 0.02);
    ctx.save();
    if (it.kind === "smoke" || it.kind === "molly") {
      // a molotov tem o mesmo desenho da smoke, em laranja
      const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
      if (it.kind === "smoke") {
        g.addColorStop(0, "rgba(225,228,232,.92)");
        g.addColorStop(1, "rgba(180,186,194,.72)");
      } else {
        g.addColorStop(0, "rgba(255,140,60,.92)");
        g.addColorStop(1, "rgba(255,90,20,.72)");
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 7);
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = it.kind === "smoke" ? "#fff" : "#ffd2b3";
      ctx.stroke();
    } else if (it.kind === "flash") {
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (Math.PI / 8) * i - Math.PI / 2;
        const rr = i % 2 ? r * 0.45 : r;
        ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fillStyle = "#ffe14d";
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "#111";
      ctx.stroke();
    } else if (it.kind === "he") {
      ctx.fillStyle = "#2f8f52";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 7);
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#fff";
      ctx.stroke();
      if (big) {
        ctx.fillStyle = "#fff";
        ctx.font = `700 ${Math.round(r)}px ${font()}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("HE", x, y + 1);
      }
    }
    ctx.restore();
  }
  (b.players || []).forEach((s, i) => {
    const p = P[s.p];
    if (!p) return;
    const x = s.x * S;
    const y = s.y * S;
    const r = S * (big ? 0.021 : 0.024);
    ctx.fillStyle = p.color || "#fc6000";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.fill();
    const face = faces[i];
    if (face) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r * 0.8, 0, 7);
      ctx.clip();
      ctx.drawImage(face, x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6);
      ctx.restore();
    } else {
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#111";
      ctx.stroke();
    }
    if (big) {
      ctx.font = `600 ${Math.max(11, Math.round(S * 0.018))}px ${font()}`;
      const w = ctx.measureText(p.name).width + 10;
      const h = Math.max(15, S * 0.026);
      ctx.fillStyle = "rgba(10,12,15,.85)";
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y + r + 2, w, h, 4);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(p.name, x, y + r + 2 + h / 2 + 1);
    }
  });
}
