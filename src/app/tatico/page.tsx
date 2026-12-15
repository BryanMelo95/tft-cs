import type { Metadata } from "next";
import { Tactical } from "./tactical";

export const metadata: Metadata = { title: "Mapa tático" };

export default function Page() {
  return (
    <main className="flex-1 p-2.5">
      <h1 className="sr-only">Mapa tático</h1>
      <Tactical />
    </main>
  );
}
