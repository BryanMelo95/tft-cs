import type { Metadata } from "next";
import { Roster } from "./roster";

export const metadata: Metadata = { title: "Elenco" };

export default function Page() {
  return (
    <main className="wrap flex-1 pt-6.5 pb-12">
      <h1 className="mb-4">Elenco</h1>
      <Roster />
    </main>
  );
}
