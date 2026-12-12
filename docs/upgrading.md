# Upgrading

## Upgrading to v0.8.3

Nothing to do for most installs. Back up the database as usual before you restart.

- **Comments render again once.** The first time Discuss starts after the upgrade, it renders the comments of every site with a plugin installed again, in small batches in the background. That fixes display math written straight after a line of text. Nothing else in those comments changes.
- **Math plugin.** The new official math plugin renders TeX in comments. Install it under Site Settings, then Plugins. Its library comes inside the plugin, so `npm ci` installs nothing new.
- **First admin from the environment.** If you set `ADMIN_USERNAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`, Discuss creates that admin at start, but only while there's no admin yet. Remove `ADMIN_PASSWORD` once you've signed in.

---

## Upgrading to v0.8.2

Nothing to do for most installs. Back up the database as usual before you restart.

- **Images in comments.** Comments can now show images from `https://` links. If your site sends its own Content Security Policy, add the hosts your commenters link to, or `https:`, to its `img-src`, or the images won't load. The dashboard already allows them. Comments posted before the upgrade show their images once they're edited.
- **Remembered commenters.** The widget keeps a commenter's name and email in their browser, in `localStorage` for your site, and fills them in next time. If your privacy policy doesn't cover that, pass `remember: false` to `new DiscussWidget`.

---

## Upgrading to v0.8.1

Nothing to do for most installs. Back up the database as usual before you restart.

- **If Discuss won't start** after the upgrade and the log has a FATAL line about upgrading the database, the database hasn't been changed. Fix what the line names, such as disk space or file permissions, and start again.
- **Imported home page comments.** If you imported from Disqus or WordPress, comments on your home page were skipped. Import the same file again from the dashboard's Import tab to add them. Comments already imported are skipped.

---

## Upgrading to v0.8.0

This release restyles the widget with plain CSS and moves the brand palette from JavaScript into `client.css`. The widget looks the same with the default colours, and nothing changes in the database.

- **Custom CSS.** The widget's markup has no inline styles left, and every rule in `client.css` is wrapped in `:where()`, so a class selector in your own stylesheet now wins without `#discuss-comments` or `!important`. If your stylesheet matched the old inline styles, such as `span[style*="font-weight:600"]`, switch to the classes under "Widget HTML structure" in the README.
- **Brand colours.** A custom brand colour is now turned into its shades in OKLCH, with a fixed lightness for each shade. Bright colours such as yellow, amber, and green come out deeper on the Post button, so its white text stays readable, and dark colours such as violet come out a little lighter. The default blue is unchanged. Check your site after upgrading if you set a brand colour.
- **Setting the colour in CSS.** You can now set `--discuss-brand` in your own stylesheet instead of passing `primaryColor`. Browsers without relative colour support, such as Firefox before 128 or Safari before 16.4, use the brand colour as it is for buttons and links.

---

## Upgrading to v0.7.1

- **Resend and Postmark.** Fill in the new From address under Notifications with an address on your verified domain. Until you do, Discuss sends nothing through them, since their usernames aren't email addresses. Before this release, that mail failed anyway.
- **The embed snippet.** Take the new snippet from the Embed tab, or add `async` to your `<script>` tag, so the widget never holds up your page. Leave `async` off if your page calls `new DiscussWidget` straight after the script.
- **Plugins of your own** must now name their licence in the manifest (`"license": "AGPL-3.0-only"` or `"MIT"`), or Discuss won't load them.
- **Domains** typed with capitals are lowercased on the first start, so the widget matches them.

The first start adds one column. No manual database changes are needed.

---

## Upgrading to v0.7.0

This release adds plugins, with Akismet as the first, and closes several ways a stranger could misuse a Discuss server. Most of it needs nothing from you, but check these.

