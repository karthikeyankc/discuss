# Plugins

This is the plan for plugins in Discuss. It's built in phases, and each phase is shipped and used before the next one starts. The first phase is being built for v0.7. The hook runner, the render and moderation hooks, per-site settings, re-rendering, and the Akismet plugin are built, and Libbum's math and code plugins come next. Later phases may change as the earlier ones teach us things, and this document will change with them. How to write a plugin today is in [../plugins.md](../plugins.md).

## What plugins are for

Most Discuss sites don't need math in comments or highlighted code, and the people who do shouldn't have to wait for core to grow them. Issue #25 asked for both. Spam filtering through Akismet and likes and reactions are the next things a comment system usually grows. Putting each one in core would make every server heavier for the people who don't want it.

Two things don't change when a site turns plugins on. Reading a thread stays one database query with no plugin code in it, and the widget stays within its size budget.

## The phases

| Phase | What ships | Who can write plugins |
|---|---|---|
| 1, in v0.7 | The hook runner, one save pipeline for every comment, and three official plugins (math, code, and Akismet) in the main repository. Each one is off until a site owner turns it on for a site. | The Discuss maintainers and contributors, through reviewed pull requests to the main repository. The math and code plugins come from Libbum, who asked for them in issue #25. Anyone can run a plugin of their own from disk with a development flag. |
| 2 | Slots, buttons, and plugin storage, proven by an official engagement plugin for likes and reactions. | The same as phase 1. |
| 3 | The signed plugin index and installing plugins from the dashboard. | Anyone, through a reviewed submission to the index. |

The plugin API stays internal and experimental through phases 1 and 2. It opens to outside authors in phase 3, once the official plugins have gone two releases without a hook changing and an outside author has built something with the development flag.

## Where plugins run

Plugins run on the server. The widget never loads JavaScript written by a plugin author, because that code would run on the site owner's pages, next to their readers' sessions.

Plugins do their work when a comment is written, never when it's read. A math plugin turns TeX into MathML when the comment is saved, and the result is stored with the comment. Reading a thread is the same single query it is today, whatever plugins are on.

Plugins run inside the Discuss process. There's no worker thread or sandbox. Instead, every hook takes plain data and returns plain data, and may be asynchronous. That keeps plugins easy to test, and if plugins ever need to move into a worker or a sandbox, they can move without being rewritten.

## How a plugin fits into Discuss

Discuss does its work in fixed steps. It renders a comment's Markdown, checks the comment, saves it, and so on. A **hook** is a named step where Discuss stops and calls every plugin that asked to be called there. The plugin never decides when it runs. Discuss does, and it hands the plugin what it needs for that step.

There are two kinds of hook. A **filter** hands the plugin something and takes back a changed version, like TeX that comes back as MathML, or a comment that comes back with a spam verdict. An **action** only tells the plugin that something happened, like a moderator marking a comment as spam, and ignores anything it returns.

Every hook has the same shape, `hook(input, ctx)`. `input` is the data for that step. `ctx` is the same for every hook. It holds the site, the plugin's settings for that site, a logger, an HTTP client, and an abort signal. A plugin can also export `setup(ctx)`, which runs once before its first hook, and `dispose()`, which runs when the plugin is turned off.

A plugin exports an object whose keys are hook names. Discuss checks every key against the hooks it knows when it loads the plugin, and against the hooks the plugin's manifest declares, so a misspelt hook fails loudly at load.

### The hooks in phase 1

| Hook | Kind | When Discuss calls it | What the plugin returns |
|---|---|---|---|
| `renderMath` | Filter, one plugin per site | Saving a comment with math in it. `input` is `{ tex, display }`. | HTML for that piece of math. |
| `renderCode` | Filter, one plugin per site | Saving a comment with a fenced code block. `input` is `{ code, lang, info }`. | HTML for the inside of that block. Core writes the `<pre><code>` around it. |
| `beforeSave` | Filter | Before a new comment or an edit is stored. `input` holds the comment, whether it's an edit, and the request's IP address, user agent, and referrer. | `allow`, `pending`, `spam`, or `reject` with a message for the commenter, plus an optional reason for the dashboard. |
| `afterModerate` | Action | When a moderator approves a comment, holds it, or marks it as spam or not spam. | Nothing. |

Only one plugin per site can use `renderMath`, and the same goes for `renderCode`, because two math plugins can't both render the same TeX. `beforeSave` runs every plugin that uses it at once, under one shared time limit, and the strictest answer wins, so one `spam` is enough. With no filters that chain one after another, the order plugins run in never matters, and there's no order to manage.

