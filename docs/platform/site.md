# Website

Each workspace can have its own public website at `/m/<handle>`. It is off until someone publishes it. Everything in the studio needs the `manage` permission.

## How it works

- The draft is the look and details (`sites.settings`) and one row for each page (`site_pages`). Every change adds one to `sites.revision`.
- `layouts` in `start.ts` are the ways a new site can begin. They only choose pages and sections, and leave empty whatever only the agency knows.
- Publishing checks that nothing looks unfinished (`problems` in `rules.ts`), then copies the whole draft into one `site_versions` row. Visitors only ever get that row.
- Going back either puts an earlier version online or copies it over the draft. The last 30 versions are kept.
- `/m/<handle>?draft=1` and `?version=3` are previews for signed-in managers. They say noindex.
- Page saves send the revision they started from, so two people can't overwrite each other without knowing.
- A model is shown only while they are in `site_models` and active. Taking someone off works at once, whatever version is live.
- Photos are served to the public only while the live version uses them. Their descriptions are read live, not from the version.
- When a page's address changes, the old one is kept in `site_moves` and leads to the page's address in the live version. It does nothing until the change is published.
- French pages are at `/m/<handle>/fr/...`. Missing French shows the English, marked as English.
- `/m/<handle>/apply` is the application form, when it is open. Its answers belong to the models module: see `lib/platform/models/applications.ts`.
- A message sent from a model's page carries that model (`site_messages.model_id`), and the enquiry made from it has them on it.
- `/m/<handle>/castings` lists the roles open to anyone: see `castings.md`.
- News (`posts.ts`, `site_posts`) is apart from the versions: a post shows once it is live and its day has come, in the workspace's timezone, and a change to it shows at once. `/news`, `/news/<address>` and the feed `/news.xml` are public. The link appears when the first post is out.
- `settings.logo` is a photo from the library, shown instead of the name. It can't be deleted while the draft or the live version uses it.
- Opened pages are counted by day in `site_visits` (`visits.ts`), for 400 days. No cookie, address or device is kept. Previews and programs that say what they are aren't counted.
- A section can be hidden (`hidden`). It stays in the draft and in versions, and `shownDoc` takes it out before anything is drawn. Its photos stop opening for visitors too, unless something that shows uses them.
- Forms go through `takeForm` in `form.ts`, which also makes them work without JavaScript.

## Tables

`sites`, `site_pages`, `site_versions`, `site_images`, `site_image_files`, `site_models`, `site_messages`, `site_enquiries`, `site_visits`, `site_moves`, `site_posts`, `site_previews`.
`site_previews` holds what someone is typing, for their own preview only. It is cleared after a day and isn’t in the backup.
The primary key of `site_enquiries` is what makes a message become an enquiry only once.

## Addresses

| Address | What it does |
| --- | --- |
| `/studio/<org>/site` | Publish, pages, menu order. Also `/pages/<id>`, `/look`, `/photos`, `/models`, `/messages`, `/visits`, `/versions` |
| `/api/studio/<org>/site` | POST starts the draft, PUT saves the look and details |
| `.../site/pages`, `/pages/<id>`, `/order` | Add, read, save, delete and order pages; `/order` also orders models |
| `.../site/pages/<id>/sections` | Adds a copy of a section to the end of a page |
| `.../site/preview` | Keeps unsaved changes for the preview beside the editor |
| `.../site/posts`, `/posts/<id>` | News |
| `.../site/publish`, `/versions/<id>` | Publish, take offline, go back |
| `.../site/images`, `/images/<id>`, `/models/<id>` | Photos and chosen models |
| `.../site/messages/<id>`, `/messages/<id>/enquiry` | Mark, delete, or turn into a client and a `jobs` enquiry |
| `/m/<handle>/...`, `/model/<id>`, `/sitemap.xml`, `/image/<id>` | The public site |
| `/api/m/<handle>/contact` | The contact form, with or without JavaScript |

## Sections

The kinds are in `types.ts`, checked in `check.ts`, started in `start.ts`, drawn in `components/site-builder/sections.tsx` and `more-sections.tsx`, and edited in `components/studio/site/section-fields.tsx`. TypeScript points at each place a new kind is missing.

