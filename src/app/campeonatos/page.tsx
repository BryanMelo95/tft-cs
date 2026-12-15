import type { Metadata } from "next";
import { Tournaments } from "./tournaments";

export const metadata: Metadata = { title: "Campeonatos" };

export default function Page() {
  return (
    <main className="wrap flex-1 pt-6.5 pb-12">
      <h1>Campeonatos</h1>
      <Tournaments />
    </main>
  );
}
