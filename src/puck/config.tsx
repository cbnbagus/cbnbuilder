import type { Config, Data } from "@puckeditor/core";
import type { CSSProperties, ReactNode } from "react";
import { THEMES, pageBackground } from "@/lib/themes";
import type { BackgroundMode, Block, ThemeName } from "@/lib/types";

/* ---------- Tipe props tiap blok ---------- */
type Align = "left" | "center" | "right";
type HeadingProps = { text: string; size: "s" | "m" | "l"; align: Align };
type TextProps = { text: string; size: "s" | "m" | "l"; align: Align };
type ImageProps = { src: string; alt: string; width: "full" | "medium" | "small"; rounded: "ya" | "tidak" };
type VideoProps = { url: string };
type DividerProps = { spacing: number };
type ButtonProps = { label: string; href: string; variant: "solid" | "outline"; align: Align };
type SpacerProps = { height: number };

export type RootProps = {
  title: string;
  theme: ThemeName;
  background: BackgroundMode;
  showLogo: "ya" | "tidak";
  waNumber: string;
  domains: string;
};

type Components = {
  Judul: HeadingProps;
  Teks: TextProps;
  Gambar: ImageProps;
  Video: VideoProps;
  Garis: DividerProps;
  Tombol: ButtonProps;
  Spasi: SpacerProps;
};

export type PageData = Data<Components, RootProps>;

/* ---------- Pilihan field yang dipakai ulang ---------- */
const alignField = {
  type: "radio" as const,
  label: "Perataan",
  options: [
    { label: "Kiri", value: "left" },
    { label: "Tengah", value: "center" },
    { label: "Kanan", value: "right" },
  ],
};
const sizeField = {
  type: "radio" as const,
  label: "Ukuran",
  options: [
    { label: "Kecil", value: "s" },
    { label: "Sedang", value: "m" },
    { label: "Besar", value: "l" },
  ],
};

const HEADING_SIZE = { s: 24, m: 32, l: 40 };
const TEXT_SIZE = { s: 14, m: 16, l: 19 };
const justify = (a: Align) => (a === "left" ? "flex-start" : a === "right" ? "flex-end" : "center");

export function youtubeEmbed(url: string): string | null {
  const m = (url ?? "").match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : null;
}

/**
 * Konfigurasi blok. Field gambar di sini berupa input URL biasa;
 * editor (client) menggantinya dengan field upload ke Firebase Storage.
 */
