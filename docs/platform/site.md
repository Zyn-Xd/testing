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
- Forms go through `takeForm` in `form.ts`, which also makes them work without JavaScript.

## Tables

`sites`, `site_pages`, `site_versions`, `site_images`, `site_image_files`, `site_models`, `site_messages`, `site_enquiries`, `site_visits`, `site_moves`, `site_posts`.
The primary key of `site_enquiries` is what makes a message become an enquiry only once.

## Addresses

| Address | What it does |
| --- | --- |
| `/studio/<org>/site` | Publish, pages, menu order. Also `/pages/<id>`, `/look`, `/photos`, `/models`, `/messages`, `/visits`, `/versions` |
| `/api/studio/<org>/site` | POST starts the draft, PUT saves the look and details |
| `.../site/pages`, `/pages/<id>`, `/order` | Add, read, save, delete and order pages; `/order` also orders models |
| `.../site/posts`, `/posts/<id>` | News |
| `.../site/publish`, `/versions/<id>` | Publish, take offline, go back |
| `.../site/images`, `/images/<id>`, `/models/<id>` | Photos and chosen models |
| `.../site/messages/<id>`, `/messages/<id>/enquiry` | Mark, delete, or turn into a client and a `jobs` enquiry |
| `/m/<handle>/...`, `/model/<id>`, `/sitemap.xml`, `/image/<id>` | The public site |
| `/api/m/<handle>/contact` | The contact form, with or without JavaScript |

## Joining model details

`site_models.shows` is what visitors see of each model: `name`, `photo` or `sizes` (photo and measurements). `loadPublicModels` in `lib/platform/site/public.ts` applies it. Only one portfolio photo is public, at `/m/<handle>/model-photo/<id>`, and under-18s are always name only. `Models` in `components/site-builder/sections.tsx` draws them.

`site_models.board` groups models for visitors, such as Women or New faces. With two or more boards in a section, links above it filter the list (`?board=`). It is not the team's own tags, which stay private.

A section with 12 models or more has a box to find one by name (`?find=`). It is a plain form, so it works without JavaScript.

`site_models.page` is a separate choice, off for everyone until staff turn it on. It gives the model a page at `/m/<handle>/model/<id>` and makes all their portfolio photos public, including ones added later. Digitals never are. Measurements show there only with `sizes`. Only models with a page are linked, are next to each other on those pages, and are in the sitemap. Without a portfolio photo there is no page.

## Styles

`lib/platform/site/theme.ts` holds the colour sets, the lettering (fonts) and the ready-made `styles` that set all of them at once. To add a font, put its files in `public/fonts`, add it to `app/globals.css`, then to `lettering`. A test checks that every colour set can be read.

## Movement

All of it is CSS, in `components/site-builder/site.css`: the opening arrives, sections move into place as you scroll, and cards answer the mouse and keyboard. Nothing fades in on scroll or needs JavaScript, and it all stops for people who ask for less motion. Pages fade into each other where the browser can (`@view-transition`, in `site-page.tsx`).

An opening with words only, on a page that also has a models section with at least three photos, shows up to six of those photos under the words. They are photos the site already shows.

## Not done

- No custom domains, and no email when a message arrives.
- `<html lang>` comes from the shared layout and follows the visitor's browser. The site sets the right language on its own content.
