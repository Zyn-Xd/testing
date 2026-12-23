/** Finding clients that look like the same one. Pure, so tests can run it directly. */
export type Matchable = { id: string; name: string; email: string; website: string };

// Many clients share these sites, so the page's own name counts too.
const shared = /(^|\.)(instagram|facebook|linkedin|tiktok|behance|twitter|x|youtube|linktr|google|wixsite|carrd)\.(com|ee|co|net)$/;
const endings = /\s(ltd|limited|llp|plc|inc|llc|gmbh|sarl|sas|srl|bv|co)$/;

export function siteKey(website: string) {
  if (!URL.canParse(website)) return "";
  const { hostname, pathname } = new URL(website);
  const host = hostname.toLowerCase().replace(/^www\./, "");
  if (!shared.test(host)) return host;
  const page = pathname.toLowerCase().replace(/\/+$/, "");
  return page && `${host}${page}`;
}

/** "Vogue Italia Ltd." and "vogue italia" give the same key. */
export function nameKey(name: string) {
  const words = name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/&/g, " and ").replace(/['’.]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return words.replace(endings, "") || name.trim().toLowerCase();
}

export const matchKeys = ({ name, email, website }: Omit<Matchable, "id">) =>
  [["Same email", email.toLowerCase()], ["Same website", siteKey(website)], ["Same name", nameKey(name)]].filter(([, key]) => key) as [string, string][];

export type Group<T> = { reasons: string[]; clients: T[] };

/** Clients that share an email, website or name, directly or through one another. Keeps the order they came in. */
export function findGroups<T extends Matchable>(clients: T[]): Group<T>[] {
  const parent = clients.map((_, i) => i);
  const root = (i: number): number => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  const first = new Map<string, number>();
  const links: [number, string][] = [];
  clients.forEach((client, i) => {
    for (const [reason, key] of matchKeys(client)) {
      const at = first.get(`${reason}|${key}`);
      if (at === undefined) first.set(`${reason}|${key}`, i);
      else {
        parent[root(i)] = root(at);
        links.push([i, reason]);
      }
    }
  });
  const groups = new Map<number, Group<T>>();
  for (const [i, reason] of links) {
    const group = groups.get(root(i)) ?? { reasons: [], clients: [] };
    if (!group.reasons.includes(reason)) group.reasons.push(reason);
    groups.set(root(i), group);
  }
  clients.forEach((client, i) => groups.get(root(i))?.clients.push(client));
  return [...groups.values()];
}
