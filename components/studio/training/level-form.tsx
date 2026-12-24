"use client";

import { useState } from "react";
import { type Area, areaNames, areas, levelNames } from "@/lib/platform/training/rules";
import { Pick } from "../pick";
import { SaveForm } from "../save-form";
import { Input } from "../ui";

/** Sets a level. Only a language or a skill needs a name. */
export function LevelForm({ path, today }: { path: string; today: string }) {
  const [area, setArea] = useState<Area>("runway");
  return (
    <SaveForm path={path} button="Set level">
      <Pick label="What for" name="area" value={area} onChange={(event) => setArea(event.target.value as Area)} options={areas.map((one) => ({ value: one, name: areaNames[one] }))} />
      {(area === "language" || area === "skill") && <Input label={area === "language" ? "Which language" : "Which skill"} name="name" required maxLength={60} />}
      <Pick label="Level" name="level" defaultValue="2" options={levelNames.map((name, i) => ({ value: String(i + 1), name: `${i + 1}: ${name}` }))} />
      <Input label="From" name="set_on" type="date" max={today} defaultValue={today} required />
    </SaveForm>
  );
}
