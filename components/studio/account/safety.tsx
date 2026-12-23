"use client";

import { type FormEvent, useState } from "react";
import { Button, Input, Problem } from "../ui";
import { useSend } from "../use-send";

const Password = () => <Input label="Current password" name="password" type="password" autoComplete="current-password" required className="max-w-[360px]" />;
const read = (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  return Object.fromEntries(new FormData(event.currentTarget));
};

/** The only time these can be seen, so it offers every way of keeping them. */
function Codes({ codes }: { codes: string[] }) {
  const [copied, setCopied] = useState(false);
  const file = `data:text/plain;charset=utf-8,${encodeURIComponent(`Recovery codes. Each one works once.\r\n\r\n${codes.join("\r\n")}\r\n`)}`;
  return (
    <div role="status" className="mt-4 rounded-[14px] bg-card p-5">
      <p className="font-semibold">Save these now. You can’t see them again.</p>
      <ul className="my-4 grid gap-x-8 gap-y-1 font-mono text-lg sm:grid-cols-2">{codes.map((code) => <li key={code}>{code}</li>)}</ul>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => navigator.clipboard.writeText(codes.join("\n")).then(() => setCopied(true), () => setCopied(false))}>{copied ? "Copied" : "Copy codes"}</Button>
        <a href={file} download="recovery-codes.txt" className="inline-flex min-h-11 items-center px-2 font-semibold underline underline-offset-4">Download as a file</a>
      </div>
    </div>
  );
}

export function RecoveryCodes({ left }: { left: number }) {
  const { send, busy, problem } = useSend();
  const [codes, setCodes] = useState<string[]>([]);
  const make = async (event: FormEvent<HTMLFormElement>) => {
    const form = event.currentTarget;
    const answer = await send<{ codes: string[] }>("POST", "account/codes", read(event));
    if (!answer) return;
    form.reset();
    setCodes(answer.codes);
  };
  return (
    <>
      <p>If you forget your password, one of these codes lets you choose a new one. Each works once. Keep them somewhere other than this device.</p>
      <p className="mt-2 font-semibold">{left ? `You have ${left} unused ${left === 1 ? "code" : "codes"}.` : "You don’t have any. Without one, a forgotten password can’t be changed."}</p>
      {codes.length > 0 ? <Codes codes={codes} /> : (
        <form onSubmit={make} className="mt-4 grid gap-4">
          <Password />
          <Problem>{problem}</Problem>
          <Button type="submit" disabled={busy} className="justify-self-start">{left ? "Make new codes" : "Make recovery codes"}</Button>
          {left > 0 && <p className="text-soft">New codes replace the ones you have now.</p>}
        </form>
      )}
    </>
  );
}

export function TwoStep({ on }: { on: boolean }) {
  const { send, busy, problem } = useSend();
  const [setup, setSetup] = useState<{ secret: string; link: string } | null>(null);
  const [codes, setCodes] = useState<string[]>([]);
  const start = async (event: FormEvent<HTMLFormElement>) => setSetup(await send("POST", "account/two-step", read(event), false));
  const finish = async (event: FormEvent<HTMLFormElement>) => {
    const answer = await send<{ codes: string[] }>("PUT", "account/two-step", read(event));
    if (!answer) return;
    setSetup(null);
    setCodes(answer.codes);
  };
  const stop = async (event: FormEvent<HTMLFormElement>) => {
    const body = read(event);
    if (confirm("Turn off two-step sign-in? Your password alone will be enough to sign in.")) await send("DELETE", "account/two-step", body);
  };
  if (setup) {
    return (
      <form onSubmit={finish} className="grid gap-4">
        <ol className="grid list-decimal gap-3 pl-5">
          <li>In your authenticator app, choose to add an account by typing a key. Or, on your phone, <a href={setup.link} className="font-semibold underline underline-offset-4">open it in the app</a>.</li>
          <li>Type this key: <b className="font-mono text-lg wrap-anywhere">{setup.secret.match(/.{1,4}/g)?.join(" ")}</b></li>
          <li>Type the six digits the app shows.</li>
        </ol>
        <Input label="Six-digit code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={8} required className="max-w-[200px]" />
        <Problem>{problem}</Problem>
        <div className="flex flex-wrap gap-2"><Button type="submit" look="red" disabled={busy}>Turn it on</Button><Button look="quiet" onClick={() => setSetup(null)}>Cancel</Button></div>
      </form>
    );
  }
  return (
    <>
      <p>{on ? "It’s on. Signing in takes your password and a code from your authenticator app. A recovery code works too, if you lose your phone." : "Signing in will also ask for a code from an app on your phone, so a stolen password isn’t enough. Any authenticator app works."}</p>
      {codes.length > 0 && <Codes codes={codes} />}
      <form onSubmit={on ? stop : start} className="mt-4 grid gap-4">
        <Password />
        <Problem>{problem}</Problem>
        <Button type="submit" look={on ? "quiet" : "dark"} disabled={busy} className="justify-self-start">{on ? "Turn it off" : "Set it up"}</Button>
      </form>
    </>
  );
}
