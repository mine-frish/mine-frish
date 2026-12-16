import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/components/AppProvider";
import { SnowfallCanvas } from "@/components/SnowfallCanvas";
import { Navbar } from "@/components/Navbar";
import { LiveDropStrip } from "@/components/LiveDropStrip";
import { AuthModal } from "@/components/AuthModal";
import { PromoModal } from "@/components/PromoModal";
import { Footer } from "@/components/Footer";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600", "700"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "cyrillic-ext"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "MINE FRISH — Winter Update · 3D Minecraft Cases & Upgrader",
  description:
    "Open animated winter cases, inspect 3D Minecraft skins, upgrade to Mythic rarity, climb the Winter Battle Pass, and trade with players in the cloud.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="ru"
      className={`${spaceGrotesk.variable} ${plusJakarta.variable} dark`}
    >
      <body className="font-sans-ui antialiased flex flex-col min-h-screen selection:bg-sky-400/30 selection:text-sky-100">
        <AppProvider>
          <SnowfallCanvas />
          <Navbar />
          <LiveDropStrip />
          <main className="relative z-10 flex-1">{children}</main>
          <Footer />
          <AuthModal />
          <PromoModal />
        </AppProvider>
      </body>
    </html>
  );
}
