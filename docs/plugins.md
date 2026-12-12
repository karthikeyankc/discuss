# Writing a plugin

Plugins add features to Discuss without making every server carry them. A site owner turns each plugin on for each site, in the dashboard under Site Settings and then Plugins.

The plugin API is experimental. Its version is 0, and hooks can still change between releases. Every change is listed in the changelog under "Plugin API", with an example of the old and new form. The reasons behind the design are in [design/plugins.md](design/plugins.md).

## What a plugin can do today

Plugins run on the server, when a comment is saved, never when it's read. A math plugin turns TeX into MathML when the comment is saved, and the result is stored with the comment, so showing a thread stays one database query whatever plugins are on. Plugins never send JavaScript to the widget.

| Hook | When Discuss calls it | What it gets | What it returns |
|---|---|---|---|
| `renderMath` | Saving a comment with math in it, once for each piece of math. | `{ tex, display }`. `display` is true for `$$…$$`. | HTML for that piece of math. |
| `renderCode` | Saving a comment with a fenced code block, once for each block. | `{ code, lang, info }`. `info` is the whole line after the fence, such as `js title="app.js"`. | HTML for the inside of the block. Discuss writes the `<pre><code>` around it. |
| `beforeSave` | Saving a visitor's new or edited comment, after it's rendered. | `{ comment, request, isEdit }`. See [Checking comments](#checking-comments). | A verdict, `{ verdict, reason, message }`. |
| `afterModerate` | A moderator approving, holding, or marking a comment as spam, or taking it out of spam. | `{ action, comment, request }`. | Nothing. |

Only one plugin per site can use `renderMath`, and the same goes for `renderCode`. Any number can use `beforeSave` and `afterModerate`.

Math is written `$…$` inline and `$$…$$` for a block. An opening `$` can't be followed by a space, a closing `$` can't come after a space or before a digit, and `\$` is a plain dollar sign, so "it costs $5 and $10" stays text. Math is only recognised on a site with a math plugin on.

## Your first plugin

This walks through a small plugin that holds a comment for review when it has too many links. It needs no packages and takes about fifteen minutes.

### 1. Run Discuss on your machine

```bash
git clone https://github.com/karthikeyankc/discuss.git
cd discuss
npm install
cp .env.example .env
npm run setup
```

`npm run setup` asks for an admin username, email, and password.

### 2. Make the plugin's folder

Plugins you're developing live outside the Discuss folder. Make a folder for them, and one inside it for this plugin. The inner folder's name is the plugin's name.

```
discuss-plugins/
└── link-limit/
    ├── discuss-plugin.json
    └── index.js
```

`discuss-plugin.json` says what the plugin is and what it may do.

```json
{
  "name": "link-limit",
  "title": "Link limit",
  "version": "1.0.0",
  "api": 0,
  "license": "MIT",
  "description": "Holds a comment for review when it has more links than you allow.",
  "author": { "name": "Your name", "url": "https://example.com" },
  "declares": { "hooks": ["beforeSave"] },
  "settings": [
    {
      "key": "maxLinks",
      "label": "Most links in one comment",
      "type": "select",
      "options": ["0", "1", "2", "5"],
      "default": "2",
      "section": "Limits",
      "help": "A comment with more links than this waits for your approval."
    }
  ]
}
```

`index.js` exports one function for each hook it declares. `beforeSave` gets the comment and returns a verdict.

```js
export function beforeSave({ comment }, ctx) {
    const links = (comment.html.match(/<a\s/g) || []).length;
    const max = Number(ctx.settings.maxLinks);
    if (links > max) {
        return { verdict: 'pending', reason: `Has ${links} links, more than ${max}` };
    }
    return { verdict: 'allow' };
}
```

`comment.html` is the comment as it will be shown, so links written in Markdown and pasted addresses are both counted. Discuss doesn't turn a bare `example.com` into a link, so neither is counted.

### 3. Start Discuss with your plugins

```bash
DISCUSS_PLUGIN_DEV=/path/to/discuss-plugins npm run dev
```

The terminal names any plugin that failed to load and says why. Discuss reloads its own code when it changes, but not your plugin's, so stop it and start it again after you edit the plugin.

### 4. Try it

1. Open `http://localhost:3000/admin`, sign in, and add a site with the domain `localhost`.
2. Open the site's settings, then Plugins. Link limit is listed with a Community badge. Install it, and its page opens with the setting under Limits.
3. Open `http://localhost:3000/test.html` in a private window, so you aren't signed in, because the site owner's own comments are never checked.
4. Post a comment with three links. The widget says it's waiting for approval, and the dashboard's inbox shows it as pending with the reason "Has 3 links, more than 2".

### 5. Test it

A hook is a plain function, so a test calls it with a `ctx` you make yourself. Put this in `link-limit.test.js` beside the plugin's folder and run `node --test link-limit.test.js`.

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { beforeSave } from './link-limit/index.js';

const ctx = { settings: { maxLinks: '2' } };
const comment = html => ({ comment: { content: '', html }, request: {}, isEdit: false });

test('a comment within the limit is allowed', () => {
    assert.deepEqual(beforeSave(comment('<p><a href="https://a.example">a</a></p>'), ctx), { verdict: 'allow' });
});

test('a comment over the limit waits for review', () => {
    const html = '<p>' + '<a href="https://a.example">a</a> '.repeat(3) + '</p>';
    assert.deepEqual(beforeSave(comment(html), ctx), { verdict: 'pending', reason: 'Has 3 links, more than 2' });
});
```

A plugin that calls a service gets `ctx.http` instead of `fetch`. In a test, pass a function that records the request and returns a `Response`. `test/akismet.test.js` does this for the Akismet plugin.

### 6. Share it

For now a plugin reaches other sites in one of two ways.

- **As an official plugin.** Open a pull request that adds its folder to `plugins/`, as [Official plugins](#official-plugins) describes. It ships with Discuss, marked Official.
- **As your own.** Publish the folder anywhere, and a site owner can run it with `DISCUSS_PLUGIN_DEV` outside production. Installing community plugins from the dashboard comes later, once there's a reviewed and signed plugin index.

## Checking comments

`beforeSave` decides what happens to a visitor's comment. It gets the comment and the request that sent it.

| Field | What it is |
|---|---|
| `comment.content` | The comment's Markdown, as the commenter wrote it. |
| `comment.html` | The comment as it will be shown, already sanitised. |
| `comment.name`, `comment.email` | What the commenter entered. The email can be empty. |
| `comment.postUrl`, `comment.permalink` | The page's path, and its full address on the site. |
| `comment.parentId` | The comment it replies to, or `0`. |
| `request.ip`, `request.userAgent`, `request.referrer` | The commenter's IP address, browser, and the page they came from. |
| `isEdit` | True when the commenter is editing a comment they already posted. |

It returns one of four verdicts.

| Verdict | What happens |
|---|---|
| `allow` | The comment is published. |
| `pending` | The comment waits in the dashboard for a moderator. |
| `spam` | The comment goes to the dashboard's Spam view, and nobody is emailed about it. |
| `reject` | The comment isn't saved, and the commenter sees `message`. |

`reason` is a short note for the moderator, shown with the comment in the dashboard, and is cut at 200 characters. `message` is cut at 300.

Discuss runs every `beforeSave` plugin at once and keeps the strictest verdict, counting its own checks too, such as blocked words and holding every comment for review. The widget tells the commenter when their comment is waiting for approval. The site owner's own comments are never checked. A check that throws, runs out of time, or returns something other than a verdict holds the comment for review, so a comment is never published unchecked because a plugin failed.

`afterModerate` hears about a moderator's decision, so a spam service can learn from it. `action` is `approve`, `hold`, `spam`, or `not-spam`. `comment` has the same fields as above, plus `id` and `createdAt`, and `request` has what was stored when the comment was posted. It runs in the background after the decision is saved, and what it returns is ignored.

The commenter's IP address, browser, and referrer are read only on a site with a `beforeSave` or `afterModerate` plugin on, and kept with the comment only on a site with an `afterModerate` plugin on. Discuss deletes them once the comment is published or deleted, or after 30 days. A comment in spam or waiting for review keeps them until then, since a moderator may still reverse a decision. The dashboard never shows them.

## Plugin files

A plugin is a folder with two files.

```
my-plugin/
├── discuss-plugin.json
└── index.js
```

`discuss-plugin.json` describes the plugin.

```json
{
  "name": "math",
  "version": "1.0.0",
  "api": 0,
  "license": "AGPL-3.0-only",
  "description": "TeX math in comments, rendered to MathML.",
  "declares": {
    "hooks": ["renderMath"],
    "tags": ["math", "semantics", "mrow", "mi", "mn", "mo", "msup", "msub", "mfrac", "msqrt", "mtext"],
    "attributes": { "math": ["display"], "mo": ["stretchy", "lspace", "rspace"], "*": ["mathvariant"] },
    "classes": []
  },
  "settings": []
}
```

- `name` uses lowercase letters, digits, and hyphens, and matches the folder's name.
- `title` is the name the dashboard shows, such as `Akismet`. It's optional, and the `name` is shown without it.
- `api` is the plugin API version the plugin was written for, which is `0`.
- `license` is `AGPL-3.0-only` or `MIT`, and Discuss won't load a plugin that names anything else. See [Licences](#licences).
- `declares.hooks` lists every hook the plugin exports. Discuss checks the list against what `index.js` exports when it loads the plugin, so a misspelt hook fails loudly instead of never being called.
- `declares.tags`, `declares.attributes`, and `declares.classes` list the HTML the plugin's output may contain. See below.
- `declares.hosts` lists the hostnames the plugin may call over HTTPS, if it needs any.
- `author` is a name, or `{ "name": "…", "url": "https://…" }`. The dashboard shows it under the description.
- `homepage` is an `https://` address for the plugin's documentation. The dashboard's Help button opens it.
- `icon` is an image file in the plugin's folder, such as `icon.svg`, shown in the plugin's square tile in the dashboard. Design it yourself. Use `.svg`, `.png`, or `.webp`, up to 64 KB, at least 96 by 96 pixels, with your own background, since the dashboard rounds the corners. Without one, the tile shows the first letter of the plugin's title.
- `banner` is an optional header image in the same formats, up to 512 KB, shown across the top of the plugin's page. It's shown at a 3 to 1 ratio, so 1200 by 400 pixels works well.
- `stage` is `alpha`, `beta`, or `experimental` for a plugin that isn't ready for everyone, and the dashboard shows it as a badge.
- `style` is the name of the plugin's stylesheet, such as `style.css`, if it has one. See [Stylesheets and fonts](#stylesheets-and-fonts).
- `settings` lists what a site owner can set in the dashboard. See below.

`index.js` is an ES module that exports one function for each hook. A hook can be async, and it always gets the hook's input and a `ctx`.

```js
import temml from 'temml';

export function renderMath({ tex, display }, ctx) {
    return temml.renderToString(tex, { displayMode: display, trust: false, maxExpand: 1000 });
}
```

It can also export `setup(ctx)`, which runs once before its first hook, and `dispose()`, which runs when Discuss shuts down.

## ctx

Every hook gets the same `ctx`.

| Field | What it is |
|---|---|
| `ctx.site` | The site the comment belongs to, as `{ id, domain, name }`. |
| `ctx.settings` | This plugin's settings for that site, with secrets decrypted. |
| `ctx.log` | `info`, `warn`, and `error`, which print with the plugin's name in front. |
| `ctx.http` | `fetch` for the hosts in `declares.hosts`, over HTTPS only. It's the only way a plugin should reach the network. |
| `ctx.signal` | An `AbortSignal` that fires when the hook runs out of time. |

`setup(ctx)` gets the same fields except `site` and `settings`, since it isn't tied to one site.

## What your HTML can contain

Discuss sanitises every piece of a plugin's output on its own, keeping only what the manifest declares. A commenter still can't write any of it, because the comment itself was already sanitised with Discuss's own list.

What a manifest can ask for is limited to a fixed set.

- **Tags**: `span`, `b`, `i`, `em`, `strong`, `sub`, `sup`, `br`, `mark`, `del`, `ins`, and the MathML presentation elements (`math`, `semantics`, `annotation`, `mrow`, `mi`, `mn`, `mo`, `ms`, `mtext`, `mspace`, `msup`, `msub`, `msubsup`, `mfrac`, `msqrt`, `mroot`, `mover`, `munder`, `munderover`, `mtable`, `mtr`, `mtd`, `mstyle`, `mpadded`, `mphantom`, `menclose`, `merror`, `mmultiscripts`, `mprescripts`, `none`).
- **Attributes**: `class`, `title`, `lang`, `dir`, `aria-hidden`, `aria-label`, `role`, and MathML's presentation attributes, such as `display`, `mathvariant`, `stretchy`, `columnalign`, and `scriptlevel`.
- **Classes** must start with `discuss-<your plugin's name>-`. List each one, or list `"*"` to allow any class with that prefix, which suits a highlighter with many token classes.

Nothing else gets through, whatever the manifest says. That rules out `style` (as a tag or an attribute), `id`, `name`, `href`, `src`, event handlers, `data-` attributes, `svg`, `foreignObject`, `annotation-xml`, `iframe`, `form`, and `input`. The text inside a forbidden element is removed with it. Silently stripped output is the most common first bug, so check what comes back.

## Stylesheets and fonts

A plugin's HTML can't carry `style` attributes, so its look comes from a stylesheet of its own. Name it in the manifest's `style` field. Discuss checks it when it loads the plugin, and a stylesheet that breaks a rule stops the plugin loading, with the reason in the dashboard.

- Every selector starts with one of the plugin's own classes, `.discuss-<your plugin>-`, and uses only those classes, element names, the combinators ` `, `>`, `+`, and `~`, and the pseudo-classes `:hover`, `:focus`, `:focus-visible`, `:active`, `:first-child`, `:last-child`, `::before`, `::after`, and `::selection`.
- The only at-rules are `@media` and `@font-face`, and a font's `font-family` starts with `discuss-<your plugin>-`.
- `url()` can only point at a `.woff2` or `.woff` font in the plugin's folder, up to 256 KB each. Discuss serves the font and rewrites the address.
- No `!important`, no `position: fixed` or `sticky`, and no backslash escapes. The stylesheet can be up to 32 KB.

Keep it to the rules your plugin's HTML actually uses. Discuss joins the stylesheets of every plugin a site has on into one minified file, compressed and cached for a year under a name that changes with its content. The widget asks for that file only when a comment in the thread uses one of the plugins' classes, so a thread without math or code never downloads it, and the page never waits for it.

The widget sets `color-scheme` to `dark` when the site's dark mode is on, and to `light` otherwise, so a stylesheet can give both colours at once with `light-dark()`.

```css
.discuss-code-keyword { color: light-dark(#d73a49, #ff7b72); }
```

A math plugin can bring a math font for devices that don't have one.

```css
@font-face {
  font-family: "discuss-math-latin-modern";
  src: url("latinmodern-math.woff2") format("woff2");
  font-display: swap;
}
.discuss-math-block { font-family: "discuss-math-latin-modern", math; }
```

## Settings

Each setting has a `key`, a `label`, a `type`, and optionally a `default`, a `help` line, `required`, and a `section`.

Each installed plugin has its own page in the dashboard, under the site's settings, then Plugins. Settings are grouped under the heading of their `section`, in the order the manifest lists them, and settings without one go under "Settings". A plugin with a `required` setting that has no `default` installs turned off, and the dashboard asks the site owner to fill it in first.

| Type | What the dashboard shows |
|---|---|
| `text` | A text field. |
| `secret` | A password field. It's stored encrypted and never sent back to the browser, and Discuss won't save one unless `ENCRYPTION_KEY` is set. |
| `boolean` | A checkbox. |
| `select` | A dropdown. Add `options`, as a list of values or of `{ value, label }`. |

Changing a setting of a render plugin re-renders the site's comments, since the output might change. Secret settings don't count, since they shouldn't change how a comment looks.

## Limits

Each hook call gets 2 seconds. A render hook that runs over, throws, or returns something that isn't a string leaves that piece as the commenter wrote it, and the comment is saved anyway. It's marked so a later re-render tries again. A `beforeSave` hook that fails holds the comment for review instead.

`beforeSave` and `afterModerate` usually call a service over the network, so each plugin runs at most two of them at once. After three failures in a row a plugin is skipped for a minute, and comments are held for review meanwhile instead of each one waiting for it to time out.

Discuss caps what reaches a plugin. Visitor comments are limited to 20,000 characters. One comment sends at most 50 pieces of math and 20 code blocks to render plugins, math pieces up to 2,000 characters, and only the first 10 KB of each code block. Pieces past those limits are shown as the commenter wrote them. A comment also has 3 seconds in all for its render hooks, and pieces left when time runs out are shown as written and tried again on a later re-render. Pieces are rendered one after another, with a pause every few so other requests aren't held up. Nothing can stop a hook that's stuck in a loop, so a plugin that parses untrusted input should set its own limits (Temml's `maxExpand`, for example).

## Installing and turning plugins on and off

A site owner installs a plugin for one site from the Plugins tab of its settings, and the plugin is turned on at once unless it needs setting up first. Uninstalling removes it from that site with all its settings, including secrets.

Turning a render plugin on or off, updating it, or changing one of its settings re-renders that site's comments in the background, in batches, with a pause between each so the server keeps answering readers. A comment edited meanwhile is never overwritten, and comments from before Discuss kept the commenter's Markdown are left alone. If a plugin a site uses fails to load, its stored output stays and the dashboard shows why it isn't running.

## Developing a plugin

[Your first plugin](#your-first-plugin) goes through this step by step. In short, put your plugin's folder inside a folder of your own and point `DISCUSS_PLUGIN_DEV` at that folder.

```bash
DISCUSS_PLUGIN_DEV=/path/to/my-plugins npm run dev
```

Discuss loads the plugins it finds there next to the official ones, marked "Community" in the dashboard. It refuses `DISCUSS_PLUGIN_DEV` when `NODE_ENV` is `production`, because nobody has reviewed that code and it runs with the server's full access. A plugin there can't take the name of an official one. Restart Discuss after changing a plugin.

The plugins Discuss uses in its own tests, in `test/fixtures/plugins/`, are small working examples, including ones that misbehave on purpose.

## Official plugins

Official plugins live in [`plugins/`](../plugins) in this repository and are marked Official in the dashboard. Every other plugin is marked Community. [`plugins/akismet`](../plugins/akismet) is a working example of `beforeSave` and `afterModerate`, and its tests in `test/akismet.test.js` show how to test a plugin without reaching the network. They go through review like any other change. Open a pull request that adds the folder, with tests in `test/` that run real comments through it. Include the awkward cases: prices with dollar signs, nested code fences, very long input, and attempts at HTML injection. A plugin that needs a library bundles a self-contained build of it in its own `vendor/` folder, with the library's licence, and imports it the first time it's needed, so a server where no site uses the plugin never loads it. The math plugin does this with Temml. Name the library and its version in the plugin's README, and say why you need it in the pull request.

## Licences

A plugin is licensed under the AGPL-3.0 or the MIT License, and its author chooses which. Plugins run in the same process as the Discuss server, which is under the AGPL-3.0, and both licences work with it. Name the licence in the manifest's `license` field, as `AGPL-3.0-only` or `MIT`.

- **AGPL-3.0.** Anyone who runs a changed copy of the plugin for other people has to share their changes. The repository's `LICENSE` file covers it, so the folder needs no licence file of its own.
- **MIT.** Anyone can reuse the plugin's code, even in closed software, as long as the notice comes along. Put a `LICENSE` file in the plugin's folder with the MIT text and your own copyright line, such as `Copyright (c) 2026 Your Name`. Discuss won't load an official MIT plugin without it.

You keep the copyright on your plugin either way, and the dashboard shows the licence beside your name.
