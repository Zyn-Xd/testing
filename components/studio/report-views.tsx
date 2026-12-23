import Link from "next/link";
import { tab } from "./ui";

const views = [["", "Year by year"], ["/ahead", "Coming up"], ["/clients", "Clients"], ["/models", "Models"]] as const;

/** Switches between the reports. */
export const ReportViews = ({ handle, now }: { handle: string; now: (typeof views)[number][1] }) => (
  <nav aria-label="Reports" className="mb-6 flex flex-wrap gap-2 print:hidden">
    {views.map(([path, name]) => <Link key={name} href={`/studio/${handle}/reports${path}`} aria-current={name === now ? "page" : undefined} className={tab}>{name}</Link>)}
  </nav>
);
export const DownloadSheet = ({ handle, sheet }: { handle: string; sheet: string }) => (
  <a href={`/api/studio/${handle}/reports/${sheet}`} download className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Download as a spreadsheet</a>
);
