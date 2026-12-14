"use client";

import { pixelFromTrack } from "./pixel";

/** Event yang dicatat. Daftar yang sama ada di /api/track. */
export type TrackType =
  | "view" | "reach_prayer" | "answer_yes" | "answer_notyet" | "ask_wa"
  | "religion" | "willing_yes" | "willing_no" | "submit_form" | "share"
  | "answer_talk" | "step" | "download" | "link" | "button";

const SESSION_KEY = "cbn_sid";
const SENT_KEY = "cbn_sent";

export function sessionId(): string {
  try {
    let id = localStorage.getItem(SESSION_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return "nostorage";
  }
}

function alreadySent(key: string): boolean {
  try {
    const sent = new Set<string>(JSON.parse(sessionStorage.getItem(SENT_KEY) ?? "[]"));
    if (sent.has(key)) return true;
    sent.add(key);
    sessionStorage.setItem(SENT_KEY, JSON.stringify([...sent]));
  } catch {
    /* tetap kirim */
  }
  return false;
}

/** Sumber kunjungan dari URL (utm_* dan ref). */
export function visitContext() {
  const params = new URLSearchParams(window.location.search);
  return {
    sessionId: sessionId(),
    ref: params.get("ref"),
    utm: { source: params.get("utm_source"), campaign: params.get("utm_campaign"), medium: params.get("utm_medium") },
  };
}

/** Kirim satu event. Event yang sama untuk halaman yang sama hanya dihitung sekali per sesi. */
export function track(pageId: string, type: TrackType, value?: string) {
  if (typeof window === "undefined") return;
  if (alreadySent(`${pageId}:${type}:${value ?? ""}`)) return;
  pixelFromTrack(type);
  const body = JSON.stringify({ pageId, type, value, ...visitContext() });
  if (navigator.sendBeacon) {
    navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
  } else {
    void fetch("/api/track", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true });
  }
}
