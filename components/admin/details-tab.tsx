"use client";

import type { FormEvent } from "react";
import { startEmail, startStats } from "@/lib/start";
import type { Stats } from "@/lib/types";
import { Button } from "../ui/button";
import { call } from "./api";
import { Input, Panel } from "./parts";
import { useAdmin } from "./tools";

const names = Object.keys(startStats) as (keyof Stats)[];
const isSize = (name: keyof Stats) => typeof startStats[name] === "number";
const order = [...names.filter(isSize), ...names.filter((name) => !isSize(name))];

export function DetailsTab() {
  const { data, update, say, attempt } = useAdmin();
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { email, ...stats } = Object.fromEntries(new FormData(event.currentTarget));
    void attempt(async () => {
      const saved = await call<{ stats: Stats; email: string }>("PUT", "details", { stats, email });
      update((now) => ({ ...now, stats: saved.stats, email: saved.email || startEmail }));
      say("Saved. The site shows this now.");
    });
  };
  return (
    <Panel title="Details" note="These appear in your measurements, comp card and fit check. Use centimetres for the first five.">
      <form onSubmit={save} className="grid max-w-[820px] gap-[18px]">
        <div className="grid gap-[18px] sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))]">
          {order.map((name) => (
            <Input key={name} name={name} required label={isSize(name) ? `${name} (cm)` : name} defaultValue={data.stats[name]} {...(isSize(name) ? { type: "number", min: 20, max: 250, step: 0.5 } : { maxLength: 40 })} />
          ))}
        </div>
        <Input label="Email shown on the site" name="email" type="email" placeholder={`${startEmail} is showing now`} defaultValue={data.email === startEmail ? "" : data.email} />
        <Button type="submit" look="red" className="justify-self-start">Save details</Button>
      </form>
    </Panel>
  );
}
