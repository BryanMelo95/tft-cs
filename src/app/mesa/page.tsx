import type { Metadata } from "next";
import { Board } from "@/components/board/board";

export const metadata: Metadata = { title: "Mesa tática" };

// Mesa tática: rabiscar ideias ao vivo (transmitindo a tela), sem salvar.
export default function Page() {
  return (
    <main className="flex-1 p-2.5">
      <h1 className="sr-only">Mesa tática</h1>
      <Board mode="mesa" />
    </main>
  );
}
