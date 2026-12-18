# Link-list

**Simple link-saving tool**

![A signed-in link-list: categories on the left, and the saved links with their titles, sites and dates](docs/screenshot.png)

Powered by: drizzle, express, vite, react, react-query, react-hook-form, tailwind, shadcn, etc, etc.

### Requirements

- postgres
- bun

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

### Visit counter

Each page the app shows loads a 1×1 image from `visits.sundbergsolutions.se` with site id
`link-list`: the first one, and every route you move to after it (`src/hooks/useVisitCounter.ts`).
The request carries the site id, the view's number since the page loaded (a browser fetches the same
image URL only once per page), and, on the first view, the page that linked you here, of which the
counter keeps only the host. It never carries your links or categories, or which page of the app
you are on.

The counter sets no cookies and stores no IP addresses. To count unique visitors it keeps a one-way
code made from the visitor's IP address and browser for a year. It only counts loads from
`link-list.sundbergsolutions.se`, so the dev server and local containers never count. For anything
to be counted, `link-list:link-list.sundbergsolutions.se` must be listed in the counter's `SITES`
on the box.
