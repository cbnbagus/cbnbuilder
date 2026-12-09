/** Nomor WA ke format internasional tanpa +, mis. 0812… → 62812… */
export function normalizeWa(raw: string): string {
  let d = (raw ?? "").replace(/\D/g, "");
  if (d.startsWith("0")) d = `62${d.slice(1)}`;
  if (d.startsWith("8")) d = `62${d}`;
  return d;
}

export function waLink(number: string, message?: string): string {
  const n = normalizeWa(number);
  const q = message ? `?text=${encodeURIComponent(message)}` : "";
  return n ? `https://wa.me/${n}${q}` : "#";
}

/** Nomor WA pengunjung yang masuk akal: 10–15 digit setelah dinormalkan, diawali 62. */
export function isValidVisitorWa(raw: string): boolean {
  const n = normalizeWa(raw);
  return /^62\d{8,13}$/.test(n);
}
