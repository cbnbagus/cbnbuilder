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
  if (!pageId || nama.length < 2 || !isValidVisitorWa(waRaw) || !sessionId) {
    return Response.json({ error: "invalid" }, { status: 400 });
  }
  const answer = b.answer === "BELUM" ? "BELUM" : "YA";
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
      nama,
      wa: normalizeWa(waRaw),
      answer,
      agama,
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
