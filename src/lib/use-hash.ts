"use client";

import { useSyncExternalStore } from "react";

const subscribe = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};

// Parte do endereço depois do "#", sem o "#". No servidor (pré-renderização) é sempre vazio.
export function useHash() {
  return useSyncExternalStore(
    subscribe,
    () => decodeURIComponent(window.location.hash.slice(1)),
    () => "",
  );
}

export const setHash = (h: string) => {
  window.location.hash = h;
};
