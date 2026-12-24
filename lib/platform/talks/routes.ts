import { limit } from "../../server/auth";
import { readJson, reply, route } from "../../server/http";
import { markRead, takeBackLine } from "./lines";
import { answerOwnTalk, ownTalk, type Party, startOwnTalk } from "./own";

/* The same four addresses for models and for clients. `who` finds the person and refuses anyone else. */

type Who = (request: Request, params: Record<string, string>) => Promise<Party>;
type Context = { params: Promise<Record<string, string>> };
const slow = (request: Request, { user }: Party) => limit(request, `talks:${user.id}`, { mine: 60, everyone: 60, window: 3_600_000 });

export const startRoute = (who: Who) => route(async (request, { params }: Context) => {
  const party = await who(request, await params);
  await slow(request, party);
  return reply({ id: await startOwnTalk(party, await readJson(request, 24_000)) }, 201);
});
export const answerRoute = (who: Who) => route(async (request, { params }: Context) => {
  const at = await params;
  const party = await who(request, at);
  await slow(request, party);
  await answerOwnTalk(party, at.id, await readJson(request, 24_000));
  return reply({ ok: true }, 201);
});
export const seenRoute = (who: Who) => route(async (request, { params }: Context) => {
  const at = await params;
  const party = await who(request, at);
  await ownTalk(party, at.id);
  await markRead(party.orgId, at.id, party.user.id, await readJson(request, 200));
  return reply({ ok: true });
});
export const takeBackRoute = (who: Who) => route(async (request, { params }: Context) => {
  const at = await params;
  const party = await who(request, at);
  await ownTalk(party, at.id);
  await takeBackLine(party.orgId, at.id, "them", party.user.id, at.line);
  return reply({ ok: true });
});
