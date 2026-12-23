/** A tab icon for a site that has none: the first letter or number of its name, white on black. */
export function letterIcon(name: string) {
  const letter = name.match(/[\p{L}\p{N}]/u)?.[0].toUpperCase() ?? "•";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="8" fill="#131313"/><text x="32" y="46" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="42" fill="#fff">${letter}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
