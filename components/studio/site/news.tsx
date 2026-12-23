"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import type { Post } from "@/lib/platform/site/posts";
import { postState } from "@/lib/platform/site/post-words";
import type { SiteImage } from "@/lib/platform/site/types";
import { Badge, Button, ButtonLink, Card, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";
import { BothField, FrenchOn } from "./fields";
import { ImagePicker, PhotoLibrary } from "./image-picker";

export function AddNews({ handle }: { handle: string }) {
  const router = useRouter();
  const { send, busy, problem } = useSend();
  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const answer = await send<{ id: string }>("POST", `${handle}/site/posts`, Object.fromEntries(new FormData(event.currentTarget)), false);
    if (answer) router.push(`/studio/${handle}/site/news/${answer.id}`);
  };
  return (
    <form onSubmit={add} className="flex flex-wrap items-end gap-3">
      <Input label="Title" name="title" required maxLength={120} className="grow basis-[260px]" />
      <Button type="submit" disabled={busy}>Start writing</Button>
      <Problem>{problem}</Problem>
    </form>
  );
}

export function NewsEditor({ handle, start, images, french, today }: { handle: string; start: Post; images: SiteImage[]; french: boolean; today: string }) {
  const router = useRouter();
  const [post, setPost] = useState(start);
  const [saved, setSaved] = useState(start);
  const { send, busy, problem } = useSend();
  const set = (part: Partial<Post>) => setPost((now) => ({ ...now, ...part }));
  const path = `${handle}/site/posts/${start.id}`;
  const save = async (state: Post["state"]) => {
    const next = { ...post, state };
    const answer = await send<{ revision: number; slug: string }>("PUT", path, next);
    if (!answer) return;
    const now = { ...next, ...answer };
    setSaved(now);
    // Anything typed while it was being saved stays, and is still unsaved.
    setPost((typed) => (typed === post ? now : { ...typed, state, revision: answer.revision }));
  };
  const remove = async () => {
    if (confirm(`Delete “${saved.title.en}”? Visitors stop seeing it straight away and it can’t be brought back.`) && (await send("DELETE", path, undefined, false))) router.push(`/studio/${handle}/site/news`);
  };
  const live = saved.state === "live";
  const changed = post !== saved;
  return (
    <FrenchOn value={french}>
      <PhotoLibrary handle={handle} start={images}>
        <div className="grid gap-5">
          <Card>
            <div className="grid gap-5">
              <p><Badge tone={!live ? "plain" : saved.publishOn > today ? "warn" : "good"}>{postState(saved, today)}</Badge></p>
              <BothField label="Title" required value={post.title} max={120} onChange={(title) => set({ title })} />
              <BothField label="Summary, for the list and search engines (optional)" area value={post.summary} max={300} onChange={(summary) => set({ summary })} />
              <BothField label="Text (an empty line starts a new paragraph)" area value={post.body} max={20_000} onChange={(body) => set({ body })} />
              <ImagePicker label="photo (optional)" value={post.image} onChange={(image) => set({ image })} />
              <Input label="Shows from" type="date" required value={post.publishOn} onChange={(e) => set({ publishOn: e.target.value })} className="max-w-[260px]" />
              <Input label={`Address: /m/${handle}/news/`} value={post.slug} maxLength={80} autoCapitalize="none" spellCheck={false} onChange={(e) => set({ slug: e.target.value })} />
            </div>
          </Card>
          <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-3 rounded-[14px] border border-line bg-page p-4">
            <Button look="red" disabled={busy || (live && !changed)} onClick={() => void save("live")}>{live ? "Save changes" : post.publishOn > today ? "Publish on that day" : "Publish"}</Button>
            <Button look="quiet" disabled={busy || (!live && !changed)} onClick={() => void save("draft")}>{live ? "Take it down" : "Save draft"}</Button>
            <ButtonLink look="quiet" href={`/m/${handle}/news/${saved.slug}?draft=1`} target="_blank">Preview<span className="sr-only"> in a new tab</span></ButtonLink>
            <TextButton disabled={busy} onClick={remove}>Delete</TextButton>
            <p role="status">{changed ? "Not saved yet." : live ? "Saved. Visitors see changes straight away." : "Saved. Visitors can’t see it."}</p>
            <Problem>{problem}</Problem>
          </div>
        </div>
      </PhotoLibrary>
    </FrenchOn>
  );
}
