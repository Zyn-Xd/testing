/* Reading the 3D files in public/play. Each is compressed: the length of a header, the header as JSON, then lists of numbers one after another. */

const kinds = { u8: Uint8Array, u16: Uint16Array, i16: Int16Array, u32: Uint32Array, f32: Float32Array } as const;
type Kind = keyof typeof kinds;
export type List = InstanceType<(typeof kinds)[Kind]>;
export type Pack<Head = object> = Head & { list: (name: string) => List };

export function readPack<Head>(data: ArrayBuffer): Pack<Head> {
  const size = new DataView(data).getUint32(0, true);
  const { lists, ...head } = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size))) as { lists: Record<string, [Kind, number, number]> };
  return { ...(head as Head), list: (name) => { const found = lists[name]; if (!found) throw new Error(`No list called ${name}`); const [kind, at, length] = found; return new kinds[kind](data, 4 + size + at, length); } };
}

const waiting = new Map<string, Promise<Pack<never>>>();
/** Each file is fetched once and kept. One that fails can be asked for again. */
export function getPack<Head>(name: string): Promise<Pack<Head>> {
  let found = waiting.get(name);
  if (!found) {
    found = (async () => {
      const answer = await fetch(`/play/${name}.bin`);
      if (!answer.ok || !answer.body) throw new Error(`Could not load ${name}`);
      return readPack<never>(await new Response(answer.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
    })();
    found.catch(() => waiting.delete(name));
    waiting.set(name, found);
  }
  return found as unknown as Promise<Pack<Head>>;
}

/** Points saved as the difference from the one before, in whole numbers. */
export function points(list: List, unit: number) {
  const out = new Float32Array(list.length);
  const now = [0, 0, 0];
  for (let i = 0; i < list.length; i++) {
    const axis = i % 3;
    // The differences wrap round at 16 bits, so the sum has to as well.
    now[axis] = ((now[axis] + list[i] + 32768) & 0xffff) - 32768;
    out[i] = now[axis] / unit;
  }
  return out;
}
