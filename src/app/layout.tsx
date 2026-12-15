import type { Metadata } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import { SiteHeader } from "@/components/site-header";
import { Motion } from "@/components/motion";
import { Toaster } from "@/components/toast";
import "./globals.css";

const barlow = Barlow({ variable: "--font-barlow", subsets: ["latin"], weight: ["400", "600", "700"] });
const barlowCondensed = Barlow_Condensed({
  variable: "--font-barlow-condensed",
  subsets: ["latin"],
  weight: ["600", "700"],
});

export const metadata: Metadata = {
  title: { default: "TFT — Tá Faltando Treino", template: "%s — TFT" },
  description: "Time de CS2 TFT: campeonatos, elenco, posicionamento e táticas.",
  icons: { icon: "/assets/tft.webp" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${barlow.variable} ${barlowCondensed.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col">
        <Motion>
          <SiteHeader />
          {children}
          <Toaster />
        </Motion>
      </body>
    </html>
  );
}
