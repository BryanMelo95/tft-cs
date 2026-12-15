import type { Metadata } from "next";
import { Positions } from "./positions";

export const metadata: Metadata = { title: "Posicionamento" };

export default function Page() {
  return (
    <main className="wrap flex-1 pt-4.5 pb-12">
      <h1 className="sr-only">Posicionamento</h1>
      <Positions />
    </main>
  );
}
