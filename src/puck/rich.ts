import { Color, FontSize, TextStyle } from "@tiptap/extension-text-style";

/** Ekstensi tambahan untuk teks kaya: ukuran huruf & warna per kata. */
export const RICH_EXTENSIONS = [TextStyle, FontSize, Color];

/** Gaya isi teks kaya (paragraf, bullet, angka) di editor dan halaman publik. */
export const RICH_CSS = `
/* Di editor, blok dibungkus area drop: jarak antar blok harus sama dengan halaman publik. */
.cbn-flow > [data-puck-dropzone] { display: flex; flex-direction: column; gap: var(--cbn-gap); }
.cbn-rich p { margin: 0 0 0.7em; }
.cbn-rich p:last-child { margin-bottom: 0; }
.cbn-rich ul, .cbn-rich ol { margin: 0 0 0.7em; padding-left: 1.4em; text-align: left; }
.cbn-rich ul { list-style: disc; }
.cbn-rich ol { list-style: decimal; }
.cbn-rich li { margin: 0.25em 0; }
.cbn-rich li p { margin: 0; }
.cbn-rich h2 { font-size: 1.5em; margin: 0 0 0.5em; line-height: 1.25; }
.cbn-rich h3 { font-size: 1.25em; margin: 0 0 0.5em; line-height: 1.3; }
.cbn-rich strong { font-weight: 700; }
.cbn-rich a { color: var(--c-text); text-decoration: underline; }
.cbn-rich blockquote { margin: 0 0 0.7em; padding-left: 1em; border-left: 3px solid var(--c-text); }
`;
