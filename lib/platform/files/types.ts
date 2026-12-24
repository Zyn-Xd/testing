export const fileKinds = ["Identity document", "Work permit or visa", "Agreement or release", "Insurance", "Receipt or invoice", "Brief or reference", "Other"] as const;
export type FileKind = (typeof fileKinds)[number];
/** Vercel refuses requests over 4.5 MB, so this leaves room for the rest of the form. */
export const MAX_FILE = 4_000_000;
export type StoredFile = { id: string; name: string; kind: FileKind; type: string; size: number; expires_on: string | null; money: number; shared: number; by_model: number; by: string | null; created_at: number };
export const sizeText = (bytes: number) => (bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`);

const at = (bytes: Uint8Array, from: number, text: string) => [...text].every((letter, i) => bytes[from + i] === letter.charCodeAt(0));
/** What a file really is, from its first bytes: its name and stated type can't be trusted. Null for anything we don't keep. */
export function fileType(bytes: Uint8Array, name: string) {
  if (at(bytes, 0, "%PDF-")) return { type: "application/pdf", ending: "pdf" };
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { type: "image/jpeg", ending: "jpg" };
  if (bytes[0] === 0x89 && at(bytes, 1, "PNG")) return { type: "image/png", ending: "png" };
  if (at(bytes, 0, "RIFF") && at(bytes, 8, "WEBP")) return { type: "image/webp", ending: "webp" };
  // Word files are zip files, so the name has to agree.
  if (at(bytes, 0, "PK\u0003\u0004") && /\.docx$/i.test(name)) return { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ending: "docx" };
  return null;
}
/** A name that is safe in a download, with the ending the file really has. */
export function tidyName(name: string, ending: string) {
  const plain = name.replace(/\.[a-z0-9]{1,5}$/i, "").replace(/[\u0000-\u001f\u007f"\\/:*?<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 100);
  return `${plain || "File"}.${ending}`;
}
