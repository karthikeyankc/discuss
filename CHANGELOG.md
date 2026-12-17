# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Changed
- **One dark theme**: the widget's dark mode is now built from the design system's dark theme, where it used to keep its own copy of the colours. Backgrounds stay as they were. Text and borders are a touch more neutral, and the Author and Pinned badges are a little quieter. There's nothing to do, and a token you override under your own dark selector still wins.

### Fixed
- **Editing a comment in the dashboard's thread view** saved the change, then said "Network error." and left the form open. It now says the comment was updated, closes the form, and shows a changed date straight away. This had been broken since 0.7.0.

## [0.8.3] - 2026-12-11

### Added
- **One-command install**: `install.sh`, attached to each release, sets up Discuss on a fresh Debian or Ubuntu server, on Intel or ARM. It installs Node.js from nodejs.org after checking its checksum, runs Discuss as its own user under a locked-down systemd service, generates `JWT_SECRET` and `ENCRYPTION_KEY`, and, given `DOMAIN`, serves it over HTTPS with Caddy. If another web server already uses port 80 or 443, it stops before changing anything and says to run it without `DOMAIN`, behind that server. It opens ports 80 and 443 in the server's own firewall, adds a swap file on servers with under 2 GB of memory, and asks for the admin account. Running it again upgrades to the latest release after copying the database. It works over SSH or as a cloud server's startup script. See "One-command install" in the README.
- **The first admin from the environment**: when there's no admin yet, Discuss creates one at start from `ADMIN_USERNAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`, for hosts where nobody can type into `npm run setup`. A missing or weak value stops the start with a FATAL line naming it. Once an admin exists, the variables do nothing.
- **Coolify instructions**: the README's Deployment section now covers deploying on Coolify from this repository, with the start command, the volume for the database, and the settings it needs. Nothing changes for existing installs.
- **Math plugin** (issue #25): an official plugin that renders TeX in comments, `$…$` inline and `$$…$$` as a block, with Temml. It renders to MathML when a comment is saved, so readers download no script and no font, and each piece keeps its TeX as an annotation. TeX that doesn't parse is shown as written, marked in red, with the reason on hover. Temml is bundled inside the plugin and loaded the first time a site renders math, so servers that don't use it never load it. Install it under Site Settings, then Plugins. See `plugins/math/README.md`. Contributed by @Libbum.

### Fixed
- **Display math right after a line of text**: a `$$` line straight after a sentence, with no blank line between, stayed as plain text. It now starts a math block the way a code fence does, and `$$ x $$` with spaces inside renders too. Comments saved before this are rendered again the first time Discuss starts after the upgrade, on sites with a plugin installed.
- **Turning a render plugin off** said the site's comments were being re-rendered with it. It now says without.
- **The test page** (`public/test.html`) links `client.css`, so the widget on it is styled again since its styles moved out of the script in 0.8.0.

## [0.8.2] - 2026-12-10

### Added
- **Returning commenters keep their name and email**: after a comment is posted, the widget keeps the name and email in the visitor's browser, in `localStorage` for the site, and fills them in on the next comment, on any page of the site and in reply forms. They never leave the browser except with the next comment. Pass `remember: false` to `new DiscussWidget` to turn it off.
- **Images in comments, from links**: a commenter can show an image with Markdown, `![A description](https://example.com/photo.jpg)`, and wrap it in a link. Discuss doesn't upload or host images. Only full `https://` addresses are shown, so a relative or insecure address can't reach your own site or mix insecure content into the page. Anything else shows its description instead. Images load lazily and without a referrer, and fit the width of the comment. The dashboard now loads images from any `https://` address, so moderators see the same comment readers do. Comments posted earlier with an image show it once they're edited. If your site sends a Content Security Policy, its `img-src` has to allow the addresses commenters use, such as `https:`.

### Changed
- **A size budget for the core widget of 10.75 KB**: the widget grows to about 10.6 KB gzipped with this release. The budget test now fails past 11,008 bytes. Plugin stylesheets load separately and don't count.

## [0.8.1] - 2026-12-09

### Changed
- **Database upgrades are all or nothing**: the upgrade that runs on every start now happens in one transaction. If it fails, Discuss stops with a FATAL line naming the database and the reason, and the database is left exactly as it was. Before, each step's error was swallowed, so a full disk or a locked file could leave a half-upgraded database that failed later in confusing ways. The fixes to old rows (thread keys, lowercase domains) now run once instead of on every start.
- **API errors are JSON**: every error from `/api`, including a malformed or oversized body and an unknown path, answers JSON, so the widget and the dashboard show the message instead of "Network error". Unexpected server errors are logged with the request that caused them. Before, most were answered with a 500 and left nothing in the logs.
- **A size budget for the widget**: a test fails once the widget passes 10.5 KB gzipped, so the 10 KB on the landing page and in the README stays true.

### Fixed
- **Home page comments in imports**: a Disqus or WordPress comment on a site's home page was skipped as having no page address. It now goes to the home page's thread, where the widget looks for it. Import the same file again to add them. Comments already imported are skipped.
- **Requests the server couldn't read**, such as a post that isn't JSON, a login with no body, a search with two `q` values, or a blocked word that isn't text, get a 400 instead of a 500.

## [0.8.0] - 2026-12-09

### Changed
- **Restyle the widget with plain CSS** (issue #20): the widget's markup has no inline styles left, every rule in `client.css` is scoped with `:where(#discuss-comments)` so it adds no specificity, and none uses `!important` except the reduced-motion rules. A class selector in your own stylesheet, loaded after `client.css`, now wins without `#discuss-comments` or `!important`. The widget looks exactly as before. If your stylesheet targeted the old inline styles, such as `span[style*="font-weight:600"]` for the commenter's name, use the new classes listed under "Widget HTML structure" in the README.
- **Lighter markup and faster threads**: reply forms are built when Reply is pressed instead of one for every comment, one click and one submit listener handle the whole widget, folding a thread toggles one class, and avatars load lazily. Dark mode is applied with a constructed stylesheet, so it works under a strict Content Security Policy.
- **A smaller widget**: about 10.5 KB gzipped, down from 12.4. The build drops design-system rules the widget can't use, trims each rule's dead selectors, and prunes unused variables until none are left.
- **Brand colours in CSS**: the widget no longer builds the brand palette in JavaScript. It hands the colour to CSS as `--discuss-brand`, and `client.css` derives the ten shades in OKLCH with a fixed lightness for each, so white text on the Post button passes WCAG AA for every hue. Before, green, teal, amber, and yellow brands failed (`#16a34a` measured 3.01:1, now 5.37:1). The default blue is unchanged, but custom brand colours shift slightly, and very light ones, like yellow, come out deeper on the button. A page can now set `--discuss-brand` in its own CSS instead of passing `primaryColor`, and a brand set with `var()` or `light-dark()` follows dark mode without any script. The widget's script is about 1.3 KB smaller.
- **Jumping to the comment a reply answers** is left to the browser, which scrolls to it and highlights it with `:target`.

## [0.7.1] - 2026-12-09

### Added
- **A notice naming the copyright holder**: a `NOTICE` file and a header in `src/server.js` say who holds the copyright and which licence covers the server, the widget, and plugins.
- **Plugin stylesheets and fonts**: a plugin can ship a stylesheet, named in its manifest's `style` field, and fonts it points to. Discuss checks the stylesheet when it loads the plugin (only the plugin's own classes, only `@media` and `@font-face`, no outside URLs), joins the stylesheets of a site's plugins into one minified file cached for a year, and serves the fonts. The widget loads that file only for threads that use those plugins, without holding up the page. The widget also sets `color-scheme`, so plugin CSS can follow dark mode with `light-dark()`. See `docs/plugins.md`.

### Changed
- **A faster embed**: the snippet's script is `async`, so a slow Discuss server never holds up the page, and the widget asks for the site's settings and the thread at the same time instead of one after the other. The dashboard's snippet no longer repeats the brand colour, so a colour changed in the dashboard reaches every page without pasting the snippet again. Use the new snippet from the Embed tab, or add `async` to your script tag. Leave it off if your page calls `new DiscussWidget` straight after the script.
- **Smaller thread responses**: the API compresses JSON over a kilobyte for browsers that accept brotli or gzip, and the thread is sent with `Cache-Control: private, no-cache`, so a reader whose thread hasn't changed gets an empty 304. A 100-comment thread goes from about 116 KB to about 17. Public API answers carry `Vary: Origin`, and browsers reuse a preflight for two hours.
- **Clean domains**: a domain is saved as the bare lowercase hostname, so `https://Example.com/` becomes `example.com`, and one with a path or port is refused. Before, such a domain was saved as typed and the widget got a 403. Existing domains saved in capitals are lowercased on the first start.
- **Limits on render plugins**: one comment sends at most 50 pieces of math and 20 code blocks to plugins, math pieces up to 2,000 characters, with 3 seconds in all. The rest are shown as written. A comment full of lone `$` signs no longer slows the server, and placeholders are swapped in one pass.
- **Plugin API: every plugin names its licence**: a manifest needs `"license": "AGPL-3.0-only"` or `"license": "MIT"`, and Discuss won't load a plugin without one. An official MIT plugin also needs a `LICENSE` file in its folder with its author's copyright line. Plugin authors keep the copyright on their plugins, and the dashboard shows the licence beside the author's name. Add the field to any plugin of your own.

### Fixed
- **Notifications through Resend and Postmark**: Discuss sent from the SMTP username, and those providers' usernames aren't email addresses (`resend`, or an API token), so mail had no valid sender. A new From address under Notifications sets the address to send from. Without it, the username is used when it's an email address, and otherwise nothing is sent and "Send test email" says what to fill in.
- **Shared comment links**: opening a link to a comment scrolls to it once the thread has loaded. Before, the page stayed at the top. A site with a sticky header can set `--discuss-scroll-offset` to its height.
- **The honeypot fields** stay hidden on sites with a strict Content Security Policy, and on sites that skip Discuss's stylesheet.

## [0.7.0] - 2026-12-09

### Added
- **Plugins**: the first part of the plugin system. Each site installs the plugins it wants from a directory under Site Settings and then Plugins, which shows each plugin's author, whether it's official, and a link to its help. Each installed plugin gets a settings page of its own, with its settings grouped by section, secrets stored encrypted and shown only as saved, and an Uninstall button that deletes them. A plugin can bring its own icon and header image, and a stage such as beta, shown as a badge next to Official or Community. A plugin that failed to load says why. Plugins can render math (`renderMath`) and fenced code blocks (`renderCode`) when a comment is saved. Core finds the math and code, and sanitises each plugin's output on its own with only what the plugin declares. Turning a render plugin on or off, or changing its settings, re-renders the site's comments in the background. Official plugins live in `plugins/`, and `DISCUSS_PLUGIN_DEV` loads plugins from another folder outside production. The plugin API is experimental (version 0). See `docs/plugins.md`.
- **Akismet plugin**: the first official plugin checks new and edited comments with Akismet. Spam goes to the dashboard's Spam view, and marking a comment as spam or taking one out of spam is reported back to Akismet. If Akismet can't be reached, comments wait for review. It needs an Akismet API key and `ENCRYPTION_KEY`. Akismet receives each comment with the commenter's name, email, IP address, and browser, so mention it in your privacy policy.
- **Moderation hooks**: plugins can check a comment before it's saved (`beforeSave`) and hear about a moderator's decisions (`afterModerate`). A check can publish a comment, hold it for review, send it to spam, or refuse it with a message. The strictest verdict wins, a failed check holds the comment, and the site owner's own comments are never checked.
- **Spam view**: the dashboard's inbox has a Spam tab, a Spam button on each comment, and a Not spam button that publishes a comment again. A held comment shows why it was held.
- **Hold every comment for review**: a setting under Anti-spam holds every visitor's comment until you approve it.
- **Waiting for approval**: the widget tells a commenter when their comment is held for review. Before, it disappeared without a word.
- **Request details for spam plugins**: on a site with a plugin that reports decisions, such as Akismet, each comment keeps the commenter's IP address, browser, and referrer until it's published or deleted, or for 30 days. Sites without such a plugin keep none of them, and the dashboard never shows them.

### Security
- **Notification mail can't be turned against strangers**: a commenter's email must be one plain address, and it's passed to the mailer so it can never be read as a list. Before, an email field holding many addresses sent each reply notification to all of them. Reply emails to commenters are now a fixed notice with no comment text and no names, go out only for a published reply to a published comment, at most five a day to one address, and a site can turn them off.
- **Rate limits and input bounds**: one visitor can post 5 comments a minute and 30 an hour, and edits have their own allowance. Names, thread keys, and parent ids are checked, and a comment that renders to over 100,000 characters is refused. The site owner gets at most 20 notifications an hour for each site.
- **Startup secrets**: Discuss refuses to start on a missing, short, or published `JWT_SECRET` outside development, and on a malformed `ENCRYPTION_KEY`. A failed listen, such as a port in use, now exits with an error.
- **Links from thread keys**: links in emails, the dashboard, and spam checks are built so a thread key can't point them at another host.
- **Sessions**: signing out ends every session of that admin, and `npm run setup -- --reset <username>` sets a new password with the input hidden. A wrong username takes as long as a wrong password, so sign-in no longer reveals which usernames exist.
- **The Author badge** counts the dashboard cookie only from an origin that can't be another site on the same hostname.
- **SMTP** requires STARTTLS when SSL/TLS is off, unless the relay is local or the site allows an unencrypted connection, and gives up after 10 seconds.
- **The dashboard**: the site list no longer returns SMTP credentials, a new SMTP password needs `ENCRYPTION_KEY`, the brand colour must be a hex colour, toasts and blocked words are shown as text, and the email preview runs sandboxed.
- **Plugins**: one site's failing spam plugin no longer pauses it for other sites, waiting checks are capped, and a plugin's `setup()` runs within the time limit.
- **Delete** wipes a comment's name, email, and text instead of only hiding it, and spam older than 30 days is wiped the same way.

### Fixed
- **Comments on the home page**: a thread keyed `/` was stored as an empty key and could never be loaded.
- **Editing in the thread view** moved a comment's date by the moderator's time zone on every save. The date is now sent only when changed.
- **Approve and Pin in the thread view** could end up wired to a different comment whose id started with the same digits.
- **Replies between visitors** now notify the site owner under "New comment on any post", so a held reply isn't missed.

### Changed
- **Comment length**: a visitor's comment can be up to 20,000 characters. Longer ones are refused with a message. There was no limit before.
- **Code block languages**: a fenced code block keeps its language as a `language-…` class on its `<code>` element, so a site's CSS can style it.
- **Reply emails wait for approval**: a reply held for review no longer emails the person it answers. The email goes out when a moderator approves the reply.
- **Spam is left out of counts**: the dashboard's comment counts, its default comment list, and its list of posts leave out spam.
- **Settings tabs**: each tab has an icon. On a screen too narrow for all of them, the row scrolls and fades at the edge. Each tab and each plugin has its own address, so a reload or a shared link opens the same place.
- **Posting a comment returns its status**: the response to a new or edited comment includes `status`, which is `published` or `pending`.

## [0.6.6] - 2026-12-08

### Changed
- **A smaller widget**: the widget's JavaScript and CSS together drop from 19.05 KB to 11.99 KB gzipped. `client.css` used to carry the whole design system, including dropdowns, modals, tables, and dashboard colours the widget never shows. The build now keeps only the rules whose classes appear in the widget's source, drops custom properties and animations nothing uses, and minifies the result. The widget looks exactly as before.
- **Compressed widget files**: Discuss now serves `client.js`, `client.css`, and `client-admin.js` brotli- or gzip-compressed, from copies made at build time. Before, they were only compressed if something in front of Discuss did it, and a default Nginx setup doesn't compress CSS or JavaScript, so readers downloaded about 110 KB instead of about 12. Nothing to do on upgrade.
- **Caching**: the widget files are cached for an hour, then shown from the cache while the browser checks for a new copy in the background, for up to a week. A returning reader downloads nothing unless the files changed. After an upgrade, a reader may see the old widget for up to an hour and one more page view.

## [0.6.5] - 2026-12-08

### Added
- **Import from Disqus and WordPress**: a new Import tab in each site's settings takes a Disqus or WordPress export, shows what it would import, and imports it, keeping each comment's date, replies, and page. Spam, deleted comments, pingbacks, and WordPress comment types that aren't public comments (such as block notes) are left out. WordPress text keeps its wording, even where it looks like Markdown. Importing the same file twice adds nothing, so an import that stops partway can be finished by importing the file again. Comments are written in batches, so the server keeps answering readers during a large import. Imported comments send no notifications, and commenters' emails are only kept when you tick the option. Exports up to 50 MB are accepted, so behind Nginx you need the import `location` from the README's Nginx config. Adds `sax` as a dependency for reading the export.

### Changed
- **Faster reply counts**: a new index on `parent_id` speeds up counting a comment's replies.

### Fixed
- **Design-system styles in the widget**: the widget's CSS build added the `discuss-` prefix to the first class in each selector only, so rules such as a checked checkbox's tick never matched the widget's markup. Every class is prefixed now, and attribute selectors are left alone.
- **Post button label**: after posting, the button came back as "Post Comment" without its icon. It goes back to "Post".
- **"database is locked" in the unit tests**: the comments, dashboard, and CORS modules open the default database when they load, so test files running in parallel all opened `discuss.db` in the project folder at once, and one of them now and then failed with "database is locked". It failed CI on the v0.6.4 release. Each test process now gets its own in-memory database, and a test run no longer creates `discuss.db`.

## [0.6.4] - 2026-12-08

### Added
- **Contrast tests**: browser tests now measure the contrast of comment text, links, and the post button against their background, for the default theme and three brand colours, in light and dark mode, and fail below WCAG's 4.5:1. They catch the dark-mode link bug fixed in v0.6.3, which measured 1.35:1 to 1.91:1.

### Changed
- **Website and README**: the site at karthikeyankc.github.io/discuss is rebuilt. It shows each feature with a screenshot, compares Discuss with six alternatives with the method and dates, and has demo threads that each test a different widget setup. The README, the site, and `package.json` now call the project the Discuss comment system, so search engines can tell it apart from Disqus.
- **Squircles instead of pills and circles**: badges, tags, and avatars in the widget and the dashboard are now rounded squares, and every rounded corner comes from a radius token. In Chrome and Edge 139 and later the corners are drawn as squircles with `corner-shape`, and other browsers show ordinary rounded corners. There's nothing to do on upgrade. To bring round avatars back, set `border-radius: 50%` and `corner-shape: round` on `#discuss-comments .discuss-avatar` in your own stylesheet.

### Fixed
- **Badges in dark mode**: the widget's Pinned and Author badges kept their light colours when the site was in dark mode. They now switch with the rest of the widget.
- **Post button height**: the Post button was 40px tall beside 44px name and email fields. All three are now 44px, the same size as the design system's touch targets.

---

## [0.6.3] - 2026-12-07

### Changed
- **Licence**: the Discuss server is now licensed under the AGPL-3.0, and the embeddable widget (`src/client/`, `src/design-system/`, `public/client.js`, and `public/client.css`) under the MIT License, in `LICENSE-MIT`. Embedding the widget puts no conditions on a site. Running Discuss unchanged asks nothing of you, and running a changed version for other people means offering them its source. v0.6.2 and earlier stay under the MIT License.
- **Roadmap**: the README's roadmap follows the plugin design, with plugins in v0.7.0.
- **README**: it no longer says commenters get a live preview as they type, which the widget doesn't do.
- **One save pipeline for comments**: a new comment, a commenter's edit, and an admin's edit now all go through `src/lib/comment-pipeline.js`, which renders the Markdown and runs the moderation checks. Plugin hooks will attach there in v0.7. Comments are stored with surrounding whitespace trimmed, a comment of only whitespace is refused, and an admin's edit skips the blocked-word check, since the admin is the moderator.

### Added
- **Code of conduct**: `CODE_OF_CONDUCT.md` adopts the Contributor Covenant 3.0.
- **Accessibility statement**: `ACCESSIBILITY.md` sets WCAG 2.2 AA as the goal, lists what works and the known gaps, and says how to report a barrier.

### Fixed
- **Dark-mode accent colours** (#34): with `primaryColor` and `darkSelector` both set, the widget wrote the link, link-background, and focus-ring colours as inline styles from the light scale, and inline styles beat the dark-mode rule, so links stayed dark on a dark background. Those three tokens now follow the brand scale in the widget's CSS, and dark mode uses the light end of the brand. If your stylesheet works around this with `!important` on `--accent-fg`, `--accent-surface`, or `--focus-ring`, you can drop it.
- **Loading `client.js` late**: the upgrade notes for v0.6.0 said a page could stop creating its container after `client.js`. That's only true when `client.js` loads with an ordinary script tag. A page that loads it after the page has finished loading still needs to, or the comments are fetched twice. The upgrading guide and the README say so now.
- **Stray utility classes**: the CSS build picked up class-like words from the licence text, tests, and server code. It now scans only the widget and dashboard sources.
- **"database is locked" at startup**: Discuss switched the database to WAL before setting its busy timeout, so a second process opening the same database at that moment, such as a backup job or a parallel test run, made startup fail instead of wait. The timeout is now set first.
- **Reporting a vulnerability**: `SECURITY.md` said not to report vulnerabilities in public issues, then asked for a public issue. It now points to GitHub's private vulnerability reporting.

---

## [0.6.2] - 2026-12-07

### Removed
- **`fav_count`**: the comments table had a `fav_count` column that nothing wrote or showed, and `GET /api/comments` always returned it as `0`. The column and the field are gone, and the first start drops the column from existing databases. Likes come back later as part of an engagement plugin. If a custom client reads `fav_count`, remove it.

---

## [0.6.1] - 2026-12-07

### Security
- **The dashboard API only answers the dashboard**: registered sites could make signed-in requests to `/api/admin` from their own pages, and it accepted plain form posts. When a site and its Discuss server share a parent domain (`example.com` and `discuss.example.com`), a script on the site could read commenters' emails and change settings while the admin was signed in. The dashboard API now sends no CORS headers, refuses writes that a browser marks as coming from another origin, and accepts only JSON. The session cookie is `SameSite=Strict`.
- **Changing the SMTP host needs the password again**: saving a new SMTP host kept the stored password, so anyone who could change the settings could send it to a server of their own. Discuss now asks for the password again when the host changes.
- **Visitors can't choose their own IP**: Discuss trusted `X-Forwarded-For` from anyone, so a visitor reaching Node directly could get around the login rate limit. It now trusts the header only from a proxy on the same machine. The new `TRUST_PROXY` variable covers other setups.
- **Replies stay in their own thread**: a reply could name a comment from another site or another post as its parent, which bumped that comment's reply count and could email its author through the wrong site's SMTP settings. A reply now has to answer a comment in the same thread on the same site.
- **Edits are checked like new comments**: an edit didn't check which site it came from, and it skipped the blocked-word list, so a commenter could post something clean and edit a blocked word in. Edits now come only from the comment's own site, and an edit with a blocked word goes back to moderation.

### Added
- **`TRUST_PROXY` environment variable**: sets which proxies Discuss trusts for the visitor's IP. The default, `loopback`, fits Nginx or Apache on the same machine.

### Fixed
- **Thread reads use an index**: reading a thread scanned the whole comments table. A new index on the site and post makes reads on large databases several hundred times faster. It's created on the first start.

---

## [0.6.0] - 2026-12-06

### Security
- **Commenter names in the widget and emails**: names, reply-to names, and avatar URLs went into the page and into notification emails without escaping, so a name could carry a script. They're escaped now. Reported and fixed by Cherry7593 in #24.
- **Commenter data in the dashboard**: the inbox, search results, posts list, and thread view inserted commenter names, emails, and post URLs without escaping, so a comment could run a script in the admin's signed-in session. All of them are escaped now, along with site names and domains.
- **Post URLs and site names in notification emails**: both are escaped in the email HTML.
- **Widget title, placeholder, and honeypot question**: these are escaped before they reach the page. The honeypot question is edited in the dashboard and shows on every page with the widget.
- **`cross-spawn` 7.1.2**: clears a critical advisory in a dependency of `argon2` and `c8`. The advisory only affects Windows.

### Changed
- **Discuss Design System (DDS)**: the dashboard and the widget now build their styles from discuss's own design system in `src/design-system/dds.css`, forked from ken-design-system 2.0.0. `npm run build` works on a fresh clone without another repository checked out beside it, and `FULL_BUILD=1` is gone because the widget CSS always builds from source now. The dashboard's CSS comes out the same. The widget's CSS layer is now named `dds` instead of `ken`, and a few unused utility classes that had built up in `public/client.css` drop out. Self-hosters have nothing to change for this part.
- **Comment reads are scoped to the calling site**: `GET /api/comments` finds the site from the request's origin, the same way posting does, and returns only that site's comments. Two sites on one Discuss server no longer see each other's comments on pages with the same path. A request from an origin that isn't registered now gets `403`, as posting and `/config` already did. Contributed by Cherry7593 in #23.

### Fixed
- **A widget created right after the script**: a page that called `new DiscussWidget()` right after `client.js` got two widgets on one container, which fetched the config and comments twice and briefly showed the default title. Auto-init now waits for the page to finish loading and skips a container that already has a widget, and an older widget on a container can no longer render over a newer one. `container` also falls back to the `#discuss-comments` element, so the README's programmatic example works as written. Closes #19.
- **View thread with unusual post URLs**: the dashboard's "View thread" link broke when a post URL contained a quote or a backslash.
- **Dashboard colours from the shared widget code**: the comment cards, edit forms, and help icons that `src/client/admin.js` draws in the dashboard used colour tokens the dashboard's CSS never defined, so they fell back to inherited colours (the mail icon beside a commenter's name showed black instead of grey). With one set of token names in DDS, they now get their intended colours.
- **README thread keys**: the README said the widget reads `<link rel="canonical">`, which it stopped doing several releases ago. It now describes path-based keys and `data-url`.

---

## [0.5.9] - 2026-11-01

### Added
- **`DB_PATH` environment variable**: sets where the SQLite database lives, so it can sit outside the code folder. It defaults to `discuss.db` in the project root as before, so existing installs need no change.

### Changed
- **`allowScripts` in package.json**: approves the install scripts of `better-sqlite3` and `argon2`, which fetch or build their native binaries. npm 11 runs unreviewed install scripts with a warning for now, and its docs describe blocking them by default.
- **Node.js 22 or later**: Node 20 reached end of life on 30 April 2026. `engines` now asks for Node 22, the oldest line that still gets security fixes, and CI runs the unit tests on Node 22, 24, and 26 and everything else on 26.

### Removed
- **`@karthikeyankc/ken-design-system` dependency**: its `file:../../ken-design-system` path only resolved on the author's machine, and only the CSS build uses it. CONTRIBUTING.md already describes linking it locally for design system work.

### Fixed
- **Writes stuck in the `-wal` file**: discuss never closed its database, so SQLite only folded the `-wal` file into `discuss.db` once it grew past about 4 MB, which a quiet site never reaches. `discuss.db` on its own could be months behind. discuss now folds the `-wal` file in when it starts, and closes the database on SIGTERM and SIGINT.
- **Backup instructions**: README.md and docs/upgrading.md said to back up with `cp discuss.db`, which misses whatever sits in the `-wal` file. They now stop discuss before copying, or use `sqlite3 discuss.db ".backup ..."`, which works while it runs.
- **Dependabot updates**: every weekly Dependabot run since at least August 2026 failed on the `file:` link to ken-design-system, so it proposed no dependency updates. With the link gone it can read package.json again.

### Security
- **Integrity hashes in package-lock.json**: 148 runtime packages had no `integrity` hash, so `npm ci` installed them without checking their checksums. The hashes and tarball URLs are back, taken from the npm registry for the same versions.
- **Dependency advisories**: `npm audit fix` and nodemailer 10.3.1 clear 13 of the 17 advisories `npm audit` reported, among them a critical one in `proxy-addr`, which Express uses for `trust proxy`, and high ones in `body-parser`, `markdown-it`, `ip-address`, `nanoid`, and `nodemailer`. nodemailer moves from 9.x to 10.x, whose only breaking change is requiring Node.js 20 or later. The 4 left are moderate, in `c8`'s dev-only `glob` and `minimatch`, and fixing them would downgrade `c8`.

---

## [0.5.8] - 2026-07-27

### Added
- **Comment editing**: authors can edit their own comments within 15 minutes of posting. Edits are inline with no page reload. The server issues a stateless HMAC-SHA256 edit token on POST; the token is held in memory on the widget instance and cleared on page reload.
- **`X-App-Version` response header**: the server now sets `X-App-Version` on every response for easier version introspection.

### Fixed
- **CORS for PATCH requests**: `X-Edit-Token` was missing from `Access-Control-Allow-Headers`, which caused the preflight check to fail for cross-origin edit requests.

---

## [0.5.7] - 2026-07-06

### Fixed
- **CSS variable `light-dark()` support**: `primaryColor: 'var(--my-brand)'` now works correctly when the variable's value uses `light-dark()` or any other browser-resolved syntax (relative `oklch()`, chained variables, etc.). Previously, `getPropertyValue` returned the raw token string, which the resolver could not parse. The fix applies the variable to a temporary element's `color` property and reads back the browser-computed `rgb()` value instead.

### Changed
- **hsl/oklch/rgb resolver tests strengthened**: tests now compare `--brand-600` against the browser-computed equivalent rather than just checking the output matches a hex pattern. This validates correctness of the conversion math, not just the output format.
- **Thread 4 demo page**: `--discuss-brand` now uses `light-dark(#dc2626, #0d9488)` — red in light mode, teal in dark mode — to demonstrate CSS variable + `light-dark()` support end-to-end.

---

## [0.5.6] - 2026-07-06

### Added
- **Admin UI browser test suite**: 35 automated Playwright tests covering auth flow, overview stats, inbox (approve, delete, pin, edit, bulk approve, bulk delete, tab switch), domain settings (general fields, colour picker with WCAG indicators), domain management, and search (results, empty state, short-query guard, API failure).
- **Widget browser test suite expanded**: new tests for `placeholder` option, `honeypot_question` config, `handleSubmit` success and failure paths, collapse toggle, and `#rgb` 3-char hex shorthand. Total browser test count raised from 63 to 73.
- **`npm run bundle-size` script**: prints a formatted table of raw and gzip sizes for `client.js` and `client.css`. Run locally after a build to verify bundle weight before shipping.
- **Pre-commit test quality checks**: hook now blocks commits that contain focused tests (`.only(`) or `waitForTimeout()` calls in test files. It also verifies README badge counts match the actual unit and browser test totals.

### Fixed
- **Admin search empty state**: searching with no matching results now shows "No results for..." as expected. Previously it showed "Search failed. Please try again." because `_esc()` was called but never defined on the app object — the `TypeError` was silently swallowed by the surrounding try/catch.
- **Admin hex colour normalisation**: typing a hex value without a leading `#` in the colour picker input now normalises the displayed field value immediately (e.g. `2563eb` → `#2563eb`). Previously the field showed the bare value while the PATCH body was sent correctly.
- **Widget `mockApi` route shadowing**: the broad `**/api/comments*` pattern was registered after the specific `**/api/comments/config*` pattern, so Playwright's LIFO handler resolution meant config requests were intercepted by the comments handler. The registration order is now correct — config route is registered last and wins.
- **Approve URL assertion race**: `expect(approveUrl).toContain(...)` ran synchronously before the route handler had time to capture the URL. Replaced with `expect.poll()`.
- **Delete test DOM assertion**: added a stateful re-fetch mock so `loadInbox()` returns an empty list after the comment is deleted, allowing the inbox-item count to be asserted as 0.

### Changed
- **Toast assertions tightened**: tests now assert `.toast-success` / `.toast-error` class and exact message text rather than just checking the toast is visible.
- **Dark-mode pre assertion**: replaced per-channel threshold (`r < 80 && g < 80 && b < 80`) with a perceived-luminance check (`0.299r + 0.587g + 0.114b < 0.3`). The new threshold is robust across any dark surface token, not just one tuned to a specific colour.
- **Short-query negative assertion**: replaced `waitForTimeout(600)` with a `page.waitForRequest` race — the search request promise resolves to `false` if no request fires within 500 ms instead of sleeping unconditionally.
- **README Customisation section**: added `placeholder` option with code example alongside the existing title, icons, and font entries.

---

## [0.5.5] - 2026-07-05

### Added
- **Playwright browser test suite**: 28 automated browser tests covering primary colour resolution (hex, hsl, oklch, rgb, CSS variable), dark mode token injection, semantic token hierarchy, widget rendering, form validation, and user interactions.
- **`placeholder` option**: pass `placeholder` to `new DiscussWidget({...})` to override the default comment textarea placeholder text.

### Changed
- **Semantic CSS tokens**: all internal shorthand tokens have been renamed to explicit semantic names. The rename is applied at build time in the CSS pipeline — no runtime aliases, no size overhead.
  - Text: `--text-primary`, `--text-secondary`, `--text-tertiary`, `--text-muted`, `--text-subtle`
  - Surface: `--surface-base`, `--surface-inset`, `--surface-overlay`
  - Border: `--border-default`, `--border-subtle`, `--border-control`, `--border-button`, `--border-strong`
  - Brand scale: `--brand-50` through `--brand-900`
- **Comment body colour**: comment body text now uses `--text-secondary` for visual separation from the commenter name, which stays at full `--text-primary` contrast.

### Fixed
- **Dark mode code block bug**: `<pre>` blocks rendered with a near-white background when `darkSelector` was active. Dark mode now correctly overrides the pre background to `--surface-base`.
- **Share highlight dark detection**: the flash highlight on a shared comment now correctly detects dark mode using `this.darkSelector` instead of a hardcoded `.dark` class check.

---

## [0.5.2] - 2026-07-05

### Fixed
- **`darkSelector` auto-init bug**: the widget's auto-initialiser (which runs when `client.js` is dropped in without a manual `new DiscussWidget()` call) was not passing `darkSelector` through. Dark mode had no effect unless the embedder also called `new DiscussWidget({ container, darkSelector })` manually. Fixed by reading `data-dark-selector` from the container element: `<div id="discuss-comments" data-dark-selector=".dark"></div>`.

---

## [0.5.1] - 2026-07-05

### Added
- **`darkSelector` option**: pass any CSS selector to `new DiscussWidget({ darkSelector: '...' })` and the widget will apply its dark colour scheme when that selector is present on an ancestor element. No default — the widget stays light unless you opt in. Works with any class-based or attribute-based dark mode toggle.

---

## [0.5.0] - 2026-07-04

### Added
- **Separate `client.css`**: widget styles are now a standalone file served with `Access-Control-Allow-Origin: *`. Browsers can cache the stylesheet independently of the script. The embed snippet now includes a `<link rel="stylesheet">` tag.
- **Unstyled embed mode**: omit the `<link>` tag to load the widget with no default styles.
- **Icon slots**: pass any SVG string to `icons.name`, `icons.email`, or `icons.submit` in `new DiscussWidget({...})` to replace the built-in icons. Pass `''` to hide an icon entirely. The input adjusts its padding automatically when an icon is removed.
- **Title option**: pass `title` to `new DiscussWidget({...})` to override the "Leave a comment" heading with any text.
- **Help menu in the admin sidebar**: replaces the plain version badge with a popover that links to documentation, GitHub, and the changelog. Shows an update notification when a newer release is available on GitHub, checked once per session.
- **Gravatar fix on admin edit**: editing a commenter's email in the admin now updates their avatar immediately without a page reload.
- **Documentation consolidated into README**: all docs are now in a single README with a table of contents. Separate doc files have been removed.

### Changed
- Admin-shell CSS stripped from the widget bundle. `client.css` now contains only widget component styles.
- `client.js` reduced from 112 KB to 15 KB (4.7 KB gzip). `client.css` is 91 KB (12.9 KB gzip). Total transfer for a styled embed is around 17.6 KB gzip.
- Update notification in the admin now uses a proper semver comparison, so running a pre-release version no longer triggers a false "update available" alert.
- Pre-commit hook extended with a docs drift check: CHANGELOG and README must reference the current version before a commit is allowed.

### Upgrading from v0.4.x

The embed snippet needs updating. CSS was previously bundled inside `client.js` and is now a separate file. Add the stylesheet link:

```html
<link rel="stylesheet" href="https://discuss.example.com/client.css">
<div id="discuss-comments"></div>
<script src="https://discuss.example.com/client.js"></script>
```

The snippet in your admin dashboard has already been updated. If you hard-coded the old snippet, add the `<link>` tag or the widget will load with no styles. No database changes.

---

## [0.4.0] - 2026-07-02

### Added
- **Export comments**: download all comments for a domain as a JSON file from the new Advanced settings tab.
- **Advanced settings tab**: replaces the domain delete button with a proper Export and Danger Zone section inside domain settings.
- **`allowed_origins` per domain**: add one origin per line in General settings to allow local dev servers (e.g. `http://localhost:4321`) to post and load comments without registering a separate domain ([#9](https://github.com/KarthikeyanKC/discuss/issues/9)).
- **`--discuss-font-family` CSS variable**: pass a custom font family to the embed widget via the host page's CSS ([#10](https://github.com/KarthikeyanKC/discuss/issues/10)).
- **AI usage disclosure**: `AI.md` documents which AI tools were used during development ([#7](https://github.com/KarthikeyanKC/discuss/issues/7)).

### Fixed
- Post URL trailing slash normalisation: `/post/` and `/post` now resolve to the same thread. Existing data is migrated automatically on first server start after upgrade.
- Admin post comments view: config now fetched via an admin-authenticated endpoint, eliminating CORS 403 errors when viewing a post's comments from the admin.
- Admin post comments view: breadcrumb domain name now shown correctly on direct page load or hard refresh.
- Admin post comments view: delete, approve, and pin actions now work correctly.
- Admin posts view: post URLs now show the full domain and path (e.g. `example.com/post`) rather than just the path.
- CORS middleware: `allowed_origins` matching now works correctly end-to-end through middleware and the comments router.
- `client.js` now served with `Access-Control-Allow-Origin: *` so it can be loaded as a cross-origin script.
- CSS `--discuss-font-family` variable now inherits correctly through chained `var()` references ([#10](https://github.com/KarthikeyanKC/discuss/issues/10)).
- `.env` file now loaded correctly via Node's native `--env-file` flag ([#8](https://github.com/KarthikeyanKC/discuss/issues/8)).

### Changed
- Domain delete moved out of the domain list into Advanced > Danger Zone in domain settings, reducing accidental deletion risk.
- Node.js minimum version bumped to 20.6+ (required for `--env-file` support).
- Test suite expanded from 144 to 163 tests; statement coverage raised from 80% to 90%.
- Pre-commit hook now runs the full test suite. Any failing test blocks the commit.
- CI adds a coverage gate job that fails if coverage drops below the floor (80% statements, 75% branches).

Thanks to [@krisbalintona](https://github.com/krisbalintona) for reporting issues #7, #8, #9, and #10 that drove most of the fixes and additions in this release.

### Upgrading from v0.3.x

No manual database changes needed. The trailing-slash migration runs automatically on first server start.

**Apache users:** add `AllowEncodedSlashes NoDecode` to your VirtualHost and append `nocanon` to your `ProxyPass` directive, or admin pages will 404 on direct load or hard refresh. See the Apache configuration section in the README for the full example.

---

## [0.3.2] - 2026-06-05

### Fixed
- Email logo now loads from a remote URL instead of base64. Email clients (Gmail, Outlook) strip `data:` URI images.
- Domains empty state copy updated to point to the new "+ Add Domain" button.
- Express `trust proxy` set to 1 so express-rate-limit reads the correct client IP behind Nginx/Apache.

---

## [0.3.0] - 2026-06-05

### Added
- **Email notifications**: per-domain SMTP configuration in Site Settings. Admins receive alerts on new comments and replies to their own comments. SMTP credentials are encrypted at rest using AES-256-GCM via a server-side `ENCRYPTION_KEY`.
- **Commenter reply notifications**: when a visitor leaves an email address and someone replies to their comment, they receive a notification automatically.
- **Email preview**: preview all three email templates (new comment, reply to admin, reply to commenter) directly from the dashboard in a modal with desktop/mobile width toggle.
- **Global comment search**: search bar inside the Comments section searches name, email, content, and post URL across all domains.
- **Configurable server bind address**: the `HOST` environment variable (default `127.0.0.1`) controls which interface the server listens on.
- `ENCRYPTION_KEY` and `APP_URL` environment variables documented in `.env.example`.

### Changed
- **Admin inbox**: full comment content shown with no truncation. Cards reuse the same avatar, mail-icon tooltip, and action controls as the thread view.
- **Inbox tabs**: simplified to All and Pending. Approved tab removed.
- **Domains page**: domain list moved to the top; Add New Domain form moved to the bottom.
- **Site Settings**: sections reorganised into horizontal tabs (General, Appearance, Anti-spam, Notifications, Embed). Save/Cancel row anchored at the bottom with a separator.
- **Admin sidebar**: wider (240 px), more generous item padding, larger icons.
- **SMTP password field**: shows masked saved state with a "Change password" link. The real input is only revealed on demand.
- **Email templates**: logo embedded as base64 (no remote load), CTA links replaced with button-styled anchors, footer split into per-audience copy.

### Upgrading from v0.2.x

Set `ENCRYPTION_KEY` in your `.env` before entering SMTP credentials in the dashboard. See [docs/upgrading.md](docs/upgrading.md#upgrading-to-v030).

### Fixed
- Same-origin commenting from the admin dashboard: `getDomainOrError` now falls back to the `Host` header when no `Origin` header is present.
- Admin dashboard commenting: accepts `domain_id` from the POST body when a valid admin JWT is present, enabling the admin to comment from the thread view.

---

## [0.2.0] - 2026-05-20

### Added
- **Zero-config embed**: server URL is now inferred from the `client.js` script `src` automatically. No JavaScript configuration block required.
- **Stable thread keys**: widget resolves `postUrl` in priority order: `data-url` attribute, then `<link rel="canonical">`, then `window.location.pathname`. Sites using canonical tags (Ghost, Hugo, Jekyll, WordPress) get stable thread keys across slug changes automatically.
- **`data-url` attribute**: pin a thread to an explicit stable key with `<div id="discuss-comments" data-url="/posts/123">`.
- **Admin inbox actions**: inbox comment items now show the full action set: Approve/Unapprove, Pin/Unpin, inline Edit, Delete.
- **Clickable post URLs**: post URLs in the inbox and posts table are now clickable links.
- **"View thread" link**: each inbox item links directly to the threaded comment view for that post within the admin.

### Changed
- **Tailwind v4 / KDS migration**: replaced inline Tailwind v3 config with `@karthikeyankc/ken-design-system` (local npm package, Tailwind v4). Deleted `globals.css`, `tailwind.admin.config.js`, `tailwind.client.config.cjs`, `src/design-system/tailwind.config.js`.
- **Admin UI KDS compliance**: replaced all hardcoded `text-neutral-*` colour classes with KDS semantic tokens (`--t1` to `--t5`). Section headings, field spacing, help text, and label weights now follow KDS spec.
- **Widget scoped CSS reset**: added a scoped reset for `button`, `input`, `textarea`, `select` inside `#discuss-comments`. Fixes the raised/3D button appearance on host pages without a CSS reset.
- **Post button KDS compliance**: `.discuss-btn` now has proper base styles: `inline-flex`, `height: 40px`, `border-radius`, `font-weight: 500`, focus ring, and active scale transform.
- **Placeholder consistency**: `::placeholder` reset sets `opacity: 1` to fix Firefox's 54% default opacity on placeholder text.
- **Inbox typography consistency**: excerpt, date, and avatar initials font sizes now match the threaded widget view.
- **`currentScript` detection**: switched from `scripts[scripts.length-1]` to `document.currentScript` for reliable script origin detection with `async`/`defer`.

### Fixed
- **Security: `sanitize-html`**: updated to 2.17.4 (critical XSS via `xmp` raw-text passthrough, GHSA-rpr9-rxv7-x643).
- **Security: `express-rate-limit`**: updated to 8.5.2 (moderate XSS in `ip-address` Address6 HTML methods, GHSA-v2v4-37r5-5v8g).
- **Security: `postcss`**: updated to 8.5.15 (arbitrary file read via user-generated CSS, fixed in 8.5.12).
- **`better-sqlite3`**: updated to 12.10.0 (SQLite 3.53.1, Node.js 26 prebuild support).
- Removed personal email address from `SECURITY.md`, replaced with a GitHub issue link.

---

## [0.1.0] - 2026-04-29

### Added
- Rate limiting on admin login (10 attempts per 15 minutes).
- Content-Security-Policy and Referrer-Policy security headers.
- `JWT_SECRET` environment variable required in production. Server refuses to start without it.
- Centralised config module (`src/config.js`).
- `.env.example` with all supported environment variables.
- `SECURITY.md` with vulnerability disclosure policy.
- `CONTRIBUTING.md` with dev setup, conventions, and PR guidelines.
- `CHANGELOG.md`.
- Dependabot config for weekly dependency updates.
- GitHub issue templates and PR template.
- CI workflow (`npm audit`, module import smoke test).

### Fixed
- Hardcoded JWT secret fallback removed.
- JWT secret deduplicated into a single config module.

---

## [0.0.0] - 2026-04-27

### Added
- Anonymous commenting with name and email.
- Comment threading (nested replies).
- Comment moderation via admin dashboard.
- Spam protection: honeypot hidden field and configurable question.
- Gravatar avatars with initials fallback.
- Markdown rendering (bold, italics, lists, inline code, code blocks) with server-side HTML sanitisation.
- Admin dashboard:
  - Login / logout with JWT stored in an HttpOnly cookie.
  - Overview stats (total, pending, approved, domain count).
  - Comments inbox with tabs (all / pending / approved) and bulk approve/delete.
  - Add and delete domains.
  - Per-domain settings: name, brand colour picker with WCAG AA/AAA and APCA indicators, spam trap label, blocked words.
  - Embed code snippet with one-click copy.
  - Posts view and per-post comment moderation.
  - User avatar (initials) with sign-out dropdown.
- Dynamic CORS: allowed origins are stored in SQLite and checked per request.
- Security headers: X-Content-Type-Options, X-Frame-Options, HSTS, CSP, Referrer-Policy.
- Argon2id password hashing.
- SQLite WAL mode, busy timeout, and foreign key constraints enabled.
