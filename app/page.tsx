import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Fonts, studioFonts } from "@/components/fonts";
import { faces } from "@/components/front/faces";
import { Films } from "@/components/front/films";
import "@/components/front/front.css";
import { JobStory } from "@/components/front/job-story";
import "@/components/studio/studio.css";
import { ButtonLink, Table } from "@/components/studio/ui";
import { Week } from "@/components/studio/week";
import { todayInLondon } from "@/lib/format";
import { can, type Permission, roleNames } from "@/lib/platform/permissions";
import { pageUser } from "@/lib/platform/session";
import type { Role } from "@/lib/platform/types";
import { daysFrom, type WeekJob } from "@/lib/platform/week";

export const dynamic = "force-dynamic";
const NAME = "Agency Studio";
const description = "Models, bookings, contracts and invoices for modelling agencies and solo models, in one place.";
export const metadata: Metadata = { title: `${NAME}: run your modelling agency in one place`, description, openGraph: { title: NAME, description } };

const models = ["Amara", "Ben", "Chloe", "Dev"].map((id) => ({ id, name: `Sample ${id}`, src: faces[`Sample ${id}`].src }));
const wide = "mx-auto w-full max-w-[1240px] px-5 sm:px-8";
const jobs: [string, string, WeekJob["status"], number, number, string][] = [
  ["Spring lookbook", "Example Knitwear", "confirmed", 0, 2, "Amara"], ["Spring lookbook", "Example Knitwear", "confirmed", 0, 2, "Ben"],
  ["Beauty story", "Example Magazine", "option", 3, 4, "Amara"], ["Skincare film", "Example Skincare", "confirmed", 2, 5, "Chloe"], ["Shop photos", "Example Shop", "option", 5, 6, "Dev"],
];
const allowed: [string, Permission][] = [["See models and bookings", "read"], ["Add and change them", "write"], ["See fees and invoices", "money"], ["Manage people and the website", "manage"]];
const links = [
  ["A choice of models", "They answer yes, maybe or no for each one."],
  ["A quote", "They accept it or turn it down."],
  ["A contract", "They read it, type their name and sign."],
  ["A call sheet", "Where to be, when, and who to ask for. No fees on it."],
];

