"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  addDoc, collection, doc, onSnapshot, orderBy, query, serverTimestamp, updateDoc,
} from "firebase/firestore";
import Link from "next/link";
import { db } from "@/lib/firebase-client";
import { useStaff } from "@/components/AdminShell";
import type { PageDoc, PageType } from "@/lib/types";

type Row = PageDoc & { id: string };

const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

const TYPE_LABEL: Record<PageType, string> = { salvation: "Salvation", reshare: "Reshare", kosong: "Kosong" };

export default function PagesList() {
  const { user } = useStaff();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [type, setType] = useState<PageType>("salvation");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(
    () =>
      onSnapshot(
        query(collection(db, "pages"), orderBy("updatedAt", "desc")),
        (snap) => setRows(snap.docs.map((d) => ({ id: d.id, ...(d.data() as PageDoc) }))),
        (e) => setErr(e.message),
      ),
    [],
  );

  const create = async (e: FormEvent) => {
    e.preventDefault();
    const s = slugify(slug || title);
    if (!title.trim() || !s) return;
    if (rows?.some((r) => r.slug === s)) return setErr(`Slug "${s}" sudah dipakai.`);
    setBusy(true);
    setErr(null);
    try {
      const page: PageDoc = {
        slug: s,
        title: title.trim(),
        type,
        status: "draft",
        theme: "biru",
        background: "putih",
        showLogo: true,
        domains: [],
        waNumber: "",
        blocks: [
          { type: "heading", text: title.trim() },
          { type: "text", text: "Tulis isi halaman di sini." },
        ],
        createdBy: user.email ?? "",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await addDoc(collection(db, "pages"), page);
      setTitle("");
      setSlug("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal membuat halaman");
    } finally {
      setBusy(false);
    }
  };

  const toggleStatus = (r: Row) =>
    updateDoc(doc(db, "pages", r.id), { status: r.status === "live" ? "draft" : "live", updatedAt: serverTimestamp() });

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <h1 className="text-3xl font-bold">Semua halaman</h1>

      <form onSubmit={create} className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-5">
        <label className="flex min-w-56 flex-1 flex-col gap-1 text-sm font-semibold">
          Judul campaign
          <input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Doa Bersama Natal 2026"
            className="h-11 rounded-lg border border-slate-300 px-3 font-normal" />
        </label>
        <label className="flex w-56 flex-col gap-1 text-sm font-semibold">
          Slug (alamat)
          <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder={slugify(title) || "natal-2026"}
            className="h-11 rounded-lg border border-slate-300 px-3 font-normal" />
        </label>
        <label className="flex w-44 flex-col gap-1 text-sm font-semibold">
          Template
          <select value={type} onChange={(e) => setType(e.target.value as PageType)}
            className="h-11 rounded-lg border border-slate-300 bg-white px-3 font-normal">
            <option value="salvation">Salvation</option>
            <option value="reshare">Reshare konten</option>
            <option value="kosong">Kosong</option>
          </select>
        </label>
        <button disabled={busy} className="h-11 rounded-lg bg-blue-700 px-5 font-semibold text-white disabled:opacity-60">
          + Halaman baru
        </button>
      </form>

      {err && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{err}</p>}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
            <tr>
              <th className="px-5 py-3">Halaman</th>
              <th className="px-3 py-3">Template</th>
              <th className="px-3 py-3">Alamat</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-3 py-3"><span className="sr-only">Aksi</span></th>
            </tr>
          </thead>
          <tbody>
            {rows === null && (
              <tr><td colSpan={5} className="px-5 py-6 text-slate-500">Memuat…</td></tr>
            )}
            {rows?.length === 0 && (
              <tr><td colSpan={5} className="px-5 py-6 text-slate-500">Belum ada halaman. Buat yang pertama di atas.</td></tr>
            )}
            {rows?.map((r) => (
              <tr key={r.id} className="border-t border-slate-100">
                <td className="px-5 py-3 font-semibold">{r.title}</td>
                <td className="px-3 py-3">{TYPE_LABEL[r.type] ?? r.type}</td>
                <td className="px-3 py-3">
                  <a href={`/${r.slug}`} target="_blank" rel="noreferrer" className="text-blue-700 underline">/{r.slug}</a>
                </td>
                <td className="px-3 py-3">
                  <button onClick={() => toggleStatus(r)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${r.status === "live" ? "bg-green-100 text-green-900" : "bg-amber-100 text-amber-900"}`}>
                    {r.status === "live" ? "Live" : "Draft"} · ubah
                  </button>
                </td>
                <td className="px-3 py-3 text-right">
                  <span className="inline-flex gap-2">
                    <Link href={`/admin/pages/${r.id}/stats`} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold">
                      Dashboard
                    </Link>
                    <Link href={`/admin/pages/${r.id}/edit`} className="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white">
                      Edit
                    </Link>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-slate-500">Klik Edit untuk menyusun halaman dengan drag &amp; drop. Simpan dengan tombol Publish di editor, lalu ubah status ke Live agar tampil ke publik.</p>
    </div>
  );
}
