"use client";

import { type FormEvent, useState } from "react";
import type { Application, ApplySettings } from "@/lib/platform/models/applications";
import { applicationStageNames, applicationStages } from "@/lib/platform/models/application-stages";
import { Pick } from "../bookings/pick";
import { Area, Badge, Button, ButtonLink, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";

/** Opens and closes the form, with its youngest age and its words. */
export function ApplyForms({ handle, settings, french }: { handle: string; settings: ApplySettings; french: boolean }) {
  const { send, busy, problem } = useSend();
  const [saved, setSaved] = useState(false);
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaved(Boolean(await send("PUT", `${handle}/applications`, { open: form.get("open") === "on", youngest: Number(form.get("youngest")), intro_en: form.get("intro_en"), intro_fr: form.get("intro_fr") ?? settings.intro_fr })));
  };
  return (
    <form onSubmit={save} onChange={() => setSaved(false)} className="mt-4 grid max-w-[640px] gap-4">
      <label className="flex min-h-11 items-center gap-2.5 font-semibold"><input type="checkbox" name="open" defaultChecked={settings.open} className="size-5 flex-none accent-red" />Let people apply from the website</label>
      <Input label="Youngest age" name="youngest" type="number" min={14} max={30} required defaultValue={settings.youngest} className="max-w-[140px]" />
      <Area label="Introduction (optional)" name="intro_en" rows={3} maxLength={1000} defaultValue={settings.intro_en} />
      {french && <Area label="Introduction in French (optional)" name="intro_fr" rows={3} maxLength={1000} defaultValue={settings.intro_fr} />}
      <p className="text-soft">Under-18s have to name a parent or guardian. The form asks for a link instead of photos.</p>
      <div className="flex items-center gap-3"><Button type="submit" disabled={busy}>Save</Button><span role="status">{saved && "Saved."}</span></div>
      <Problem>{problem}</Problem>
    </form>
  );
}

export function ApplicationCard({ handle, application: a, received, born }: { handle: string; application: Application; received: string; born: string }) {
  const { send, busy, problem } = useSend();
  const path = `${handle}/applications/${a.id}`;
  const answer = (status: string) => send("PUT", path, { status });
  const facts = [["Born", born], ["City", a.city], ["Height", a.height && `${a.height} cm`], ["Phone", a.phone]].filter(([, value]) => value);
  return (
    <li className="grid gap-4 rounded-[14px] border border-line bg-field p-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1"><h2 className="text-2xl wrap-anywhere">{a.name}</h2>{a.call_title && <Badge>For {a.call_title}</Badge>}{a.minor && <Badge tone="bad">Under 18</Badge>}<span className="text-soft sm:ml-auto">{received}</span></div>
      <p className="flex flex-wrap gap-x-5 gap-y-1"><a href={`mailto:${a.email}`} className="break-all underline underline-offset-4">{a.email}</a>{a.link && <a href={a.link} target="_blank" rel="noopener noreferrer nofollow" className="break-all underline underline-offset-4">{a.link}</a>}</p>
      <dl className="flex flex-wrap gap-x-8 gap-y-2">{facts.map(([name, value]) => <div key={name}><dt className="text-sm text-soft">{name}</dt><dd className="font-semibold wrap-anywhere">{value}</dd></div>)}</dl>
      {a.guardian_name && <p>Parent or guardian: <b>{a.guardian_name}</b>, <a href={`mailto:${a.guardian_email}`} className="break-all underline underline-offset-4">{a.guardian_email}</a>. Speak to them first.</p>}
      {a.message && <p className="wrap-anywhere whitespace-pre-line">{a.message}</p>}
      {a.status === "new" ? <Progress path={path} application={a} /> : a.staff_note && <p className="wrap-anywhere whitespace-pre-line">Your team’s note: {a.staff_note}</p>}
      <div className="flex flex-wrap items-center gap-2.5">
        {a.status === "accepted" ? a.model_id && <ButtonLink small look="quiet" href={`/studio/${handle}/models/${a.model_id}`}>Open their model page</ButtonLink> : (
          <>
            <Button small look="red" disabled={busy} onClick={() => void answer("accepted")}>Accept as a model</Button>
            <Button small look="quiet" disabled={busy} onClick={() => void answer(a.status === "new" ? "declined" : "new")}>{a.status === "new" ? "Decline" : "Put back"}</Button>
          </>
        )}
        <TextButton disabled={busy} onClick={() => { if (confirm(`Delete the application from ${a.name}? It can’t be brought back.`)) void send("DELETE", path); }}>Delete</TextButton>
      </div>
      <p className="text-sm text-soft">Nobody is told by us. Write to them yourself.</p>
      <Problem>{problem}</Problem>
    </li>
  );
}

/** Where the team has got to with someone, before anyone says yes or no. */
function Progress({ path, application: a }: { path: string; application: Application }) {
  const { send, busy, problem } = useSend();
  const [stage, setStage] = useState(a.stage);
  const [saved, setSaved] = useState(false);
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaved(Boolean(await send("PUT", `${path}/progress`, Object.fromEntries(new FormData(event.currentTarget)))));
  };
  return (
    <form onSubmit={save} onChange={() => setSaved(false)} className="grid gap-4 rounded-[10px] bg-card p-4 sm:grid-cols-3">
      <Pick label="How far they’ve got" name="stage" value={stage} onChange={(e) => setStage(e.target.value as typeof stage)} options={applicationStages.map((value) => ({ value, name: applicationStageNames[value] }))} />
      {stage === "meeting" && (
        <>
          <Input label="Meeting on" name="meet_on" type="date" required defaultValue={a.meet_on ?? ""} />
          <Input label="At" name="meet_at" type="time" defaultValue={a.meet_at} />
          <Input label="Where" name="meet_place" maxLength={200} defaultValue={a.meet_place} className="sm:col-span-3" />
        </>
      )}
      <Area label="Note for the team" name="staff_note" rows={2} maxLength={2000} defaultValue={a.staff_note} className="sm:col-span-3" />
      <div className="flex items-center gap-3 sm:col-span-3"><Button type="submit" small look="quiet" disabled={busy}>Save</Button><span role="status">{saved && "Saved."}</span></div>
      <Problem>{problem}</Problem>
    </form>
  );
}