- **`JWT_SECRET`.** Discuss now refuses to start unless it's at least 32 characters and isn't the example value from `.env.example`. If it stops with a FATAL message, generate a secret as the message says, put it in `.env`, and start again. Everyone is signed out once.
- **`ENCRYPTION_KEY`.** It must be 64 hexadecimal characters if set. Without it, Discuss no longer saves a new SMTP password. Passwords already saved keep working.
- **SMTP without SSL/TLS.** The connection must now upgrade with STARTTLS. Providers such as Resend, Postmark, Mailgun, SES, and Gmail already do. A relay on your own network that can't encrypt stops sending until you tick "Allow an unencrypted connection" in the site's Notifications settings.
- **Rate limits.** One visitor can post 5 comments a minute and 30 an hour. Change them with `COMMENT_RATE_PER_MINUTE` and `COMMENT_RATE_PER_HOUR`. Behind Cloudflare or another CDN, read the note under Configuration in the README, or all your visitors will share one allowance.
- **Reply emails to commenters** no longer quote the comments or names. They're a short notice with a link to the thread.
- **Input limits.** Names over 100 characters, thread keys over 512, and an email field that holds more than one address now get a 400.
- **The Author badge** from your own blog now needs the blog on `https` without a port, on `localhost`, or listed in the site's allowed origins.
- **Delete** now wipes the comment's name, email, and text in the database. It can't be undone there either. Spam older than 30 days is wiped the same way each day.
- **Signing out** ends every session of that admin on every device. `npm run setup -- --reset <username>` sets a new password.
- **Home page threads.** A thread whose key is `/` was stored as an empty key and couldn't be loaded. The first start fixes those rows.

The first start adds columns for these settings. No manual database changes are needed.

---

## Upgrading to v0.6.6

Nothing to do. Discuss now serves the widget files compressed and with cache headers of its own. If you added compression or cache rules for `client.js` and `client.css` in Nginx or a CDN, they keep working, and you can drop them. A CDN that sets its own browser cache time, such as Cloudflare's Browser Cache TTL, overrides the hour Discuss asks for.

No manual database changes are needed.

---

## Upgrading to v0.6.5

The dashboard can now import comments from Disqus and WordPress. If Discuss runs behind Nginx, add the import `location` from the README's Nginx config and reload Nginx, or exports over 1 MB are refused. It raises the upload limit to 50 MB for the import address only.

No manual database changes are needed.

---

## Upgrading to v0.6.4

Badges, tags, buttons, and avatars in the widget and the dashboard are rounded squares now. In Chrome and Edge 139 and later they're drawn as squircles. If you'd like round avatars back, add `border-radius: 50%` and `corner-shape: round` to `#discuss-comments .discuss-avatar` in your own stylesheet.

No manual database changes are needed.

---

## Upgrading to v0.6.3

With a brand colour and `darkSelector` set, links and focus rings now follow dark mode. If your stylesheet forces `--accent-fg`, `--accent-surface`, or `--focus-ring` with `!important` to work around it, you can remove that. The link colour in light mode is now the 800 shade of your brand colour instead of the 700, a little darker.

The server's licence changes to AGPL-3.0 from this release. Running Discuss unchanged asks nothing of you. The widget stays MIT.

No manual database changes are needed.

---

## Upgrading to v0.6.2

The first start drops the unused `fav_count` column from the comments table, and `GET /api/comments` no longer returns it. Nothing in Discuss used it, so the widget and the dashboard are unchanged. If a client of your own reads `fav_count`, remove it.

No manual database changes are needed.

---

## Upgrading to v0.6.1

v0.6.1 closes several security holes, so upgrade as soon as you can.

Discuss now trusts the visitor's IP from `X-Forwarded-For` only when the request comes from a proxy on the same machine. The Nginx and Apache setups in the README need no change. If your proxy runs on another machine or in another container, set `TRUST_PROXY` to its address or to the number of proxies in front of Discuss. Otherwise every visitor shares the proxy's address, and the login rate limit treats them as one person.

