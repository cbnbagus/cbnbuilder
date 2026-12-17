import type { Config, Data, Slot } from "@puckeditor/core";
import type { CSSProperties, ReactNode } from "react";
import { THEMES, pageBackground } from "@/lib/themes";
import { RICH_CSS, RICH_EXTENSIONS } from "./rich";
import FlowController from "@/components/FlowController";
import PixelLoader, { type PixelIds } from "@/components/PixelLoader";
import { DEFAULT_FLOW, cleanFormFields, withFlowDefaults, type FlowTexts, type FormField } from "@/lib/flow";
import { BUTTON_ACTIONS, ITEM_KINDS, blankItem, cleanPaths, legacyPaths, type Paths, type Screen, type StepItem } from "@/lib/paths";
import { waLink } from "@/lib/wa";
import { youtubeEmbed } from "@/lib/youtube";
import type { BackgroundMode, Block, ThemeName } from "@/lib/types";

/* ---------- Tipe props tiap blok ---------- */
type Align = "left" | "center" | "right";
type FontKey = "sans" | "poppins" | "montserrat" | "playfair" | "merriweather" | "lora";
type Weight = "normal" | "semi" | "bold";
type TextColor = "default" | "aksen" | "abu" | "putih";
type Typo = { font: FontKey; size: number | "s" | "m" | "l"; weight: Weight; color: TextColor; align: Align; italic: "ya" | "tidak" };
type HeadingProps = { text: string } & Typo;
/** `text` = isi teks kaya. Saat dirender, Puck/halaman publik mengubahnya jadi elemen. */
type TextProps = { text: ReactNode } & Typo;
type ImageProps = { src: string; alt: string; width: "full" | "medium" | "small"; rounded: "ya" | "tidak" };
type VideoProps = { url: string };
type DividerProps = { spacing: number };
type ButtonAction = "link" | "wa" | "ya" | "belum" | "ngobrol";
type ButtonProps = {
  label: string;
  action: ButtonAction;
  href: string;
  newTab: "ya" | "tidak";
  waNumber: string;
  waMessage: string;
  variant: "solid" | "outline";
  fullWidth: "ya" | "tidak";
  size: "s" | "m" | "l";
  align: Align;
  pixelEvent?: string;
};
type RowProps = { content: Slot; columns: number; gap: number };
type SpacerProps = { height: number };
type BoxProps = {
  content: Slot;
  bg: string;
  textColor: "gelap" | "putih";
  padding: number;
  radius: number;
  border: "ya" | "tidak";
  shadow: "ya" | "tidak";
};

export type RootProps = {
  title: string;
  theme: ThemeName;
  background: BackgroundMode;
  /** Dipakai bila background = "gambar". */
  bgImage?: string;
  bgFit?: "penuh" | "ulang" | "atas";
  bgVeil?: number; // lapisan putih transparan 0–80 (%) agar teks tetap terbaca
  bgColor?: string; // warna di bawah gambar (terlihat saat gambar belum termuat / di luar gambar)
  /** ID pixel iklan halaman ini. */
  pixel?: PixelIds;
  showLogo: "ya" | "tidak";
  /** Alur lama (sebelum ada `paths`), hanya dibaca untuk halaman lama. */
  flow?: Partial<FlowTexts>;
  formFields?: FormField[];
  /** Alur per tombol utama. Kosong = alur lama dari `flow` + `formFields`. */
  paths?: Partial<Paths>;
  waNumber: string;
  domains: string;
  width: "hp" | "lebar";
  gap: number;
  padding: number;
};

/**
 * Latar halaman: warna/gradasi dari palet, atau gambar upload (untuk LP anak-anak, dll.).
 * "penuh" = gambar memenuhi layar dan diam saat di-scroll (lapisan sticky, juga jalan di iPhone).
 */
