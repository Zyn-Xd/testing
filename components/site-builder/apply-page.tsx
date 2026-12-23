import type { OpenCall } from "@/lib/platform/castings/calls";
import type { ApplySettings } from "@/lib/platform/models/applications";
import { inLang, siteWords } from "@/lib/platform/site/words";
import { ApplyForm } from "./apply-form";
import { Heading } from "./parts";
import type { View } from "./view";

/** Where people ask to join the agency, or apply for one role. */
export function ApplyPage({ view, settings, call }: { view: View; settings: ApplySettings; call: OpenCall | null }) {
  const words = siteWords[view.lang];
  return (
    <section className="wide-gutter grid items-start gap-x-16 gap-y-10 py-[clamp(48px,7vw,104px)] lg:grid-cols-2">
      <div className="grid gap-6">
        <Heading main>{call ? words.applyFor.replace("{name}", () => (view.lang === "fr" && call.title_fr) || call.title_en) : words.apply}</Heading>
        <p className="text-[21px] leading-snug whitespace-pre-line" {...(call ? inLang(view.lang, { en: call.words_en, fr: call.words_fr }) : settings.intro_en ? inLang(view.lang, { en: settings.intro_en, fr: settings.intro_fr }) : { children: words.applyIntro })} />
        <p className="text-soft">{words.applyAge.replace("{n}", String(settings.youngest))}</p>
      </div>
      <ApplyForm action={`/api/m/${view.site.handle}/apply`} lang={view.lang} words={words} privacy={words.privacy.replace("{name}", () => view.site.doc.settings.name)} off={Boolean(view.preview)} sent={view.sent} role={call?.role_id ?? ""} />
    </section>
  );
}
