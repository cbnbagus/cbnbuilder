"use client";

import { useEffect } from "react";
import { pixelButton, pixelCustom } from "@/lib/pixel";

export type PixelIds = { meta?: string; tiktok?: string; google?: string };

const ok = {
  meta: (s: string) => /^\d{6,20}$/.test(s),
  tiktok: (s: string) => /^[A-Z0-9]{10,30}$/i.test(s),
  google: (s: string) => /^(G|AW|GT|DC)-[A-Z0-9-]{4,30}$/i.test(s),
};

function addScript(src: string) {
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

/** Memasang pixel di halaman publik (tidak di editor). PageView dikirim otomatis. */
export default function PixelLoader({ ids }: { ids: PixelIds }) {
  const meta = (ids.meta ?? "").trim(), tiktok = (ids.tiktok ?? "").trim();
  const google = (ids.google ?? "").split(",").map((x) => x.trim()).filter(ok.google);

  useEffect(() => {
    const w = window as unknown as Record<string, unknown> & { __cbnPixel?: boolean };
    if (w.__cbnPixel) return;
    w.__cbnPixel = true;

    if (ok.meta(meta)) {
      // Kode resmi Meta Pixel (versi ringkas).
      const q: unknown[] = [];
      const fbq = function (...a: unknown[]) {
        const f = fbq as unknown as { callMethod?: (...x: unknown[]) => void };
        if (f.callMethod) f.callMethod(...a); else q.push(a);
      } as unknown as Record<string, unknown>;
      Object.assign(fbq, { push: fbq, loaded: true, version: "2.0", queue: q });
      w.fbq = fbq;
      if (!w._fbq) w._fbq = fbq;
      addScript("https://connect.facebook.net/en_US/fbevents.js");
      // Matikan "Automatic events" Meta: jangan biarkan Meta membaca sendiri tombol/form
      // (bisa ikut mengambil pilihan agama atau nomor WA). Hanya event dari CBN Builder yang dikirim.
      (w.fbq as (...a: unknown[]) => void)("set", "autoConfig", false, meta);
      (w.fbq as (...a: unknown[]) => void)("init", meta);
      (w.fbq as (...a: unknown[]) => void)("track", "PageView");
    }

    if (ok.tiktok(tiktok)) {
      // Kode resmi TikTok Pixel (versi ringkas).
      const ttq: unknown[] & Record<string, unknown> = [] as unknown as unknown[] & Record<string, unknown>;
      const methods = ["page", "track", "identify", "instances", "debug", "on", "off", "once", "ready", "alias", "group", "enableCookie", "disableCookie", "holdConsent", "revokeConsent", "grantConsent"];
      for (const m of methods) ttq[m] = (...a: unknown[]) => { ttq.push([m, ...a]); };
      Object.assign(ttq, { _i: { [tiktok]: [] }, _t: { [tiktok]: Date.now() }, _o: { [tiktok]: {} } });
      w.TiktokAnalyticsObject = "ttq";
      w.ttq = ttq;
      addScript(`https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${encodeURIComponent(tiktok)}&lib=ttq`);
      (ttq.page as () => void)();
    }

    if (google.length) {
      const dl = ((w.dataLayer as unknown[]) ??= []);
      w.gtag = function () { dl.push(arguments); }; // eslint-disable-line prefer-rest-params
      addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(google[0])}`);
      (w.gtag as (...a: unknown[]) => void)("js", new Date());
      for (const id of google) (w.gtag as (...a: unknown[]) => void)("config", id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Tombol di halaman yang diberi "Event pixel" → kirim event custom saat diklik.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      const el = t?.closest<HTMLElement>("[data-cbn-pixel]");
      if (el) pixelCustom(el.dataset.cbnPixel);
      const btn = t?.closest<HTMLElement>("[data-cbn-btn]");
      // Tombol yang disabled tidak memicu klik; tombol "Kirim" baru di-disable setelah klik diproses.
      if (btn) pixelButton(btn.dataset.cbnBtn);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return null;
}
