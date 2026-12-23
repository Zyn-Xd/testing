import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Providers } from "@/components/providers";
import { Footer } from "@/components/site/footer";
import { ShootPage } from "@/components/site/shoot-page";
import { shootSlugs, todayInLondon } from "@/lib/format";
import { photoUrl } from "@/lib/photos";
import { loadSiteSafely, visitorLang } from "@/lib/server/site";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ lang?: string | string[] }> };

async function find(params: Props["params"]) {
  const data = await loadSiteSafely();
  const { slug } = await params;
  const { jobs } = data.content;
  const index = shootSlugs(jobs).indexOf(slug);
  if (index < 0) notFound();
  return { data, shoot: jobs[index], next: jobs.length > 1 ? jobs[(index + 1) % jobs.length] : undefined };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { data, shoot } = await find(params);
  const title = `${shoot.title.en}, ${data.content.name}`;
  const images = shoot.photos.slice(0, 1).map((key) => photoUrl(key, data.photos));
  return { title, description: shoot.short.en, openGraph: { title, description: shoot.short.en, images } };
}

export default async function Page({ params, searchParams }: Props) {
  const { data, shoot, next } = await find(params);
  return (
    <Providers data={data} today={todayInLondon()} startLang={await visitorLang((await searchParams).lang)}>
      <ShootPage shoot={shoot} next={next} />
      <Footer />
    </Providers>
  );
}
