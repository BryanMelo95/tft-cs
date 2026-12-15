import type { Metadata } from "next";
import { Admin } from "./admin";

// Fora do menu: só o capitão entra, pelo endereço /admin.
export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default function Page() {
  return (
    <main className="wrap flex-1 pb-12">
      <Admin />
    </main>
  );
}