function pageBg(p: Pick<RootProps, "theme" | "background" | "bgImage" | "bgFit" | "bgVeil" | "bgColor">): { page: CSSProperties; layer?: CSSProperties } {
  const img = (p.bgImage ?? "").trim();
  if (p.background !== "gambar" || !/^https?:\/\//.test(img)) return { page: { background: pageBackground(p.theme, p.background === "gambar" ? "putih" : p.background) } };
  const veil = Math.min(80, Math.max(0, Number(p.bgVeil) || 0)) / 100;
  const url = `url("${img.replace(/"/g, "%22")}")`;
  const backgroundImage = veil > 0 ? `linear-gradient(rgba(255,255,255,${veil}), rgba(255,255,255,${veil})), ${url}` : url;
  const backgroundColor = /^#[0-9a-f]{3,8}$/i.test(p.bgColor ?? "") ? p.bgColor : "#FFFFFF";
  const fit = p.bgFit ?? "penuh";
  if (fit === "penuh") {
    return {
      page: { backgroundColor },
      layer: { position: "sticky", top: 0, height: "100vh", marginBottom: "-100vh", backgroundImage,
        backgroundSize: "cover", backgroundPosition: "center", backgroundRepeat: "no-repeat", pointerEvents: "none" },
    };
  }
  return {
    page: { backgroundColor, backgroundImage, backgroundPosition: "top center",
      backgroundRepeat: fit === "ulang" ? "repeat" : "no-repeat", backgroundSize: fit === "ulang" ? "auto" : "100% auto" },
  };
}

type Components = {
  Judul: HeadingProps;
  Teks: TextProps;
  Gambar: ImageProps;
  Video: VideoProps;
  Garis: DividerProps;
  Tombol: ButtonProps;
  Spasi: SpacerProps;
  Kotak: BoxProps;
  Baris: RowProps;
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
const BUTTON_SIZE = {
  s: { h: 40, font: 14, pad: "6px 18px" },
  m: { h: 50, font: 16, pad: "8px 28px" },
  l: { h: 58, font: 18, pad: "10px 32px" },
};

/* ---------- Tipografi ---------- */
export const FONTS: Record<FontKey, { label: string; css: string }> = {
  sans: { label: "Sistem (bawaan)", css: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif" },
  poppins: { label: "Poppins", css: "'Poppins', sans-serif" },
  montserrat: { label: "Montserrat", css: "'Montserrat', sans-serif" },
  playfair: { label: "Playfair Display (serif)", css: "'Playfair Display', Georgia, serif" },
  merriweather: { label: "Merriweather (serif)", css: "'Merriweather', Georgia, serif" },
  lora: { label: "Lora (serif)", css: "'Lora', Georgia, serif" },
};
const GOOGLE_FONTS_URL =
  "https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,400;0,600;0,700;1,400&family=Montserrat:ital,wght@0,400;0,600;0,700;1,400" +
  "&family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400&family=Merriweather:ital,wght@0,400;0,700;1,400" +
  "&family=Lora:ital,wght@0,400;0,600;0,700;1,400&display=swap";
const WEIGHT = { normal: 400, semi: 600, bold: 700 };
const COLOR: Record<TextColor, string> = { default: "inherit", aksen: "var(--c-text)", abu: "#4B5567", putih: "#FFFFFF" };
const LEGACY_SIZE = { heading: { s: 24, m: 32, l: 40 }, text: { s: 14, m: 16, l: 19 } };

function typoFields(defaultSizeLabel: string) {
  return {
    font: {
      type: "select" as const,
      label: "Font",
      options: (Object.keys(FONTS) as FontKey[]).map((k) => ({ label: FONTS[k].label, value: k })),
    },
    size: { type: "number" as const, label: `Ukuran huruf (px) ${defaultSizeLabel}`, min: 10, max: 96, step: 1 },
    weight: {
      type: "radio" as const,
      label: "Ketebalan",
      options: [
        { label: "Normal", value: "normal" },
        { label: "Agak tebal", value: "semi" },
        { label: "Tebal", value: "bold" },
      ],
    },
    italic: { type: "radio" as const, label: "Miring", options: [{ label: "Tidak", value: "tidak" }, { label: "Ya", value: "ya" }] },
    color: {
      type: "select" as const,
      label: "Warna teks",
      options: [
        { label: "Ikuti kotak / bawaan", value: "default" },
        { label: "Warna tema", value: "aksen" },
        { label: "Abu-abu", value: "abu" },
        { label: "Putih", value: "putih" },
      ],
    },
    align: alignField,
  };
}

function typoStyle(p: Typo, kind: "heading" | "text"): CSSProperties {
  const px = typeof p.size === "number" ? p.size : LEGACY_SIZE[kind][p.size] ?? (kind === "heading" ? 32 : 16);
  return {
    margin: 0,
    fontFamily: FONTS[p.font]?.css ?? FONTS.sans.css,
    fontSize: px,
    fontWeight: WEIGHT[p.weight] ?? (kind === "heading" ? 700 : 400),
    fontStyle: p.italic === "ya" ? "italic" : "normal",
    color: COLOR[p.color] ?? COLOR.default,
    textAlign: p.align ?? "center",
    lineHeight: kind === "heading" ? 1.2 : 1.6,
    whiteSpace: "pre-line",
  };
}
const justify = (a: Align) => (a === "left" ? "flex-start" : a === "right" ? "flex-end" : "center");

export { youtubeEmbed } from "@/lib/youtube";

/* ---------- Field editor untuk alur per tombol ---------- */
const itemFields = {
  jenis: { type: "select" as const, label: "Jenis", options: ITEM_KINDS },
  teks: { type: "textarea" as const, label: "Teks / pertanyaan / label kolom" },
  gaya: {
    type: "radio" as const,
    label: "Tampilan teks (jenis Teks)",
    options: [
      { label: "Biasa", value: "biasa" },
      { label: "Judul", value: "judul" },
      { label: "Kotak warna", value: "kotak" },
    ],
  },
  pilihan: { type: "text" as const, label: "Pilihan, pisahkan koma (agama, pilihan ganda, isian)" },
  wajib: { type: "radio" as const, label: "Wajib diisi", options: [{ label: "Ya", value: "ya" }, { label: "Tidak", value: "tidak" }] },
  url: { type: "text" as const, label: "Link: gambar / video YouTube / PDF / website / nomor WA khusus" },
  tombol: { type: "text" as const, label: "Tulisan tombol (YA, WA, PDF, link) · teks ajakan (share)" },
  tombol2: { type: "text" as const, label: "Tulisan tombol TIDAK (jenis YA/TIDAK)" },
  lompat: { type: "number" as const, label: "Jika TIDAK, lompat ke layar nomor (0 = tutup)", min: 0, max: 20 },
  pesan: { type: "textarea" as const, label: "Pesan awal WA · caption share" },
  aksi: { type: "select" as const, label: "Aksi tombol custom", options: BUTTON_ACTIONS },
  bentuk: {
    type: "radio" as const,
    label: "Bentuk tombol custom",
    options: [
      { label: "Penuh", value: "penuh" },
      { label: "Garis", value: "garis" },
      { label: "Hijau", value: "hijau" },
    ],
  },
};
const KIND_LABEL = Object.fromEntries(ITEM_KINDS.map((k) => [k.value, k.label]));

function screensField(label: string) {
  return {
    type: "array" as const,
    label,
    arrayFields: {
      judul: { type: "text" as const, label: "Judul layar (boleh kosong)" },
      items: {
        type: "array" as const,
        label: "Isi layar (urutan dari atas)",
        arrayFields: itemFields,
        defaultItemProps: blankItem("teks"),
        getItemSummary: (it: StepItem) =>
          `${(KIND_LABEL[it.jenis] ?? it.jenis).split(" (")[0]}${it.teks ? ` · ${it.teks.slice(0, 28)}` : ""}`,
      },
      tombolLanjut: { type: "text" as const, label: "Tulisan tombol utama di bawah (kosong = Lanjut / Kirim / Tutup)" },
      tampilLanjut: {
        type: "radio" as const,
        label: "Tampilkan tombol utama di bawah",
        options: [
          { label: "Ya", value: "ya" },
          { label: "Tidak (pakai tombol custom saja)", value: "tidak" },
        ],
      },
    },
    defaultItemProps: { judul: "", tombolLanjut: "", tampilLanjut: "ya", items: [blankItem("teks")] } as Screen,
    getItemSummary: (sc: Screen, i?: number) => {
      const isi = sc.judul || (sc.items ?? []).map((it) => (KIND_LABEL[it.jenis] ?? "").replace("Form: ", "").split(" (")[0]).join(", ");
      return `Layar ${(i ?? 0) + 1}${isi ? ` · ${isi.slice(0, 40)}` : ""}`;
    },
  };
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
          { label: "Gambar", value: "gambar" },
        ],
      },
      bgImage: { type: "text", label: "Gambar latar (URL)" },
      bgFit: {
        type: "radio",
        label: "Cara gambar latar ditampilkan",
        options: [
          { label: "Penuhi halaman", value: "penuh" },
          { label: "Ulang (pola)", value: "ulang" },
          { label: "Di atas saja", value: "atas" },
        ],
      },
      bgVeil: { type: "number", label: "Lapisan putih agar teks terbaca (0–80 %)", min: 0, max: 80 },
      bgColor: { type: "text", label: "Warna di bawah gambar (mis. #FFF6D6)" },
      showLogo: {
        type: "radio",
        label: "Tampilkan logo",
        options: [
          { label: "Ya", value: "ya" },
          { label: "Tidak", value: "tidak" },
        ],
      },
      width: {
        type: "radio",
        label: "Lebar halaman",
        options: [
          { label: "Seperti HP (480 px)", value: "hp" },
          { label: "Lebar (720 px)", value: "lebar" },
        ],
      },
      padding: { type: "number", label: "Jarak tepi kiri/kanan (px)", min: 8, max: 64 },
      gap: { type: "number", label: "Jarak antar blok (px)", min: 0, max: 64 },
      waNumber: { type: "text", label: "Nomor WhatsApp tim (62…)" },
      domains: { type: "text", label: "Domain campaign (pisahkan koma)" },
      pixel: {
        type: "object",
        label: "Pixel iklan (kosongkan bila tidak dipakai)",
        objectFields: {
          meta: { type: "text", label: "Meta Pixel ID (Facebook/Instagram)" },
          tiktok: { type: "text", label: "TikTok Pixel ID" },
          google: { type: "text", label: "Google tag ID (GA4 G-… / Ads AW-…), pisahkan koma" },
        },
      },
      paths: {
        type: "object",
        label: "Alur setelah tombol (YA / BELUM / MAU NGOBROL DULU)",
        objectFields: {
          ya: screensField("Jalur tombol YA"),
          belum: screensField("Jalur tombol BELUM"),
          ngobrol: screensField("Jalur tombol MAU NGOBROL DULU"),
        },
      },
    },
    defaultProps: { title: "", theme: "biru", background: "putih", showLogo: "ya", bgImage: "", bgFit: "penuh", bgVeil: 0, bgColor: "", waNumber: "", domains: "", width: "hp", gap: 20, padding: 20, flow: DEFAULT_FLOW, formFields: [] },
    render: ({ children, theme, background, bgImage, bgFit, bgVeil, bgColor, pixel, showLogo, width, gap, padding, waNumber, flow, formFields, paths, puck }: RootProps & {
      children: ReactNode; puck?: { isEditing?: boolean; metadata?: { pageId?: string } };
    }) => {
      const t = THEMES[theme] ?? THEMES.biru;
      const bg = pageBg({ theme, background, bgImage, bgFit, bgVeil, bgColor });
      const maxW = width === "lebar" ? 720 : 480;
      // Di layar lebar: halaman tampil sebagai kolom selebar HP di tengah, latar luar netral.
      const outer: CSSProperties = { minHeight: "100vh", width: "100%", background: "#E9ECF1", display: "flex", justifyContent: "center" };
      const page = {
        "--c-primary": t.primary,
        "--c-dark": t.dark,
        "--c-text": t.text,
        "--c-panel": t.panel,
        ...bg.page,
        width: "100%",
        maxWidth: maxW,
        minHeight: "100vh",
        boxShadow: "0 0 0 1px rgba(20,33,61,0.06), 0 12px 40px rgba(20,33,61,0.10)",
        color: "#14213D",
        fontFamily: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif",
      } as CSSProperties;
      const pad = typeof padding === "number" ? padding : 20;
      return (
        <div style={outer}>
        <div style={page}>
          {/* React memindahkan stylesheet ini ke <head>; font hanya diunduh bila dipakai. */}
          <link rel="stylesheet" href={GOOGLE_FONTS_URL} precedence="default" />
          <style href="cbn-rich" precedence="default">{RICH_CSS}</style>
          {bg.layer && <div aria-hidden="true" style={bg.layer} />}
          <div
            className="cbn-flow"
            style={{ position: "relative", padding: `28px ${pad}px 48px`, display: "flex", flexDirection: "column", gap: "var(--cbn-gap)",
              ["--cbn-gap" as string]: `${typeof gap === "number" ? gap : 20}px` }}
          >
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
          {!puck?.isEditing && puck?.metadata?.pageId && pixel && (pixel.meta || pixel.tiktok || pixel.google) && (
            <PixelLoader ids={pixel} />
          )}
          {!puck?.isEditing && puck?.metadata?.pageId && (
            <FlowController
              pageId={puck.metadata.pageId}
              paths={cleanPaths(paths) ?? legacyPaths(withFlowDefaults(flow), cleanFormFields(formFields))}
              waNumber={waNumber ?? ""}
              pageBg={background === "gambar" ? (bgColor || "#FFFFFF") : pageBackground(theme, background)}
            />
          )}
        </div>
        </div>
      );
    },
  },
  categories: {
    dasar: { title: "Blok dasar", components: ["Judul", "Teks", "Gambar", "Video", "Garis", "Tombol", "Spasi"] },
    tata: { title: "Tata letak", components: ["Kotak", "Baris"] },
  },
  components: {
    Judul: {
      label: "Judul",
      fields: { text: { type: "textarea", label: "Teks (bisa juga diketik langsung di pratinjau)", contentEditable: true }, ...typoFields("· bawaan 32") },
      defaultProps: { text: "Judul halaman", font: "sans", size: 32, weight: "bold", italic: "tidak", color: "default", align: "center" },
      render: ({ text, ...p }) => <h1 style={typoStyle(p, "heading")}>{text}</h1>,
    },
    Teks: {
      label: "Teks",
      fields: {
        text: {
          type: "richtext",
          label: "Teks (blok kata untuk tebal, miring, bullet, ukuran, warna)",
          contentEditable: true,
          options: { codeBlock: false, code: false, heading: { levels: [2, 3] } },
          tiptap: { extensions: RICH_EXTENSIONS },
        },
        ...typoFields("· bawaan 16"),
      },
      defaultProps: { text: "Tulis paragraf di sini.", font: "sans", size: 16, weight: "normal", italic: "tidak", color: "default", align: "center" },
      render: ({ text, ...p }) => (
        <div className="cbn-rich" style={{ ...typoStyle(p, "text"), whiteSpace: "normal" }}>
          {text}
        </div>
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
        action: {
          type: "select",
          label: "Tujuan tombol",
          options: [
            { label: "Alur salvation: jawaban YA (berdoa terima Yesus)", value: "ya" },
            { label: "Alur salvation: jawaban BELUM", value: "belum" },
            { label: "Alur salvation: MAU NGOBROL DULU", value: "ngobrol" },
            { label: "WhatsApp", value: "wa" },
            { label: "Link / website", value: "link" },
          ],
        },
        href: { type: "text", label: "Link (untuk tujuan Link / website)" },
        newTab: { type: "radio", label: "Buka di tab baru (Link)", options: [{ label: "Tidak", value: "tidak" }, { label: "Ya", value: "ya" }] },
        waNumber: { type: "text", label: "Nomor WA (kosong = nomor tim di Pengaturan halaman)" },
        waMessage: { type: "textarea", label: "Pesan awal WhatsApp" },
        variant: { type: "radio", label: "Gaya", options: [{ label: "Penuh", value: "solid" }, { label: "Garis", value: "outline" }] },
        size: {
          type: "radio",
          label: "Ukuran tombol",
          options: [
            { label: "Kecil", value: "s" },
            { label: "Sedang", value: "m" },
            { label: "Besar", value: "l" },
          ],
        },
        fullWidth: { type: "radio", label: "Lebar tombol", options: [{ label: "Pas tulisan", value: "tidak" }, { label: "Penuh", value: "ya" }] },
        align: alignField,
        pixelEvent: { type: "text", label: "Event pixel custom (opsional, mis. KlikDaftar)" },
      },
      defaultProps: {
        label: "Ya, saya berdoa terima Yesus", action: "ya", href: "", newTab: "tidak", waNumber: "",
        waMessage: "Halo, saya ingin bertanya.", variant: "solid", fullWidth: "ya", size: "m", align: "center",
      },
      render: ({ label, action, href, newTab, waNumber, waMessage, variant, fullWidth, size, align, pixelEvent }) => {
        const sz = BUTTON_SIZE[size] ?? BUTTON_SIZE.m;
        const act: ButtonAction = action ?? (href ? "link" : "ya"); // tombol lama (sebelum ada pilihan tujuan) = link
        let url = "#";
        if (act === "link") url = href || "#";
        if (act === "wa" && waNumber) url = waLink(waNumber, waMessage);
        const external = act === "wa" || (act === "link" && newTab === "ya");
        return (
          <div style={{ display: "flex", justifyContent: justify(align) }}>
            <a
              href={url}
              data-cbn-action={act}
              data-cbn-wa-msg={act === "wa" ? waMessage : undefined}
              data-cbn-pixel={pixelEvent?.trim() || undefined}
              data-cbn-btn={label}
              {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
              style={{
                display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: sz.h, padding: sz.pad,
                borderRadius: 999, fontWeight: 600, fontSize: sz.font, textDecoration: "none", textAlign: "center", lineHeight: 1.3,
                boxSizing: "border-box", width: fullWidth === "ya" ? "100%" : undefined,
                ...(act === "wa" && variant !== "outline"
                  ? { background: "#17753F", color: "#fff" }
                  : variant === "solid"
                    ? { background: "var(--c-primary)", color: "#fff" }
                    : { border: "2px solid var(--c-text)", color: "var(--c-text)", background: "#fff" }),
              }}
            >
              {label}
            </a>
          </div>
        );
      },
    },
    Spasi: {
      label: "Spasi",
      fields: { height: { type: "number", label: "Tinggi (px)", min: 4, max: 200 } },
      defaultProps: { height: 24 },
      render: ({ height }) => <div style={{ height }} aria-hidden="true" />,
    },
    Kotak: {
      label: "Kotak",
      fields: {
        content: { type: "slot", label: "Isi kotak" },
        bg: { type: "text", label: "Warna latar kotak" },
        textColor: { type: "radio", label: "Warna teks di dalam", options: [{ label: "Gelap", value: "gelap" }, { label: "Putih", value: "putih" }] },
        padding: { type: "number", label: "Jarak dalam (px)", min: 0, max: 64 },
        radius: { type: "number", label: "Lengkung sudut (px)", min: 0, max: 40 },
        border: { type: "radio", label: "Garis tepi", options: [{ label: "Tidak", value: "tidak" }, { label: "Ya", value: "ya" }] },
        shadow: { type: "radio", label: "Bayangan", options: [{ label: "Tidak", value: "tidak" }, { label: "Ya", value: "ya" }] },
      },
      defaultProps: {
        content: [
          { type: "Teks", props: { text: "Tulis teks di dalam kotak.", font: "sans", size: 16, weight: "normal", italic: "tidak", color: "default", align: "center" } },
        ],
        bg: "var(--c-panel)",
        textColor: "gelap",
        padding: 20,
        radius: 14,
        border: "tidak",
        shadow: "tidak",
      },
      render: ({ content: Content, bg, textColor, padding, radius, border, shadow }) => (
        <div
          style={{
            background: bg || "var(--c-panel)",
            color: textColor === "putih" ? "#FFFFFF" : "#14213D",
            padding: typeof padding === "number" ? padding : 20,
            borderRadius: typeof radius === "number" ? radius : 14,
            border: border === "ya" ? "1px solid rgba(20,33,61,0.15)" : "none",
            boxShadow: shadow === "ya" ? "0 6px 20px rgba(20,33,61,0.12)" : "none",
          }}
        >
          <Content style={{ display: "flex", flexDirection: "column", gap: 12 }} minEmptyHeight={48} />
        </div>
      ),
    },
    Baris: {
      label: "Baris (sejajar)",
      fields: {
        content: { type: "slot", label: "Isi baris" },
        columns: {
          type: "radio",
          label: "Jumlah kolom",
          options: [
            { label: "2", value: 2 },
            { label: "3", value: 3 },
          ],
        },
        gap: { type: "number", label: "Jarak antar kolom (px)", min: 0, max: 40 },
      },
      defaultProps: {
        content: [
          { type: "Tombol", props: { label: "YA", action: "ya", href: "", newTab: "tidak", waNumber: "", waMessage: "", variant: "solid", fullWidth: "ya", size: "m", align: "center" } },
          { type: "Tombol", props: { label: "TIDAK", action: "belum", href: "", newTab: "tidak", waNumber: "", waMessage: "", variant: "outline", fullWidth: "ya", size: "m", align: "center" } },
        ],
        columns: 2,
        gap: 12,
      },
      render: ({ content: Content, columns, gap }) => (
        <Content
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${columns === 3 ? 3 : 2}, minmax(0, 1fr))`,
            gap: typeof gap === "number" ? gap : 12,
            alignItems: "center",
          }}
          minEmptyHeight={56}
        />
      ),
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
    if (b.type === "heading") content.push({ type: "Judul", props: { id: id("Judul"), text: b.text, font: "sans", size: 32, weight: "bold", italic: "tidak", color: "default", align: "center" } });
    if (b.type === "text") content.push({ type: "Teks", props: { id: id("Teks"), text: b.text, font: "sans", size: 16, weight: "normal", italic: "tidak", color: "abu", align: "center" } });
    if (b.type === "image") content.push({ type: "Gambar", props: { id: id("Gambar"), src: b.src, alt: b.alt, width: "full", rounded: "ya" } });
    if (b.type === "video") content.push({ type: "Video", props: { id: id("Video"), url: b.url } });
    if (b.type === "divider") content.push({ type: "Garis", props: { id: id("Garis"), spacing: 8 } });
    if (b.type === "button") content.push({ type: "Tombol", props: { id: id("Tombol"), label: b.label, action: "link", href: b.href, newTab: "tidak",
      waNumber: "", waMessage: "", variant: "solid", fullWidth: "tidak", size: "m", align: "center" } });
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
        width: "hp",
        gap: 20,
        padding: 20,
        flow: DEFAULT_FLOW,
        formFields: [],
      },
    },
    content,
  };
}
