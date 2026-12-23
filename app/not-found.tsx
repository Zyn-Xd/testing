import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="gutter grid min-h-svh place-content-center justify-items-start gap-6 bg-red text-plum">
      <h1 className="text-[clamp(56px,10vw,128px)]">This page isn’t here</h1>
      <p className="text-xl">It may have been moved or taken down.</p>
      <ButtonLink href="/" look="light">Go to the site</ButtonLink>
    </main>
  );
}
