import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase-admin";

const clean = (s: unknown, max: number) => (typeof s === "string" ? s.replace(/[\u0000-\u0008\u000b-\u001f]/g, " ").trim().slice(0, max) : "");
const slug = (s: unknown) => (typeof s === "string" ? s.toLowerCase().replace(/[^a-z0-9_-]/g, "_").slice(0, 40) : "");

/** Simpan kesaksian pengunjung (internal, tidak tampil ke publik). Satu kesaksian per sesi. */
export async function POST(req: Request) {
  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return Response.json({ error: "bad json" }, { status: 400 });
  }
  const pageId = typeof b.pageId === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(b.pageId) ? b.pageId : "";
  const sessionId = slug(b.sessionId);
  const cerita = clean(b.cerita, 5000);
  const nama = clean(b.nama, 80);
  const mediaPath = typeof b.mediaPath === "string" && b.mediaPath.startsWith(`testimonies/${pageId}/`) ? b.mediaPath.slice(0, 300) : null;
  if (!pageId || !sessionId || (cerita.length < 3 && !mediaPath)) return Response.json({ error: "invalid" }, { status: 400 });

  const db = adminDb();
  const page = db.collection("pages").doc(pageId);
  if (!(await page.get()).exists) return Response.json({ error: "not found" }, { status: 404 });

  const ref = page.collection("testimonies").doc(sessionId);
  const isNew = !(await ref.get()).exists;
  const lead = await page.collection("leads").doc(sessionId).get();
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

  const batch = db.batch();
  batch.set(ref, {
    cerita,
    nama: nama || (lead.exists ? (lead.data()?.nama as string) : "") || "",
    mediaPath,
    leadId: lead.exists ? sessionId : null,
    wa: lead.exists ? (lead.data()?.wa as string) : null,
    ...(isNew ? { status: "baru", notes: "", createdAt: FieldValue.serverTimestamp() } : {}),
    updatedAt: FieldValue.serverTimestamp(),
  }, { merge: true });
  if (isNew) batch.set(page.collection("daily").doc(day), { testimony: FieldValue.increment(1) }, { merge: true });
  await batch.commit();
  return Response.json({ ok: true });
}
