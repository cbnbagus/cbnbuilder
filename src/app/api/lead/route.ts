import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase-admin";
import { isValidVisitorWa, normalizeWa } from "@/lib/wa";

const clean = (s: unknown, max: number) => (typeof s === "string" ? s.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max) : "");
const slug = (s: unknown) => (typeof s === "string" ? s.toLowerCase().replace(/[^a-z0-9_-]/g, "_").slice(0, 40) : "");

/** Simpan nama + WA pengunjung. Satu lead per sesi (kirim ulang = memperbarui). */
export async function POST(req: Request) {
  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return Response.json({ error: "bad json" }, { status: 400 });
  }
  const pageId = typeof b.pageId === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(b.pageId) ? b.pageId : "";
  const nama = clean(b.nama, 80);
  const waRaw = clean(b.wa, 20);
  const sessionId = slug(b.sessionId);
  // Data bisa datang bertahap (per layar): minimal nama atau WA; WA yang diisi harus benar.
  const waOk = waRaw ? isValidVisitorWa(waRaw) : false;
  if (!pageId || !sessionId || (waRaw && !waOk) || (nama.length < 2 && !waOk)) {
    return Response.json({ error: "invalid" }, { status: 400 });
  }
  const answer = b.answer === "BELUM" ? "BELUM" : b.answer === "NGOBROL" ? "NGOBROL" : "YA";
  // Kolom tambahan (mis. Usia, Kota): maksimal 10 kolom, label 40 & isi 500 karakter.
  const extra: Record<string, string> = {};
  if (b.extra && typeof b.extra === "object") {
    for (const [k, v] of Object.entries(b.extra as Record<string, unknown>).slice(0, 10)) {
      const key = clean(k, 40).replace(/[.~*/[\]]/g, " ");
      const val = clean(v, 500);
      if (key && val) extra[key] = val;
    }
  }
  const agama = clean(b.agama, 40) || null;
  const utm = (b.utm ?? {}) as Record<string, unknown>;
  const src = slug(utm.source) || "direct";

  const db = adminDb();
  const page = db.collection("pages").doc(pageId);
  if (!(await page.get()).exists) return Response.json({ error: "not found" }, { status: 404 });

  const leadRef = page.collection("leads").doc(sessionId);
  const isNew = !(await leadRef.get()).exists;
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

  const batch = db.batch();
  batch.set(
    leadRef,
    {
      ...(nama.length >= 2 ? { nama } : {}),
      ...(waOk ? { wa: normalizeWa(waRaw) } : {}),
      answer,
      agama,
      extra,
      utm: { source: src, campaign: slug(utm.campaign) || null, medium: slug(utm.medium) || null },
      ref: slug(b.ref) || null,
      ...(isNew ? { status: "baru", notes: "", createdAt: FieldValue.serverTimestamp() } : {}),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
  if (isNew) {
    batch.set(
      page.collection("daily").doc(day),
      { submit_form: FieldValue.increment(1), src: { [src]: { submit_form: FieldValue.increment(1) } } },
      { merge: true },
    );
  }
  await batch.commit();
  return Response.json({ ok: true });
}
