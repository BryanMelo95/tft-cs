// Motor da lousa do Mapa tático: canvas, zoom, peças, desenhos, desfazer e rascunho no navegador.
// Fica fora do React de propósito: desenhar e arrastar a cada movimento do mouse precisa ser direto no canvas.
import { asset, type GameMap, type Player, type Spot } from "@/lib/tft";
import type { Board as SavedBoard, BoardItem, Side } from "@/lib/tactics";
import { SPAWNS } from "@/lib/spawns";

export type Tool = "move" | "pen" | "arrow" | "erase" | "smoke" | "flash" | "molly" | "he";
export const UTILS = ["smoke", "flash", "molly", "he"] as const;
type Util = (typeof UTILS)[number];
type Pt = [number, number];
type Piece = { p: string; x: number; y: number };
type UtilItem = Extract<BoardItem, { type: "util" }>;
type State = { players: Piece[]; items: BoardItem[]; basis?: string };

const R = { player: 0.021, smoke: 0.04, molly: 0.03, flash: 0.025, he: 0.017 };
const clamp = (v: number) => Math.min(0.97, Math.max(0.03, v));
const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const segDist = (p: Pt, a: Pt, b: Pt) => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0;
  return dist(p, [a[0] + t * dx, a[1] + t * dy]);
};
const font = () => getComputedStyle(document.documentElement).getPropertyValue("--font-barlow").trim() || "sans-serif";
const fontCond = () =>
  getComputedStyle(document.documentElement).getPropertyValue("--font-barlow-condensed").trim() || "sans-serif";
const ease = (t: number) => 1 - Math.pow(1 - t, 3);

type Drag =
  | { pan: true; sx: number; sy: number; ox: number; oy: number }
  | { piece: Piece | UtilItem; dx: number; dy: number }
  | { stroke: Extract<BoardItem, { type: "stroke" }> }
  | { arrow: Extract<BoardItem, { type: "arrow" }> }
  | { erasing: true; removed: number };

// Onde as peças começam: nas posições do Posicionamento (jogada) ou nascendo no spawn (mesa tática).
export type EngineOptions = { storage: string; start: "spots" | "spawn" };

export type EngineEvents = {
  status: (text: string) => void;
  zoom: (z: number) => void;
  change: () => void; // desenho mudou (para o React saber se há o que salvar)
};

export class Engine {
  private ctx: CanvasRenderingContext2D;
  private P: Record<string, Player> = {};
  private map: GameMap | null = null;
  side: Side = "ct";
  state: State | null = null;
  private undoStack: string[] = [];
  private imgs = new Map<string, HTMLImageElement & { failed?: boolean }>();
  private tool: Tool = "pen";
  private color = "#ffffff";
  private S = 600;
  private CW = 600;
  private CH = 600;
  private BX = 0;
  private BY = 0;
  private view = { z: 1, ox: 0, oy: 0 };
  private drag: Drag | null = null;
  private anim = 0;
  private ro: ResizeObserver;
  private off: (() => void)[] = [];

  constructor(
    private board: HTMLCanvasElement,
    private wrap: HTMLElement,
    private ev: EngineEvents,
    private opts: EngineOptions,
  ) {
    this.ctx = board.getContext("2d")!;
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(wrap);
    const on = <K extends keyof HTMLElementEventMap>(el: HTMLElement | Window, type: K, fn: (e: HTMLElementEventMap[K]) => void, opts?: AddEventListenerOptions) => {
      el.addEventListener(type, fn as EventListener, opts);
      this.off.push(() => el.removeEventListener(type, fn as EventListener));
    };
    on(window, "resize", () => this.resize());
    on(board, "wheel", (e) => this.onWheel(e), { passive: false });
    on(board, "contextmenu", (e) => e.preventDefault());
    on(board, "pointerdown", (e) => this.onDown(e));
    on(board, "pointermove", (e) => this.onMove(e));
    on(board, "pointerup", () => this.endDrag());
    on(board, "pointercancel", () => this.endDrag());
    this.resize();
  }

