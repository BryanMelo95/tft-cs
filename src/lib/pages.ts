// Menu do site. "legacy" = página ainda servida pelo HTML antigo (public/<id>.html):
// o link é um <a> comum, sem a navegação do Next. Sai daqui quando a página é reescrita.
export const PAGES = [
  { href: "/", label: "Início" },
  { href: "/posicionamento", label: "Posicionamento", legacy: true },
  { href: "/tatico", label: "Mapa tático", legacy: true },
  { href: "/livro", label: "Livro tático", legacy: true },
  { href: "/campeonatos", label: "Campeonatos" },
  { href: "/demos", label: "Demos", legacy: true },
  { href: "/elenco", label: "Elenco" },
] as const;

export const LEGACY = [...PAGES.filter((p) => "legacy" in p).map((p) => p.href.slice(1)), "admin"];
export const PORTED = PAGES.filter((p) => !("legacy" in p) && p.href !== "/").map((p) => p.href.slice(1));