- `photos` with the layout `row` slides sideways by touch, arrow keys or buttons.
- `news` and `calls` fill themselves. With nothing to show they aren’t there, unless their heading is the page’s main one: then they say so.
- `clients` with logos draws them on white, because most logos are made for it.
- A button can lead to the site’s own pages (`site:apply`, `site:castings`, `site:news`). One to the form to join disappears while that form is closed, and publishing says so.

## Editing a page

- Rows move by dragging their handle or with Up and Down. Sections can be duplicated, hidden, and copied to another page.
- `use-history.ts` keeps up to 100 steps. Typing without a pause is one step. Ctrl+Z works outside text boxes, where the browser has its own.
- The preview sends the unsaved page to `site_previews`, asks the site to draw it with `?draft=1&edit=<page id>` (or `edit=look`), and shows the answer in a frame where nothing can run. Pressing something in it opens that section.
- `templates.ts` holds the ready-made layouts. Whatever only the agency knows is written `[Replace: …]`. `placeholders` in `rules.ts` finds those words and the site can’t be published while any are shown.

## Search and sharing

Each page has a title, a description, a photo for shared links (`share`) and `noindex`, which also takes it out of the sitemap. `advice` in `rules.ts` lists what is worth improving, such as photos whose description is a file’s name. It never stops publishing.

## Joining model details

`site_models.shows` is what visitors see of each model: `name`, `photo` or `sizes` (photo and measurements). `loadPublicModels` in `lib/platform/site/public.ts` applies it. Only one portfolio photo is public, at `/m/<handle>/model-photo/<id>`, and under-18s are always name only. `Models` in `components/site-builder/sections.tsx` draws them.

`site_models.board` groups models for visitors, such as Women or New faces. With two or more boards in a section, links above it filter the list (`?board=`). It is not the team's own tags, which stay private.

A section with 12 models or more has a box to find one by name (`?find=`). It is a plain form, so it works without JavaScript.

With `filters` on, a section can be filtered by name, height, hair and eyes (`filter.ts`). The choices and the answers come only from measurements visitors can already see, so someone shown as a photo, or under 18, is never given away by them. New models pages have it on.

A section can also show one board (`show: "board"`), and only the first few (`limit`).

`site_models.page` is a separate choice, off for everyone until staff turn it on. It gives the model a page at `/m/<handle>/model/<id>` and makes all their portfolio photos public, including ones added later. Digitals never are. Measurements show there only with `sizes`. Only models with a page are linked, are next to each other on those pages, and are in the sitemap. Without a portfolio photo there is no page.

## Styles

`lib/platform/site/theme.ts` holds the colour sets, the lettering (fonts) and the ready-made `styles` that set all of them at once. To add a font, put its files in `public/fonts`, add it to `app/globals.css`, then to `lettering`. A test checks that every colour set can be read. Some letterings also change the font of ordinary words (`text`).

The rest of a theme is optional and left out until someone chooses it, so older sites look as they did: `own` (page and word colours), `mode`, `buttons`, `spacing`, `header` and `footer`. `unreadable` refuses own colours below 4.5 to 1, and `setFrom` makes the tint, lines and quiet words from them.

## Movement

All of it is CSS, in `components/site-builder/site.css`: the opening arrives, sections move into place as you scroll, and cards answer the mouse and keyboard. Nothing fades in on scroll or needs JavaScript, and it all stops for people who ask for less motion. Pages fade into each other where the browser can (`@view-transition`, in `site-page.tsx`).

An opening with words only, on a page that also has a models section with at least three photos, shows up to six of those photos under the words. They are photos the site already shows.

## Not done

- No video sections. Photos are kept in the database, where a file can be about 1 MB, which is too little for a film.
- No map beside an address, because maps come from outside services.
- The preview shows how a page looks, but its buttons and forms do nothing. Two tabs open on the same page share one preview.
- No custom domains, and no email when a message arrives.
- `<html lang>` comes from the shared layout and follows the visitor's browser. The site sets the right language on its own content.
