"use client";

import { addDoc, collection, deleteDoc, doc, getDocs, orderBy, query, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase-client";
import type { PageData, RootProps } from "@/puck/config";

/**
 * Template disimpan di koleksi `templates`:
 * - "alur": hanya alur setelah tombol (YA / BELUM / MAU NGOBROL DULU)
 * - "halaman": seluruh isi halaman (blok, tema, alur)
 */
export type TemplateScope = "alur" | "halaman";
export type Template = { id: string; name: string; scope: TemplateScope; data: unknown; createdBy: string };

const copy = <T,>(v: T): T => JSON.parse(JSON.stringify(v ?? null));

export async function listTemplates(): Promise<Template[]> {
  const snap = await getDocs(query(collection(db, "templates"), orderBy("createdAt", "desc")));
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Template, "id">) }));
}

export async function saveTemplate(name: string, scope: TemplateScope, page: PageData, createdBy: string) {
  const root = (page.root.props ?? {}) as RootProps;
  const data = scope === "alur"
    ? { paths: copy(root.paths ?? null) }
    : (() => {
        const d = copy(page);
        // Domain milik halaman asal tidak ikut ke template.
        d.root.props = { ...(d.root.props ?? {}), domains: "" } as RootProps;
        return d;
      })();
  await addDoc(collection(db, "templates"), { name: name.trim(), scope, data, createdBy, createdAt: serverTimestamp() });
}

export const deleteTemplate = (id: string) => deleteDoc(doc(db, "templates", id));

/** Pasang template ke data halaman. `mode` "alur" hanya mengganti alur; "halaman" mengganti semuanya. */
export function applyTemplate(tpl: Template, current: PageData, mode: TemplateScope): PageData {
  const cur = copy(current);
  const curRoot = (cur.root.props ?? {}) as RootProps;
  if (mode === "alur") {
    const paths = tpl.scope === "alur"
      ? (tpl.data as { paths?: unknown })?.paths
      : ((tpl.data as PageData)?.root?.props as RootProps | undefined)?.paths;
    cur.root.props = { ...curRoot, paths: copy(paths) as RootProps["paths"] };
    return cur;
  }
  const next = copy(tpl.data as PageData);
  const r = (next.root?.props ?? {}) as RootProps;
  // Judul dan domain tetap milik halaman ini.
  next.root = { ...next.root, props: { ...r, title: curRoot.title, domains: curRoot.domains ?? "" } as RootProps };
  return next;
}
