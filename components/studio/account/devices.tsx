"use client";

import { Badge, Button, Problem } from "../ui";
import { useSend } from "../use-send";

type Device = { id: string; name: string | null; seen: string | number | null; ends: string; current: boolean };

export function Devices({ devices }: { devices: Device[] }) {
  const { send, busy, problem } = useSend();
  const name = (device: Device) => device.name ?? "Unknown device";
  const signOut = async (device: Device) => {
    if (!confirm(device.current ? "Sign out of this device?" : `Sign out ${name(device)}?`)) return;
    if ((await send("DELETE", `account/devices/${device.id}`, undefined, !device.current)) && device.current) location.assign("/enter");
  };
  return (
    <>
      <p className="mb-4 text-soft">A device gets its name when it opens this page, so some may be unknown. If you don’t recognise one, sign it out and change your password.</p>
      <ul className="grid gap-3">
        {devices.map((device) => (
          <li key={device.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
            <div>
              <b>{name(device)}</b> {device.current && <Badge tone="good">This device</Badge>}
              <p className="text-soft">{device.seen && `Seen here ${device.seen}. `}Signed in until {device.ends}.</p>
            </div>
            <Button look="quiet" small disabled={busy} onClick={() => signOut(device)} aria-label={`Sign out ${name(device)}, signed in until ${device.ends}`}>Sign out</Button>
          </li>
        ))}
      </ul>
      {devices.length > 1 && <Button className="mt-5" disabled={busy} onClick={() => { if (confirm("Sign out every device except this one?")) void send("DELETE", "account/devices"); }}>Sign out all other devices</Button>}
      <Problem>{problem}</Problem>
    </>
  );
}