  destroy() {
    this.ro.disconnect();
    this.off.forEach((f) => f());
    cancelAnimationFrame(this.anim);
  }

  /* ---------- Estado ---------- */
  setPlayers(P: Record<string, Player>) {
    this.P = P;
  }
  private key() {
    return `${this.opts.storage}:${this.map?.id}:${this.side}`;
  }
  private defaults(): Piece[] {
    const spots = ((this.map?.[this.side] || []) as Spot[]).filter((s) => this.P[s.p]);
    if (this.opts.start === "spots") return spots.map((s) => ({ p: s.p, x: s.x / 100, y: s.y / 100 }));
    // Mesa tática: quem joga o mapa (ou os titulares, se o mapa não tem posições) nasce junto no spawn do lado.
    const who = spots.length ? spots.map((s) => s.p) : Object.values(this.P).filter((p) => p.status === "titular").map((p) => p.id);
    // Spawn = centro do contorno verde do radar (SPAWNS); sem ele, a etiqueta CT/TR do mapa.
    const tag = ((this.map?.tags || []) as { side: string; x: number; y: number }[]).find((t) => t.side === this.side);
    const sp = SPAWNS[this.map?.id || ""]?.[this.side];
    const [sx, sy] = sp || (tag ? [tag.x, tag.y] : [50, 50]);
    const tall = sp?.[2] === "v";
    const n = who.length;
    const k = (i: number) => (i - (n - 1) / 2) * 0.05; // posição na fila
    const zig = (i: number) => (n > 1 ? (i % 2 ? 0.032 : -0.032) : 0); // zigue-zague, para os nomes não se encostarem
    // Spawn perto da borda: a turma entra um pouco no mapa para caber inteira, com os nomes.
    const cx = tall ? Math.min(0.94, Math.max(0.06, sx / 100)) : Math.min(0.87, Math.max(0.13, sx / 100));
    const cy = tall ? Math.min(0.8, Math.max(0.12, sy / 100)) : Math.min(0.86, Math.max(0.08, sy / 100));
    return who.map((p, i) => ({
      p,
      x: clamp(cx + (tall ? zig(i) : k(i))),
      y: clamp(cy + (tall ? k(i) : zig(i))),
    }));
  }
  // "basis" guarda de qual posicionamento as peças partiram. Se o posicionamento mudar no Admin,
  // as peças voltam para as posições novas; os desenhos continuam.
  private basis() {
    return JSON.stringify(this.defaults());
  }
  private restore(): State {
    const b = this.basis();
    try {
      const s = JSON.parse(localStorage.getItem(this.key()) || "null") as State | null;
      if (s && Array.isArray(s.items)) {
        // Na mesa tática todo mundo sempre começa no spawn; os rabiscos ficam.
        if (this.opts.start === "spawn" || s.basis !== b) {
          s.players = this.defaults();
          s.basis = b;
        }
        return s;
      }
    } catch {}
    return { players: this.defaults(), items: [], basis: b };
  }
  private save() {
    try {
      localStorage.setItem(this.key(), JSON.stringify(this.state));
    } catch {}
    this.ev.change();
  }
  private snapshot() {
    this.undoStack.push(JSON.stringify(this.state));
    if (this.undoStack.length > 60) this.undoStack.shift();
  }

  open(map: GameMap | null, side: Side) {
    this.map = map;
    this.side = side;
    this.undoStack = [];
    this.state = map ? this.restore() : null;
    if (map) this.save();
    else this.ev.change();
    this.draw();
  }

  get hasDrawing() {
    return !!this.state?.items.length;
  }
  get boardData(): SavedBoard {
    return { players: this.state?.players || [], items: this.state?.items || [] };
  }

  private need() {
    if (this.state) return true;
    this.ev.status("Escolha um mapa.");
    return false;
  }

  // Tática do livro: as peças deslizam até as posições dela.
  apply(b: SavedBoard) {
    if (!this.state) return;
    this.snapshot();
    this.state.items = b.items || [];
    this.save();
    if (b.players?.length) this.glide(b.players);
    else this.draw();
  }

