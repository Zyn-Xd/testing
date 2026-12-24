"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { ApiError, call } from "../admin/api";

type Method = "GET" | "POST" | "PUT" | "DELETE";

/** Sends a change to the studio's API, keeps track of waiting and problems, then refreshes the page's data. Returns null when it failed. */
export function useSend() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const send = useCallback(
    async <T = { ok: true }>(method: Method, path: string, body?: unknown, refresh = true): Promise<T | null> => {
      setBusy(true);
      setProblem("");
      try {
        const answer = await call<T>(method, `studio/${path}`, body);
        if (refresh) router.refresh();
        return answer;
      } catch (error) {
        // On the sign-in pages a 401 is a wrong password, and reloading would hide the message.
        if (error instanceof ApiError && error.status === 401 && /^\/(studio|account|me|client)/.test(location.pathname)) location.assign("/enter");
        setProblem(error instanceof Error ? error.message : "Something went wrong. Please try again.");
        return null;
      } finally {
        setBusy(false);
      }
    },
    [router],
  );
  return { send, busy, problem, setProblem };
}
