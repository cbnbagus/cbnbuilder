import "server-only";
import { adminDb } from "./firebase-admin";
import type { PageDoc } from "./types";

export type FoundPage = { id: string; data: PageDoc };

/** Cari halaman live berdasarkan domain (keselamatan.vercel.app) lalu berdasarkan slug. */
export async function findPage(host: string, slug?: string): Promise<FoundPage | null> {
  const db = adminDb();
  const cleanHost = host.toLowerCase().split(":")[0];
  if (cleanHost) {
    const byHost = await db.collection("domains").doc(cleanHost).get();
    const pageId = byHost.exists ? (byHost.data()?.pageId as string | undefined) : undefined;
    if (pageId && !slug) {
      const snap = await db.collection("pages").doc(pageId).get();
      if (snap.exists && snap.data()?.status === "live") return { id: snap.id, data: snap.data() as PageDoc };
    }
  }
  if (!slug) return null;
  const q = await db.collection("pages").where("slug", "==", slug).where("status", "==", "live").limit(1).get();
  const doc = q.docs[0];
  return doc ? { id: doc.id, data: doc.data() as PageDoc } : null;
}
