import type { Metadata } from "next";
import { AskLines } from "@/components/client/asks";
import { SaveForm } from "@/components/studio/save-form";
import { Area, Card, Input, PageHead } from "@/components/studio/ui";
import { Pick } from "@/components/studio/pick";
import { ownAsks } from "@/lib/platform/client-area/asks";
import { clientPackages } from "@/lib/platform/client-area/packages";
import { pageClient } from "@/lib/platform/client-area/visit";

export const metadata: Metadata = { title: "Requests" };
type Props = { params: Promise<{ client: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ params, searchParams }: Props) {
  const visit = await pageClient((await params).client);
  const { org, client_id, today } = visit;
  const { set } = await searchParams;
  const [asks, packages] = await Promise.all([ownAsks(visit), clientPackages(visit)]);
  return (
    <>
      <PageHead title="Requests" note={`Ask ${org} for a booking and see what they said`} />
      <div className="grid gap-5">
        <Card title="Ask for a booking">
          <p className="mb-4 text-soft">{`This doesn’t book anyone. ${org} looks at it and holds dates if they can.`}</p>
          <SaveForm path={`as/${client_id}/asks`} button="Send request">
            <input type="hidden" name="kind" value="booking" />
            <Input label="What it’s for" name="title" required maxLength={120} placeholder="Autumn lookbook" className="sm:col-span-2" />
            <Input label="First day" name="starts_on" type="date" min={today} />
            <Input label="Last day" name="ends_on" type="date" min={today} />
            <Input label="Where" name="place" maxLength={300} />
            <Input label="Budget (optional)" name="budget" maxLength={100} />
            {packages.length > 0 && <Pick label="With models you said yes to in" name="package_id" defaultValue={packages.some(({ id }) => id === set) ? String(set) : ""} options={[["", "No set in mind"], ...packages.map(({ id, title }) => [id, title] as const)]} />}
            <Area label="Anything else" name="details" rows={4} maxLength={3000} className="sm:col-span-2" />
          </SaveForm>
        </Card>
        <Card title="What you’ve asked">{asks.length ? <AskLines client={client_id} org={org} asks={asks} /> : <p className="text-soft">Nothing yet.</p>}</Card>
      </div>
    </>
  );
}
