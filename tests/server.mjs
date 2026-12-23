// Checks the server from the outside. Start the site first (npm run dev), then: npm test
// It writes and deletes test data, so it only runs against this computer.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const site = process.argv[2] ?? "http://localhost:5173";
if (!/^http:\/\/(localhost|127\.0\.0\.1):/.test(site)) throw new Error("This only runs on your own computer.");
const file = (path) => readFileSync(new URL(`../${path}`, import.meta.url));
const password = file(".dev.vars").toString().match(/ADMIN_PASSWORD="?([^"\r\n]+)/)[1];

let cookie = "";
async function call(method, path, body, headers = {}) {
  const form = body instanceof FormData;
  const response = await fetch(site + path, { method, body: form ? body : body && JSON.stringify(body), headers: { origin: site, cookie, ...headers } });
  const text = await response.text();
  let data = text;
  try { data = JSON.parse(text); } catch { /* A page, not data. */ }
  return { status: response.status, headers: response.headers, data };
}
let passed = 0;
const check = (name, ok) => {
  assert.ok(ok, name);
  passed++;
  console.log(`ok  ${name}`);
};
const status = async (name, expected, ...request) => {
  const result = await call(...request);
  assert.equal(result.status, expected, `${name}: ${JSON.stringify(result.data).slice(0, 200)}`);
  check(name, true);
  return result;
};
// What a browser would treat as page markup. A script block ends at the first </script>, so text that breaks out of one shows up here.
const markup = (html) => html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
const page = async (path = "/demo") => (await call("GET", path)).data;

const day = "2027-03-10";
const booking = { job: "Editorial", date: day, name: "Test <b>Client</b>", email: "client@example.com", message: "Hello </script><script>alert(1)</script>" };

// Signed out
await status("requests are private", 401, "GET", "/api/admin");
for (const [method, path] of [["PUT", "/api/days/2027-03-01"], ["PUT", "/api/details"], ["PUT", "/api/content"], ["DELETE", "/api/bookings/1"], ["PUT", "/api/bookings/1"], ["PUT", "/api/bookings/1/record"], ["PUT", "/api/photo/hero"], ["DELETE", "/api/photo/hero"], ["POST", "/api/logout"]])
  await status(`signed out: no ${method} ${path}`, 401, method, path, {});

// Bookings
await status("other sites are refused", 403, "POST", "/api/book", booking, { origin: "https://evil.example" });
await status("missing name refused", 400, "POST", "/api/book", { ...booking, name: "" });
await status("bad email refused", 400, "POST", "/api/book", { ...booking, email: "x" });
await status("past date refused", 400, "POST", "/api/book", { ...booking, date: "2020-01-01" });
await status("impossible date refused", 400, "POST", "/api/book", { ...booking, date: "2027-02-31" });
await status("wrong types refused", 400, "POST", "/api/book", { ...booking, name: { a: 1 } });
await status("oversized refused", 413, "POST", "/api/book", { ...booking, message: "x".repeat(30_000) });
await status("a bot is ignored", 200, "POST", "/api/book", { ...booking, website: "spam" });
await status("booking saved", 201, "POST", "/api/book", booking);

// Signing in
const signedIn = await status("sign in", 200, "POST", "/api/login", { password });
const session = signedIn.headers.get("set-cookie");
check("safe cookie", ["HttpOnly", "Secure", "SameSite=Strict"].every((part) => session.includes(part)));
cookie = session.split(";")[0];
await status("other sites can't use the session", 403, "PUT", `/api/days/${day}`, undefined, { origin: "https://evil.example" });

// Requests and dates
const { bookings } = (await call("GET", "/api/admin")).data;
check("one request, the bot's wasn't saved", bookings.length === 1 && bookings[0].data.name === booking.name);
const { id } = bookings[0];
check("booked marks the day", (await call("PUT", `/api/bookings/${id}`, { status: "booked" })).data.day === day);
await status("unknown status refused", 400, "PUT", `/api/bookings/${id}`, { status: "x" });
await status("taken day refused", 409, "POST", "/api/book", booking);
check("page has the taken day", (await page()).includes(day));
await status("not a date refused", 400, "PUT", "/api/days/hello");

// Job notes
const record = { fee: 450, paid: false, call: "08:30", notes: "Private-marker-7 <b>x</b>", todo: [{ text: "Send sizes", done: true }] };
await status("job notes saved", 200, "PUT", `/api/bookings/${id}/record`, record);
assert.deepEqual((await call("GET", "/api/admin")).data.records[id], record);
check("job notes come back unchanged", true);
check("job notes stay private", !(await page()).includes("Private-marker-7"));
await status("notes for a missing request refused", 404, "PUT", "/api/bookings/999999/record", record);
await status("negative fee refused", 400, "PUT", `/api/bookings/${id}/record`, { ...record, fee: -1 });
await status("odd call time refused", 400, "PUT", `/api/bookings/${id}/record`, { ...record, call: "25:00" });
await status("too many tasks refused", 400, "PUT", `/api/bookings/${id}/record`, { ...record, todo: Array(31).fill(record.todo[0]) });

