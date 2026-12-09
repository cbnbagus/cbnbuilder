"use client";

import type { ReactNode } from "react";
import type { Editor } from "@tiptap/core";

const SIZES = ["12", "14", "16", "18", "20", "24", "28", "32", "40", "48"];
const COLORS: { label: string; value: string }[] = [
  { label: "Warna tema", value: "var(--c-text)" },
  { label: "Emas", value: "#B7862B" },
  { label: "Merah", value: "#B91C1C" },
  { label: "Biru", value: "#1D4ED8" },
  { label: "Hijau", value: "#15803D" },
  { label: "Gelap", value: "#14213D" },
  { label: "Putih", value: "#FFFFFF" },
];

/** Keluarkan baris aktif dari bullet/nomor (bila ada), lalu jadikan sub-judul atau teks biasa. */
function convertLine(editor: Editor, to: "heading" | "paragraph") {
  for (let i = 0; i < 4 && editor.isActive("listItem"); i++) {
    if (!editor.chain().focus().liftListItem("listItem").run()) break;
  }
  const chain = editor.chain().focus();
  (to === "heading" ? chain.setHeading({ level: 3 }) : chain.setParagraph()).run();
}

const btn: React.CSSProperties = {
  height: 30, border: "1px solid #C9D0DB", borderRadius: 6, background: "#fff", color: "#14213D", fontSize: 12,
  padding: "0 8px", cursor: "pointer", whiteSpace: "nowrap",
};
const ctl: React.CSSProperties = { height: 30, border: "1px solid #C9D0DB", borderRadius: 6, background: "#fff", color: "#14213D", fontSize: 12, padding: "0 4px" };

/** Menu teks kaya: tombol bawaan Puck (tebal, miring, bullet, dll.) + ukuran & warna per kata. */
export function RichMenu({ children, editor }: { children: ReactNode; editor: Editor | null }) {
  const size = (editor?.getAttributes("textStyle").fontSize as string | undefined)?.replace("px", "") ?? "";
  const color = (editor?.getAttributes("textStyle").color as string | undefined) ?? "";
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
      {children}
      <button type="button" style={btn} title="Jadikan baris ini sub-judul (keluar dari bullet)"
        onMouseDown={(e) => e.preventDefault()} onClick={() => editor && convertLine(editor, "heading")}>
        Sub-judul
      </button>
      <button type="button" style={btn} title="Jadikan baris ini teks biasa (hapus bullet / sub-judul)"
        onMouseDown={(e) => e.preventDefault()} onClick={() => editor && convertLine(editor, "paragraph")}>
        Teks biasa
      </button>
      <select
        aria-label="Ukuran huruf kata terpilih"
        title="Ukuran huruf kata terpilih"
        style={ctl}
        value={size}
        onMouseDown={(e) => e.stopPropagation()}
        onChange={(e) => {
          if (!editor) return;
          const v = e.target.value;
          const chain = editor.chain().focus();
          (v ? chain.setFontSize(`${v}px`) : chain.unsetFontSize()).run();
        }}
      >
        <option value="">Ukuran</option>
        {SIZES.map((s) => (
          <option key={s} value={s}>{s}px</option>
        ))}
      </select>
      <select
        aria-label="Warna kata terpilih"
        title="Warna kata terpilih"
        style={ctl}
        value={COLORS.some((c) => c.value === color) ? color : ""}
        onMouseDown={(e) => e.stopPropagation()}
        onChange={(e) => {
          if (!editor) return;
          const v = e.target.value;
          const chain = editor.chain().focus();
          (v ? chain.setColor(v) : chain.unsetColor()).run();
        }}
      >
        <option value="">Warna</option>
        {COLORS.map((c) => (
          <option key={c.value} value={c.value}>{c.label}</option>
        ))}
      </select>
    </div>
  );
}
