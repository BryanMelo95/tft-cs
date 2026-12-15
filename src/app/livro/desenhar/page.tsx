import type { Metadata } from "next";
import { Board } from "@/components/board/board";

export const metadata: Metadata = { title: "Desenhar tática" };

// Livro de jogadas > Desenhar tática: monta e salva (ou edita) uma tática de um mapa.
export default function Page() {
  return (
    <main className="flex-1 p-2.5">
      <h1 className="sr-only">Desenhar tática</h1>
      <Board mode="jogada" />
    </main>
  );
}
