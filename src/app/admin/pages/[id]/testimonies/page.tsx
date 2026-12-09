"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { collection, doc, getDoc, onSnapshot, orderBy, query, serverTimestamp, updateDoc } from "firebase/firestore";
import { getDownloadURL, ref } from "firebase/storage";
import { db, storage } from "@/lib/firebase-client";
import type { PageDoc } from "@/lib/types";

type Status = "baru" | "dibaca" | "arsip";
type Item = {
  id: string; nama: string; cerita: string; mediaPath: string | null; wa: string | null; status: Status; notes: string;
  createdAt?: { toDate: () => Date };
};
const TABS: { value: Status; label: string }[] = [
  { value: "baru", label: "Belum dibaca" },
  { value: "dibaca", label: "Sudah dibaca" },
  { value: "arsip", label: "Diarsipkan" },
];

/** Kesaksian bersifat internal: hanya staf yang login yang bisa membaca. */
export default function TestimoniesPage() {
  const { id } = useParams<{ id: string }>();
  const [page, setPage] = useState<PageDoc | null>(null);
  const [items, setItems] = useState<Item[] | null>(null);
  const [tab, setTab] = useState<Status>("baru");
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    getDoc(doc(db, "pages", id)).then((s) => s.exists() && setPage(s.data() as PageDoc));
    return onSnapshot(
      query(collection(db, "pages", id, "testimonies"), orderBy("createdAt", "desc")),
      (snap) => setItems(snap.docs.map((d) => { const v = d.data() as Omit<Item, "id">; return { ...v, id: d.id, notes: v.notes ?? "" }; })),
      (e) => setErr(e.message),
    );
  }, [id]);

  const setStatus = (it: Item, status: Status) =>
    updateDoc(doc(db, "pages", id, "testimonies", it.id), { status, updatedAt: serverTimestamp() }).catch((e) => setErr(e.message));
  const saveNotes = (it: Item, notes: string) =>
    notes !== it.notes && updateDoc(doc(db, "pages", id, "testimonies", it.id), { notes, updatedAt: serverTimestamp() }).catch((e) => setErr(e.message));

  const shown = (items ?? []).filter((i) => (i.status ?? "baru") === tab);
  const count = (s: Status) => (items ?? []).filter((i) => (i.status ?? "baru") === s).length;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <div className="flex flex-col gap-1">
        <span className="text-sm text-slate-600">
          <Link href="/admin" className="text-blue-700 underline">Semua halaman</Link> ›{" "}
          <Link href={`/admin/pages/${id}/stats`} className="text-blue-700 underline">{page?.title ?? "Dashboard"}</Link> › Kesaksian
        </span>
        <div className="flex items-center gap-2">
          <h1 className="text-3xl font-bold">Kesaksian</h1>
          <span className="rounded-full bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-900">Internal</span>
        </div>
        <p className="text-sm text-slate-600">Cerita pengunjung setelah berdoa. Hanya bisa dibaca staf CBN, tidak tampil ke publik.</p>
      </div>

      <div className="flex w-fit overflow-hidden rounded-lg border border-slate-300 bg-white text-sm">
        {TABS.map((t) => (
          <button key={t.value} onClick={() => setTab(t.value)}
            className={`h-10 px-4 ${tab === t.value ? "bg-[#14213D] font-semibold text-white" : ""}`}>
            {t.label} · {count(t.value)}
          </button>
        ))}
      </div>

      {err && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{err}</p>}
      {items === null && <p className="text-slate-500">Memuat…</p>}
      {items && shown.length === 0 && <p className="rounded-xl border border-slate-200 bg-white p-6 text-slate-500">Tidak ada kesaksian di sini.</p>}

      {shown.map((it) => (
        <article key={it.id} className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <strong className="text-base">{it.nama || "Anonim"}</strong>
            <span className="text-slate-600">· {it.createdAt?.toDate().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}</span>
            {it.wa && <span className="rounded-full bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-900">Lead · {it.wa}</span>}
          </div>
          <p className="whitespace-pre-line leading-relaxed text-slate-800">{it.cerita}</p>
          {it.mediaPath && <Media path={it.mediaPath} />}
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Catatan tim
            <textarea defaultValue={it.notes} onBlur={(e) => saveNotes(it, e.target.value)} rows={2}
              className="rounded-lg border border-slate-300 p-2 font-normal" placeholder="Mis. sudah didoakan, perlu dikunjungi…" />
          </label>
          <div className="flex flex-wrap gap-2">
            {it.status !== "dibaca" && (
              <button onClick={() => setStatus(it, "dibaca")} className="h-10 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white">Tandai sudah dibaca</button>
            )}
            {it.wa && (
              <a href={`https://wa.me/${it.wa}`} target="_blank" rel="noreferrer"
                className="flex h-10 items-center rounded-lg bg-green-50 px-4 text-sm font-semibold text-green-900">Chat WA</a>
            )}
            {it.status !== "arsip" ? (
              <button onClick={() => setStatus(it, "arsip")} className="h-10 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700">Arsipkan</button>
            ) : (
              <button onClick={() => setStatus(it, "baru")} className="h-10 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700">Kembalikan</button>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}

function Media({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    getDownloadURL(ref(storage, path)).then(setUrl).catch(() => setFailed(true));
  }, [path]);
  if (failed) return <p className="text-sm text-red-700">Media tidak bisa dibuka.</p>;
  if (!url) return <p className="text-sm text-slate-500">Memuat media…</p>;
  const isVideo = /\.(mp4|mov|webm|m4v|3gp)$/i.test(path);
  return isVideo ? (
    <video src={url} controls className="max-h-80 w-full rounded-lg bg-black" />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="Foto kesaksian" className="max-h-80 w-fit rounded-lg" />
  );
}
