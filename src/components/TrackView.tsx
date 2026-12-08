"use client";

import { useEffect } from "react";
import { track } from "@/lib/track";

export default function TrackView({ pageId }: { pageId: string }) {
  useEffect(() => {
    track(pageId, "view");
  }, [pageId]);
  return null;
}
