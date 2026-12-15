"use client";

import { useEffect, useState } from "react";
import { load, type Collections } from "./tft";

type Pick<K extends keyof Collections> = { [P in K]: Collections[P] };
type State<K extends keyof Collections> =
  | { status: "loading"; data: null; error: null }
  | { status: "ready"; data: Pick<K>; error: null }
  | { status: "error"; data: null; error: Error };

// Carrega as coleções pedidas no navegador (banco, com os JSON de reserva).
// O primeiro desenho, no servidor e no navegador, é sempre o estado "loading".
export function useData<K extends keyof Collections>(...names: K[]): State<K> {
  const [state, setState] = useState<State<K>>({ status: "loading", data: null, error: null });
  const key = names.join(",");
  useEffect(() => {
    let alive = true;
    const list = key.split(",") as K[];
    Promise.all(list.map((n) => load(n)))
      .then((values) => {
        if (!alive) return;
        const data = Object.fromEntries(list.map((n, i) => [n, values[i]])) as unknown as Pick<K>;
        setState({ status: "ready", data, error: null });
      })
      .catch((error: Error) => alive && setState({ status: "error", data: null, error }));
    return () => {
      alive = false;
    };
  }, [key]);
  return state;
}
