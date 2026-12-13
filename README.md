# FlowMap

A community map of how easy, comfortable, private and safe it is to buy menstrual products at real shops.

**Live demo:** [YOUR LIVE LINK]
**Demo login (optional):** [DEMO EMAIL] / [DEMO PASSWORD]
**Team:** [YOUR NAME OR TEAM NAME]

![The FlowMap map with review pins](screenshots/map.png)

## The problem

Buying period products can mean going from shop to shop, unsure whether they are in stock, whether you will be treated with respect, or whether the place is safe. There is no easy way to check before you go.

## Our solution

FlowMap puts real shops on a map and lets the community report what their visit was like. Anyone can browse without an account. Reviews never show a name.

## What you can do

- **Find shops.** Search by name or place, search "pharmacy" to list pharmacies, or press **Show shops in this area**.
- **Read reports.** Each shop shows what is available (pads, tampons, cups, other products), ratings for privacy, respectful treatment and comfort, and recent written reviews.
- **Add a review.** Log in, pick a shop, and answer only what you know. One review per person per shop, editable and deletable.
- **Report unsafe places.** Tick "I felt unsafe at this place". One recent report adds a warning to the shop's page. Two reports within 90 days mark the shop with a dark "!" pin. Reports expire after 90 days, so a place that improves is not marked forever.
- **Filter the map.** Show only shops reported to have pads, tampons or cups, shops with a high privacy rating, or shops marked unsafe.
- **Learn the app.** A six-step guide opens on the first visit. Reopen it any time with **How it works**.

## Two-minute demo path

1. Open the app and read the first-visit guide.
2. Search "pharmacy", or press **Show shops in this area**, and tap a pin.
3. Read the availability strip, the ratings and any safety note.
4. Log in, tap **Add a review**, answer a few questions, tick **I felt unsafe at this place**, and post.
5. Open the filter button and choose **Marked unsafe by the community**.

## Screenshots

| Shop details | Review form | Unsafe warning |
| --- | --- | --- |
| ![Shop details](screenshots/shop.png) | ![Review form](screenshots/review.png) | ![Unsafe warning](screenshots/unsafe.png) |

## How reviews are summarised

- One review per person per shop, editable. At least one answer is required: an availability answer, a rating, or an unsafe report.
- "Usually available" needs 3 or more reports from the last 90 days with a majority.
- Averages appear from 3 ratings. Below that, the individual scores are listed.
- Product filters use the newest report from the last 90 days. The privacy filter needs an average of 4.0 from 3 ratings.
- "Marked unsafe" needs 2 or more unsafe reports from the last 90 days. One report shows a warning only.
- Reviews are public without names or user IDs.

## Privacy by design

- Row-level security: people can only read, edit or delete their own reviews.
- Public reading goes through a view that has no user ID, so reviews are anonymous.
- Column-level permissions stop the browser from setting the author or the dates.
- The app refuses to start if a secret or `service_role` key is used by mistake.
- Database security rules are tested in `tests/security.sql`.

## Built with

React 19, Vite, Tailwind, Leaflet and OpenStreetMap (no map API key), and Supabase for sign-in and the database. There is no server of your own and no billing account.

## Known limits and next steps

- No password reset, account deletion or "report this review" button yet.
- Unsafe reports are not moderated. The 2-report rule reduces misuse, but a moderation tool is a next step.
- All public reviews load in the browser. Move the summaries into the database once there are many thousands.
- Only places mapped in OpenStreetMap can be reviewed. Missing shops can be added at openstreetmap.org.
- If a mapper replaces an OpenStreetMap object (for example, turns a point into a building), its ID changes and older reviews no longer attach to it.
- The free public map services (Nominatim and Overpass) are shared and sometimes busy. The app tries backup Overpass servers and falls back to Nominatim for shop searches, but a public launch should use its own provider.
- A reviewer could save wrong coordinates for a shop they reviewed. Opening the shop may then show the right place while its marker is wrong.

---

# For developers

## Run it

Needs Node 22.12 or newer.

```bash
npm install
cp .env.example .env.local   # then fill it in
npm run dev                  # http://localhost:5173
```

Without the values below, the app shows a setup screen instead of the map.

## Supabase setup

1. Create a project at [supabase.com](https://supabase.com).
2. Open the SQL editor, paste all of `supabase/schema.sql`, and run it. It is safe to run again, and it upgrades older databases to include the unsafe report.
3. Copy the project URL and the **publishable** key into `.env.local`. Never use a secret or `service_role` key.
4. Authentication > URL Configuration: set the Site URL, and add `http://localhost:5173` to the redirect URLs.
5. Email confirmation: Supabase's built-in email is only suitable for testing. Before a public launch, set up your own SMTP service. For a demo you can turn confirmation off.

## Values in `.env.local`

| Name | Required | Value |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | yes | Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | yes | Supabase publishable key |
| `VITE_TILE_URL`, `VITE_NOMINATIM_URL`, `VITE_OVERPASS_URL` | no | Other map providers |
| `VITE_DEFAULT_LAT`, `VITE_DEFAULT_LNG` | no | Starting point (default Kathmandu) |

## Map and search services

| Used for | Service | Rules |
| --- | --- | --- |
| Map images | tile.openstreetmap.org | [Tile usage policy](https://operations.osmfoundation.org/policies/tiles/) |
| Searching by name | Nominatim | [Usage policy](https://operations.osmfoundation.org/policies/nominatim/) |
| Shops in the visible area | Overpass, with Nominatim as a backup | [Fair use](https://dev.overpass-api.de/overpass-doc/en/preface/commons.html) |

These are donated, shared services. Read the rules before publishing the app.

- Nominatim allows at most 1 request per second for the whole app, all users together. It forbids search-as-you-type, so search runs on Enter.
- Overpass public servers are not meant to be the backend of a widely used app.
- Keep the attribution on the map, and do not set a Referrer-Policy that hides your site's address.
- To switch providers, set `VITE_TILE_URL`, `VITE_NOMINATIM_URL` and `VITE_OVERPASS_URL`, then redeploy.

## Deploy

On Vercel or Netlify: import the repository, set the build command to `npm run build` and the output folder to `dist`, and add the Supabase values as environment variables. Then add the live address to Supabase's URL configuration. Open the live link afterwards to confirm the map loads instead of the setup screen.

## Tests

```bash
npm test        # review calculations, safety rule, key checks and OpenStreetMap data handling
tests/db.sh     # database security rules; needs PostgreSQL 16 (set PGBIN if it lives elsewhere)
```

## Credits

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