export default async function Page() {
  const user = await pageUser().catch(() => null);
  const days = daysFrom(todayInLondon(), 7);
  const week = jobs.map(([title, client, status, from, to, model]): WeekJob => ({ id: title, title, client, status, starts_on: days[from], ends_on: days[to], model_id: model }));
  const start = user ? <ButtonLink look="red" href="/studio">Open your studio</ButtonLink> : <ButtonLink look="red" href="/join">Create an account</ButtonLink>;
  return (
    <div className="studio front min-h-svh">
      <Fonts files={studioFonts} />
      <header className={`${wide} flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4`}>
        <a href="/" className="font-display text-2xl leading-none font-extrabold">{NAME}</a>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-x-5 font-semibold">
          <a href="#how" className="inline-flex min-h-11 items-center hover:underline max-sm:hidden">How it works</a>
          <a href="/demo" className="inline-flex min-h-11 items-center hover:underline max-sm:hidden">Example site</a>
          <a href="/play" className="inline-flex min-h-11 items-center hover:underline max-sm:hidden">Play</a>
          {!user && <a href="/enter" className="inline-flex min-h-11 items-center hover:underline">Sign in</a>}
          <span className="max-sm:hidden">{start}</span>
        </nav>
      </header>
      <main>
        <section className={`${wide} pt-8 pb-8 sm:pt-14`}>
          <h1 className="hero-line text-[clamp(46px,8.6vw,122px)]">Run your modelling agency in one place</h1>
          <div className="hero-line mt-7 flex flex-wrap items-center justify-between gap-x-12 gap-y-6 [animation-delay:120ms]">
            <p className="max-w-[46ch] text-xl">See who’s working, send clients a choice of models, then book, sign and invoice the job.</p>
            <div className="flex flex-wrap gap-3">{start}<ButtonLink look="quiet" href="#how">Follow one job</ButtonLink></div>
          </div>
        </section>
        <Films />

        <section className={`${wide} grid gap-y-10 py-16 sm:py-24`}>
          <h2 className="settle max-w-[16ch]">Know who’s working today</h2>
          <figure className="settle">
            <div inert><Week days={days} models={models} jobs={week} /></div>
            <figcaption className="mt-3 text-soft">The studio’s home page, with sample people and jobs. Solid is confirmed, dashed is on hold.</figcaption>
          </figure>
        </section>

        <section id="how" className="bg-card py-16 sm:py-24">
          <div className={wide}>
            <h2>Follow one job</h2>
            <p className="mt-4 mb-10 text-xl">Click through it yourself. It’s an example, so nothing is saved or sent.</p>
            <JobStory />
          </div>
        </section>

        <section className={`${wide} grid items-center gap-x-20 gap-y-12 py-16 sm:py-24 md:grid-cols-[320px_minmax(0,1fr)]`}>
          <div className="phone mx-auto w-full max-w-[320px] overflow-hidden rounded-[32px]! border-8 border-ink bg-page max-md:order-last"><img src="/img/client-page.webp" width={375} height={1900} loading="lazy" alt="A client’s private page: a sample model’s photos and measurements, with yes, maybe and no buttons" className="phone-page block h-auto w-full" /></div>
          <div>
            <h2 className="settle mb-8">Clients don’t need an account</h2>
            <p className="mb-6 text-xl">You copy a private link and send it however you like. Each link has an end date, and you can cancel it.</p>
            <dl>{links.map(([name, text]) => <div key={name} className="grid gap-x-6 border-t border-line py-4 sm:grid-cols-[180px_1fr]"><dt className="font-semibold">{name}</dt><dd className="text-soft">{text}</dd></div>)}</dl>
          </div>
        </section>

        <section className="bg-rose py-16 text-plum sm:py-24">
          <div className={`${wide} grid items-end gap-x-16 gap-y-12 md:grid-cols-[1fr_1.7fr]`}>
            <h2 className="settle md:col-span-2">For one model, or a whole agency</h2>
            <div className="settle"><img src="/img/movement.webp" loading="lazy" alt="" className="mb-6 h-[420px] w-full rounded-[14px] object-cover object-[50%_20%]" /><h3>Just you</h3><p className="mt-3 text-lg">Keep your own jobs, clients, contracts and invoices together, and publish your own website.</p></div>
            <div className="settle"><ul aria-hidden className="crowd mb-6 grid h-[420px] grid-cols-4 grid-rows-2 gap-2">{Object.values(faces).map(({ src, at }) => <li key={src} className="overflow-hidden rounded-[10px] first:row-span-2"><img src={src.replace("-s.webp", ".webp")} loading="lazy" alt="" style={{ objectPosition: at }} className="size-full object-cover" /></li>)}</ul><h3>An agency</h3><p className="mt-3 text-lg">Do that for everyone you represent. Invite your team, and track what each model has earned and been paid.</p></div>
          </div>
        </section>

        <section className={`${wide} py-16 sm:py-24`}>
          <h2>Your team sees what they need</h2>
          <p className="mt-4 mb-8 text-xl">Bookers can run the calendar without seeing anyone’s fees.</p>
          <Table label="What each role can do" head={["", ...Object.values(roleNames)]}>
            {allowed.map(([text, permission]) => <tr key={permission}><th scope="row" className="min-w-[220px] font-semibold">{text}</th>{(Object.keys(roleNames) as Role[]).map((role) => <td key={role} className={can(role, permission) ? "font-semibold" : "text-soft"}>{can(role, permission) ? "Yes" : "No"}</td>)}</tr>)}
          </Table>
        </section>

        <section className="bg-card py-16 sm:py-24">
          <div className={`${wide} grid items-center gap-x-16 gap-y-10 md:grid-cols-[5fr_7fr]`}>
            <div>
              <h2>A website for your models</h2>
              <p className="mt-4 text-xl">Build your pages in the studio, choose who appears, and publish when you’re ready. Messages from the site arrive in your studio.</p>
              <div className="mt-7"><ButtonLink look="dark" href="/demo">See an example portfolio</ButtonLink></div>
              <p className="mt-4 text-soft">The example was designed by hand. Studio websites use simpler layouts.</p>
            </div>
            <a href="/demo" className="block overflow-hidden rounded-[14px]"><img src="/img/look-3.webp" srcSet="/img/look-3-s.webp 480w, /img/look-3.webp 1000w" sizes="(max-width:768px) 92vw, 54vw" loading="lazy" alt="A model in a red and white jacket under evening lights, from the example portfolio" className="drift aspect-4/3 w-full object-cover object-[50%_25%]" /></a>
          </div>
        </section>

        <Split title="What it can’t do yet">
          <ul className="text-xl">{["It doesn’t send email. You copy each link and send it yourself.", "It doesn’t take card payments. You record payments by hand.", "It can’t email you a new password. You save recovery codes instead."].map((text) => <li key={text} className="border-t border-line py-4 first:border-0 first:pt-0">{text}</li>)}</ul>
        </Split>

        <section className="bg-red py-16 text-plum sm:py-24">
          <div className={wide}>
            <h2>Start with one model</h2>
            <p className="mt-4 mb-7 text-xl">Add a model, a client and a booking, and your week fills in.</p>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3"><ButtonLink className="bg-plum! text-white!" href={user ? "/studio" : "/join"}>{user ? "Open your studio" : "Create an account"}</ButtonLink>{!user && <a href="/enter" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Sign in</a>}</div>
          </div>
        </section>
      </main>
      <footer className={`${wide} flex flex-wrap justify-between gap-4 py-8 text-soft`}><p>{NAME}</p><nav aria-label="More" className="flex flex-wrap gap-x-6"><a href="/play" className="underline underline-offset-4">Play: dress and walk</a><a href="/demo" className="underline underline-offset-4">Example site</a></nav></footer>
    </div>
  );
}

const Split = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className={`${wide} grid gap-x-16 gap-y-8 py-16 sm:py-24 md:grid-cols-[5fr_7fr]`}><h2>{title}</h2><div>{children}</div></section>
);