### Hooks that come later

Hooks are added when a real plugin needs them, never in advance. These are the ones we expect, and the route paths are reserved now so adding them later doesn't break anything.

- `renderText` and `renderLink`, for word masking, emoji shortcodes, mentions, and link rewriting. They see text and links, never raw HTML, so a plugin can't break another plugin's output.
- Declarative form fields that core draws in the widget, for things like a captcha answer or a consent checkbox, with their values passed to `beforeSave`.
- Public routes under `/api/plugins/<name>/` and dashboard routes under `/api/admin/plugins/<name>/`.

Reply notifications stay in core, where they already are. Importing comments from Disqus or WordPress is in core, in the dashboard's Import tab, since it's a one-off job that mustn't trigger spam checks or notifications. Webhooks will be a core feature rather than a plugin hook.

## Rendering

Rendering is the part of this design that's easiest to get wrong, because commenters can already write raw HTML in their comments, and the sanitiser's list of allowed tags is the only thing between them and a reader's browser.

### The pipeline

1. Markdown is rendered with math and code replaced by placeholders that a commenter can't type.
2. That HTML is sanitised with core's own allowlist, exactly as it is today. Whatever a plugin is allowed to output, a commenter still isn't.
3. Each piece of math or code goes to the plugin that holds that hook for the site.
4. Each plugin's output is sanitised on its own, with only the tags, attributes, and classes that plugin's manifest declares.
5. The sanitised pieces replace the placeholders.

Core keeps a list of everything a plugin could ever be allowed. A manifest can only ask for part of it. That list never includes `style` (as a tag or an attribute), `id`, `name`, `href`, `src`, any `data-` attribute, `svg`, `foreignObject`, `annotation-xml`, `iframe`, `form`, or `input`. Classes have to start with `discuss-<plugin>-`. The version of `sanitize-html` is pinned, with tests that cover MathML specifically, since MathML is where most known sanitiser bypasses live.

### Math and code are parsed by core

Core finds math and code in the Markdown. Plugins never see Markdown and never run inside the Markdown parser.

- **Math** uses `$…$` inline and `$$…$$` for a block. An opening `$` can't be followed by a space, a closing `$` can't come after a space or before a digit, and `\$` is a plain dollar sign. That way "it costs $5 and $10" stays text. The math rule runs before Markdown's escapes, emphasis, typographic quotes, and links, so `\{` and `a_1 * b_2` reach the plugin intact. Which delimiters a site uses is a site setting that only applies while a math plugin is on. With no math plugin on, a dollar sign is just a dollar sign.
- **Code** is every fenced block. The plugin gets the code, the language, and the rest of the info string (such as `js title="app.js"`).

If a plugin throws or doesn't answer, that piece stays as plain text and the comment is saved anyway, and the comment is marked so a later re-render tries again.

### Limits on what a plugin renders

Nothing can interrupt a render once it's running, and the input comes from anonymous visitors. So core caps what it hands to a plugin. Comments have a maximum length. Only the first 10 KB of a code block is highlighted, and the rest stays plain. The math plugin sets Temml's `maxExpand` and turns off its `trust` option. The code plugin loads about 20 to 30 common languages instead of all of Shiki's 346, and uses Shiki's JavaScript regex engine instead of its WebAssembly one.

### One save pipeline

Today, posting a comment, a commenter's edit, and an admin's edit each render Markdown separately. All three, and re-rendering, go through one function in `src/lib/` before any plugin hook is added. Every path then runs the same checks and the same plugins.

### Re-rendering

Each comment records a short key for what it was rendered with. That covers core's render version, the render plugins that were on, their versions, and any settings that change their output. Each site has a target key. When a site turns a plugin on or off, updates one, or changes a setting like the math delimiters, its target changes, and a background job re-renders every comment whose key doesn't match.

- The job works in batches of 100 to 200 comments, with a pause between batches so the server keeps answering readers, and it never splits a thread across batches.
- Each write only goes through if the comment hasn't changed since the job read it, so an edit made mid-job is never overwritten.
- The job resumes at startup after a crash, since the keys show what's left.
- A plugin that fails to load, or no longer fits the running version of Discuss, never triggers a re-render. Its stored output stays, and the dashboard says why the plugin isn't running.
- Comments written before Discuss kept the commenter's Markdown hold HTML in `content_raw`. They're skipped.

## Moderation and spam

`beforeSave` runs on new comments and on edits, so a spammer can't post something clean and edit the spam in later.

Core gains two things in phase 1, because a spam verdict needs somewhere to go.

