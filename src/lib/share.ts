"use client";

import { sessionId } from "./track";

export type ShareChannel = "whatsapp" | "facebook" | "telegram" | "x" | "salin" | "lainnya";

/** Link halaman ini untuk dibagikan, membawa kode penyebar (ref) dan sumber share. */
export function shareUrl(channel: ShareChannel): string {
  const u = new URL(window.location.href);
  u.hash = "";
  u.search = "";
  u.searchParams.set("ref", sessionId().replace(/-/g, "").slice(0, 10));
  u.searchParams.set("utm_source", `share_${channel}`);
  return u.toString();
}

/** Link khusus (mis. postingan iklan FB/IG) bila diisi dan valid; selain itu link halaman ini. */
export function pickShareUrl(channel: ShareChannel, custom?: string): string {
  const c = (custom ?? "").trim();
  return /^https?:\/\/\S+$/i.test(c) ? c : shareUrl(channel);
}

export function shareTarget(channel: ShareChannel, caption: string, custom?: string): string {
  const url = pickShareUrl(channel, custom);
  const text = caption ? `${caption}\n${url}` : url;
  switch (channel) {
    case "whatsapp": return `https://wa.me/?text=${encodeURIComponent(text)}`;
    case "facebook": return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
    case "telegram": return `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(caption)}`;
    case "x": return `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(caption)}`;
    default: return url;
  }
}
