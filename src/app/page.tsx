import { Hero, HomeNow, HomeRoster } from "./home";
import { SectionHead } from "@/components/section-head";

export default function Home() {
  return (
    <>
      <Hero />
      <main className="wrap flex-1 space-y-9 pt-6.5 pb-12">
        <section>
          <SectionHead title="Campeonato atual" link={{ href: "/campeonatos", label: "Todos os campeonatos" }} />
          <HomeNow />
        </section>
        <section>
          <SectionHead title="Line" link={{ href: "/elenco", label: "Perfis de cada um" }} />
          <HomeRoster />
        </section>
      </main>
    </>
  );
}
