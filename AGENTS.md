# AGENTS.md

Discuss is a self-hosted comment system for static sites. A site owner runs one Node.js server with a SQLite database, adds a `<link>` and a `<script>` to their pages, and moderates everything from a dashboard at `/admin`. One server can host comments for several sites, and each site is a row in the `domains` table.

These notes are for coding agents working in this repository, whether for the maintainer or for a contributor. Human contributors can read [CONTRIBUTING.md](CONTRIBUTING.md). Where the two disagree, this file describes the code as it is today.

These notes match Discuss v0.8. The pre-commit hook blocks commits once the minor version moves past the one named here, so read this file again and update it when that happens.

## Where things live

| Path | What it is |
|---|---|
| `src/server.js` | Starts the server. Loads plugins, listens, and closes the database on shutdown. |
| `src/app.js` | `createApp(db)`, the Express app. Headers, parsers, routes, and JSON errors for `/api`. Tests start it with `startApp()` from `test/helpers/http.js`. |
| `src/routes/api/comments.js` | Public API the widget calls. Posting, reading, editing, and per-site config. |
| `src/routes/api/admin.js` | Dashboard API, behind JWT auth. |
| `src/db/index.js`, `src/db/schema.sql`, `src/db/migrate.js` | SQLite connection, schema, and the migration that runs on every start. |
| `src/lib/render.js` | Markdown to sanitised HTML for comment bodies. |
| `src/lib/comment-pipeline.js` | The one path every comment's text is saved through (posting, edits, admin edits, and re-rendering). Plugin hooks attach here. |
| `src/lib/mailer.js` | Notification email templates and sending. |
| `src/lib/import/` | Reading Disqus and WordPress exports, and importing their comments into a site. The dashboard's Import tab calls it. |
| `src/lib/plugins/` | The plugin system: loading and checking plugins (`registry.js`), running them per site (`host.js`), sanitising their output (`sanitize.js`), and re-rendering comments (`rerender.js`). |
| `src/lib/email-address.js`, `src/lib/thread-link.js`, `src/lib/comment-input.js`, `src/lib/origins.js` | Checks on what visitors send: one email address, safe links from thread keys, bounds on names and keys, and which origins the admin cookie counts from. |
| `src/lib/first-admin.js` | Creating the first admin from `ADMIN_USERNAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` when Discuss starts with none. |
| `scripts/install.sh` | The one-command installer for Debian and Ubuntu servers. Each release attaches it, so the README's `releases/latest/download/install.sh` link always serves the released version. |
| `src/lib/moderation.js` | Telling plugins about a moderator's decision, and keeping and deleting the request details spam plugins need. |
| `plugins/` | Official plugins, one folder each. `docs/plugins.md` explains how to write one. |
| `src/lib/gravatar.js` | The Gravatar address for an email, used by new, edited, and imported comments. |
| `src/lib/encrypt.js` | AES-256-GCM helpers for stored SMTP credentials. |
| `src/middleware/` | Auth, per-site CORS, and JSON errors for the API (`errors.js`). |
| `src/client/core.js` | Widget source. Builds to `public/client.js`. |
| `src/client/admin.js` | Widget code the dashboard shares. Builds to `public/client-admin.js`. |
| `src/design-system/dds.css` | The Discuss Design System (DDS). Tokens, base styles, and components for the dashboard and the widget. `dds.md` and `components.md` beside it explain how to use them. |
| `src/design-system/admin.css`, `src/design-system/client.css` | Dashboard and widget entry points that import DDS. |
| `src/client/widget.css` | Widget-only styles, appended to `public/client.css` at build time. |
| `public/admin/app.js` | Dashboard UI. Hand-written source, even though it sits in `public/`. |
| `docs/` | The GitHub Pages demo site, plus `docs/upgrading.md`. |
| `test/` | Unit tests (`*.test.js`) and Playwright tests (`test/browser/`). |

## Build outputs

