// Menu do site. "legacy" = página ainda servida pelo HTML antigo (public/<id>.html):
// o link é um <a> comum, sem a navegação do Next. Sai daqui quando a página é reescrita.
export const PAGES = [
  { href: "/", label: "Início" },
  { href: "/posicionamento", label: "Posicionamento" },
  { href: "/mesa", label: "Mesa tática" },
  { href: "/livro", label: "Livro de jogadas" },
  { href: "/campeonatos", label: "Campeonatos" },
  { href: "/demos", label: "Demos" },
  { href: "/elenco", label: "Elenco" },
] as const;

export const LEGACY: string[] = PAGES.filter((p) => "legacy" in p).map((p) => p.href.slice(1));
// O Admin fica fora do menu, mas o endereço antigo admin.html também leva à página nova.
export const PORTED = [...PAGES.filter((p) => !("legacy" in p) && p.href !== "/").map((p) => p.href.slice(1)), "admin"];
