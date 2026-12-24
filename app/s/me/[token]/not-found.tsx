export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-svh max-w-[620px] place-content-center gap-4 px-[max(4vw,18px)]">
      <h1 className="text-5xl">This link has ended</h1>
      <p>It may have been used, cancelled or past its last day. Ask your agency for a new one. If you already have an account, <a href="/enter" className="font-semibold underline">sign in</a>.</p>
    </main>
  );
}
