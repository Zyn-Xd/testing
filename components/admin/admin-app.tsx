"use client";

import { type FormEvent, useCallback, useEffect, useState } from "react";
import type { AdminData } from "@/lib/types";
import { Button } from "../ui/button";
import { ApiError, call } from "./api";
import { DatesTab } from "./dates-tab";
import { DetailsTab } from "./details-tab";
import { OverviewTab } from "./overview-tab";
import { Input, TextButton } from "./parts";
import { PhotosTab } from "./photos-tab";
import { RequestsTab } from "./requests-tab";
import { AdminTools, useAdmin } from "./tools";
import { WordsTab } from "./words-tab";

export function AdminApp() {
  const [data, setData] = useState<AdminData | null>(null);
  const [ready, setReady] = useState(false);
  const [failure, setFailure] = useState("");

  const load = useCallback(async () => {
    try {
      setData(await call<AdminData>("GET", "admin"));
    } catch (error) {
      if (error instanceof ApiError && error.status !== 401) setFailure(error.message);
    }
    setReady(true);
  }, []);
  useEffect(() => void load(), [load]);
  const signedOut = useCallback(() => setData(null), []);

  if (!ready) return null;
  if (!data) return <SignIn failure={failure} onDone={load} />;
  return <AdminTools start={data} onSignedOut={signedOut}><Tabs onSignedOut={signedOut} /></AdminTools>;
}

function SignIn({ failure, onDone }: { failure: string; onDone: () => Promise<void> }) {
  const [error, setError] = useState(failure);
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const field = event.currentTarget.elements.namedItem("password") as HTMLInputElement;
    setError("");
    setBusy(true);
    try {
      await call("POST", "login", { password: field.value });
      await onDone();
    } catch (problem) {
      setError((problem as Error).message);
      field.select();
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="grid min-h-svh place-items-center bg-red p-5">
      <form onSubmit={submit} className="grid w-full max-w-[420px] gap-3 rounded-[32px] bg-page p-8">
        <h1 className="text-5xl">Sign in</h1>
        <p>This page is only for you.</p>
        <Input label="Password" name="password" type="password" autoComplete="current-password" required />
        <p role="alert" className="font-semibold text-error empty:hidden">{error}</p>
        <Button type="submit" look="red" disabled={busy} className="mt-2 justify-center">Sign in</Button>
      </form>
    </main>
  );
}

const tabs = { Overview: OverviewTab, Requests: RequestsTab, Dates: DatesTab, Words: WordsTab, Details: DetailsTab, Photos: PhotosTab };
type Tab = keyof typeof tabs;

function Tabs({ onSignedOut }: { onSignedOut: () => void }) {
  const { data, attempt } = useAdmin();
  const [open, setOpen] = useState<Tab>("Overview");
  const fresh = data.bookings.filter((b) => b.status === "new").length;
  return (
    <>
      <header className="flex flex-wrap items-center gap-x-7 gap-y-2 bg-plum px-[max(4vw,18px)] py-3.5 text-white">
        <h1 className="text-[32px]">{data.content.name}</h1>
        <nav aria-label="Sections" className="mr-auto flex flex-wrap gap-1">
          {(Object.keys(tabs) as Tab[]).map((name) => (
            <button key={name} type="button" aria-current={open === name ? "page" : undefined} onClick={() => setOpen(name)} className="min-h-11 rounded-full px-3.5 font-semibold hover:bg-white/11 aria-[current]:bg-white aria-[current]:text-plum sm:px-[18px]">
              {name}
              {name === "Requests" && fresh > 0 && <span className="ml-2 rounded-full bg-red px-2 text-[15px] text-plum">{fresh}</span>}
            </button>
          ))}
        </nav>
        <a href="/demo" target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-4">View site</a>
        <TextButton onClick={() => attempt(async () => { await call("POST", "logout"); onSignedOut(); })}>Sign out</TextButton>
      </header>
      <main className="mx-auto max-w-[1160px] px-[max(4vw,18px)] pt-9 pb-24">
        {/* Hidden, not removed, so half-finished edits survive a look at another tab. */}
        {(Object.entries(tabs) as [Tab, (props: { onOpenRequests: () => void }) => React.ReactNode][]).map(([name, Body]) => <div key={name} hidden={open !== name}><Body onOpenRequests={() => setOpen("Requests")} /></div>)}
      </main>
    </>
  );
}
