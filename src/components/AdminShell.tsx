"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { onAuthStateChanged, signInWithPopup, signOut, type User } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db, googleProvider } from "@/lib/firebase-client";

type Role = "admin" | "editor";
type Staff = { user: User; role: Role };
type State =
  | { kind: "loading" }
  | { kind: "signed-out" }
  | { kind: "denied"; email: string }
  | { kind: "ok"; staff: Staff };

const StaffContext = createContext<Staff | null>(null);
export const useStaff = () => {
  const s = useContext(StaffContext);
  if (!s) throw new Error("useStaff dipakai di luar AdminShell");
  return s;
};

export default function AdminShell({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [error, setError] = useState<string | null>(null);
  const pathname = usePathname();
  const fullScreen = pathname?.endsWith("/edit");

  useEffect(
    () =>
      onAuthStateChanged(auth, async (user) => {
        if (!user || user.isAnonymous) return setState({ kind: "signed-out" });
        const email = (user.email ?? "").toLowerCase();
        try {
          const snap = await getDoc(doc(db, "staff", email));
          if (!snap.exists()) return setState({ kind: "denied", email });
          const role = (snap.data().role as Role) === "admin" ? "admin" : "editor";
          setState({ kind: "ok", staff: { user, role } });
        } catch {
          // Rules menolak baca = email ini tidak ada di koleksi staff.
          setState({ kind: "denied", email });
        }
      }),
    [],
  );

  const login = async () => {
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Login gagal");
    }
  };

  if (state.kind === "loading") {
    return <Center><p className="text-slate-500">Memuat…</p></Center>;
  }
  if (state.kind === "signed-out") {
    return (
      <Center>
        <Logo />
        <h1 className="text-2xl font-bold">Masuk ke CBN Page Builder</h1>
        <p className="text-slate-600">Gunakan akun Google yang terdaftar sebagai staf.</p>
        <button onClick={login} className="h-12 rounded-lg bg-blue-700 px-6 font-semibold text-white">
          Masuk dengan Google
        </button>
        {error && <p className="max-w-sm text-sm text-red-700">{error}</p>}
      </Center>
    );
  }
  if (state.kind === "denied") {
    return (
      <Center>
        <Logo />
        <h1 className="text-2xl font-bold">Akses ditolak</h1>
        <p className="max-w-md text-slate-600">
          <strong>{state.email}</strong> belum terdaftar di koleksi <code>staff</code>. Minta admin menambahkan
          dokumen dengan ID email ini dan field <code>role</code>.
        </p>
        <button onClick={() => signOut(auth)} className="h-11 rounded-lg border border-slate-300 px-5 font-semibold">
          Ganti akun
        </button>
      </Center>
    );
  }

  const { staff } = state;
  if (fullScreen) {
    return <StaffContext.Provider value={staff}>{children}</StaffContext.Provider>;
  }
  return (
    <StaffContext.Provider value={staff}>
      <div className="flex min-h-screen flex-wrap bg-slate-100 text-slate-900">
        <nav className="flex w-full flex-col gap-1 bg-[#14213D] p-4 text-white sm:w-60">
          <div className="mb-4 flex items-center gap-2 px-2">
            <Logo invert />
            <span className="font-semibold">Page Builder</span>
          </div>
          <Link href="/admin" className="rounded-lg px-3 py-3 text-sm hover:bg-white/10">Semua halaman</Link>
          <div className="mt-auto border-t border-white/15 px-3 pt-4 text-xs text-slate-300">
            <p className="truncate">{staff.user.email}</p>
            <p className="mb-2">Peran: {staff.role}</p>
            <button onClick={() => signOut(auth)} className="underline">Keluar</button>
          </div>
        </nav>
        <main className="min-w-0 flex-1 p-6 sm:p-8">{children}</main>
      </div>
    </StaffContext.Provider>
  );
}

function Center({ children }: { children: ReactNode }) {
  return <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">{children}</div>;
}

function Logo({ invert = false }: { invert?: boolean }) {
  return (
    <div
      className={`flex h-9 w-9 items-center justify-center rounded-lg text-xs font-bold ${invert ? "bg-white text-[#14213D]" : "bg-[#14213D] text-white"}`}
    >
      CBN
    </div>
  );
}
