import type { Tool } from "./engine";

const stroke = { fill: "none", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const ICON: Record<Tool, React.ReactNode> = {
  move: (
    <svg viewBox="0 0 24 24" {...stroke} strokeWidth={2}>
      <path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" />
    </svg>
  ),
  pen: (
    <svg viewBox="0 0 24 24" {...stroke} strokeWidth={2}>
      <path d="M4 20l4-1 11-11-3-3L5 16l-1 4z" />
      <path d="M14 7l3 3" />
    </svg>
  ),
  arrow: (
    <svg viewBox="0 0 24 24" {...stroke} strokeWidth={2.2}>
      <path d="M5 19L19 5M10 5h9v9" />
    </svg>
  ),
  erase: (
    <svg viewBox="0 0 24 24" {...stroke} strokeWidth={2}>
      <path d="M8 20h12M5 15l9-9 5 5-8 8H8z" />
      <path d="M10 10l5 5" />
    </svg>
  ),
  smoke: (
    <svg viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="9" fill="#c9cdd3" stroke="#fff" strokeWidth="1.5" />
    </svg>
  ),
  flash: (
    <svg viewBox="0 0 24 24">
      <path d="M12 2l2.2 6.2L20 6l-2.8 5.6L22 14l-6.2.9L16 21l-4-4.6L8 21l.2-6.1L2 14l4.8-2.4L4 6l5.8 2.2z" fill="#ffe14d" stroke="#111" strokeWidth="1" />
    </svg>
  ),
  molly: (
    <svg viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="9" fill="#ff7a30" stroke="#ffd2b3" strokeWidth="1.5" />
    </svg>
  ),
  he: (
    <svg viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="9" fill="#2f8f52" stroke="#fff" strokeWidth="1.5" />
      <text x="12" y="15.5" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">
        HE
      </text>
    </svg>
  ),
};

export const TOOLS: [Tool, string, string][] = [
  ["move", "V", "Mover"],
  ["pen", "D", "Desenhar"],
  ["arrow", "S", "Seta"],
  ["erase", "E", "Apagar"],
  ["smoke", "1", "Smoke"],
  ["flash", "2", "Flash"],
  ["molly", "3", "Molotov"],
  ["he", "4", "HE"],
];

export const COLORS: [string, string][] = [
  ["#ffffff", "Branco"],
  ["#fc6000", "Laranja"],
  ["#f2c623", "Amarelo"],
  ["#e5383b", "Vermelho"],
  ["#4aa3f0", "Azul"],
  ["#3fbf6a", "Verde"],
];