- **A hold-for-review mode per site.** Comments a plugin marks `pending` or `spam` wait in the dashboard, and the dashboard gets a spam view.
- **A status in the response to a new comment.** The widget then tells the commenter their comment is awaiting moderation, instead of it silently not appearing.

The Akismet plugin needs the commenter's IP address, user agent, and referrer. Core keeps them with the comment until it's moderated, so the plugin can report a moderator's decision back to Akismet, and then deletes them. The plugin's settings, and the docs, say plainly that this data is sent to Automattic and has to be mentioned in the site's privacy policy.

A check over the network gets about two seconds. Only a couple of checks run at once, and after a few failures in a row the plugin is skipped for a minute. When a check fails or times out, the comment is held for review by default, never published.

## Settings

A plugin lists its settings in its manifest (an Akismet key, for example). The dashboard draws the form, and core stores the values per site. A setting marked `secret` is encrypted with `encrypt.js`, the same way SMTP passwords are, and it's never sent back to the browser. Discuss refuses to save a secret setting when `ENCRYPTION_KEY` isn't set.

## Styles

A plugin can ship CSS. It's checked when Discuss loads the plugin, and anything outside a strict set of rules is rejected, not rewritten.

- Selectors start with `.discuss-<plugin>-` and use only a short list of pseudo-classes. No `:has`, `:is`, `:where`, `:not`, attribute selectors, or escapes.
- The only at-rules are `@media` and `@font-face`, with font families named `discuss-<plugin>-`. No `@import`, `@keyframes`, or `@property`.
- `url()` only points at a font file in the plugin's own folder, which Discuss serves. A font is then fetched only when a character needs it, instead of riding inside the stylesheet as a `data:` URL on every page. Temml's math font is the reason fonts are allowed at all.

Core joins the CSS of the plugins a site has turned on into one file with a content hash in its name, served with a long cache lifetime. The widget's config response carries its address, so the widget can load it at the same time as the comments. Plugin CSS has its own size budget, separate from the widget's. The widget's root element gets `contain: layout paint`, so nothing inside it can draw over the host page.

## Phase 2, the engagement plugin

Likes and reactions come as an official engagement plugin. It's the first plugin that puts something interactive in the widget, so it brings three new pieces.

- **Slots.** A plugin fills a named place in each comment (for now, the row of buttons under it) with HTML that core sanitises. Slot HTML lives in its own table, joined into the thread query, so a click doesn't rewrite the whole comment row and reads stay one query.
- **Buttons.** Buttons in a slot carry a `data-discuss-action` attribute. When a reader presses one, the widget posts to `/api/plugins/<plugin>/<button>` without cookies, and Discuss calls the plugin's `onButton(input, ctx)`. Core checks that the comment belongs to the calling site and is approved, that the plugin is on for that site, and that the button is declared in the manifest. It applies a rate limit per IP address and per comment. The response is JSON, with the slot's data for anyone building their own client and its HTML for the default widget.
- **Storage.** A plugin gets a private key-value store per site and per comment, with an atomic increment for counts. Data a plugin wants in the public API goes in a separate, size-capped `plugins` field on each comment, under the plugin's name. Anything in the private store is never shown.

Removing a plugin keeps its data. Deleting the data is a separate action that shows how much will be deleted.

Since v0.8.0 the core widget is about 10 KB, and a test holds it under 10.75 KB. What a plugin adds is loaded separately, only on threads that use it, and doesn't count against that budget, but each plugin is reviewed for what it costs. Issue #20 moved the widget from inline styles to classes in v0.8.0, so slots and buttons are styled with classes from the start.

## Phase 3, the index and installing from the dashboard

### Installing

The dashboard gets a Plugins page that lists the official plugins and the plugins in the index, each with its description and everything its manifest declares.

- Only the server's owner can install, update, or remove a plugin. Site admins can turn installed plugins on and off for their own sites.
- Installing downloads the file, checks it against the signed index, and saves it. Discuss then finishes the requests it's handling and restarts, so the new code loads into a fresh process. Node can't unload a module, so loading new versions into a running process would leak memory with every update. A restart takes a second or two, on a rare action.
- Plugin files are stored in `discuss.db`, with a copy on disk in `PLUGINS_DIR`, which defaults to a folder next to the database. Backing up `discuss.db` then backs up the plugins too, and a restored database rebuilds the disk copies. The hash is checked every time a plugin loads.
- A plugin that doesn't fit the running version of Discuss doesn't load. Its stored output and data stay, the Plugins page says why, and a moderation plugin's site falls back to holding comments for review.

### The index

