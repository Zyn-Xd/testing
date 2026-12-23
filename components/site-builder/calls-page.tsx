import { dayName } from "@/lib/format";
import type { OpenCall } from "@/lib/platform/castings/calls";
import { pagePath } from "@/lib/platform/site/rules";
import { inLang, siteWords } from "@/lib/platform/site/words";
import { Heading, siteButton } from "./parts";
import type { View } from "./view";

/** Every role the agency is looking for now. */
export function CallsPage({ view, calls }: { view: View; calls: OpenCall[] }) {
  const { lang, site, preview } = view;
  const words = siteWords[lang];
  return (
    <section className="wide-gutter py-[clamp(48px,7vw,104px)]">
      <Heading main>{words.calls}</Heading>
      {calls.length === 0 && <p className="mt-6 text-[21px]">{words.noCalls}</p>}
      <ul className="mt-[clamp(32px,5vw,72px)]">
        {calls.map((call) => (
          <li key={call.role_id} className="grid gap-x-14 gap-y-5 border-t border-line py-[clamp(28px,4vw,56px)] lg:grid-cols-[4fr_5fr_auto]">
            <h2 className="site-heading font-display text-[clamp(26px,2.6vw,40px)] break-words" {...inLang(lang, { en: call.title_en, fr: call.title_fr })} />
            <div className="grid content-start gap-4 text-[18px] leading-[1.55]">
              <p className="break-words whitespace-pre-line" {...inLang(lang, { en: call.words_en, fr: call.words_fr })} />
              <dl className="grid gap-1 text-[16px]"><Facts of={[[words.where, call.location], [words.shoot, call.shoot_from && dayName(call.shoot_from, lang)], [words.closes, dayName(call.closes_on, lang)]]} /></dl>
            </div>
            <a href={`${pagePath(site.handle, "apply", lang)}${preview ? `${preview}&` : "?"}role=${call.role_id}`} className={`${siteButton()} self-start justify-self-start`}>{words.applySend}<span className="sr-only">, {call.title_en}</span></a>
          </li>
        ))}
      </ul>
    </section>
  );
}
const Facts = ({ of }: { of: [string, string | null][] }) => of.filter(([, value]) => value).map(([name, value]) => <div key={name} className="flex flex-wrap gap-x-2"><dt className="text-soft">{name}</dt><dd className="break-words">{value}</dd></div>);
