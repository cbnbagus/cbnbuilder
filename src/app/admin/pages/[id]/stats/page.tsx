"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { collection, doc, getDoc, limit, onSnapshot, orderBy, query, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase-client";
import type { PageDoc } from "@/lib/types";
import { PATH_LABEL, cleanPaths, legacyPaths, type PathKey, type Paths } from "@/lib/paths";
import { cleanFormFields, withFlowDefaults } from "@/lib/flow";
import type { RootProps } from "@/puck/config";

type Daily = Record<string, unknown> & { src?: Record<string, Record<string, number>> };
type Lead = {
  id: string; nama: string; wa: string; answer: "YA" | "BELUM" | "NGOBROL"; agama: string | null; status: string;
  utm?: { source?: string; campaign?: string | null }; createdAt?: { toDate: () => Date };
  extra?: Record<string, string>;
};
type Range = "7" | "30" | "all" | "custom";

const STATUS = [
  { value: "baru", label: "Baru", bg: "#E8EEFC", fg: "#1E3A8A" },
  { value: "dihubungi", label: "Dihubungi", bg: "#FEF3C7", fg: "#78350F" },
  { value: "selesai", label: "Selesai", bg: "#E7F6EC", fg: "#14532D" },
];
const RELIGION_COLORS = ["#1D4ED8", "#14213D", "#EA580C", "#7C8BA6", "#B9C3D4", "#DDE2EA", "#8B5A2B"];

const jktDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
const fmt = (n: number) => n.toLocaleString("id-ID");
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
const titleCase = (s: string) => s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export default function StatsPage() {
  const { id } = useParams<{ id: string }>();
  const [page, setPage] = useState<PageDoc | null>(null);
  const [daily, setDaily] = useState<Record<string, Daily>>({});
  const [leads, setLeads] = useState<Lead[]>([]);
  const [range, setRange] = useState<Range>("all");
  const [now] = useState(() => Date.now()); // waktu saat dashboard dibuka
  const [from, setFrom] = useState(() => jktDay(new Date(now - 29 * 864e5)));
  const [to, setTo] = useState(() => jktDay(new Date(now)));
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("semua");
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    getDoc(doc(db, "pages", id)).then((s) => s.exists() && setPage(s.data() as PageDoc));
    const u1 = onSnapshot(collection(db, "pages", id, "daily"), (snap) => {
      const m: Record<string, Daily> = {};
      snap.forEach((d) => { m[d.id] = d.data() as Daily; });
      setDaily(m);
    }, (e) => setErr(e.message));
    const u2 = onSnapshot(query(collection(db, "pages", id, "leads"), orderBy("createdAt", "desc"), limit(2000)), (snap) => {
      setLeads(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Lead, "id">) })));
    }, (e) => setErr(e.message));
    return () => { u1(); u2(); };
  }, [id]);

  // Rentang tanggal (zona waktu Jakarta).
  const [start, end] = useMemo((): [string, string] => {
    const today = jktDay(new Date(now));
    if (range === "7") return [jktDay(new Date(now - 6 * 864e5)), today];
    if (range === "30") return [jktDay(new Date(now - 29 * 864e5)), today];
    if (range === "custom") return [from, to];
    return ["0000-00-00", "9999-99-99"];
  }, [range, from, to, now]);

  const days = useMemo(() => Object.keys(daily).filter((d) => d >= start && d <= end).sort(), [daily, start, end]);

  const sum = useMemo(() => {
    const t: Record<string, number> = {};
    const src: Record<string, Record<string, number>> = {};
    for (const d of days) {
      for (const [k, v] of Object.entries(daily[d])) {
        if (k === "src" && v && typeof v === "object") {
          for (const [s, kv] of Object.entries(v as Record<string, Record<string, number>>)) {
            src[s] ??= {};
            for (const [kk, n] of Object.entries(kv)) src[s][kk] = (src[s][kk] ?? 0) + (Number(n) || 0);
          }
        } else if (typeof v === "number") t[k] = (t[k] ?? 0) + v;
      }
    }
    return { t, src };
  }, [days, daily]);

  const n = (k: string) => sum.t[k] ?? 0;
  const view = n("view"), reach = n("reach_prayer"), yes = n("answer_yes"), notyet = n("answer_notyet"), askWa = n("ask_wa");
  const talk = n("answer_talk");

  // Susunan layar tiap jalur (dari editor) untuk kartu "Alur per tombol".
  const paths: Paths = (() => {
    const r = ((page?.puck as { root?: { props?: RootProps } } | undefined)?.root?.props ?? {}) as RootProps;
    return cleanPaths(r.paths) ?? legacyPaths(withFlowDefaults(r.flow), cleanFormFields(r.formFields));
  })();
  const answered = yes + notyet;
  const willingYes = n("willing_yes"), willingNo = n("willing_no"), submitted = n("submit_form");
  const religions = Object.entries(sum.t)
    .filter(([k]) => k.startsWith("religion_"))
    .map(([k, v]) => ({ label: titleCase(k.slice(9)), value: v }))
    .sort((a, b) => b.value - a.value);
  const relTotal = religions.reduce((a, r) => a + r.value, 0);

  const perDay = days.map((d) => ({ day: d, yes: Number(daily[d].answer_yes) || 0 }));
  const maxYes = Math.max(1, ...perDay.map((p) => p.yes));
  const peak = perDay.reduce((a, p) => (p.yes > a.yes ? p : a), { day: "", yes: 0 });

  const funnel = [
    { label: "Membuka halaman", value: view },
    { label: "Sampai ke doa", value: reach },
    { label: "Menjawab (YA / BELUM)", value: answered },
    { label: "Memilih agama", value: relTotal },
    { label: "Bersedia dihubungi", value: willingYes },
    { label: "Kirim nama + WhatsApp", value: submitted },
  ];
  const shares = Object.entries(sum.t)
    .filter(([k]) => k.startsWith("share_"))
    .map(([k, v]) => ({ label: titleCase(k.slice(6)), value: v }))
    .sort((a, b) => b.value - a.value);
  const shareTotal = shares.reduce((a, r) => a + r.value, 0);
  const sharedVisits = Object.entries(sum.src).filter(([s]) => s.startsWith("share_")).reduce((a, [, v]) => a + (v.view ?? 0), 0);
  const sources = Object.entries(sum.src)
    .map(([s, v]) => ({ name: s, visitors: v.view ?? 0, yes: v.answer_yes ?? 0, leads: v.submit_form ?? 0 }))
    .sort((a, b) => b.visitors - a.visitors);

  const leadsInRange = leads.filter((l) => {
    const d = l.createdAt ? jktDay(l.createdAt.toDate()) : "";
    if (d && (d < start || d > end)) return false;
    if (statusFilter !== "semua" && l.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    return !q || (l.nama ?? "").toLowerCase().includes(q) || (l.wa ?? "").includes(q.replace(/\D/g, "") || "~");
  });

  // Kolom tambahan dari form (mis. Usia) = gabungan semua kolom yang pernah diisi.
  const extraCols = [...new Set(leads.flatMap((l) => Object.keys(l.extra ?? {})))];

  const setStatus = (l: Lead, status: string) =>
    updateDoc(doc(db, "pages", id, "leads", l.id), { status, updatedAt: serverTimestamp() }).catch((e) => setErr(e.message));

  const exportCsv = () => {
    const rows = [["Waktu", "Nama", ...extraCols, "WhatsApp", "Jawaban", "Agama", "Sumber", "Campaign", "Status"]];
    for (const l of leadsInRange) {
      rows.push([
        l.createdAt ? l.createdAt.toDate().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" }) : "",
        l.nama ?? "", ...extraCols.map((c) => l.extra?.[c] ?? ""), l.wa ?? "", l.answer, l.agama ?? "", l.utm?.source ?? "", l.utm?.campaign ?? "", l.status,
      ]);
    }
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `leads-${page?.slug ?? id}-${jktDay(new Date())}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-sm text-slate-600"><Link href="/admin" className="text-blue-700 underline">Semua halaman</Link> › Dashboard</span>
          <h1 className="text-3xl font-bold">{page?.title ?? "Memuat…"}</h1>
          <span className="text-sm text-slate-600">
            {range === "all" ? "Semua data" : `${start} s/d ${end}`} · {fmt(view)} kunjungan · diperbarui langsung
          </span>
        </div>
        <div className="flex-1" />
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex overflow-hidden rounded-lg border border-slate-300 bg-white text-sm">
            {([["7", "7 hari"], ["30", "30 hari"], ["all", "Semua"], ["custom", "Pilih tanggal"]] as [Range, string][]).map(([v, l]) => (
              <button key={v} onClick={() => setRange(v)} className={`h-10 px-3 ${range === v ? "bg-[#14213D] font-semibold text-white" : ""}`}>{l}</button>
            ))}
          </div>
          {range === "custom" && (
            <span className="flex items-center gap-1 text-sm">
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="Dari tanggal" className="h-10 rounded-lg border border-slate-300 px-2" />
              –
              <input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="Sampai tanggal" className="h-10 rounded-lg border border-slate-300 px-2" />
            </span>
          )}
          <Link href={`/admin/pages/${id}/testimonies`} className="flex h-10 items-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold">
            Kesaksian{n("testimony") ? ` · ${fmt(n("testimony"))}` : ""}
          </Link>
          <Link href={`/admin/pages/${id}/edit`} className="flex h-10 items-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold">Edit halaman</Link>
          <button onClick={exportCsv} className="h-10 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white">Export CSV</button>
        </div>
      </div>

      {err && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{err}</p>}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi label="Pengunjung" value={view} sub={`${pct(reach, view)}% sampai ke doa`} />
        <Kpi label="Sampai ke doa" value={reach} sub={`${pct(answered, reach)}% lanjut menjawab`} />
        <Kpi label="Klik “YA”" value={yes} sub={`${pct(yes, answered)}% dari yang menjawab`} />
        <Kpi label="Form terkirim" value={submitted} sub={`${pct(submitted, willingYes)}% dari yang bersedia`} />
      </div>

      <h2 className="-mb-2 text-base font-semibold">Jawaban pengunjung</h2>
      <div className="grid gap-4 md:grid-cols-3">
        <Answer label="Tombol utama" items={[["YA", yes, "#1D4ED8"], ["BELUM", notyet, "#6B7488"], ["NGOBROL", talk, "#9A3412"], ["TANYA WA", askWa, "#15803D"]]} share={pct(yes, answered)} note={`${pct(yes, answered)}% memilih ya`} />
        <Answer label="Bersedia dihubungi" items={[["YA", willingYes, "#1D4ED8"], ["TIDAK", willingNo, "#6B7488"]]} share={pct(willingYes, willingYes + willingNo)} note={`${pct(willingYes, willingYes + willingNo)}% bersedia`} />
        <Answer label="Form nama + WhatsApp" items={[["TERKIRIM", submitted, "#1D4ED8"], ["TIDAK DIISI", Math.max(0, willingYes - submitted), "#6B7488"]]} share={pct(submitted, willingYes)} note={`${pct(submitted, willingYes)}% mengirim form`} />
      </div>

      <Card title="Alur per tombol" aside="berapa orang sampai di setiap layar">
        <div className="grid gap-6 md:grid-cols-3">
          {(["ya", "belum", "ngobrol"] as PathKey[]).map((k) => {
            const screens = paths[k];
            const start = n(`step_${k}_1`);
            return (
              <div key={k} className="flex flex-col gap-2">
                <p className="text-xs font-bold tracking-wide text-slate-600">{PATH_LABEL[k]}</p>
                {screens.length === 0 && <p className="text-sm text-slate-500">Belum diatur.</p>}
                {screens.map((sc, i) => {
                  const v = n(`step_${k}_${i + 1}`);
                  const first = sc.items.find((it) => it.teks)?.teks ?? "";
                  return (
                    <div key={i} className="flex flex-col gap-1">
                      <div className="flex justify-between gap-2 text-sm">
                        <span className="truncate">{i + 1}. {sc.judul || first || "Layar"}</span>
                        <span className="flex-none font-mono text-xs text-slate-600">{fmt(v)} · {pct(v, start)}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-blue-700" style={{ width: `${pct(v, start)}%` }} /></div>
                      {sc.items.filter((it) => it.jenis === "tombol").map((it, j) => {
                        const c = n(`button_${k}_${i + 1}_${j + 1}`);
                        return (
                          <div key={j} className="flex justify-between gap-2 pl-4 text-xs text-slate-600">
                            <span className="truncate">↳ Tombol “{it.tombol || "Tombol"}”</span>
                            <span className="flex-none font-mono">{fmt(c)} klik · {pct(c, v)}%</span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
        <p className="mt-4 border-t border-slate-100 pt-3 text-sm text-slate-600">
          Klik di dalam alur: <strong>{fmt(n("download"))}</strong> download PDF · <strong>{fmt(Object.entries(sum.t).filter(([x]) => x === "link" || x.startsWith("link_")).reduce((a, [, v]) => a + v, 0))}</strong> buka link · <strong>{fmt(askWa)}</strong> chat WhatsApp
        </p>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Klik “YA” per hari" aside={peak.yes ? `puncak ${peak.day} · ${peak.yes} klik` : undefined}>
          {perDay.length === 0 ? <Empty /> : (
            <>
              <div className="flex h-44 items-end gap-1 border-b border-slate-200">
                {perDay.map((p) => (
                  <div key={p.day} title={`${p.day}: ${p.yes}`} className="flex-1 rounded-t"
                    style={{ height: `${Math.max(2, (p.yes / maxYes) * 100)}%`, background: p.day === peak.day ? "#1D4ED8" : "#A9BEF2" }} />
                ))}
              </div>
              <div className="flex justify-between text-xs text-slate-600"><span>{perDay[0].day}</span><span>{perDay.at(-1)?.day}</span></div>
            </>
          )}
        </Card>
        <Card title="Agama yang dipilih">
          {relTotal === 0 ? <Empty /> : (
            <div className="flex flex-wrap items-center gap-6">
              <div className="flex h-40 w-40 flex-none items-center justify-center rounded-full" role="img" aria-label="Diagram agama"
                style={{ background: `conic-gradient(${religions.map((r, i) => {
                  const a = religions.slice(0, i).reduce((s, x) => s + x.value, 0) / relTotal * 360;
                  const b = a + (r.value / relTotal) * 360;
                  return `${RELIGION_COLORS[i % RELIGION_COLORS.length]} ${a}deg ${b}deg`;
                }).join(", ")})` }}>
                <div className="flex h-24 w-24 flex-col items-center justify-center rounded-full bg-white">
                  <span className="text-xl font-semibold">{fmt(relTotal)}</span><span className="text-xs text-slate-600">jawaban</span>
                </div>
              </div>
              <div className="flex min-w-44 flex-1 flex-col gap-2 text-sm">
                {religions.map((r, i) => (
                  <div key={r.label} className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-sm" style={{ background: RELIGION_COLORS[i % RELIGION_COLORS.length] }} />
                    <span className="flex-1">{r.label}</span>
                    <span className="font-mono text-xs text-slate-600">{fmt(r.value)} · {pct(r.value, relTotal)}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Seberapa jauh mereka membaca">
          {funnel.map((f, i) => (
            <div key={f.label} className="flex flex-col gap-1">
              <div className="flex justify-between text-sm"><span>{f.label}</span><span className="font-mono text-xs text-slate-600">{fmt(f.value)} · {pct(f.value, view)}%</span></div>
              <div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full" style={{ width: `${pct(f.value, view)}%`, background: i < 2 ? "#1D4ED8" : "#14213D" }} /></div>
            </div>
          ))}
        </Card>
        <Card title="Sumber traffic" aside="dari utm_source di link iklan">
          {sources.length === 0 ? <Empty /> : (
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs uppercase tracking-wide text-slate-600">
                <th className="py-2 font-semibold">Sumber</th><th className="py-2 text-right font-semibold">Pengunjung</th>
                <th className="py-2 text-right font-semibold">Klik YA</th><th className="py-2 text-right font-semibold">Leads</th>
              </tr></thead>
              <tbody>{sources.map((s) => (
                <tr key={s.name} className="border-t border-slate-100">
                  <td className="py-3">{s.name}</td><td className="py-3 text-right font-mono">{fmt(s.visitors)}</td>
                  <td className="py-3 text-right font-mono">{fmt(s.yes)}</td><td className="py-3 text-right font-mono">{fmt(s.leads)}</td>
                </tr>))}
              </tbody>
            </table>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Dibagikan (reshare)" aside={`${fmt(shareTotal)} klik bagikan · ${fmt(sharedVisits)} kunjungan dari link share`}>
          {shares.length === 0 ? <Empty /> : shares.map((r) => (
            <div key={r.label} className="flex flex-col gap-1">
              <div className="flex justify-between text-sm"><span>{r.label}</span><span className="font-mono text-xs text-slate-600">{fmt(r.value)} · {pct(r.value, shareTotal)}%</span></div>
              <div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-orange-600" style={{ width: `${pct(r.value, shareTotal)}%` }} /></div>
            </div>
          ))}
        </Card>
        <Card title="Kesaksian">
          <p className="text-3xl font-semibold">{fmt(n("testimony"))}</p>
          <p className="text-sm text-slate-600">cerita masuk pada periode ini · {pct(n("testimony"), yes)}% dari yang menjawab YA</p>
          <Link href={`/admin/pages/${id}/testimonies`} className="w-fit rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white">Baca kesaksian</Link>
        </Card>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-3 p-5">
          <h2 className="text-xl font-bold">Leads</h2>
          <span className="text-sm text-slate-600">
            {fmt(leadsInRange.length)} leads · {leadsInRange.filter((l) => l.answer === "YA").length} dari YA · {leadsInRange.filter((l) => l.answer === "BELUM").length} dari BELUM
          </span>
          <div className="flex-1" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama / nomor" aria-label="Cari leads"
            className="h-10 w-52 rounded-lg border border-slate-300 px-3 text-sm" />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter status"
            className="h-10 rounded-lg border border-slate-300 bg-white px-2 text-sm">
            <option value="semua">Status: semua</option>
            {STATUS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
              <tr><th className="px-5 py-3">Waktu</th><th className="px-3 py-3">Nama</th>
                {extraCols.map((c) => <th key={c} className="px-3 py-3">{c}</th>)}
                <th className="px-3 py-3">WhatsApp</th>
                <th className="px-3 py-3">Jawaban</th><th className="px-3 py-3">Agama</th><th className="px-3 py-3">Sumber</th>
                <th className="px-3 py-3">Follow up</th><th className="px-5 py-3"><span className="sr-only">Aksi</span></th></tr>
            </thead>
            <tbody>
              {leadsInRange.length === 0 && <tr><td colSpan={8 + extraCols.length} className="px-5 py-6 text-slate-500">Belum ada leads pada periode ini.</td></tr>}
              {leadsInRange.map((l) => {
                const st = STATUS.find((s) => s.value === l.status) ?? STATUS[0];
                return (
                  <tr key={l.id} className="border-t border-slate-100">
                    <td className="px-5 py-3 font-mono text-xs text-slate-600">
                      {l.createdAt?.toDate().toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="px-3 py-3 font-semibold">{l.nama ?? "–"}</td>
                    {extraCols.map((c) => <td key={c} className="px-3 py-3">{l.extra?.[c] ?? "–"}</td>)}
                    <td className="px-3 py-3 font-mono text-xs">{l.wa}</td>
                    <td className="px-3 py-3"><span className={`rounded-full px-2 py-1 text-xs font-bold ${l.answer === "YA" ? "bg-blue-50 text-blue-900" : l.answer === "NGOBROL" ? "bg-amber-50 text-amber-900" : "bg-orange-100 text-orange-900"}`}>{l.answer}</span></td>
                    <td className="px-3 py-3">{l.agama ?? "–"}</td>
                    <td className="px-3 py-3 text-slate-700">{l.utm?.source ?? "direct"}</td>
                    <td className="px-3 py-3">
                      <select value={l.status} onChange={(e) => setStatus(l, e.target.value)} aria-label={`Status follow up ${l.nama}`}
                        className="rounded-full px-2 py-1 text-xs font-semibold" style={{ background: st.bg, color: st.fg }}>
                        {STATUS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                      </select>
                    </td>
                    <td className="px-5 py-2 text-right">
                      {l.wa && (
                        <a href={`https://wa.me/${l.wa}`} target="_blank" rel="noreferrer"
                          className="inline-flex h-9 items-center rounded-lg bg-green-50 px-3 text-xs font-semibold text-green-900">Chat WA</a>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Kpi({ label, value, sub }: { label: string; value: number; sub: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-white p-5">
      <span className="text-sm text-slate-600">{label}</span>
      <span className="text-3xl font-semibold">{fmt(value)}</span>
      <span className="text-xs text-slate-600">{sub}</span>
    </div>
  );
}

function Answer({ label, items, share, note }: { label: string; items: [string, number, string][]; share: number; note: string }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5">
      <span className="text-sm text-slate-600">{label}</span>
      <div className="flex gap-6">
        {items.map(([l, v, c]) => (
          <div key={l} className="flex flex-col">
            <span className="text-2xl font-semibold" style={{ color: c === "#1D4ED8" ? undefined : c }}>{fmt(v)}</span>
            <span className="text-xs font-semibold tracking-wide" style={{ color: c }}>{l}</span>
          </div>
        ))}
      </div>
      <div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-blue-700" style={{ width: `${share}%` }} /></div>
      <span className="text-xs text-slate-600">{note}</span>
    </div>
  );
}

function Card({ title, aside, children }: { title: string; aside?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap justify-between gap-2"><h2 className="text-sm font-semibold">{title}</h2>{aside && <span className="text-xs text-slate-600">{aside}</span>}</div>
      {children}
    </section>
  );
}

function Empty() {
  return <p className="py-6 text-sm text-slate-500">Belum ada data pada periode ini.</p>;
}
