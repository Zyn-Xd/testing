/** A moment in the workspace's own time zone, written the same on the server and the page. */
export const whenText = (at: number, timezone: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: timezone }).format(at);