// Details
const { stats, content } = (await call("GET", "/api/admin")).data;
await status("silly size refused", 400, "PUT", "/api/details", { stats: { ...stats, Waist: "9" } });
await status("details saved", 200, "PUT", "/api/details", { stats: { ...stats, Height: 181, Eyes: "<img src=q onerror=alert(1)>" }, email: "me@example.com" });
const withDetails = await page();
check("page has the details", withDetails.includes("181 cm") && withDetails.includes("me@example.com"));
check("markup in details stays text", !markup(withDetails).includes("<img src=q") && markup(withDetails).includes("&lt;img src=q"));
await call("PUT", "/api/details", { stats, email: "" });

// Words
await status("starting words are valid", 200, "PUT", "/api/content", content);
await status("empty name refused", 400, "PUT", "/api/content", { ...content, name: " " });
await status("too many shoots refused", 400, "PUT", "/api/content", { ...content, jobs: Array(21).fill(content.jobs[0]) });
await status("missing parts refused", 400, "PUT", "/api/content", { ...content, jobs: [{}] });
await status("odd text saved", 200, "PUT", "/api/content", { ...content, name: 'A <b>"x"</b> $& B', about: { en: "</script><img src=x onerror=alert(1)>", fr: "" } });
const odd = markup(await page());
check("odd text can't close the search data early", !(await page()).match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1].includes("<"));
check("odd text stays text", !odd.includes("<img src=x") && !odd.includes("<b>\"x\"") && odd.includes("A &lt;b&gt;"));
await call("PUT", "/api/content", content);

// Shoots and language
const shoot = await status("a shoot has its own page", 200, "GET", "/shoots/autumn-lookbook");
check("with its own title", shoot.data.includes(`${content.jobs[0].title.en}, ${content.name}</title>`));
await status("unknown shoot is not found", 404, "GET", "/shoots/nope");
const french = await fetch(`${site}/demo`, { headers: { "accept-language": "fr-FR,fr;q=0.9" } }).then((r) => r.text());
check("French arrives from the server", french.includes('<html lang="fr"') && french.includes("Voir mon portfolio") && !french.includes(">See my portfolio<"));

// Search engines
const map = await status("sitemap", 200, "GET", "/sitemap.xml");
check("sitemap lists the shoots", map.data.includes(`<loc>${site}/shoots/autumn-lookbook</loc>`) && !map.data.includes("/admin"));
check("robots points to the sitemap", (await status("robots", 200, "GET", "/robots.txt")).data.includes(`${site}/sitemap.xml`));
check("no fonts from other sites", !/fonts\.(googleapis|gstatic)/.test(await page()));

// Photos
const photo = (name) => new Blob([file(`public/img/${name}`)]);
const upload = (big, small) => {
  const form = new FormData();
  form.append("big", big, "big");
  form.append("small", small, "small");
  return form;
};
const good = () => upload(photo("about.webp"), photo("about-s.webp"));
await status("a file that isn't a photo is refused", 400, "PUT", "/api/photo/hero", upload(new Blob(["<svg/>"]), new Blob(["x"])));
await status("oversized photo refused", 413, "PUT", "/api/photo/hero", upload(new Blob([new Uint8Array(1_300_000)]), photo("about-s.webp")));
await status("unknown spot refused", 404, "PUT", "/api/photo/nope", good());
await status("photo saved", 200, "PUT", "/api/photo/hero", good());
const address = (await page()).match(/\/photo\/hero\.webp\?v=\d+/)?.[0];
check("page uses it", Boolean(address) && !(await page()).includes("/img/hero"));
const served = await fetch(site + address);
check("photo is intact", Buffer.from(await served.arrayBuffer()).equals(file("public/img/about.webp")) && served.headers.get("content-type") === "image/webp");
await status("sample restored", 200, "DELETE", "/api/photo/hero");
check("page shows the sample", (await page()).includes("/img/hero.webp"));

// Tidying up and signing out
await status("day freed", 200, "DELETE", `/api/days/${day}`);
await status("request deleted", 200, "DELETE", `/api/bookings/${id}`);
check("its notes went with it", !(id in (await call("GET", "/api/admin")).data.records));
await status("sign out", 200, "POST", "/api/logout");
await status("the old session is dead", 401, "GET", "/api/admin");

// Limits
let last;
for (let i = 0; i < 8; i++) last = await call("POST", "/api/login", { password: "nope" });
check("guessing the password is blocked", last.status === 429);
for (let i = 0; i < 5; i++) last = await call("POST", "/api/book", booking);
check("flooding with requests is blocked", last.status === 429);

const admin = await fetch(`${site}/admin`);
check("private page is locked down", admin.status === 200 && /frame-ancestors 'none'/.test(admin.headers.get("content-security-policy")) && admin.headers.get("x-robots-tag") === "noindex");
for (const path of ["/cloudflare.config.ts", "/.dev.vars", "/lib/server/auth.ts"]) {
  const text = await fetch(site + path).then((r) => (r.ok ? r.text() : ""));
  check(`${path} isn't served`, !text.includes(password) && !text.includes("requireSignIn"));
}
console.log(`\n${passed} checks passed.`);
