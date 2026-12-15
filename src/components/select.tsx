"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cx } from "./ui";

export type Option = { value: string; label: string; disabled?: boolean };

// Lista de opções no padrão do site (combobox com teclado: setas, Home/End, Enter, Espaço, Esc).
export function Select({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  options: Option[];
  label: string;
  className?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const selected = Math.max(0, options.findIndex((o) => o.value === value));

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [open]);

  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const show = () => {
    setActive(selected);
    setOpen(true);
  };
  const choose = (i: number) => {
    const o = options[i];
    if (!o || o.disabled) return;
    if (o.value !== value) onChange(o.value);
    setOpen(false);
    btn.current?.focus();
  };
  const onKey = (e: React.KeyboardEvent) => {
    const n = options.length;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) show();
      else setActive((a) => Math.max(0, Math.min(n - 1, a + (e.key === "ArrowDown" ? 1 : -1))));
    } else if ((e.key === "Home" || e.key === "End") && open) {
      e.preventDefault();
      setActive(e.key === "Home" ? 0 : n - 1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (open) choose(active);
      else show();
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === "Tab" && open) setOpen(false);
  };

  return (
    <div ref={wrap} className={cx("relative", className)}>
      <button
        ref={btn}
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKey}
        className={cx(
          "flex min-h-11 w-full items-center justify-between gap-2.5 rounded-lg border bg-bg px-3 py-2 text-left transition-colors",
          open ? "border-brand" : "border-line hover:border-brand",
        )}
      >
        <span className="truncate">{options[selected]?.label}</span>
        <motion.span
          aria-hidden
          animate={{ rotate: open ? -135 : 45, y: open ? 2 : -2 }}
          className={cx("size-2 flex-none border-r-2 border-b-2", open ? "border-brand" : "border-mute")}
        />
      </button>
      <AnimatePresence>
        {open && (
          <motion.ul
            ref={list}
            id={`${id}-list`}
            role="listbox"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98, transition: { duration: 0.12 } }}
            className="absolute inset-x-0 top-[calc(100%+6px)] z-40 max-h-72 min-w-44 origin-top overflow-auto rounded-xl border border-line bg-card p-1.5 shadow-[0_12px_32px_rgba(0,0,0,.45)]"
          >
            {options.map((o, i) => (
              <li
                key={o.value}
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === selected}
                aria-disabled={o.disabled || undefined}
                onClick={() => choose(i)}
                onMouseMove={() => i !== active && setActive(i)}
                className={cx(
                  "flex min-h-10 cursor-pointer items-center justify-between gap-2.5 rounded-md px-3 py-2",
                  i === active && "bg-card-hi",
                  i === selected && "font-bold text-brand",
                  o.disabled && "cursor-default opacity-45",
                )}
              >
                {o.label}
                {i === selected && <span aria-hidden className="h-2.5 w-[5px] -translate-y-0.5 rotate-45 border-r-2 border-b-2 border-current" />}
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
