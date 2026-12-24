import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Card, PageHead } from "@/components/studio/ui";
import { can, type Permission } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Help" };
const link = "font-semibold underline underline-offset-4";
const keys = [["Ctrl K, ⌘ K or /", "Search for anything, or jump to a page"], ["↑ and ↓", "Move through what was found"], ["Enter", "Open it"], ["Esc", "Close a window"]];

type Answer = { q: string; needs?: Permission; a: (to: (path: string, name: string) => ReactNode) => ReactNode };
const answers: Answer[] = [
  { q: "What is the difference between an enquiry, an option and a confirmed booking?", a: () => "An enquiry is a question from a client. An option holds the model’s days without a promise, and several clients can hold the same day in order. Confirmed means it is going ahead, and the same model can’t be confirmed twice on one day." },
  { q: "How do I show models to a client?", needs: "write", a: (to) => <>Make a {to("castings/packages", "package")}, choose the models, and send its private link. The client says yes, maybe or no to each one, and you see it here.</> },
  { q: "How do I write to a model or client here?", needs: "write", a: (to) => <>Use your {to("inbox", "Inbox")}. It reaches anyone with an account, and they answer from theirs. Write to several at once and each gets their own conversation. Nothing goes out by email, so tell them to look, or send a normal email for anything urgent.</> },
  { q: "How do I give new models something to read?", needs: "write", a: (to) => <>In {to("training", "Training")}, write a guide or {to("training/new", "start from one that’s ready")}. Publish it, then open “Who has it” to give it to models, or have it go to every new model by itself. They read it in their own account.</> },
  { q: "Who can see a model’s goals, levels and feedback?", needs: "write", a: (to) => <>Open a model in {to("training/models", "Models’ training")}. They always see their goals. Your notes and feedback stay private until you share them, and levels until you turn them on for that model.</> },
  { q: "Can a client have their own login?", needs: "write", a: (to) => <>Yes. Open them from {to("clients", "Clients")} and make an invite under “Their accounts”. They see options, confirmed bookings, packages you choose to show, and contracts they’re asked to sign. They never see your notes or what models are paid.</> },
  { q: "Who at a client can see invoices?", needs: "money", a: (to) => <>Only the people you choose. Open the client from {to("clients", "Clients")} and press “Show invoices” beside their name. They can accept quotes and see their statement too.</> },
  { q: "A client asked for a booking. What do I do?", needs: "write", a: (to) => <>It waits under {to("clients/asks", "Asked by clients")}. Make an enquiry from it, or turn it down with a few words. If they ask you to confirm held dates, confirm the booking and that answers them.</> },
  { q: "How does a model see their own work?", needs: "write", a: (to) => <>Open the model from {to("models", "Models")} and invite them under “Their account”. If they’d rather not have one, make a link under “Their page by link”.</> },
  { q: "Can models see what they’ve earned?", needs: "money", a: (to) => <>Only if you choose it. Tick it under {to("models/accounts", "Model accounts")}, and every model with an account sees their own statement.</> },
  { q: "A model paid for a train. How do I pay them back?", needs: "money", a: (to) => <>They ask for it under Costs in their account, with the receipt. You answer under {to("money/claims", "Models’ costs")}. Saying yes adds it to your expenses, and you can charge it on to the client.</> },
  { q: "Can a model send new photos or measurements?", needs: "write", a: (to) => <>Yes, from Profile in their account. They wait under {to("models/updates", "Sent by models")}, and nothing changes until you say yes.</> },
  { q: "How do I give a model a file, such as a call sheet?", needs: "write", a: (to) => <>Open the model from {to("models", "Models")}, add it under Files, then choose to show it to them. Every other file stays private.</> },
  { q: "A model is under 18. Can a parent follow their work?", needs: "write", a: (to) => <>Yes. Open the model from {to("models", "Models")}, and under “Their account” choose “Their parent or guardian”. They sign in with their own email and can answer jobs too.</> },
  { q: "Can a model say yes or no to a job?", needs: "write", a: () => "Yes, on their own page. Their answer shows beside their name on the booking. If the dates change, they are asked again." },
  { q: "How do I tell a model what a job pays before they agree?", needs: "money", a: (to) => <>Open it from {to("bookings", "Bookings")} and choose Deal memos. You write what they’ll do and the hours, and the rest comes from the booking. They say yes or no on their own page.</> },
  { q: "A client wants to use AI on a model’s pictures.", needs: "money", a: (to) => <>Ask the model first. Open them from {to("models", "Models")} and choose Image permissions. They answer on their own page, and only “Agreed” means it can be done today.</> },
  { q: "The shoot ran late. How do I charge for it?", needs: "money", a: (to) => <>Open it from {to("bookings", "Bookings")}, choose Hours and note when each model started and finished. Set what counts as overtime, then make a draft invoice for it there.</> },
  { q: "What if one day of a booking starts later?", needs: "write", a: () => <>Open the booking and fill in that day under Day by day, with its own call time, place or both. The call sheet, calendars and the model’s own pages follow it.</> },
  { q: "How do I know who has arrived at today’s shoots?", a: (to) => <>Open {to("bookings/today", "Today’s shoots")}. Models with an account tap “I’m on my way”, “I’m here” and “I’ve finished”, and you can note it for someone who phones. Anyone past their call time stands out. Nobody’s location is followed.</> },
  { q: "Where is all the travel in one place?", a: (to) => <>Under {to("bookings/travel", "Travel")}, day by day for any stretch up to two months, to print or download. It points out journeys that overlap or get in after the call time.</> },
  { q: "Can models send their own hours?", needs: "write", a: (to) => <>Yes, from Hours in their account, once the day has come. They wait under {to("bookings/hours", "Hours sent by models")}. Agreeing puts them on the booking, and turning them down tells the model why.</> },
  { q: "How do I send several models to a go-see?", needs: "write", a: (to) => <>In {to("appointments", "Appointments")} tick everyone who’s going. Each of them sees it on their own page, and you can note how it went for each.</> },
  { q: "Where do I keep people I’ve spotted?", needs: "write", a: (to) => <>In {to("scouting", "Scouting")}. Write down the next step and it comes up on {to("todo", "To do")}. When they’re ready, one press makes them a model.</> },
  { q: "How do I plan a test shoot?", needs: "write", a: (to) => <>Add the photographer under {to("tests/people", "Photographers and others")}, then plan it in {to("tests", "Test shoots")}. It tells you what still has to be settled.</> },
  { q: "Can I charge a model for a night in our apartment?", needs: "money", a: (to) => <>Yes, if they knew the price before they arrived. Give them a bed in {to("apartments", "Apartments")}, note the day you told them, then choose Charge it to them.</> },
  { q: "How do I find new people for a casting?", needs: "manage", a: (to) => <>Open it from {to("castings", "Castings")} and choose Advertise beside a role. It shows on your website until the last day to apply, and people who apply are under {to("models/applications", "Applications")}.</> },
  { q: "How do I plan a casting day?", needs: "write", a: (to) => <>Open it from {to("castings", "Castings")} and add appointment times. One press gives the free ones to everyone without a time, and you can print the running order or add it to a calendar.</> },
  { q: "A client has answered a package. What now?", needs: "write", a: () => "Open the package and choose Shortlist the yeses. Everyone they said yes to moves on in the casting." },
  { q: "How am I warned before something runs out?", a: (to) => <>Give files, checks on models and usage a last day. They show on {to("todo", "To do")} 30 days before.</> },
  { q: "Can I send a comp card without printing it?", needs: "write", a: (to) => <>Yes. Open the model from {to("models", "Models")}, choose Comp card, and make a link at the foot of the page.</> },
  { q: "Which photos go on a comp card?", needs: "write", a: (to) => <>You choose. Open the model from {to("models", "Models")}, choose Comp card, and pick them there. If you don’t, it uses the first ones in the portfolio.</> },
  { q: "Can I change many models at once?", needs: "write", a: (to) => <>Yes. In {to("models", "Models")} choose Change several, tick them, then add a tag, pause or archive them together.</> },
  { q: "Who is free on these days?", a: (to) => <>Open {to("bookings/free", "Who’s free")}, put in the days and tick the box to hide everyone who is booked or away.</> },
  { q: "Can I have bookings in my phone’s calendar?", a: (to) => <>Yes. At the foot of the {to("bookings/calendar", "calendar")}, make a link and add it to your calendar app.</> },
  { q: "How do I bring in models, clients or bookings from a spreadsheet?", needs: "write", a: (to) => <>Use {to("models/import", "Import models")}, {to("clients/import", "Import clients")}, then {to("bookings/import", "Import bookings")}. Say what each column is if we guess wrong. You see what will be added before anything is saved.</> },
  { q: "Can I get a list as a spreadsheet?", a: (to) => <>Yes: {to("models", "Models")}, {to("clients", "Clients")}, {to("bookings", "Bookings")} and {to("contracts", "Contracts")} each have a download. Search or filter first and it only has what you found.</> },
  { q: "A client books the same job every season. Do I type it again?", needs: "write", a: (to) => <>No. Open the last one from {to("bookings", "Bookings")} and choose Copy.</> },
  { q: "I send the same invoice every month.", needs: "money", a: (to) => <>Open it from {to("money/invoices", "Invoices")} and choose Repeat. On the day it shows on {to("todo", "To do")}, and one press makes the next draft.</> },
  { q: "How do I invoice a booking?", needs: "money", a: (to) => <>Put the fee on the booking, then start an invoice from it in {to("money/invoices", "Invoices")}.</> },
  { q: "How do I pay several models at once?", needs: "money", a: (to) => <>Start one in {to("money/runs", "Pay runs")}. It lists everyone who’s owed something and makes a spreadsheet for your bank. Mark it as paid afterwards, and every payment is recorded together.</> },
  { q: "Can two people check a pay run before it’s paid?", needs: "money", a: (to) => <>Yes. An owner or manager turns it on under {to("money/runs/approval", "Approving pay runs")}. Then someone other than whoever saved the run has to approve it, and again if it or anyone’s bank details change.</> },
  { q: "We gave a model money early.", needs: "money", a: (to) => <>Open them in {to("money/models", "what models are owed")} and add it under Advances and costs. It comes off what you owe them.</> },
  { q: "Another agency gets part of what a model earns.", needs: "money", a: (to) => <>Add it in {to("money/mothers", "Mother agencies")} with their share. It’s worked out from your invoices, and there’s a statement to print.</> },
  { q: "I type the same prices on every quote.", needs: "money", a: (to) => <>Save them once in {to("money/rates", "Rates")}. They show under the lines when you write a quote or invoice.</> },
  { q: "A client asks what they still owe.", needs: "money", a: (to) => <>Open them from {to("clients", "Clients")} and choose Statement. You can print it or download it.</> },
  { q: "A client owes us too much. Can the team be warned?", needs: "money", a: (to) => <>Yes. Open them from {to("clients", "Clients")} and set a limit under Credit, or put them on stop. You’re warned before you confirm a booking or issue an invoice. {to("money/credit", "Clients’ credit")} lists everyone over their limit.</> },
  { q: "Did we make money on a booking?", needs: "money", a: (to) => <>{to("money/bookings", "What bookings made")} takes models’ shares and expenses off what you invoiced. For tax by quarter, see the {to("money/tax", "tax summary")}.</> },
  { q: "Who is late paying us?", needs: "money", a: (to) => <>{to("money/owed", "Who owes what")} sorts it by how late it is. Open a late invoice and choose Write a reminder: you check the words, then send it from your own mail app.</> },
  { q: "Which clients have stopped booking?", needs: "money", a: (to) => <>{to("reports/clients", "Client habits")} compares each client with their own usual gap and shows who has gone quiet.</> },
  { q: "Can I make a report of my own?", a: (to) => <>Yes. In {to("reports/own", "Your own reports")} choose what to count, for when, and how to group it. Give it a name to keep it, and share it with the team if you like. It can be printed or downloaded.</> },
  { q: "Are we on course for the year?", a: (to) => <>See {to("reports/goals", "Goals")}. Owners and managers set one for a year or a month, and it says where you’ll end up at this pace, how that’s worked out, and how last year went.</> },
  { q: "Does this send emails?", a: () => "No. Invoices, contracts, packages and call sheets have private links that you copy and send yourself." },
  { q: "I write the same message again and again.", needs: "write", a: (to) => <>Save it once in {to("messages", "Message templates")}. Then choose Write a message on a booking, model or client: names, dates and places are filled in, and it opens in your own mail app.</> },
  { q: "What if someone forgets their password?", a: () => <>One of their recovery codes lets them choose a new one. Everyone should make a set on <Link href="/account" className={link}>their account page</Link> and keep it somewhere safe. Without one, a forgotten password can’t be changed.</> },
  { q: "Who can see what?", a: (to) => <>Viewers can look. Bookers can also change models, clients and bookings. Managers and owners can also see fees and invoices, run the website and look after the {to("team", "team")}. Only owners can hand over or delete the workspace.</> },
  { q: "We have more than one office.", needs: "manage", a: (to) => <>Add each one in {to("team/branches", "Branches")}, then choose a branch on models and bookings. Lists can show one branch, and each branch has its own figures.</> },
  { q: "Someone asked us to delete their data.", needs: "manage", a: () => "Archive the model or client, then use Erase for good at the foot of their page. It asks for your password and says what has to stay, such as issued invoices." },
  { q: "Which private links are still open?", needs: "manage", a: (to) => <>{to("team/links", "Private links")} lists every one that still works, what it is for and when it ends.</> },
  { q: "Can another program read our records?", needs: "manage", a: (to) => <>Yes, with a key from {to("team/connections", "Connections")}. You choose what it can read and until when. It can’t change anything, and you can cancel it at any time. The {to("team/connections/api", "guide")} is for whoever sets it up.</> },
  { q: "It says someone else changed this while I was typing.", needs: "write", a: () => "You both had it open, and they saved first. Nothing of theirs was lost. Copy what you typed, reload the page and add your change again." },
  { q: "I get too many notifications.", needs: "write", a: (to) => <>Choose what you want at the foot of {to("team/notices", "Notifications")}. It only changes yours.</> },
  { q: "How do I put news on our website?", needs: "manage", a: (to) => <>Write it in {to("site/news", "Website news")}. It can go out now, or on a day you choose.</> },
  { q: "How do I make a page for our website quickly?", needs: "manage", a: (to) => <>In {to("site", "Website")} choose Add a page and pick a ready-made layout. Replace the words in square brackets: the site can’t be published until they are gone.</> },
  { q: "Which model details can website visitors filter by?", needs: "manage", a: (to) => <>Only what you already show. Someone set to “Name, photo and measurements” in {to("site/models", "Models on the website")} can be found by height, hair and eyes. Under-18s never can.</> },
  { q: "Can I take everything with me?", needs: "manage", a: (to) => <>Yes. An owner can download the whole workspace in {to("team/settings", "Settings")}.</> },
];

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org, role } = await pageMember((await params).org);
  const to = (path: string, name: string) => <Link href={`/studio/${org.handle}/${path}`} className={link}>{name}</Link>;
  return (
    <>
      <PageHead title="Help" />
      <div className="grid items-start gap-5 lg:grid-cols-[1.6fr_1fr]">
        <Card title="Questions">
          {answers.filter(({ needs = "read" }) => can(role, needs)).map(({ q, a }) => (
            <details key={q} className="border-t border-line first-of-type:border-0"><summary className="flex min-h-12 items-center py-2 font-semibold">{q}</summary><p className="pb-4">{a(to)}</p></details>
          ))}
        </Card>
        <Card title="Keyboard">
          <dl className="grid gap-3">{keys.map(([key, what]) => <div key={key}><dt className="font-semibold">{key}</dt><dd className="text-soft">{what}</dd></div>)}</dl>
        </Card>
      </div>
    </>
  );
}
