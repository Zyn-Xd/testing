export default function NotFound() {
  return (
    <main className="mx-auto max-w-[560px] px-5 py-12">
      <h1 className="mb-4 text-5xl">This invite doesn’t work</h1>
      <p>It may have been used, cancelled or ended. Ask the person who sent it for a new one.</p>
      <p className="mt-4"><a href="/studio" className="font-semibold underline underline-offset-4">Go to your workspaces</a></p>
    </main>
  );
}
