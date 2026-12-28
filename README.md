# Link-list

**Paste a link, and find it again months later**

![A signed-in link-list: one field to paste or search, the categories, and the saved links in bands of water that get deeper as they get older](docs/screenshot.png)

New links float at the top and sink as they get older. The deeper the blue, the longer ago a link was
saved, also in search results.

- **Save:** paste an address anywhere on the page, or several at once. It's saved under the page's
  own title, in the category you're viewing. A link you already have is pointed out instead, and a
  name that only looks like an address (`node.js`) is searched for, with a button to save it.
- **Find:** type in the same field. Every word has to match somewhere in the title, address or
  category, in any order, and accents don't matter. Months and years work too (`postgres october`).
  The strip under the categories shows how your links are spread over time, and jumps there.
- **Look:** the Pictures button beside the categories, or `v`, shows the picture each page is shared
  with instead of the list. It's off until you ask for it, and remembered on each device.
- **Save from any page:** the menu at the top right has a bookmarklet to drag to your bookmarks bar.
  On Android, install the app from Chrome's menu and link-list appears when you share a page.
- **Take it with you:** the same menu downloads everything as a bookmarks file any browser can import.
- **Keyboard:** `/` for the field, arrows or `j` and `k` for the list, `e` to rename, `m` to move, `c` to
  copy, `Delete` to delete. `?` lists them all.

![The same list as pictures: a page without one shows its site's name, and the water stands higher over it the older the link is](docs/pictures.png)

Built with React, Vite and Tailwind in front, and Express, Drizzle and Postgres on Bun behind.

### Run it locally

You need [Bun](https://bun.sh), Node and a Postgres database. Copy `.env.example` to `.env` and fill it
in, then:

```bash
npm install
bun run start    # the API on http://localhost:8080; migrates the database first
npm run dev      # the app on http://localhost:5173
```

`npm test` runs the unit tests. With `TEST_DATABASE_URL` set to a throwaway database it also runs the
API against it (`routes/api.test.ts` has the commands). Shrinking pictures needs Bun's codecs, so
those tests only run with `bunx --bun vitest run services/pictures`.

### Deploy

Runs in Docker on the shared EC2 box behind its nginx, at https://link-list.sundbergsolutions.se.
Every push to `master` redeploys through `.github/workflows/deploy.yml`. The box conventions (port
8085, the shared postgres, nginx and certbot) are documented in the private theted/infrastructure
repo.

- **Checkout:** `/opt/link-list`, with its `.env` (mode 600, never in git) beside it; see
  `.env.example` for the keys.
- **Database:** the shared postgres container, with its own `link_list` role and database.
  Migrations in `db/migrations` run when the server starts; generate them with `bun run db:generate`.
- **Google sign-in:** the OAuth client "link-list web" in Google Cloud project `link-list-419120`.
  Its JavaScript origins are the production URL, `http://localhost:5173` and `http://localhost`.
  The consent screen is in Testing, so only the test users listed under Audience can sign in.

### Icons and pictures

The server fetches a site's icon and a page's preview picture the first time the app shows them, with
the same rules as for titles: public addresses only, and limits on size and time
(`services/pictures`). No icon service hears which sites you save. They're shrunk and kept in the
`pictures` table, which is only a cache: empty it and they're fetched again. A link's pictures go when the link
does. Preview pictures are only fetched for those who turn them on.

### Visit counter

Each page the app shows loads a 1×1 image from `visits.sundbergsolutions.se` with site id
`link-list`: the first one, and every route you move to after it (`src/hooks/useVisitCounter.ts`).
The request carries the site id, the view's number since the page loaded (a browser fetches the same
image URL only once per page), and, on the first view, the page that linked you here, of which the
counter keeps only the host. It never carries your links or categories, or which page of the app
you are on.

`/save`, where the bookmarklet and Android's share sheet lead, isn't counted: the page that opened it
is the page being saved.

The counter sets no cookies and stores no IP addresses. To count unique visitors it keeps a one-way
code made from the visitor's IP address and browser for a year. It only counts loads from
`link-list.sundbergsolutions.se`, so the dev server and local containers never count. For anything
to be counted, `link-list:link-list.sundbergsolutions.se` must be listed in the counter's `SITES`
on the box.
