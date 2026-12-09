import type { Metadata } from "next";
import {
  Cormorant_Garamond,
  Golos_Text,
  IBM_Plex_Mono,
  IBM_Plex_Sans,
  Manrope,
  Montserrat,
  PT_Sans,
  Playfair_Display,
} from "next/font/google";
import "./globals.css";

const golosText = Golos_Text({
  variable: "--font-golos",
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const cormorantGaramond = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin", "cyrillic"],
  weight: ["500", "600", "700"],
  display: "swap",
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin", "cyrillic"],
  weight: ["500", "700", "800"],
  display: "swap",
});

const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin", "cyrillic"],
  weight: ["500", "600", "700"],
  display: "swap",
});

const playfairDisplay = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin", "cyrillic"],
  weight: ["500", "600", "700"],
  display: "swap",
});

const ibmPlexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const ptSans = PT_Sans({
  variable: "--font-pt-sans",
  subsets: ["latin", "cyrillic"],
  weight: ["400", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Кадр — AI-студия презентаций",
  description:
    "Создание, импорт, визуальное и AI-редактирование презентаций с векторным экспортом в PDF и PPTX.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const fontVars = [
    golosText.variable,
    ibmPlexMono.variable,
    cormorantGaramond.variable,
    manrope.variable,
    montserrat.variable,
    playfairDisplay.variable,
    ibmPlexSans.variable,
    ptSans.variable,
  ].join(" ");

  return (
    <html lang="ru" className={`${fontVars} h-full antialiased`}>
      <body className="min-h-full bg-[var(--surface-canvas)] text-[var(--ink-primary)] font-sans flex flex-col selection:bg-[var(--accent-soft)] selection:text-[var(--ink-primary)]">
        {children}
      </body>
    </html>
  );
}
