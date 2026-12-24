import type { ReactNode } from "react";
import { dayName } from "@/lib/format";
import { dayLines } from "@/lib/platform/bookings/day-times";
import { travelNames, travelPlaces, travelTimes } from "@/lib/platform/bookings/travel-words";
import type { Sheet } from "@/lib/platform/bookings/types";

// The site's print styles hide everything except the comp card. These print this page instead, on its own upright A4 sheet.
const print = `
@page call-sheet { size: A4 portrait; margin: 14mm; }
@media print {
  html body :has(#call-sheet) { display: block !important; max-width: none; margin: 0; padding: 0; }
  html body > :not(:has(#call-sheet)), html body :has(#call-sheet) > :not(#call-sheet, :has(#call-sheet)) { display: none !important; }
  html body div#call-sheet { display: block !important; page: call-sheet; border: 0; padding: 0; }
  #call-sheet, #call-sheet * { visibility: visible; }
  #call-sheet section { break-inside: avoid; }
}`;

const Part = ({ title, children }: { title: string; children: ReactNode }) => <section className="mt-7 border-t border-line pt-5"><h2 className="mb-3 text-3xl">{title}</h2>{children}</section>;
const range = (sheet: Sheet) => !sheet.starts_on ? "Date to be agreed" : sheet.ends_on && sheet.ends_on !== sheet.starts_on ? `${dayName(sheet.starts_on)} to ${dayName(sheet.ends_on)}` : dayName(sheet.starts_on);

/** The call sheet itself, for the studio and for private links. */
export function CallSheet({ sheet }: { sheet: Sheet }) {
  const facts = [["Call time", sheet.call_time], ["Location", sheet.location], ["Client", sheet.client], ["Models", sheet.models.join(", ")]].filter(([, value]) => value);
  const usage = [["Media", sheet.usage_media], ["Territory", sheet.usage_territory], ["Length", sheet.usage_length]].filter(([, value]) => value);
  const days = [...new Set(sheet.schedule.map((item) => item.day))];
  const lists = ([["wardrobe", "Wardrobe"], ["packing", "To pack"]] as const).map(([kind, name]) => ({ name, items: sheet.items.filter((item) => item.kind === kind) })).filter((list) => list.items.length);
  return (
    <div id="call-sheet" className="rounded-[14px] border border-line p-6 sm:p-10">
      <style>{print}</style>
      <p className="font-semibold text-soft">{sheet.org} call sheet</p>
      <h1 className="mt-2 text-[42px] wrap-anywhere sm:text-6xl">{sheet.title}</h1>
      <p className="mt-3 text-xl">{range(sheet)}</p>
      {sheet.status === "cancelled" && <p className="mt-4 text-xl font-semibold text-error">This booking has been cancelled.</p>}
      {(sheet.status === "enquiry" || sheet.status === "option") && <p className="mt-4 font-semibold">This booking isn’t confirmed yet.</p>}
      <dl className="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-2">{facts.map(([name, value]) => <div key={name}><dt className="text-soft">{name}</dt><dd className="text-xl font-semibold wrap-anywhere">{value}</dd></div>)}</dl>
      {sheet.days.length > 0 && <Part title="Days that differ"><ul className="grid gap-1">{dayLines(sheet.days).map((line) => <li key={line} className="wrap-anywhere">{line}</li>)}</ul></Part>}
      {sheet.schedule.length > 0 && (
        <Part title="Schedule">
          {days.map((day) => (
            <div key={day} className="mb-4">
              <h3 className="mb-1.5 text-2xl">{dayName(day)}</h3>
              <ul>{sheet.schedule.filter((item) => item.day === day).map((item, i) => <li key={i} className="flex gap-4 py-1"><b className="w-14 flex-none">{item.time}</b><span className="wrap-anywhere">{item.what}{item.place && <span className="block text-soft">{item.place}</span>}</span></li>)}</ul>
            </div>
          ))}
        </Part>
      )}
      {sheet.travel.length > 0 && (
        <Part title="Travel">
          <ul className="grid gap-3">{sheet.travel.map((line, i) => <li key={i} className="wrap-anywhere"><b>{travelTimes(line)}</b><span className="block">{`${travelNames[line.kind]}: ${line.what}`}{line.who && `, for ${line.who}`}</span>{travelPlaces(line) && <span className="block text-soft">{travelPlaces(line)}</span>}</li>)}</ul>
        </Part>
      )}
      {sheet.contacts.length > 0 && (
        <Part title="Who’s who">
          <ul className="grid gap-4 sm:grid-cols-2">
            {sheet.contacts.map((person, i) => (
              <li key={i} className="wrap-anywhere"><b>{person.name}</b>{person.role && `, ${person.role}`}{person.phone && <a className="block underline" href={`tel:${person.phone.replace(/[^\d+]/g, "")}`}>{person.phone}</a>}{person.email && <a className="block underline" href={`mailto:${person.email}`}>{person.email}</a>}</li>
            ))}
          </ul>
        </Part>
      )}
      {lists.map((list) => <Part key={list.name} title={list.name}><ul className="list-disc pl-5">{list.items.map((item, i) => <li key={i} className="wrap-anywhere">{item.label}</li>)}</ul></Part>)}
      {usage.length > 0 && <Part title="Usage"><dl className="grid gap-4 sm:grid-cols-3">{usage.map(([name, value]) => <div key={name}><dt className="text-soft">{name}</dt><dd className="wrap-anywhere">{value}</dd></div>)}</dl></Part>}
      {sheet.sheet_notes && <Part title="Notes"><p className="whitespace-pre-wrap wrap-anywhere">{sheet.sheet_notes}</p></Part>}
    </div>
  );
}
