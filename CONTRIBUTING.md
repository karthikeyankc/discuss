# Contributing to Discuss

Thanks for your interest in contributing. Here's everything you need to know.

## Before You Start

- Read the [code of conduct](CODE_OF_CONDUCT.md). It applies to issues, pull requests, and discussions.
- Check [existing issues](https://github.com/KarthikeyanKC/discuss/issues) to avoid duplicating effort.
- For significant changes, open an issue first to discuss the approach before writing code.
- Contributions are licensed under the [AGPL-3.0](LICENSE), except changes to the widget (`src/client/`, `src/design-system/`, `public/client.js`, and `public/client.css`), which are licensed under the [MIT License](LICENSE-MIT). A plugin in `plugins/` is under the licence its manifest names, the AGPL-3.0 or the MIT License, chosen by its author. See [Licences](docs/plugins.md#licences) in the plugin guide.

## Development Setup

### Prerequisites

- Node.js ≥ 22.0.0
- npm

### Steps

```bash
git clone https://github.com/KarthikeyanKC/discuss.git
cd discuss
npm install
cp .env.example .env  # edit .env, JWT_SECRET is required
npm run setup         # create your local admin account
npm run dev           # starts the server with --watch
```

The server runs at `http://localhost:3000`. The admin dashboard is at `http://localhost:3000/admin`.

The dev server loads `.env` automatically via Node's `--env-file` flag (no dotenv needed).

## Project Structure

```
src/
├── server.js           # Express entry point
├── config.js           # Centralised env/config
├── setup.js            # Interactive admin account creation
├── db/
│   ├── index.js        # SQLite connection
│   └── schema.sql      # Schema (auto-applied on startup)
├── routes/api/
│   ├── comments.js     # Public comments API
│   └── admin.js        # Admin API (auth required)
├── middleware/
│   ├── auth.js         # JWT auth middleware
│   └── cors.js         # Dynamic CORS
├── client/             # Widget source (builds to public/client.js)
├── design-system/
│   ├── dds.css         # Discuss Design System (DDS): tokens and components
│   ├── admin.css       # Dashboard styles (builds to public/admin/admin.css)
│   └── client.css      # Widget styles (builds to public/client.css)
└── lib/
    ├── encrypt.js      # AES-256-GCM encrypt/decrypt helpers
    ├── mailer.js       # nodemailer wrappers (comment + reply notifications)
    └── render.js       # Markdown → sanitised HTML
```

## Building Assets

`public/client.js`, `public/client-admin.js`, `public/client.css`, their `.br` and `.gz` copies, and `public/admin/admin.css` are compiled outputs, so don't edit them directly. `client.css` is tree-shaken, so it only carries the design-system rules whose classes appear in `src/client/`.

```bash
npm run build           # full rebuild (admin CSS + widget)
npm run build:css       # admin dashboard CSS only
npm run build:client    # widget only (client.js, client-admin.js, client.css, and their compressed copies)
```

After editing the widget source or the design system, rebuild and commit **both** source changes and updated compiled assets.

## Submitting a Pull Request

1. Fork the repo and create a branch: `git checkout -b feat/your-feature`
2. Make your changes.
3. Run `npm run build` if you touched anything in `src/design-system/`, `src/client/`, or CSS files.
4. Commit source changes and any rebuilt assets together.
5. Open a PR with a clear description of what changed and why.

## Code Style

- ES modules (`import`/`export`) throughout.
- No comments unless the *why* is non-obvious.
- Keep routes thin. Logic belongs in helpers or the db layer.
- Do not add dependencies without discussion.

## Conventions

### SPA Routing

Always use fully contextual, path-based hierarchical routing (e.g. `/admin/domains/:id/posts/:post/comments`) instead of generic section-based slugs or localStorage fallback routing. Express must serve `index.html` on deep links, and skip to static middleware only for known asset extensions (`.js`, `.css`, `.png`, etc.).

### Tech Stack

- **Server:** Node.js + Express
- **Frontend:** Vanilla JS, HTML, Tailwind CSS (compiled, not shipped raw)
- **Database:** SQLite via `better-sqlite3`
  - WAL mode must be enabled
  - `busy_timeout` must be set
  - Foreign key constraints must be on (`PRAGMA foreign_keys = ON`)

### Security defaults

- CORS is dynamic. Check the origin against the `domains` table on every request instead of using a static allowlist.
- JWT is stored in an HttpOnly, Secure cookie.
- All user-generated content goes through `sanitize-html` before storage or rendering.
- Passwords are hashed with argon2id.

### Design system

Discuss has its own design system, the Discuss Design System (DDS). Its tokens (colours, shadows, radii, and typography) and components live in `src/design-system/dds.css`, and `src/design-system/dds.md` explains how to use them. The dashboard and the widget both build from it, so a token changed there reaches both on the next `npm run build`.

The widget uses class names prefixed with `discuss-` (such as `discuss-btn` and `discuss-hidden`). Tailwind's scanner can't resolve these back to utility names, so define any utility the widget toggles from JavaScript in `src/client/widget.css`.

## Releasing a new version

Use `npm version` to bump, commit, and tag atomically. Editing `package.json` and running `git tag` separately lets them drift.

```bash
npm version patch   # 0.3.5 → 0.3.6 (bug fixes)
npm version minor   # 0.3.5 → 0.4.0 (new features)
npm version major   # 0.3.5 → 1.0.0 (breaking changes)
```

This updates `package.json`, creates a commit, and creates a `vX.Y.Z` git tag in one step. Then push both:

```bash
git push && git push --tags
```

A pre-commit hook is installed automatically via `npm install`. It runs the unit tests before every commit and blocks the commit if any fail. It also checks that the README test badges match the test counts, that `CHANGELOG.md` has an entry for the current version, that `AGENTS.md` names the current minor version, and that `package.json` isn't behind the latest git tag. Fix what it reports before pushing.

## Testing

### Unit tests (server-side)

```bash
npm test
```

Uses Node's built-in test runner. Tests live in `test/*.test.js`. When adding server-side behaviour, add a test here. Aim to keep statement coverage above 80%.

### Browser tests (widget)

```bash
npx playwright install chromium  # one-time setup
npm run test:browser
npm run test:browser:ui          # opens the Playwright UI for debugging
```

Uses Playwright with Chromium. Tests live in `test/browser/` and are organised into `test.describe` blocks:

- `theme.spec.js` covers colour resolution, dark mode, and the semantic token hierarchy.
- `widget.spec.js` covers rendering, form validation, and interactions.
- `admin.spec.js` covers the dashboard's sign-in, overview, inbox, settings, domains, and search.

Shared helpers (mock API, widget init, fixture data, wait utilities) live in `test/browser/helpers.js`, and the dashboard's live in `test/browser/adminHelpers.js`. Import from there instead of copying helpers into spec files.

**Adding a browser test:** prefer `getByRole`, `getByPlaceholder`, and `getByText` over CSS selectors. Avoid `waitForTimeout`. Use `waitForFunction` or `waitForSelector` so tests wait for the actual condition rather than a fixed delay.

### Admin tests against a real server (not built yet)

`admin.spec.js` runs the dashboard against a mocked API. Tests that drive the real Express server would need their own setup, shared by every admin spec:

1. A `globalSetup` file that starts the Express server in test mode, pointing at a temporary SQLite database.
2. A seeded admin account (`npm run setup` non-interactively, or SQL insert).
3. Test teardown that deletes the temp database.

If you want to build this, open an issue first to agree on the setup before adding scenarios.

## Reporting Bugs

Open an issue with:
- Your Node.js version (`node --version`)
- Steps to reproduce
- Expected vs actual behaviour

For security vulnerabilities, see [SECURITY.md](SECURITY.md).
