import { ButtonLink } from "@/components/studio/ui";

export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-svh max-w-[620px] place-content-center justify-items-start gap-4 px-[max(4vw,18px)]">
      <h1 className="text-5xl">This page isn’t here</h1>
      <p>It may be for another account, or the agency has taken it back. Ask them if you think it should work.</p>
      <ButtonLink href="/client">Your agencies</ButtonLink>
    </main>
  );
}