  undo() {
    const s = this.undoStack.pop();
    if (!s) return this.ev.status("Nada para desfazer.");
    this.state = JSON.parse(s);
    this.save();
    this.draw();
  }
  deleteLast() {
    if (!this.need()) return;
    if (!this.state!.items.length) return this.ev.status("Não há desenho para apagar.");
    this.snapshot();
    this.state!.items.pop();
    this.save();
    this.draw();
  }
  clear() {
    if (!this.need()) return;
    if (!this.state!.items.length) return this.ev.status("Não há desenhos para limpar.");
    this.snapshot();
    this.state!.items = [];
    this.save();
    this.draw();
    this.ev.status("Desenhos apagados. Ctrl+Z desfaz.");
  }
  reset() {
    if (!this.need()) return;
    this.snapshot();
    this.glide(this.defaults());
    this.ev.status(this.opts.start === "spawn" ? "Todo mundo de volta ao spawn. Ctrl+Z desfaz." : "Peças de volta às posições combinadas. Ctrl+Z desfaz.");
  }

  // Leva as peças até as posições pedidas com uma animação curta.
  private glide(target: Piece[]) {
    const st = this.state!;
    const from = new Map(st.players.map((p) => [p.p, { x: p.x, y: p.y }]));
    st.players = target.map((p) => ({ ...p }));
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now();
    const dur = reduce ? 0 : 420;
    cancelAnimationFrame(this.anim);
    const end = target.map((p) => ({ ...p }));
    const step = (now: number) => {
      const k = dur ? ease(Math.min(1, (now - t0) / dur)) : 1;
      st.players.forEach((p, i) => {
        const a = from.get(p.p) || end[i];
        p.x = a.x + (end[i].x - a.x) * k;
        p.y = a.y + (end[i].y - a.y) * k;
      });
      this.draw();
      if (k < 1) this.anim = requestAnimationFrame(step);
      else this.save();
    };
    this.anim = requestAnimationFrame(step);
  }

  png(name: string) {
    if (!this.need()) return;
    try {
      this.board.toBlob((b) => {
        if (!b) return this.ev.status("Não foi possível gerar a imagem.");
        const a = document.createElement("a");
        a.href = URL.createObjectURL(b);
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      });
    } catch {
      this.ev.status("Não foi possível gerar a imagem por causa de uma foto externa.");
    }
  }

  setTool(t: Tool) {
    this.tool = t;
    this.board.classList.toggle("grab", t === "move");
    this.board.classList.toggle("erase", t === "erase");
  }
  setColor(c: string) {
    this.color = c;
  }

