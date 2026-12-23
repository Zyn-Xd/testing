import type { Metadata } from "next";
import { Fonts } from "@/components/fonts";
import { Providers } from "@/components/providers";
import { About, WorkKinds } from "@/components/site/about";
import { BookingState } from "@/components/site/booking-state";
import { CompCard } from "@/components/site/comp-card";
import { Contact } from "@/components/site/contact";
import { Dates } from "@/components/site/dates";
import { Experience } from "@/components/site/experience";
import { Footer } from "@/components/site/footer";
import { Hero } from "@/components/site/hero";
import { Lookbook } from "@/components/site/lookbook";
import { FitCheck, Measurements } from "@/components/site/measurements";
import { Digitals, Portfolio } from "@/components/site/portfolio";
import { Questions } from "@/components/site/questions";
import { Shortlist } from "@/components/site/shortlist";
import { Strip } from "@/components/site/strip";
import { StructuredData } from "@/components/site/structured-data";
import { todayInLondon } from "@/lib/format";
import { photoUrl } from "@/lib/photos";
import { siteAddress } from "@/lib/server/address";
import { loadSiteSafely, visitorLang } from "@/lib/server/site";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata(): Promise<Metadata> {
  const { content, photos } = await loadSiteSafely();
  const title = `${content.name}, model in ${content.city}`;
  const description = `${content.name}, model based in ${content.city}. Portfolio, lookbook, measurements, free dates and booking.`;
  return { title, description, openGraph: { title, description, images: [photoUrl("hero", photos)] } };
}

export default async function Home({ searchParams }: Props) {
  const { lang, job } = await searchParams;
  const data = await loadSiteSafely();
  return (
    <Providers data={data} today={todayInLondon()} startLang={await visitorLang(lang)}>
      <BookingState job={typeof job === "string" ? job : undefined}>
        <Fonts files={["darker-grotesque", "hanken-grotesk"]} />
        <StructuredData data={data} address={await siteAddress()} />
        <p data-no-print className="max-w-none bg-plum px-5 py-2 text-center text-white">This is an example site for a made-up model. <a href="/" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">See the studio behind it</a></p>
        <Hero />
        <main>
          <Strip />
          <Portfolio />
          <Lookbook />
          <Digitals />
          <Shortlist />
          <Measurements />
          <FitCheck />
          <CompCard />
          <About />
          <WorkKinds />
          <Experience />
          <Dates />
          <Contact />
          <Questions />
        </main>
        <Footer />
      </BookingState>
    </Providers>
  );
}
