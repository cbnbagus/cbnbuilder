import type { BackgroundMode, ThemeName } from "./types";

export type Theme = {
  label: string;
  primary: string; // tombol utama (boleh gradasi)
  dark: string; // kotak gelap / logo
  panel: string; // panel lembut
  soft: string; // latar pilihan terpilih
  text: string; // warna teks aksen (selalu warna solid)
  softText: string;
  bgSoft: string;
  bgStrong: string;
};

export const THEMES: Record<ThemeName, Theme> = {
  biru: { label: "Biru", primary: "#1D4ED8", dark: "#14213D", panel: "#F4F7FE", soft: "#E8EEFC", text: "#1D4ED8", softText: "#1E3A8A",
    bgSoft: "linear-gradient(180deg, #EAF0FF 0%, #FFFFFF 65%)", bgStrong: "linear-gradient(160deg, #DCE6FF 0%, #F3E8FF 100%)" },
  merah: { label: "Merah", primary: "#B91C1C", dark: "#450A0A", panel: "#FEF4F4", soft: "#FDECEC", text: "#B91C1C", softText: "#7F1D1D",
    bgSoft: "linear-gradient(180deg, #FDE8E8 0%, #FFFFFF 65%)", bgStrong: "linear-gradient(160deg, #FBD5D5 0%, #FFF1E6 100%)" },
  coklat: { label: "Coklat", primary: "#8B5A2B", dark: "#3B2414", panel: "#FAF5EF", soft: "#F5ECE3", text: "#7A4E24", softText: "#5C3A1A",
    bgSoft: "linear-gradient(180deg, #F3E6D8 0%, #FFFFFF 65%)", bgStrong: "linear-gradient(160deg, #EBD9C4 0%, #FBF3E9 100%)" },
  hijau: { label: "Hijau", primary: "#15803D", dark: "#052E16", panel: "#F3FAF5", soft: "#E2F4E8", text: "#15803D", softText: "#14532D",
    bgSoft: "linear-gradient(180deg, #DFF3E6 0%, #FFFFFF 65%)", bgStrong: "linear-gradient(160deg, #CDEBD7 0%, #EEF9E8 100%)" },
  gradasi: { label: "Gradasi", primary: "linear-gradient(135deg, #1D4ED8, #7C3AED)", dark: "linear-gradient(135deg, #1E3A8A, #6D28D9)",
    panel: "#F5F3FF", soft: "#EEE9FD", text: "#5B21B6", softText: "#4C1D95",
    bgSoft: "linear-gradient(180deg, #ECE6FF 0%, #FFFFFF 65%)", bgStrong: "linear-gradient(160deg, #DCE4FF 0%, #EDE0FF 100%)" },
};

export function pageBackground(theme: ThemeName, mode: BackgroundMode): string {
  const t = THEMES[theme] ?? THEMES.biru;
  if (mode === "lembut") return t.bgSoft;
  if (mode === "gradasi") return t.bgStrong;
  return "#FFFFFF";
}