  /* ---------- Zoom ---------- */
  resetZoom() {
    this.view = { z: 1, ox: 0, oy: 0 };
    this.ev.zoom(1);
    this.draw();
  }
  private clampView() {
    const v = this.view;
    v.ox = Math.min(0, Math.max(this.CW - this.CW * v.z, v.ox));
    v.oy = Math.min(0, Math.max(this.CH - this.CH * v.z, v.oy));
  }
  private onWheel(e: WheelEvent) {
    if (!(e.ctrlKey || e.metaKey) || !this.state) return;
    e.preventDefault();
    const r = this.board.getBoundingClientRect();
    const mx = e.clientX - r.left;
    const my = e.clientY - r.top;
    const v = this.view;
    const z = Math.min(5, Math.max(1, v.z * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
    const wx = (mx - v.ox) / v.z;
    const wy = (my - v.oy) / v.z;
    this.view = { z, ox: mx - wx * z, oy: my - wy * z };
    this.clampView();
    this.ev.zoom(z);
    this.draw();
  }

  /* ---------- Tamanho ---------- */
  // A área cinza ocupa toda a coluna central (CW x CH); o mapa é um quadrado de lado S centralizado nela.
  resize() {
    const top = this.wrap.getBoundingClientRect().top;
    const full = !!document.fullscreenElement;
    const roomH = full ? innerHeight - top - 36 : innerHeight - Math.max(top, 120) - 40;
    const oldW = this.CW;
    const oldH = this.CH;
    this.CW = Math.floor(Math.max(280, this.wrap.clientWidth));
    this.CH = Math.floor(Math.max(280, roomH > 280 ? roomH : this.CW));
    this.S = Math.min(this.CW, this.CH);
    this.BX = (this.CW - this.S) / 2;
    this.BY = (this.CH - this.S) / 2;
    if (oldW && (oldW !== this.CW || oldH !== this.CH)) {
      this.view.ox *= this.CW / oldW;
      this.view.oy *= this.CH / oldH;
    }
    const dpr = devicePixelRatio || 1;
    this.board.style.width = `${this.CW}px`;
    this.board.style.height = `${this.CH}px`;
    this.board.width = Math.round(this.CW * dpr);
    this.board.height = Math.round(this.CH * dpr);
    this.draw();
  }

  /* ---------- Desenho ---------- */
  private img(src?: string) {
    if (!src) return null;
    let i = this.imgs.get(src);
    if (!i) {
      i = new Image();
      if (/^https?:/i.test(src)) i.crossOrigin = "anonymous";
      const im = i;
      im.onload = () => this.draw();
      im.onerror = () => {
        im.failed = true;
        this.draw();
      };
      im.src = src;
      this.imgs.set(src, im);
    }
    return i.complete && !i.failed && i.naturalWidth ? i : null;
  }

  private drawUtil(it: UtilItem, X: number, Y: number) {
    const { ctx, S } = this;
    const r = R[it.kind] * S;
    ctx.save();
    if (it.kind === "smoke" || it.kind === "molly") {
      // a molotov tem o mesmo desenho da smoke, em laranja
      const g = ctx.createRadialGradient(X, Y, r * 0.2, X, Y, r);
      if (it.kind === "smoke") {
        g.addColorStop(0, "rgba(225,228,232,.92)");
        g.addColorStop(1, "rgba(180,186,194,.72)");
      } else {
        g.addColorStop(0, "rgba(255,140,60,.92)");
        g.addColorStop(1, "rgba(255,90,20,.72)");
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(X, Y, r, 0, 7);
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, S * 0.002);
      ctx.strokeStyle = it.kind === "smoke" ? "rgba(255,255,255,.9)" : "#ffd2b3";
      ctx.stroke();
    } else if (it.kind === "flash") {
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (Math.PI / 8) * i - Math.PI / 2;
        const rr = i % 2 ? r * 0.45 : r;
        ctx.lineTo(X + Math.cos(a) * rr, Y + Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fillStyle = "#ffe14d";
      ctx.fill();
      ctx.lineWidth = Math.max(1, S * 0.0015);
      ctx.strokeStyle = "#111";
      ctx.stroke();
    } else if (it.kind === "he") {
      ctx.fillStyle = "#2f8f52";
      ctx.beginPath();
      ctx.arc(X, Y, r, 0, 7);
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, S * 0.002);
      ctx.strokeStyle = "#fff";
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.font = `700 ${Math.round(r * 0.95)}px ${font()}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("HE", X, Y + 1);
    }
    ctx.restore();
  }

  private drawArrow(it: Extract<BoardItem, { type: "arrow" }>, w: number) {
    const { ctx, S } = this;
    const [x1, y1] = [it.a[0] * S, it.a[1] * S];
    const [x2, y2] = [it.b[0] * S, it.b[1] * S];
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const h = S * 0.024;
    ctx.strokeStyle = it.color;
    ctx.fillStyle = it.color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2 - Math.cos(ang) * h * 0.6, y2 - Math.sin(ang) * h * 0.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - h * Math.cos(ang - 0.45), y2 - h * Math.sin(ang - 0.45));
    ctx.lineTo(x2 - h * Math.cos(ang + 0.45), y2 - h * Math.sin(ang + 0.45));
    ctx.closePath();
    ctx.fill();
  }

  private pill(text: string, X: number, Y: number) {
    const { ctx, S } = this;
    ctx.font = `600 ${Math.max(11, Math.round(S * 0.019))}px ${font()}`;
    const w = ctx.measureText(text).width + S * 0.016;
    const h = Math.max(16, S * 0.028);
    ctx.fillStyle = "rgba(10,12,15,.85)";
    ctx.beginPath();
    ctx.roundRect(X - w / 2, Y, w, h, 5);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, X, Y + h / 2 + 1);
  }

  draw() {
    const { ctx, S, CW, CH, BX, BY, view } = this;
    const dpr = devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, CW, CH);
    ctx.fillStyle = "#1a1d21";
    ctx.fillRect(0, 0, CW, CH);
    if (!this.state || !this.map) return; // nenhum mapa escolhido ainda
    // zoom: tudo abaixo é desenhado no espaço da lousa (0..S) com a escala e o deslocamento do zoom
    ctx.setTransform(dpr * view.z, 0, 0, dpr * view.z, dpr * (view.ox + BX * view.z), dpr * (view.oy + BY * view.z));
    const radar = this.img(`/assets/radars/${this.map.id}.webp`);
    if (radar) ctx.drawImage(radar, 0, 0, S, S);

    const lw = Math.max(2.5, S * 0.0045);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const it of this.state.items) {
      if (it.type === "stroke") {
        ctx.strokeStyle = it.color;
        ctx.lineWidth = lw;
        ctx.beginPath();
        it.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * S, y * S) : ctx.moveTo(x * S, y * S)));
        if (it.pts.length === 1) ctx.lineTo(it.pts[0][0] * S + 0.1, it.pts[0][1] * S);
        ctx.stroke();
      } else if (it.type === "arrow") this.drawArrow(it, lw * 1.15);
    }
    for (const it of this.state.items) if (it.type === "util") this.drawUtil(it, it.x * S, it.y * S);

    for (const s of this.state.players) {
      const p = this.P[s.p];
      if (!p) continue;
      const X = s.x * S;
      const Y = s.y * S;
      const r = R.player * S;
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,.6)";
      ctx.shadowBlur = 6;
      ctx.fillStyle = p.color || "#999";
      ctx.beginPath();
      ctx.arc(X, Y, r, 0, 7);
      ctx.fill();
      ctx.restore();
      const face = this.img(asset(p.avatar));
      if (face) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(X, Y, r * 0.84, 0, 7);
        ctx.clip();
        ctx.drawImage(face, X - r * 0.84, Y - r * 0.84, r * 1.68, r * 1.68);
        ctx.restore();
      } else {
        ctx.fillStyle = "#101215";
        ctx.font = `700 ${Math.round(r)}px ${fontCond()}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(p.name[0].toUpperCase(), X, Y + 1);
      }
      this.pill(p.name, X, Y + r + 2);
    }
  }

  /* ---------- Ponteiro ---------- */
  // Ponto do mouse em coordenadas da lousa (0..1), já descontando o zoom.
  private pos(e: PointerEvent): Pt {
    const r = this.board.getBoundingClientRect();
    const k = r.width / this.CW;
    const { view, BX, BY, S } = this;
    return [(((e.clientX - r.left) / k - view.ox) / view.z - BX) / S, (((e.clientY - r.top) / k - view.oy) / view.z - BY) / S];
  }
  // Peça embaixo do ponteiro: players e utilitárias (de cima para baixo).
  private hitPiece(pt: Pt): Piece | UtilItem | null {
    const st = this.state!;
    for (let i = st.players.length - 1; i >= 0; i--) if (dist(pt, [st.players[i].x, st.players[i].y]) < R.player * 1.15) return st.players[i];
    for (let i = st.items.length - 1; i >= 0; i--) {
      const it = st.items[i];
      if (it.type === "util" && dist(pt, [it.x, it.y]) < R[it.kind] * 1.1) return it;
    }
    return null;
  }
  private hitItem(pt: Pt) {
    const st = this.state!;
    for (let i = st.items.length - 1; i >= 0; i--) {
      const it = st.items[i];
      if (it.type === "util" && dist(pt, [it.x, it.y]) < R[it.kind] * 1.1) return i;
      if (it.type === "arrow" && segDist(pt, it.a, it.b) < 0.014) return i;
      if (it.type === "stroke" && it.pts.some((p, k) => segDist(pt, p, it.pts[Math.max(0, k - 1)]) < 0.014)) return i;
    }
    return -1;
  }
  private eraseAt(pt: Pt) {
    const i = this.hitItem(pt);
    if (i >= 0 && this.drag && "erasing" in this.drag) {
      this.state!.items.splice(i, 1);
      this.drag.removed++;
      this.draw();
    }
  }

  private onDown(e: PointerEvent) {
    if (!this.state) return;
    // Botão do meio ou direito: arrasta o mapa (com zoom).
    if (e.button === 1 || e.button === 2) {
      if (this.view.z <= 1.001) return;
      e.preventDefault();
      try {
        this.board.setPointerCapture(e.pointerId);
      } catch {}
      this.drag = { pan: true, sx: e.clientX, sy: e.clientY, ox: this.view.ox, oy: this.view.oy };
      this.board.classList.add("pan");
      return;
    }
    if (e.button !== 0) return;
    try {
      this.board.setPointerCapture(e.pointerId);
    } catch {}
    const pt = this.pos(e);
    const tool = this.tool;
    if (tool === "erase") {
      this.snapshot();
      this.drag = { erasing: true, removed: 0 };
      this.eraseAt(pt);
      return;
    }
    // Mover peça: Shift + arrastar em cima dela (ou a ferramenta Mover). Sem Shift, a caneta desenha por cima.
    const piece = e.shiftKey || tool === "move" ? this.hitPiece(pt) : null;
    if (piece) {
      this.snapshot();
      this.drag = { piece, dx: piece.x - pt[0], dy: piece.y - pt[1] };
      this.board.classList.add("grabbing");
      return;
    }
    if (tool === "move") return;
    if (tool === "pen") {
      this.snapshot();
      const it = { type: "stroke" as const, color: this.color, pts: [pt] };
      this.state.items.push(it);
      this.drag = { stroke: it };
      this.draw();
      return;
    }
    if (tool === "arrow") {
      this.snapshot();
      const it = { type: "arrow" as const, color: this.color, a: pt, b: pt };
      this.state.items.push(it);
      this.drag = { arrow: it };
      return;
    }
    if ((UTILS as readonly string[]).includes(tool)) {
      this.snapshot();
      this.state.items.push({ type: "util", kind: tool as Util, x: clamp(pt[0]), y: clamp(pt[1]) });
      this.save();
      this.draw();
    }
  }

  private onMove(e: PointerEvent) {
    const d = this.drag;
    if (!d) {
      // Com Shift em cima de uma peça, o cursor mostra que ela pode ser arrastada.
      if (this.state) this.board.classList.toggle("grab", this.tool === "move" || (e.shiftKey && !!this.hitPiece(this.pos(e))));
      return;
    }
    if ("pan" in d) {
      this.view.ox = d.ox + (e.clientX - d.sx);
      this.view.oy = d.oy + (e.clientY - d.sy);
      this.clampView();
      this.draw();
      return;
    }
    const pt = this.pos(e);
    if ("piece" in d) {
      d.piece.x = clamp(pt[0] + d.dx);
      d.piece.y = clamp(pt[1] + d.dy);
    } else if ("stroke" in d) {
      const last = d.stroke.pts[d.stroke.pts.length - 1];
      if (dist(last, pt) > 0.003) d.stroke.pts.push([+pt[0].toFixed(4), +pt[1].toFixed(4)]);
    } else if ("arrow" in d) d.arrow.b = pt;
    else if ("erasing" in d) this.eraseAt(pt);
    this.draw();
  }

  private endDrag() {
    const d = this.drag;
    if (!d) return;
    if ("pan" in d) {
      this.drag = null;
      this.board.classList.remove("pan");
      return;
    }
    if ("arrow" in d && dist(d.arrow.a, d.arrow.b) < 0.015) {
      this.state!.items.pop();
      this.undoStack.pop();
    }
    if ("erasing" in d && !d.removed) this.undoStack.pop();
    this.drag = null;
    this.board.classList.remove("grabbing");
    this.save();
    this.draw();
  }
}