`public/client.js`, `public/client-admin.js`, `public/client.css`, their `.br` and `.gz` copies, and `public/admin/admin.css` are generated. Edit the source, rebuild, and commit the source and the rebuilt files together. A unit test fails when a compressed copy is out of date.

- `npm run build` rebuilds everything. `npm run build:css` rebuilds only the dashboard CSS, and `npm run build:client` only the widget's JS and CSS.
- Both stylesheets come from DDS, so a token or component changed in `dds.css` reaches the dashboard and the widget. Use the semantic token names (`--text-primary`, `--surface-base`, `--border-default`, `--brand-600`, and the rest) in new code.
- The widget's dark mode comes from the `.dark` rules in `dds.css`. `scripts/dark-styles.cjs` compiles the ones the widget uses into `client.js`, so change a dark colour in `dds.css` and rebuild.
- Tailwind only emits a utility when it finds its name in the project's files (Markdown and `docs/` are excluded), so define any utility the widget toggles from JavaScript in `src/client/widget.css`.
- `client.css` is tree-shaken. A design-system rule reaches the widget only if every `discuss-` class in it appears somewhere in `src/client/`, so write class names out in full there instead of building them from pieces.
- The widget's size is part of the product. JS and CSS together are about 10.6 KB gzipped, and a test in `test/build.test.js` fails past 11,008 bytes (10.75 KiB), where the "10 KB" on the landing page and in the README stops being a fair rounding. The budget covers the core widget only. Plugin stylesheets load separately, only on threads that use them. Growing the widget means trimming it, or changing that copy and the budget together. CI comments the change on every pull request. Check `npm run bundle-size` before adding code to `src/client/`.

## Tests

- `npm test` runs every `test/*.test.js` file with Node's built-in runner.
- Test the server over HTTP with `startApp()` from `test/helpers/http.js`. It starts the real app on a free port with a fresh, seeded database, and returns each response's status, JSON, raw text, and headers.
- `npm run test:coverage` fails under 80% lines and statements or 75% branches.
- `npm run test:browser` runs Playwright on Chromium against its own server on port 9876. Run `npx playwright install chromium` once first.
- Add a unit test for any server change, and a browser test for any widget change.
- In browser tests, find elements with `getByRole`, `getByPlaceholder`, or `getByText`, and wait on a condition instead of `waitForTimeout`. Shared helpers live in `test/browser/helpers.js`. Never commit `.only`.
- The unit and browser test counts appear as badges at the top of `README.md`. Update them when the counts change.

CI runs `npm audit --audit-level=high`, unit tests on Node 22, 24, and 26, the coverage gate, and the browser tests.

## Security

Comments come from anonymous visitors, so most bugs here are security bugs.

- Escape every string before it goes into `innerHTML`, an HTML attribute, or an email template. That covers commenter names, avatar URLs, the site owner's widget options (title, placeholder), and admin-edited settings such as the honeypot question. Only comment bodies are already safe, because `render.js` sanitises them with `sanitize-html` when they're saved.
- Scope every public read and write to the calling site. Resolve the site with `getDomainOrError` in `comments.js` and filter on `domain_id`. Filtering on `post_url` alone leaks one site's comments to another site with the same path.
- CORS checks the request's origin against the `domains` table on every request. Don't add a static allowlist.
- SMTP credentials are stored encrypted with `encrypt.js`. Never return them from the API or write them to logs.
- A commenter's IP address, browser, and referrer (`request_ip`, `request_ua`, `request_referrer`) are kept only for spam plugins. The dashboard API strips them with `withoutRequestData`, so keep them out of any new response.
- Passwords use argon2id. The admin JWT lives in an HttpOnly, Secure cookie. Check it with `verifyAdminToken(db, token)`, never `jwt.verify` alone, because signing out raises `admins.token_version` and older tokens must stop working.
- A commenter's email was typed by a stranger. Check it with `isSingleEmail`, pass it to the mailer as `{ address }`, and never put visitor text in an email to it.
- Build every link from a thread key with `threadLink(site, key)` in `src/lib/thread-link.js`, so a key can't point it at another host.
- The public routes are rate limited. Tests that call them with fake request objects build the router with `{ limits: false }`.

