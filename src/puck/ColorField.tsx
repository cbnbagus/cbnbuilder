"use client";

const PRESETS: { label: string; value: string; swatch: string }[] = [
  { label: "Lembut (tema)", value: "var(--c-panel)", swatch: "#E8EEFC" },
  { label: "Gelap (tema)", value: "var(--c-dark)", swatch: "#14213D" },
  { label: "Warna tema", value: "var(--c-primary)", swatch: "#1D4ED8" },
  { label: "Putih", value: "#FFFFFF", swatch: "#FFFFFF" },
  { label: "Abu muda", value: "#F1F3F7", swatch: "#F1F3F7" },
  { label: "Krem", value: "#FFF7E6", swatch: "#FFF7E6" },
  { label: "Transparan", value: "transparent", swatch: "transparent" },
];

/** Pemilih warna: pilihan cepat yang mengikuti tema + warna bebas. */
export function ColorField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const isHex = /^#[0-9a-f]{6}$/i.test(value ?? "");
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {PRESETS.map((p) => (
          <button
            key={p.value}
            type="button"
            title={p.label}
            aria-label={p.label}
            onClick={() => onChange(p.value)}
            style={{
              width: 32, height: 32, borderRadius: 999, cursor: "pointer",
              background: p.swatch === "transparent"
                ? "repeating-conic-gradient(#ddd 0% 25%, #fff 0% 50%) 50% / 10px 10px"
                : p.swatch,
              border: "1px solid #C9D0DB",
              outline: value === p.value ? "2px solid #1D4ED8" : "none",
              outlineOffset: 2,
            }}
          />
        ))}
      </div>
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
        <input type="color" value={isHex ? value : "#ffffff"} onChange={(e) => onChange(e.target.value)}
          style={{ width: 40, height: 32, padding: 0, border: "1px solid #C9D0DB", borderRadius: 6, background: "#fff" }} />
        Warna lain {isHex && <code>{value}</code>}
      </label>
    </div>
  );
}
