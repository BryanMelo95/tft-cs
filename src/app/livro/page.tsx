import type { Metadata } from "next";
import { Book } from "./book";

export const metadata: Metadata = { title: "Livro tático" };

export default function Page() {
  return (
    <main className="wrap flex-1 pt-4.5 pb-12">
      <h1 className="sr-only">Livro tático</h1>
      <Book />
    </main>
  );
}
