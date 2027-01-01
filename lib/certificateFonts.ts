import { Amiri, IBM_Plex_Sans_Arabic } from "next/font/google";

// Scoped to the certificate template only — the certificate design
// calls for these, whatever font the site itself uses.
export const amiri = Amiri({
  subsets: ["arabic"],
  weight: ["400", "700"],
  variable: "--font-amiri",
  display: "swap",
});

export const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-arabic",
  display: "swap",
});
