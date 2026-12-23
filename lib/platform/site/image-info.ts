export type ImageInfo = { type: "image/webp" | "image/jpeg"; width: number; height: number };

/**
 * Reads the kind and size of a photo from its own bytes, because a file's name and stated type can't be trusted.
 * Null for anything that isn't a readable WebP or JPEG.
 */
export function imageInfo(bytes: Uint8Array): ImageInfo | null {
  const found = webp(bytes) ?? jpeg(bytes);
  return found && found.width > 0 && found.height > 0 ? found : null;
}

function webp(b: Uint8Array): ImageInfo | null {
  const word = (at: number) => String.fromCharCode(...b.subarray(at, at + 4));
  if (b.length < 30 || word(0) !== "RIFF" || word(8) !== "WEBP") return null;
  const size = (width: number, height: number): ImageInfo => ({ type: "image/webp", width, height });
  const kind = word(12);
  if (kind === "VP8X") return size(1 + (b[24] | (b[25] << 8) | (b[26] << 16)), 1 + (b[27] | (b[28] << 8) | (b[29] << 16)));
  if (kind === "VP8L" && b[20] === 0x2f) return size(1 + (b[21] | ((b[22] & 0x3f) << 8)), 1 + ((b[22] >> 6) | (b[23] << 2) | ((b[24] & 0x0f) << 10)));
  if (kind === "VP8 " && b[23] === 0x9d && b[24] === 0x01 && b[25] === 0x2a) return size((b[26] | (b[27] << 8)) & 0x3fff, (b[28] | (b[29] << 8)) & 0x3fff);
  return null;
}

function jpeg(b: Uint8Array): ImageInfo | null {
  if (b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return null;
  let at = 2;
  while (at + 9 < b.length && b[at] === 0xff) {
    const marker = b[at + 1];
    // The frame markers hold the size. C4, C8 and CC are in the same range but mean other things.
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { type: "image/jpeg", height: (b[at + 5] << 8) | b[at + 6], width: (b[at + 7] << 8) | b[at + 8] };
    }
    at += marker === 0xff ? 1 : 2 + ((b[at + 2] << 8) | b[at + 3]);
  }
  return null;
}
