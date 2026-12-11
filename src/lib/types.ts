export type ThemeName = "biru" | "merah" | "coklat" | "hijau" | "gradasi";
export type BackgroundMode = "putih" | "lembut" | "gradasi" | "gambar";
export type PageType = "salvation" | "reshare" | "kosong";
export type PageStatus = "draft" | "live";

/** Satu blok konten. Tahap B mengganti ini dengan data editor Puck. */
export type Block =
  | { type: "heading"; text: string }
  | { type: "text"; text: string }
  | { type: "image"; src: string; alt: string }
  | { type: "video"; url: string }
  | { type: "divider" }
  | { type: "button"; label: string; href: string };

export type PageDoc = {
  slug: string;
  title: string;
  type: PageType;
  status: PageStatus;
  theme: ThemeName;
  background: BackgroundMode;
  showLogo: boolean;
  domains: string[];
  waNumber: string;
  blocks: Block[];
  /** Data editor drag & drop (Puck). Kalau kosong, `blocks` lama yang dipakai. */
  puck?: unknown;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
};
