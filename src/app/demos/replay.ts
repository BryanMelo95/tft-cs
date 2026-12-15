// Replay 2D de um round: motor imperativo fora do React (requestAnimationFrame no canvas).
// O React só lê o estado (tempo, tocando) pelo subscribe e chama os métodos.

import { asset, type Player } from "@/lib/tft";
import type { Nade, NadeType, Point, RoundDoc } from "./data";

const UTIL_LIFE: Record<NadeType, number> = { smoke: 18, molotov: 7, flash: 0.7, he: 0.7 };

type Img = HTMLImageElement & { failed?: boolean };

// Posição no tempo, interpolada entre as amostras de 0,5 s. Depois da última amostra, o jogador morreu.
const at = (path: Point[], time: number): [number, number] | null => {
  if (!path.length) return null;
  if (time < path[0][0]) return [path[0][1], path[0][2]];
  if (time >= path[path.length - 1][0]) return null;
  let lo = 0;
  let hi = path.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (path[m][0] <= time) lo = m;
    else hi = m;
  }
  const a = path[lo];
  const b = path[hi];
  const f = (time - a[0]) / Math.max(0.001, b[0] - a[0]);
  return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
};

export class Replay {
  t = 0;
  playing = false;
  speed = 1;
  trail = true;
  names = true;
  focus: string | null = null;
  doc: RoundDoc | null = null;
  P: Record<string, Player> = {};

  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private box: HTMLElement | null = null;
  private ro: ResizeObserver | null = null;
  private S = 600;
  private raf = 0;
  private last = 0;
  private imgs = new Map<string, Img>();
  private subs = new Set<() => void>();

  subscribe = (cb: () => void) => {
    this.subs.add(cb);
    return () => {
      this.subs.delete(cb);
    };
  };
  private emit() {
    for (const cb of this.subs) cb();
  }

  // Liga o motor ao canvas; devolve a função que desliga.
  attach(canvas: HTMLCanvasElement, box: HTMLElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.box = box;
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(box);
    addEventListener("resize", this.resize);
    this.resize();
    return () => {
      this.setPlaying(false);
      this.ro?.disconnect();
      removeEventListener("resize", this.resize);
      this.canvas = this.ctx = this.box = null;
    };
  }

  /* ---------- Tamanho da lousa ---------- */
  resize = () => {
    const { box, canvas } = this;
    if (!box || !canvas) return;
    const narrow = matchMedia("(max-width:980px)").matches;
    const h = narrow ? innerWidth : box.clientHeight;
    this.S = Math.floor(Math.max(260, Math.min(box.clientWidth, h)));
    const dpr = devicePixelRatio || 1;
    canvas.style.width = canvas.style.height = `${this.S}px`;
    canvas.width = canvas.height = Math.round(this.S * dpr);
    this.draw();
  };