The index is a list of every reviewed plugin version, published from a `discuss-plugins` repository that holds the index and its review checks. Each entry has the plugin's name, version, source repository, the commit that was reviewed, the release file's address, the file's SHA-256 hash, and the manifest. Files come from GitHub releases.

The index is signed with an Ed25519 key that belongs to the Discuss project, and Node's own `crypto` module checks the signature against the exact bytes of the file.

- The private key never touches GitHub. It's kept encrypted on the maintainer's machine, with an offline backup, and the next key is kept separately. Discuss ships with both public keys, and the index can announce that the next key replaces the current one, so a key can be replaced without waiting for everyone to upgrade.
- The index carries a serial number that only goes up, and servers refuse an index older than the last one they saw. That stops an old copy being served to bring back a withdrawn plugin.
- It also carries an expiry date, which only stops new installs. Plugins that are already installed keep running.
- Servers fetch the index once a day and when the Plugins page opens, and keep the last good copy. If the index can't be fetched, installed plugins keep running and new installs wait.

### Getting a plugin into the index

1. The author publishes the plugin's source in a public GitHub repository named `discuss-plugin-<name>`, tagged with the `discuss-plugin` topic, and makes a release with the built file.
2. The author opens a pull request to `discuss-plugins` adding the entry.
3. CI checks the file against its hash, rebuilds it from the named commit and lockfile and checks the result is identical, and runs `discuss-plugin check`. CI never runs plugin code with write access to the repository.
4. A maintainer reads the plugin's own source and its manifest. A new plugin gets a full read. An update gets a read of what changed since the last reviewed version.
5. After merging, the maintainer signs the new index and publishes it.

`discuss-plugin check` rejects things a reviewer could miss. That covers `eval`, `new Function`, `vm`, `child_process`, Node's own modules, dynamic `import()`, WebAssembly, binary files, and direct network calls outside the HTTP client core provides. It also checks the manifest against what the plugin exports, and the CSS against the rules above. Third-party plugin files are capped at 1 MB.

The index records the GitHub account behind each plugin. A change of owner gets a full review, like a new plugin.

A plugin that turns out to be harmful is marked as withdrawn. Servers stop calling its hooks at their next index fetch, keep the comments it already rendered, and tell the owner what happened and which secrets to change. The rules for getting into the index, being withdrawn, and changing owners are published in `discuss-plugins` before anyone submits a plugin.

### Plugins outside the index

A plugin that isn't in the index loads only from a folder on the server, and only when `DISCUSS_ALLOW_UNLISTED_PLUGINS=true` is set. The dashboard can't install one, and shows a warning on it for as long as it's installed, because nobody has reviewed that code and it runs with the server's full access. `DISCUSS_PLUGIN_DEV`, which reloads a plugin from its folder as you edit it, is refused when `NODE_ENV` is `production`. A plugin on disk can't take the name of an official or indexed plugin.

## Trust

A plugin runs inside the Discuss server with the same access as core. The API gives plugins no way to skip the sanitiser or touch core's tables, and review checks that they don't. Neither is enforced while the code runs. Review, reproducible builds, and the automated checks lower the odds of a harmful plugin getting through. They can't contain one that does.

## The plugin file and its manifest

A plugin release is a single JavaScript file, an ES module with its dependencies bundled in and nothing minified. Its CSS is a string inside the same file. One file means one hash to check, nothing to install, and nothing that can change after review.

The manifest lives in the plugin's repository as `discuss-plugin.json`. It's copied into the index at review, so the dashboard can show what a plugin does without loading it.

```json
{
  "name": "math",
  "version": "1.0.0",
  "api": 1,
  "description": "TeX math in comments, rendered to MathML.",
  "declares": {
    "hooks": ["renderMath"],
    "tags": ["math", "semantics", "mrow", "mi", "mn", "mo", "msup", "msub", "mfrac", "msqrt", "mtext"],
    "attributes": { "math": ["display"], "mo": ["stretchy", "lspace", "rspace"], "*": ["mathvariant"] },
    "classes": [],
    "hosts": []
  },
  "settings": []
}
```

`api` is the version of the plugin API the plugin was written for. It's a plain number, separate from Discuss's own version, and it only goes up when a hook actually changes. Discuss lists the API versions it supports, so a Discuss release that doesn't change the API doesn't touch any plugin. While the API is experimental its version is 0. Every breaking change gets a "Plugin API" section in the changelog with a before-and-after example, and the previous version keeps working for at least one release.

## Making plugins pleasant to write

These arrive with phase 3, and the official plugins use them first.

