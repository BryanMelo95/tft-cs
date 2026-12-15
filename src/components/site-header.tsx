"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { PAGES } from "@/lib/pages";

type NavPage = (typeof PAGES)[number];

// Página antiga (HTML) abre com <a> comum; as novas usam a navegação do Next.
function NavLink({ page, children, ...rest }: { page: NavPage } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  if ("legacy" in page) return <a href={page.href} {...rest}>{children}</a>;
  return (
    <Link href={page.href} {...rest}>
      {children}
      <Pending />
    </Link>
  );
}

// Barrinha que corre embaixo do item enquanto a página nova carrega: o clique sempre tem resposta.
function Pending() {
  const { pending } = useLinkStatus();
  return (
    <span aria-hidden className="pointer-events-none absolute inset-x-2 bottom-0.5 h-0.5 overflow-hidden rounded-full">
      <span className={`block h-full w-1/2 rounded-full bg-[#f4f7fb] transition-opacity ${pending ? "animate-[pending_0.8s_ease-in-out_infinite] opacity-90" : "opacity-0"}`} />
    </span>
  );
}

export function SiteHeader() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const ref = useRef<HTMLElement>(null);
  const btn = useRef<HTMLButtonElement>(null);

  // Fecha o menu do celular ao trocar de página, com Esc ou com clique fora.
  const [lastPath, setLastPath] = useState(path);
  if (lastPath !== path) {
    setLastPath(path);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btn.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, [open]);

  const current = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const pill = hover ?? PAGES.find((p) => current(p.href))?.href ?? null;

  return (
    <header ref={ref} className="sticky top-0 z-60 border-b-4 border-brand bg-band text-[#f4f7fb]">
      <div className="wrap flex min-h-[var(--head)] flex-wrap items-center gap-x-5 gap-y-2 py-2.5">
        <Link href="/" className="group flex items-center gap-2.5 font-display text-2xl font-bold">
          <motion.img
            src="/assets/tft.webp"
            alt=""
            width={44}
            height={44}
            className="size-11"
            whileHover={{ rotate: -8, scale: 1.08 }}
            whileTap={{ scale: 0.92 }}
          />
          <span className="transition-colors group-hover:text-brand">TFT</span>
        </Link>

        <button
          ref={btn}
          type="button"
          className="ms-auto flex size-11 flex-col items-center justify-center gap-[5px] rounded-lg border border-[#2c3138] aria-expanded:border-brand md:hidden"
          aria-expanded={open}
          aria-controls="menu"
          aria-label={open ? "Fechar menu" : "Abrir menu"}
          onClick={() => setOpen((v) => !v)}
        >
          <motion.span className="block h-0.5 w-[22px] rounded bg-[#f4f7fb]" animate={open ? { y: 7, rotate: 45 } : { y: 0, rotate: 0 }} />
          <motion.span className="block h-0.5 w-[22px] rounded bg-[#f4f7fb]" animate={{ opacity: open ? 0 : 1 }} />
          <motion.span className="block h-0.5 w-[22px] rounded bg-[#f4f7fb]" animate={open ? { y: -7, rotate: -45 } : { y: 0, rotate: 0 }} />
        </button>

        {/* Computador: a pílula laranja desliza até o item sob o mouse e volta para a página atual. */}
        <nav aria-label="Seções" className="ms-auto hidden gap-1 md:flex" onMouseLeave={() => setHover(null)}>
          {PAGES.map((p) => {
            const here = current(p.href);
            return (
              <NavLink
                key={p.href}
                page={p}
                aria-current={here ? "page" : undefined}
                onMouseEnter={() => setHover(p.href)}
                onFocus={() => setHover(p.href)}
                onBlur={() => setHover(null)}
                className={`relative flex min-h-11 flex-none items-center rounded-lg px-3 py-2.5 font-semibold transition-colors duration-200 ${pill === p.href ? "text-[#111]" : ""}`}
              >
                {pill === p.href && (
                  <motion.span
                    layoutId="nav-pill"
                    className={`absolute inset-0 rounded-lg ${here ? "bg-brand" : "bg-brand-hi/85"}`}
                    transition={{ type: "spring", stiffness: 500, damping: 38 }}
                  />
                )}
                <span className="pointer-events-none relative">{p.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Atalho para o Admin: qualquer um vê; só a conta do capitão consegue mexer lá dentro. */}
        <Link
          href="/admin"
          aria-current={path.startsWith("/admin") ? "page" : undefined}
          className="relative hidden min-h-11 flex-none items-center rounded-lg border border-[#2c3138] px-3 font-semibold transition-colors hover:border-brand hover:text-brand aria-[current=page]:border-brand aria-[current=page]:text-brand md:flex"
        >
          Admin
          <Pending />
        </Link>

        {/* Celular: lista vertical atrás do botão de três linhas. */}
        <AnimatePresence initial={false}>
          {open && (
            <motion.nav
              id="menu"
              aria-label="Seções"
              className="flex w-full flex-col gap-0.5 overflow-hidden md:hidden"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
            >
              {PAGES.map((p, i) => (
                <motion.div key={p.href} initial={{ x: -12, opacity: 0 }} animate={{ x: 0, opacity: 1, transition: { delay: 0.03 * i } }}>
                  <NavLink
                    page={p}
                    aria-current={current(p.href) ? "page" : undefined}
                    onClick={() => setOpen(false)}
                    className="relative flex min-h-12 items-center rounded-lg px-3.5 py-3 text-lg font-semibold hover:bg-[#1c2026] aria-[current=page]:bg-brand aria-[current=page]:text-[#111]"
                  >
                    {p.label}
                  </NavLink>
                </motion.div>
              ))}
              <motion.div initial={{ x: -12, opacity: 0 }} animate={{ x: 0, opacity: 1, transition: { delay: 0.03 * PAGES.length } }}>
                <Link
                  href="/admin"
                  onClick={() => setOpen(false)}
                  aria-current={path.startsWith("/admin") ? "page" : undefined}
                  className="relative mt-1 flex min-h-12 items-center rounded-lg border border-[#2c3138] px-3.5 py-3 text-lg font-semibold hover:bg-[#1c2026] aria-[current=page]:border-brand aria-[current=page]:text-brand"
                >
                  Admin
                  <Pending />
                </Link>
              </motion.div>
            </motion.nav>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
