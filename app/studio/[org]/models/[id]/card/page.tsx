import { photoSrc } from "@/components/studio/models/badges";
import { PrintButton } from "@/components/studio/models/print-button";
import { ButtonLink, PageHead } from "@/components/studio/ui";
import { sizeText } from "@/lib/format";
import { sizes } from "@/lib/platform/models/rules";
import { loadModel } from "../load";

// The site's print styles look for #comp and .flip. On screen both sides are shown at once, so the turning is switched off.
const face = "flip-face relative h-[640px] transform-none overflow-hidden rounded-[28px] backface-visible";

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { member, model } = await loadModel(params);
  const { org } = member;
  const src = (id: string) => photoSrc(org.handle, model.id, id, "big");
  const others = model.photos.filter((p) => p.book === "portfolio" && p.id !== model.coverId).slice(0, 4);
  const latest = model.measurements[0];
  const facts = latest
    ? [
        ...sizes.flatMap(({ key, name }) => {
          const value = latest[key];
          return value === null ? [] : [[name, key === "shoe" ? String(value) : `${sizeText(value, "cm", "en")} / ${sizeText(value, "in", "en", name)}`]];
        }),
        ...[["Hair", latest.hair], ["Eyes", latest.eyes]].filter(([, value]) => value),
      ]
    : [];

  return (
    <>
      <PageHead title="Comp card" note="It uses the cover and the first four other portfolio photos, in your order. It has no contact details or age on it.">
        <ButtonLink href={`/studio/${org.handle}/models/${model.id}`} look="quiet">Back to {model.name}</ButtonLink>
        <PrintButton />
      </PageHead>
      <section id="comp" aria-label={`Comp card for ${model.name}`}>
        <div className="flip">
          <div className="flip-inner grid transform-none gap-5 transform-flat lg:grid-cols-2">
            <div className={`${face} bg-plum text-white`}>
              {model.coverId && <img src={src(model.coverId)} alt={`${model.name}, cover photo`} className="size-full object-cover object-[50%_20%]" />}
              <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-plum to-transparent p-7 pt-20">
                <h2 className="text-6xl wrap-anywhere">{model.name}</h2>
                <p className="mt-2">{org.name}</p>
              </div>
            </div>
            <div className={`${face} flip-back flex flex-col gap-5 bg-white p-6 text-plum ring-2 ring-line`}>
              {others.length > 0 && <div className="grid min-h-0 flex-1 grid-cols-2 gap-3 auto-rows-[minmax(0,1fr)]">{others.map(({ id }, i) => <img key={id} src={src(id)} alt={`${model.name}, portfolio photo ${i + 1}`} className="size-full rounded-2xl object-cover object-[50%_20%]" />)}</div>}
              {facts.length > 0 ? <dl className="grid grid-cols-2 gap-x-5 gap-y-1 text-[15px]">{facts.map(([name, value]) => <div key={name} className="flex flex-wrap justify-between gap-x-2 border-b border-rose"><dt>{name}</dt><dd className="font-semibold">{value}</dd></div>)}</dl> : <p>No measurements yet.</p>}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
