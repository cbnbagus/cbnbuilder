import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase-admin";

const ALLOWED = new Set([
  "view", "reach_prayer", "answer_yes", "answer_notyet", "ask_wa",
  "religion", "willing_yes", "willing_no", "submit_form", "share",
  "answer_talk", "step", "download", "link", "button",
]);
const clean = (s?: unknown) =>
  typeof s === "string" ? s.toLowerCase().replace(/[^a-z0-9_-]/g, "_").slice(0, 40) : "";
const NINETY_DAYS = 90 * 24 * 60 * 60 * 1000;

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return new Response(null, { status: 400 });
  }
  const pageId = typeof body.pageId === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(body.pageId) ? body.pageId : "";
  const type = String(body.type ?? "");
  if (!pageId || !ALLOWED.has(type)) return new Response(null, { status: 400 });

  const value = clean(body.value);
  const utm = (body.utm ?? {}) as Record<string, unknown>;
  const src = clean(utm.source) || "direct";
  const key = value ? `${type}_${value}` : type; // mis. religion_kristen, share_whatsapp
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

  const db = adminDb();
  const page = db.collection("pages").doc(pageId);
  const exists = (await page.get()).exists;
  if (!exists) return new Response(null, { status: 404 });

  const batch = db.batch();
  batch.set(page.collection("events").doc(), {
    type,
    value: value || null,
    sessionId: clean(body.sessionId) || null,
    ref: clean(body.ref) || null,
    utm: { source: src, campaign: clean(utm.campaign) || null, medium: clean(utm.medium) || null },
    ts: FieldValue.serverTimestamp(),
    expireAt: Timestamp.fromMillis(Date.now() + NINETY_DAYS),
  });
  batch.set(
    page.collection("daily").doc(day),
    { [key]: FieldValue.increment(1), src: { [src]: { [key]: FieldValue.increment(1) } } },
    { merge: true },
  );
  await batch.commit();
  return new Response(null, { status: 204 });
}