- `npm create discuss-plugin` sets up a plugin with a manifest, a pinned build, an example hook, and tests.
- A test kit runs a plugin's hooks against a fake `ctx`, and renders a comment through the real pipeline with the plugin on. It ships with a set of awkward comments (prices with dollar signs, nested code fences, huge inputs, attempts at HTML injection) that every render plugin is tested against.
- In development, the dashboard shows a render playground that displays the final HTML and what the sanitiser removed. Silently stripped output is the commonest first bug.
- The dashboard shows each plugin's status, its version, its last error, and how long its hooks take.
- The plugin kit ships JSDoc types, so editors autocomplete every hook. Authors can write in TypeScript if they like, since the build bundles it anyway.
- Pull requests to the index get a status label, and the docs say how long a review usually takes.

## Licences

Discuss's server is licensed under AGPL-3.0, and plugins load into the same process. So plugins must use a licence compatible with AGPL-3.0, such as MIT, Apache 2.0, or the AGPL itself, and their source has to be public. The plugin kit is MIT licensed.

## The first plugins

| Plugin | Phase | Library | What it tests |
|---|---|---|---|
| Math | 1 | [Temml](https://temml.org), which renders TeX to MathML. Current browsers show MathML without scripts, though it looks best with a math font, so the plugin ships Temml's small font as a `data:` URL in its CSS. | `renderMath`, sanitising each fragment, site settings. |
| Code | 1 | [Shiki](https://shiki.style), with the grammars VS Code uses. Its output uses classes instead of inline styles, so a site's CSS can theme it. | `renderCode`, plugin CSS, large plugin files, and the limits on rendering. |
| Akismet | 1 | Akismet's REST API. | `beforeSave`, `afterModerate`, secret settings, outgoing requests, and failing safely. |
| Engagement | 2 | None. Likes and a small set of reactions. There are no downvotes. | Slots, `onButton`, storage, and public plugin data. |

## Not covered here

- Plugins that run JavaScript in the widget.
- Running plugins in a worker thread or a sandbox. Hooks take and return plain data, which leaves room to add one if plugins ever need it.
- Updating Discuss itself from the dashboard.
- Sign-in with other accounts, analytics, and webmentions.
- Paid plugins.

## What WordPress taught us

WordPress has run the largest plugin directory on the web for two decades, and a lot of this design answers something that went wrong there.

| What went wrong in WordPress | What Discuss does |
|---|---|
| Plugins hold almost every vulnerability. [Patchstack](https://patchstack.com/whitepaper/state-of-wordpress-security-in-2026/) counted 11,334 new WordPress vulnerabilities in 2025, about 91% of them in plugins. | Core does the sanitising, the escaping, and the scoping to a site. The API gives plugins no way around any of it, and review checks they don't try. |
| Attackers took over plugin authors' accounts and [pushed backdoored updates](https://www.wordfence.com/blog/2024/06/developer-accounts-compromised-due-to-credential-reuse-in-wordpress-org-supply-chain-attack/) in June 2024, and others bought plugins outright and backdoored the next release. | Every version is reviewed, the build has to be reproducible, a change of owner means a full review, and the index is signed with a key that isn't on GitHub. |
| Plugins kept settings in options that load on every page view, and sites slowed down as plugins piled up. | Plugins run when comments are written. Nothing a plugin does adds work to showing a thread. |
| Uninstalling a plugin left its data behind, or deleted it by surprise. | Removing a plugin keeps its data, and deleting the data is a separate, explicit action. |
| Hooks are named with plain strings, so a typo fails silently, and plugins fight over run order with ever larger priority numbers. | Hook names are checked when a plugin loads, and no hook depends on the order plugins run in. |
| Plugins add their CSS and JavaScript to every page, whether or not the page uses them. | Plugins add no widget JavaScript, and their CSS loads only on sites that turned them on. |
| The admin fills up with notices, nag banners, and upgrade prompts. | A plugin's only place in the dashboard is its settings form, which core draws. |
| WordPress has to keep old hooks working forever. | The API stays experimental until it has proven itself, and its version only changes when a hook does. |
| In 2024 a dispute ended with WordPress.org taking over a popular plugin's listing, and authors learned the directory's rules could change overnight. | The index's rules are written down and published before anyone submits a plugin. |

## Open questions

- Should slots start with the row of buttons under a comment only, or also offer a place next to the commenter's name?
- How does a reader's own reaction show as pressed, when slot HTML is the same for everyone? Probably the widget marks it from local storage, but that's undecided.
- Which GitHub accounts, besides the maintainer's, can review and sign the index? One key holder means no plugin security fix ships while that person is away.