Behind Cloudflare, Discuss sees Cloudflare's address unless your proxy restores the visitor's. In Nginx, that's `real_ip_header CF-Connecting-IP` with a `set_real_ip_from` line for each of [Cloudflare's IP ranges](https://www.cloudflare.com/ips/), and `proxy_set_header X-Forwarded-For $remote_addr`.

The dashboard API no longer answers requests from other origins. If you wrote a script that calls `/api/admin` from another site, it stops working. The widget and the dashboard aren't affected.

The first start creates an index on the comments table, which takes a moment on a large database.

No manual database changes are needed.

---

## Upgrading to v0.6.0

v0.6.0 fixes several ways a comment could run a script in a reader's browser or in your signed-in dashboard, so upgrade as soon as you can.

Reading comments now needs a registered site, the same as posting. If the widget on your site can post today, it keeps working. A request from an origin you haven't added under **Domains**, or as an additional allowed origin, now gets `403` instead of the comments.

If one Discuss server hosts several sites, check that older threads still show on the right site after upgrading. Comments written before Discuss tracked sites were assigned to your first site, and from v0.6.0 each site only shows its own.

The widget's CSS layer is now named `dds` instead of `ken`. If your stylesheet targets `@layer ken`, rename it.

While a page is still loading, the widget now starts at `DOMContentLoaded`, and it skips a `#discuss-comments` element that already has a widget. If your page loads `client.js` with an ordinary script tag and creates the container only after it, to avoid a second widget, you can drop that workaround. If you load `client.js` later, after the page has loaded, keep it. The automatic widget starts as soon as the script runs, before your own `new DiscussWidget()`, and the page fetches the comments twice.

No manual database changes are needed.

---

## Upgrading to v0.5.9

v0.5.9 needs Node.js 22 or later, because Node 20 reached end of life on 30 April 2026.

```bash
node --version   # must be 22 or later
```

v0.5.8 and earlier leave recent writes in `discuss.db-wal`, so back up with `sqlite3 discuss.db ".backup discuss.db.bak"` before upgrading, as [Before you upgrade](#before-you-upgrade) describes. From v0.5.9, discuss folds the `-wal` file into `discuss.db` when it starts and when it stops, and its first start folds in everything waiting there.

`DB_PATH` is new. It sets where the database lives, and unset it stays at `discuss.db` in the project root.

No manual database changes are needed.

---

## Upgrading to v0.5.0

The big change in v0.5.0 is that CSS is no longer bundled inside `client.js`. It's now a separate `client.css` file. Update your embed snippet to include the stylesheet:

```html
<link rel="stylesheet" href="https://discuss.example.com/client.css">
<div id="discuss-comments"></div>
<script src="https://discuss.example.com/client.js"></script>
```

If you leave out the `<link>` tag the widget loads with no styles at all, which is fine if you're writing your own. See [Example stylesheet](../README.md#example-stylesheet) in the README for a full example.

The snippet in your admin dashboard is already updated. If you hard-coded the old snippet on your site, just add the `<link>` tag manually.

No database changes needed.

---

## Upgrading to v0.4.0

v0.4.0 adds trailing-slash URL normalisation and moves the domain delete button into an Advanced settings tab. No manual steps are required.

The trailing-slash migration runs automatically on first server start: `/post/` and `/post` are unified into a single thread. Back up your database before starting if you want a rollback option.

**Apache users:** this release introduces admin deep-link support via encoded slashes in URLs. Add the following to your VirtualHost if you haven't already:

```apache
AllowEncodedSlashes NoDecode
ProxyPass / http://127.0.0.1:3000/ nocanon
```

See the Apache configuration section in the README for the full example.

---

## Upgrading to v0.3.6

v0.3.3 adds local dev support via per-domain allowed origins, and switches `.env` loading to Node's native `--env-file` flag. Node.js 20.6.0 or later is now required.

If you were running Node 18, upgrade before pulling this version:

```bash
node --version   # must be >= 20.6.0
```

No database changes require manual intervention. The `allowed_origins` column is added automatically on startup.

---

## Upgrading to v0.3.0

v0.3.0 adds email notifications. Before you enter any SMTP credentials in the dashboard, set `ENCRYPTION_KEY` in your `.env`. If you skip that, credentials get stored as plaintext. It still works, but you really don't want that on a production server.

To generate a key:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Add it to your `.env`:

```
ENCRYPTION_KEY=your-generated-key-here
```

If you already saved SMTP credentials without a key and then add one later, you will need to re-enter your credentials in the dashboard. The previously stored plaintext values will not decrypt correctly under the new key.

---

## Before you upgrade

Always back up your database first. discuss runs SQLite in WAL mode, which keeps recent writes in `discuss.db-wal` until it folds them into `discuss.db`, so a copy of `discuss.db` alone can miss them. Stop discuss before copying it.

```bash
sudo systemctl stop discuss
cp discuss.db discuss.db.bak
```

discuss folds the `-wal` file into `discuss.db` when it stops and when it starts. Versions up to v0.5.8 don't, so on those, or to back up without stopping discuss, use SQLite's own copy, which includes the `-wal` file.

```bash
sqlite3 discuss.db ".backup discuss.db.bak"
```

If you set `DB_PATH`, use that path in place of `discuss.db`.

## Upgrade steps

```bash
git pull origin main
npm install --production
sudo systemctl restart discuss
sudo systemctl status discuss
```

Schema migrations run automatically on startup. No manual SQL is needed.

## Renaming a post URL

If you rename a post's URL after comments have been posted, the comments are still in the database under the old path. To reassign them:

```sql
UPDATE comments SET post_url = '/new-path' WHERE post_url = '/old-path';
```

Run this directly against your SQLite database using the `sqlite3` CLI or any SQLite client.

To avoid this situation in the first place, pin threads to a stable key using the `data-url` attribute — see the Embedding section in the README.
