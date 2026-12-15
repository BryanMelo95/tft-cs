import type { Metadata } from "next";
import { Demos } from "./demos";

export const metadata: Metadata = { title: "Demos" };

export default function Page() {
  return (
    <main className="wrap flex-1 pt-5 pb-12">
      <h1 className="sr-only">Demos</h1>
      <Demos />
    </main>
  );
}