  /* ---------- Controle ---------- */
  load(doc: RoundDoc | null, keepPlaying = false) {
    this.doc = doc;
    this.t = 0;
    this.setPlaying(keepPlaying);
    this.draw();
    this.emit();
  }
  setPlayers(P: Record<string, Player>) {
    this.P = P;
    this.draw();
  }
  seek(v: number) {
    this.t = Math.max(0, Math.min(this.doc?.end || 0, v));
    this.draw();
    this.emit();
  }
  setPlaying(on: boolean) {
    const doc = this.doc;
    this.playing = on && !!doc;
    cancelAnimationFrame(this.raf);
    if (this.playing && doc) {
      if (this.t >= doc.end) this.t = 0;
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.tick);
    }
    this.emit();
  }
  toggle() {
    this.setPlaying(!this.playing);
  }
  setSpeed(s: number) {
    this.speed = s;
    this.emit();
  }
  setTrail(on: boolean) {
    this.trail = on;
    this.draw();
  }
  setNames(on: boolean) {
    this.names = on;
    this.draw();
  }
  setFocus(name: string | null) {
    this.focus = name;
    this.draw();
  }

  private tick = (now: number) => {
    const doc = this.doc;
    if (!this.playing || !doc) return;
    this.t += ((now - this.last) / 1000) * this.speed;
    this.last = now;
    if (this.t >= doc.end) {
      this.t = doc.end;
      this.setPlaying(false);
    }
    this.draw();
    this.emit();
    if (this.playing) this.raf = requestAnimationFrame(this.tick);
  };

  /* ---------- Desenho ---------- */
  private img(src?: string) {
    if (!src) return null;
    let i = this.imgs.get(src);
    if (!i) {
      i = new Image() as Img;
      const el = i;
      i.onload = () => this.draw();
      i.onerror = () => {
        el.failed = true;
      };
      i.src = src;
      this.imgs.set(src, i);
    }
    return i.complete && !i.failed && i.naturalWidth ? i : null;
  }

  private X = (v: number) => (v / 1000) * this.S;

  private drawUtil(ctx: CanvasRenderingContext2D, n: Nade, age: number) {
    const { S } = this;
    const x = this.X(n.x);
    const y = this.X(n.y);
    ctx.save();
    if (n.type === "smoke") {
      const r = S * 0.03 * Math.min(1, age / 1.2);
      ctx.globalAlpha = age > UTIL_LIFE.smoke - 2 ? (UTIL_LIFE.smoke - age) / 2 : 1;
      const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
      g.addColorStop(0, "rgba(228,231,235,.92)");
      g.addColorStop(1, "rgba(184,190,198,.75)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 7);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = n.us ? "#ffb070" : "#ff7a7a";
      ctx.stroke();
    } else if (n.type === "molotov") {
      ctx.globalAlpha = age > UTIL_LIFE.molotov - 1 ? UTIL_LIFE.molotov - age : 1;
      ctx.fillStyle = "rgba(255,90,20,.45)";
      ctx.beginPath();
      ctx.arc(x, y, S * 0.026, 0, 7);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ff5a14";
      ctx.stroke();
    } else {
      const life = UTIL_LIFE[n.type];
      const r = S * (n.type === "flash" ? 0.03 : 0.024) * (0.4 + age / life);
      ctx.globalAlpha = 1 - age / life;
      ctx.fillStyle = n.type === "flash" ? "rgba(255,240,120,.8)" : "rgba(80,200,120,.55)";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 7);
      ctx.fill();
    }
    ctx.restore();
  }

  private label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string) {
    const { S } = this;
    ctx.font = `600 ${Math.max(10, Math.round(S * 0.017))}px Barlow, sans-serif`;
    const w = ctx.measureText(text).width + 8;
    const h = Math.max(14, S * 0.024);
    ctx.fillStyle = "rgba(10,12,15,.82)";
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y, w, h, 4);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x, y + h / 2 + 1);
  }

  draw() {
    const { ctx, S, doc, t, X } = this;
    if (!ctx) return;
    const dpr = devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#1a1d21";
    ctx.fillRect(0, 0, S, S);
    if (!doc) return;
    // Mapas de dois andares (nuke, train, vertigo): tudo no radar de cima.
    const radar = this.img(`/assets/radars/${doc.map}.webp`);
    if (radar) ctx.drawImage(radar, 0, 0, S, S);

    for (const n of doc.nades) {
      const age = t - n.t;
      if (age >= 0 && age < (UTIL_LIFE[n.type] ?? 0)) this.drawUtil(ctx, n, age);
    }

    if (doc.plant && t >= doc.plant.t) {
      const x = X(doc.plant.x);
      const y = X(doc.plant.y);
      const pulse = 0.5 + 0.5 * Math.sin((t - doc.plant.t) * 6);
      ctx.fillStyle = `rgba(255,60,40,${0.25 + 0.35 * pulse})`;
      ctx.beginPath();
      ctx.arc(x, y, S * 0.022, 0, 7);
      ctx.fill();
      ctx.fillStyle = "#ffd166";
      ctx.font = `700 ${Math.round(S * 0.022)}px Barlow, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("C4", x, y + 1);
    }

    const groups = [
      [doc.players, true],
      [doc.enemies, false],
    ] as const;
    const dim = (name: string) => (this.focus && this.focus !== name ? 0.35 : 1);

    // Rastro dos últimos 4 s
    if (this.trail)
      for (const [list, us] of groups)
        for (const pl of list) {
          const pts = pl.path.filter((p) => p[0] <= t && p[0] >= t - 4);
          if (pts.length < 2) continue;
          ctx.globalAlpha = dim(pl.name);
          ctx.strokeStyle = us ? "rgba(255,140,60,.6)" : "rgba(255,80,80,.55)";
          ctx.lineWidth = Math.max(2, S * 0.003);
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.beginPath();
          pts.forEach((p, i) => (i ? ctx.lineTo(X(p[1]), X(p[2])) : ctx.moveTo(X(p[1]), X(p[2]))));
          ctx.stroke();
        }
    ctx.globalAlpha = 1;

    // Mortes: X no lugar, com um anel que se abre no primeiro segundo.
    for (const k of doc.kills) {
      if (k.t > t) continue;
      const x = X(k.x);
      const y = X(k.y);
      const s = S * 0.011;
      ctx.globalAlpha = 0.85 * dim(k.victim);
      ctx.strokeStyle = k.us ? "#ffb070" : "#ff7a7a";
      ctx.lineWidth = Math.max(2, S * 0.004);
      ctx.beginPath();
      ctx.moveTo(x - s, y - s);
      ctx.lineTo(x + s, y + s);
      ctx.moveTo(x + s, y - s);
      ctx.lineTo(x - s, y + s);
      ctx.stroke();
      if (t - k.t < 1) {
        ctx.globalAlpha = 1 - (t - k.t);
        ctx.beginPath();
        ctx.arc(x, y, S * 0.03 * (1 + (t - k.t)), 0, 7);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    for (const [list, us] of groups)
      for (const pl of list) {
        const p = at(pl.path, t);
        if (!p) continue;
        const x = X(p[0]);
        const y = X(p[1]);
        const site = us && pl.pid ? this.P[pl.pid] : null;
        const r = S * (us ? 0.02 : 0.016);
        ctx.globalAlpha = dim(pl.name);
        if (this.focus === pl.name) {
          ctx.strokeStyle = "#fff";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(x, y, r + 6, 0, 7);
          ctx.stroke();
        }
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,.6)";
        ctx.shadowBlur = 5;
        ctx.fillStyle = us ? site?.color || "#fc6000" : "#d62828";
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 7);
        ctx.fill();
        ctx.restore();
        const face = site?.avatar ? this.img(asset(site.avatar)) : null;
        if (face) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(x, y, r * 0.8, 0, 7);
          ctx.clip();
          ctx.drawImage(face, x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6);
          ctx.restore();
        } else {
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = "#fff";
          ctx.beginPath();
          ctx.arc(x, y, r, 0, 7);
          ctx.stroke();
        }
        if (this.names) this.label(ctx, pl.name, x, y + r + 2, us ? "#ffd9bf" : "#ffc4c4");
      }
    ctx.globalAlpha = 1;
  }
}
