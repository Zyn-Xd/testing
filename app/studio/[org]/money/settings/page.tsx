import { SettingsForm } from "@/components/studio/money/settings-form";
import { SaveForm } from "@/components/studio/save-form";
import { Card, Input, PageHead } from "@/components/studio/ui";
import { getNumbers } from "@/lib/platform/money/numbers";
import { getSettings } from "@/lib/platform/money/settings";
import { numberText } from "@/lib/platform/money/sums";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Money settings" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "money");
  const [settings, numbers] = await Promise.all([getSettings(org.id), getNumbers(org.id)]);
  return (
    <>
      <PageHead title="Money settings" />
      <SettingsForm handle={org.handle} settings={settings} orgName={org.name} />
      <Card title="Invoice numbers" className="mt-5">
        {numbers.started ? <p>{`Your first invoice was ${numberText("invoice", numbers.first)}. Each one after it takes the next number, and that can’t be changed now.`}</p> : (
          <>
            <p className="mb-4 max-w-[68ch]">If you’ve already sent invoices from somewhere else, carry on from there. You can change this until you issue the first one here.</p>
            <SaveForm path={`${org.handle}/money/settings/number`} method="PUT" button="Save the number" numbers={["first"]} className="grid gap-4">
              <Input label="Number of your first invoice" name="first" type="number" min={1} max={1000000} required defaultValue={numbers.first} className="max-w-60" />
            </SaveForm>
          </>
        )}
      </Card>
    </>
  );
}