export const baseConfig: Config<Components, RootProps> = {
  root: {
    fields: {
      title: { type: "text", label: "Judul halaman (tab browser)" },
      theme: {
        type: "select",
        label: "Palet warna",
        options: (Object.keys(THEMES) as ThemeName[]).map((k) => ({ label: THEMES[k].label, value: k })),
      },
      background: {
        type: "radio",
        label: "Latar halaman",
        options: [
          { label: "Putih", value: "putih" },
          { label: "Lembut", value: "lembut" },
          { label: "Gradasi", value: "gradasi" },
        ],
      },
      showLogo: {
        type: "radio",
        label: "Tampilkan logo",
        options: [
          { label: "Ya", value: "ya" },
          { label: "Tidak", value: "tidak" },
        ],
      },
      waNumber: { type: "text", label: "Nomor WhatsApp tim (62…)" },
      domains: { type: "text", label: "Domain campaign (pisahkan koma)" },
    },
    defaultProps: { title: "", theme: "biru", background: "putih", showLogo: "ya", waNumber: "", domains: "" },
    render: ({ children, theme, background, showLogo }: RootProps & { children: ReactNode }) => {
      const t = THEMES[theme] ?? THEMES.biru;
      const vars = {
        "--c-primary": t.primary,
        "--c-dark": t.dark,
        "--c-text": t.text,
        "--c-panel": t.panel,
        background: pageBackground(theme, background),
        minHeight: "100vh",
        width: "100%",
        color: "#14213D",
        fontFamily: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif",
      } as CSSProperties;
      return (
        <div style={vars}>
          <div style={{ maxWidth: 640, margin: "0 auto", padding: "28px 20px 48px", display: "flex", flexDirection: "column", gap: 20 }}>
            {showLogo !== "tidak" && (
              <div
                aria-label="CBN"
                style={{ width: 36, height: 36, borderRadius: 8, background: "var(--c-dark)", color: "#fff", display: "flex",
                  alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 12 }}
              >
                CBN
              </div>
            )}
            {children}
          </div>
        </div>
      );
    },
  },
  categories: {
    dasar: { title: "Blok dasar", components: ["Judul", "Teks", "Gambar", "Video", "Garis", "Tombol", "Spasi"] },
  },
  components: {
    Judul: {
      label: "Judul",
      fields: { text: { type: "textarea", label: "Teks" }, size: sizeField, align: alignField },
      defaultProps: { text: "Judul halaman", size: "m", align: "center" },
      render: ({ text, size, align }) => (
        <h1 style={{ margin: 0, fontSize: HEADING_SIZE[size] ?? 32, lineHeight: 1.2, fontWeight: 700, textAlign: align, whiteSpace: "pre-line" }}>
          {text}
        </h1>
      ),
    },
    Teks: {
      label: "Teks",
      fields: { text: { type: "textarea", label: "Teks" }, size: sizeField, align: alignField },
      defaultProps: { text: "Tulis paragraf di sini.", size: "m", align: "center" },
      render: ({ text, size, align }) => (
        <p style={{ margin: 0, fontSize: TEXT_SIZE[size] ?? 16, lineHeight: 1.6, textAlign: align, color: "#2B3548", whiteSpace: "pre-line" }}>
          {text}
        </p>
      ),
    },
    Gambar: {
      label: "Gambar",
      fields: {
        src: { type: "text", label: "URL gambar" },
        alt: { type: "text", label: "Deskripsi gambar (untuk pembaca layar)" },
        width: {
          type: "radio",
          label: "Lebar",
          options: [
            { label: "Penuh", value: "full" },
            { label: "Sedang", value: "medium" },
            { label: "Kecil", value: "small" },
          ],
        },
        rounded: { type: "radio", label: "Sudut membulat", options: [{ label: "Ya", value: "ya" }, { label: "Tidak", value: "tidak" }] },
      },
      defaultProps: { src: "", alt: "", width: "full", rounded: "ya" },
      render: ({ src, alt, width, rounded }) => {
        const w = width === "small" ? "45%" : width === "medium" ? "70%" : "100%";
        if (!src) {
          return (
            <div style={{ height: 180, borderRadius: 12, border: "1px dashed #A3ADBE", background: "#EEF1F5", display: "flex",
              alignItems: "center", justifyContent: "center", color: "#4B5567", fontSize: 14 }}>
              Pilih gambar di panel kanan
            </div>
          );
        }
        // eslint-disable-next-line @next/next/no-img-element
        return <img src={src} alt={alt} style={{ width: w, alignSelf: "center", borderRadius: rounded === "ya" ? 12 : 0, display: "block" }} />;
      },
    },
    Video: {
      label: "Video",
      fields: { url: { type: "text", label: "Link YouTube" } },
      defaultProps: { url: "" },
      render: ({ url }) => {
        const src = youtubeEmbed(url);
        if (!src) {
          return (
            <div style={{ aspectRatio: "16 / 9", borderRadius: 12, background: "#14213D", color: "#D5DBE6", display: "flex",
              alignItems: "center", justifyContent: "center", fontSize: 14 }}>
              Tempel link YouTube di panel kanan
            </div>
          );
        }
        return (
          <div style={{ aspectRatio: "16 / 9", borderRadius: 12, overflow: "hidden" }}>
            <iframe src={src} title="Video" style={{ width: "100%", height: "100%", border: 0 }} allowFullScreen />
          </div>
        );
      },
    },
    Garis: {
      label: "Garis",
      fields: { spacing: { type: "number", label: "Jarak atas/bawah (px)", min: 0, max: 80 } },
      defaultProps: { spacing: 8 },
      render: ({ spacing }) => <hr style={{ margin: `${spacing}px 0`, border: 0, borderTop: "1px solid #DDE2EA" }} />,
    },
    Tombol: {
      label: "Tombol",
      fields: {
        label: { type: "text", label: "Tulisan tombol" },
        href: { type: "text", label: "Link (https://… atau https://wa.me/62…)" },
        variant: { type: "radio", label: "Gaya", options: [{ label: "Penuh", value: "solid" }, { label: "Garis", value: "outline" }] },
        align: alignField,
      },
      defaultProps: { label: "Daftar Sekarang", href: "#", variant: "solid", align: "center" },
      render: ({ label, href, variant, align }) => (
        <div style={{ display: "flex", justifyContent: justify(align) }}>
          <a
            href={href}
            style={{
              display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: 48, padding: "0 28px",
              borderRadius: 999, fontWeight: 600, fontSize: 16, textDecoration: "none",
              ...(variant === "solid"
                ? { background: "var(--c-primary)", color: "#fff" }
                : { border: "2px solid var(--c-text)", color: "var(--c-text)", background: "#fff" }),
            }}
          >
            {label}
          </a>
        </div>
      ),
    },
    Spasi: {
      label: "Spasi",
      fields: { height: { type: "number", label: "Tinggi (px)", min: 4, max: 200 } },
      defaultProps: { height: 24 },
      render: ({ height }) => <div style={{ height }} aria-hidden="true" />,
    },
  },
};

/** Data awal untuk halaman yang belum punya data editor (mis. dibuat di Tahap A). */
export function initialData(page: { title: string; theme?: ThemeName; background?: BackgroundMode; showLogo?: boolean;
  waNumber?: string; domains?: string[]; blocks?: Block[] }): PageData {
  let n = 0;
  const id = (t: string) => `${t}-${++n}`;
  const content: PageData["content"] = [];
  for (const b of page.blocks ?? []) {
    if (b.type === "heading") content.push({ type: "Judul", props: { id: id("Judul"), text: b.text, size: "m", align: "center" } });
    if (b.type === "text") content.push({ type: "Teks", props: { id: id("Teks"), text: b.text, size: "m", align: "center" } });
    if (b.type === "image") content.push({ type: "Gambar", props: { id: id("Gambar"), src: b.src, alt: b.alt, width: "full", rounded: "ya" } });
    if (b.type === "video") content.push({ type: "Video", props: { id: id("Video"), url: b.url } });
    if (b.type === "divider") content.push({ type: "Garis", props: { id: id("Garis"), spacing: 8 } });
    if (b.type === "button") content.push({ type: "Tombol", props: { id: id("Tombol"), label: b.label, href: b.href, variant: "solid", align: "center" } });
  }
  return {
    root: {
      props: {
        title: page.title,
        theme: page.theme ?? "biru",
        background: page.background ?? "putih",
        showLogo: page.showLogo === false ? "tidak" : "ya",
        waNumber: page.waNumber ?? "",
        domains: (page.domains ?? []).join(", "),
      },
    },
    content,
  };
}