## Database

SQLite through `better-sqlite3`, with WAL, `busy_timeout`, and foreign keys switched on in `src/db/index.js`. On every start, `migrate(db)` in `src/db/migrate.js` brings any older database up to date in one transaction, so a failure changes nothing and stops the start. A new column goes in `schema.sql` and at the end of `COLUMNS` in `migrate.js`, which adds it where it's missing. A one-off fix to existing rows goes at the end of `FIXES`, and `PRAGMA user_version` records which fixes have run. `test/db.test.js` checks that the oldest schema, in `test/fixtures/schema-oldest.sql`, migrates to the same shape as a new database. The database sits at `discuss.db` in the project root unless `DB_PATH` says otherwise. Never edit or commit a `.db` file.

## Code

- Plain JavaScript with ES modules on Node.js 22 or later. No TypeScript, and no frontend framework.
- Ask before adding a dependency. The widget ships to other people's sites and the server is meant to stay small.
- Before writing new code, ask whether it needs to exist, and leave it out when nobody asked for it. If it does, use what the code already has (a helper in `src/lib/`, a DDS token or component, the pattern beside it), then what Node.js or the browser already does (the widget formats comment dates with `toLocaleDateString` instead of a date library), then a dependency the project already has, and write new code only when none of these covers it. This matters most in `src/client/`, where the widget's size budget applies.
- Before an edit, find everything it must reach, such as callers, tests, fixtures, build outputs, README badges, and docs. Fix a bug where it starts, in the shared code, not in one of its callers.
- Keep route handlers thin. Logic belongs in `src/lib/` or the database layer.
- Let unexpected errors throw. Express 5 passes them to `jsonErrors`, which logs them and answers a generic JSON 500. Catch only to turn a known error into a clear 4xx, and rethrow the rest.
- Shapes are squircles, never pills or circles. Round corners with the radius tokens, and see Shape in `src/design-system/dds.md` for the two exceptions.
- Widget class names start with `discuss-`. New widget markup uses classes instead of inline `style` attributes, so site owners can restyle it (issue #20).
- Dashboard routes are hierarchical paths such as `/admin/domains/:id/posts/:post/comments`.
- Write a code comment only when the reason behind the code isn't obvious from reading it.

## Writing

Docs, the changelog, and commit messages use British spelling and no em dashes.

- Commit messages follow Conventional Commits with a scope where it helps, such as `fix(db): ...`, `feat(comments): ...`, or `chore(deps): ...`.
- `CHANGELOG.md` follows Keep a Changelog. Each entry starts with a bold lead naming the change, then says what changed and what a self-hoster has to do about it.
- A change that needs action on upgrade also goes in `docs/upgrading.md`.

## Commits, pull requests, and releases

- Don't commit, push, or open a pull request unless the person you're working for asks you to.
- Fill in `.github/PULL_REQUEST_TEMPLATE.md`, including the breaking-changes section when a behaviour changes.
- `npm install` installs `scripts/pre-commit.sh` as a git hook. It runs the unit tests and checks the README badges, the CHANGELOG entry, the version named at the top of this file, and the version against the latest tag. Fix what it reports instead of skipping it with `--no-verify`.
- Releases belong to the maintainer. Confirm the version number with them before running `npm version`. A release's title is the version alone, such as `v0.5.10`.
- Before a release, check each library bundled in a plugin's `vendor/` folder against its releases page, since `npm audit` and Dependabot don't see it. The plugin's README names the version and how to update it.
- Attach `scripts/install.sh` to every release, such as with `gh release upload v0.5.10 scripts/install.sh`. The README links to the latest release's copy.
- Discuss runs unchanged on every host it supports. Don't add code for one platform, such as a D1 or Turso driver for Cloudflare or Vercel. A host that can't run one Node.js process with a disk is left out.
