"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Asks for the page again every minute while someone is looking at it. */
export function KeepFresh() {
  const router = useRouter();
  useEffect(() => {
    const look = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, 60_000);
    return () => clearInterval(look);
  }, [router]);
  return null;
}
