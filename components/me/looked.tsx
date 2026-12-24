"use client";

import { useEffect } from "react";
import { call } from "@/components/admin/api";

/** Says that someone really opened the page. The server can't tell, because a browser may load a page before it's asked for. */
export function Looked({ id }: { id: string }) {
  useEffect(() => {
    call("POST", `studio/me/${id}/seen`, {}).catch(() => { /* It only means the news stays marked as new. */ });
  }, [id]);
  return null;
}
