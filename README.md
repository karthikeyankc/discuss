<div align="center">
  <img src="public/logo.png" alt="Discuss comment system" width="480" />
  <p>Discuss is an ultra-lightweight, fast, open-source comment system. A customisable 10 KB widget, threaded replies, an admin dashboard with moderation and spam controls, multi-site support, and plugins. Works on Hugo, Jekyll, Eleventy, Astro, WordPress, or any site. A self-hosted, private alternative to Disqus, giscus, Isso, and Remark42.</p>
  <p>
    <img src="https://img.shields.io/github/actions/workflow/status/karthikeyankc/discuss/ci.yml?branch=main&label=CI" alt="CI">
    <img src="https://img.shields.io/badge/unit_tests-367%20passing-brightgreen" alt="Unit Tests">
    <img src="https://img.shields.io/badge/browser_tests-142%20passing-brightgreen" alt="Browser Tests">
    <img src="https://img.shields.io/badge/coverage-84%25-brightgreen" alt="Coverage">
    <a href="#license"><img src="https://img.shields.io/badge/licence-AGPL--3.0%20server%2C%20MIT%20widget-blue" alt="Licence: AGPL-3.0 server, MIT widget"></a>
    <img src="https://img.shields.io/github/v/tag/karthikeyankc/discuss?label=version" alt="Version">
  </p>
  <p><a href="https://karthikeyankc.github.io/discuss/">Website and live demo</a> · <a href="#quick-start">Deploy in one command</a></p>
  <img src="docs/screenshot.png" alt="Discuss screenshot" width="720" />
</div>

---

## Table of contents

- [Features](#features)
- [Bundle size](#bundle-size)
- [Quick start](#quick-start)
- [Embedding](#embedding)
  - [Basic embed](#basic-embed)
  - [Unstyled embed](#unstyled-embed)
  - [Stable thread keys](#stable-thread-keys)
  - [Programmatic options](#programmatic-options)
  - [Cross-origin setup](#cross-origin-setup)
  - [Local development](#local-development)
  - [Comment editing](#comment-editing)
- [Customisation](#customisation)
  - [CSS custom properties](#css-custom-properties)
  - [Colours, title, and icons](#colours-title-and-icons)
  - [Widget HTML structure](#widget-html-structure)
  - [Example stylesheet](#example-stylesheet)
- [Plugins](#plugins)
- [Configuration](#configuration)
- [Email notifications](#email-notifications)
  - [Choosing a provider](#choosing-a-provider)
  - [Gmail setup](#gmail-setup)
  - [Resend setup](#resend-setup)
  - [Postmark setup](#postmark-setup)
- [Deployment](#deployment)
  - [One-command install](#one-command-install)
  - [Cloud providers](#cloud-providers)
  - [Behind your own web server](#behind-your-own-web-server)
  - [Coolify](#coolify)
  - [Manual install](#manual-install)
- [Importing comments](#importing-comments)
- [Upgrading](#upgrading)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)

---

## Features

| Feature | Description |
|---|---|
| **Ultra-lightweight embed** | A `<link>` and a `<script>`. No npm, no bundler, nothing to install on the host page. `client.js` is 5.2 KB gzip and `client.css` is 5.4 KB gzip, about 10.6 KB in total, and Discuss serves both compressed. |
| **SQLite, no database server** | Everything lives in a single file on your machine. Nothing to provision, nothing to pay for, trivial to back up. |
| **Markdown** | Bold, italic, code blocks, lists, blockquotes, and images from `https://` links. Rendered server-side and sanitised. |
| **Nested replies** | Threaded conversations up to three levels deep, with collapsible thread lines. |
| **Spam protection** | Honeypot field catches bots silently. Blocked words hold matching comments for review, and a site can hold every comment. The official Akismet plugin files spam in its own view and tells Akismet when you disagree with it. All of it is set per domain. |
| **Email notifications** | Get notified when a new comment arrives or when someone replies. Visitors who left an email get a short notice when someone replies to them, with a link to the thread. SMTP passwords are stored encrypted (AES-256-GCM). |
| **Admin dashboard** | Approve, hold, pin, edit, and delete comments, with Pending and Spam views. Search across all threads, and run several sites from one install. Everything is at `/admin`. |
| **Plugins** | Each site installs the plugins it wants from the dashboard, and each gets a settings page of its own. Plugins run when a comment is saved, so they add nothing to the widget. The official plugins check comments with Akismet and render TeX math. See [Plugins](#plugins). |
| **Rate limits** | Each visitor can post 5 comments a minute and 30 an hour, and names, thread keys, and comment sizes have limits. |
| **Full customisation** | Every colour, border, and surface is a CSS variable. Swap the widget's icons with your own SVGs, or hide them. Override the form title. Skip `client.css` entirely and write your own styles from scratch. |
| **Gravatar with initials fallback** | Shows a commenter's Gravatar if they have one. Falls back to a clean initial avatar if they don't. |
| **Import from Disqus and WordPress** | Upload a Disqus or WordPress export in the dashboard, and your old comments come across with their replies, dates, and pages. See [Importing comments](#importing-comments). |
| **Stable thread keys** | Threads are keyed by the page's path, separately for each site. Set `data-url` to a key that never changes, and a thread survives URL changes. |
| **Comment editing** | Authors can edit their own comments within 15 minutes of posting. Edits are inline with no page reload required. The edit token is stateless: the server derives it from an HMAC-SHA256 of the comment ID and timestamp, so nothing extra is stored in the database. The token lives in memory only, so reloading the page clears it. |
| **Open source** | The server is AGPL-3.0, and the widget you embed is MIT. Free to use, self-host, and modify. |

---

## Bundle size

| File | Raw | Gzip |
|---|---|---|
| `client.js` | 16.64 KB | 5.05 KB |
| `client.css` | 27.51 KB | 5.42 KB |
| **Total** | **44.15 KB** | **10.47 KB** |

Run `npm run bundle-size` locally to check current sizes after a build.

`client.css` carries only the design-system rules the widget uses. The build drops every rule whose classes never appear in `src/client/`, then minifies the result. Discuss serves `client.js` and `client.css` brotli- or gzip-compressed, from copies made at build time, so they arrive compressed even when nothing in front of Discuss compresses. Browsers cache them for an hour, then use the cached copy while checking for a new one in the background for up to a week.

---

## Quick start

On a fresh Debian or Ubuntu server, one command installs Discuss and serves it over HTTPS. Point your domain's DNS at the server first:

```bash
curl -fsSL https://github.com/karthikeyankc/discuss/releases/latest/download/install.sh | sudo DOMAIN=comments.example.com bash
```

Then open `https://comments.example.com/admin`, sign in with the admin you created at the end of the install, register your site, and copy the embed snippet. [Deployment](#deployment) lists the other ways to run it, and the providers it works on.

To try it on your own computer instead:

```bash
git clone https://github.com/KarthikeyanKC/discuss.git
cd discuss
npm install --production
cp .env.example .env  # set JWT_SECRET at minimum
npm run setup         # create your admin account
npm start             # server starts on port 3000
```

Visit `/admin` to log in, register your first domain, and grab your embed snippet.

For local development use `npm run dev` instead. It restarts on file changes.

When you're ready to run it in production, see [Deployment](#deployment).

---

## Embedding

There are three ways to embed the widget, depending on how much control you want. Most people start with the basic embed and never need anything else.

### Basic embed

Go to **Admin > Domains > Settings > Embed** and copy the snippet for your domain. Paste it into any page where you want comments to appear:

```html
<link rel="stylesheet" href="https://discuss.example.com/client.css">
<div id="discuss-comments"></div>
<script async src="https://discuss.example.com/client.js"></script>
```

`async` lets the page carry on loading while the script downloads, so a slow Discuss server never holds up your page. The script figures out the server URL from its own `src`, then pulls the domain's colour and settings automatically. Every page gets its own comment thread based on `window.location.pathname` with nothing else to configure.

### Unstyled embed

If you want full control over the look, skip the `<link>` tag entirely:

```html
<div id="discuss-comments"></div>
<script async src="https://discuss.example.com/client.js"></script>
```

The widget loads with no styles at all. Every element has a named class, so you have full control. Your stylesheet needs `.discuss-hidden { display: none; }` to hide closed reply forms, and a rule for `.discuss-collapsed` if you want folding a thread to hide its replies. See [Customisation](#customisation) for the list of CSS custom properties and an example stylesheet.

### Stable thread keys

By default the widget uses `window.location.pathname` as the thread's identifier. If you ever rename a URL, the comments under the old path become unreachable from the widget (they're still in the database, just disconnected).

Keys are separate for each site, so two sites on one Discuss server can each have their own `/about` thread.

To keep a thread when a URL changes, set the key yourself with the `data-url` attribute:

```html
<div id="discuss-comments" data-url="/posts/my-stable-slug"></div>
```

Pick a value that will never change: a post ID, a UUID, or a slug you're permanently committed to. `data-url` takes priority over `window.location.pathname`.

### Programmatic options

The snippet from your admin dashboard handles everything automatically for most sites. Use `new DiscussWidget({...})` when you need to override the thread key, the brand colour, or the form's appearance. Leave `async` off the script tag here, since the code after it needs the script to have run:

```html
<link rel="stylesheet" href="https://discuss.example.com/client.css">
<div id="discuss-comments"></div>
<script src="https://discuss.example.com/client.js"></script>
<script>
  new DiscussWidget({
    container: document.getElementById('discuss-comments'),
    serverUrl: 'https://discuss.example.com',
    postUrl: '/posts/my-post',
    primaryColor: '#2563eb',
  });
</script>
```

| Option | Default | Description |
|---|---|---|
| `container` | the `#discuss-comments` element | Element the widget renders into. A widget created this way replaces the automatic one, so the page loads comments once. If you load `client.js` after the page has finished loading, create the `#discuss-comments` element after the script runs, or the automatic widget starts first and the comments are fetched twice. |
| `serverUrl` | inferred from script `src` | URL of your Discuss server |
| `postUrl` | `window.location.pathname` | Thread key for this page |
| `primaryColor` | fetched from server | Brand colour for buttons and links, in any CSS form. A colour the browser can't read is ignored. |
| `domainId` | *(none)* | Required when posting from a cross-origin admin context |
| `darkSelector` | *(none)* | CSS selector that activates dark mode. When this selector matches an ancestor of the widget, the dark colour tokens are applied. Example: `'[data-theme="dark"]'` or `'.dark'` |
| `title` | `'Leave a comment'` | Heading above the comment form |
| `placeholder` | `'Share your thoughts... (*markdown* supported)'` | Placeholder text for the comment textarea |
| `icons.name` | built-in person icon | Icon inside the name input. Pass any SVG string, or `''` to hide it |
| `icons.email` | built-in envelope icon | Icon inside the email input. Pass any SVG string, or `''` to hide it |
| `icons.submit` | built-in send icon | Icon inside the submit button. Pass any SVG string, or `''` to hide it |
| `remember` | `true` | Fill in a returning commenter's name and email. After a comment is posted, both are kept in the visitor's browser, in `localStorage` for your site, and never sent anywhere until the next comment. Pass `false` to turn it off, for example if your privacy policy doesn't cover it. |

See [Colours, title, and icons](#colours-title-and-icons) for examples of customising the form's appearance.

### Cross-origin setup

If your Discuss server is on a different domain from your site, register your site's domain in the admin dashboard under **Domains**. CORS is configured automatically per registered domain.

### Local development

To test comments on a local dev server, add it as an allowed origin:

1. Go to **Admin > Domains > Settings > General**
2. Under **Additional allowed origins**, add your local dev server:
   ```
   http://localhost:4321
   ```
3. Save. The widget on your local server can now fetch and post comments against your production domain record.

Origins are scoped to the domain they're added to, so an origin you add to `myblog.com` can't reach a different domain on the same Discuss instance.

### Comment editing

Authors can edit their own comments within 15 minutes of posting. An edit button appears next to the timestamp immediately after a comment is posted. Clicking it opens an inline edit form in place, reusing the same form styles as the create form.

**How the token works**

When a comment is created, the server returns a one-time edit token alongside the comment ID. The token is an HMAC-SHA256 of `"${id}:${created_at}"` signed with the server's `JWT_SECRET`. The server never stores it; it re-derives the expected token on each PATCH request and compares with `crypto.timingSafeEqual`. A token for comment 42 cannot authenticate a PATCH to comment 43 because the HMAC binds both the ID and the creation timestamp.

The token is held in memory on the widget instance. It is not written to `localStorage` or any cookie, so it is gone after a page reload. This is intentional: the 15-minute window is meant for quick typo fixes right after posting, not for indefinite revision.

The edit window is enforced server-side. If more than 15 minutes have elapsed since `created_at`, the PATCH returns `403` regardless of whether the token is valid.

---

## Customisation

The default styles are just a starting point. You can override individual tokens, restyle specific components, or skip `client.css` entirely and write your own from scratch.

Every rule in `client.css` is scoped with `:where(#discuss-comments)`, which keeps it off the rest of your page but adds no specificity, and none uses `!important`. So a plain class selector in your own stylesheet, loaded after `client.css`, wins.

```css
.discuss-comment-name { color: #b45309; }
.discuss-btn-primary { border-radius: 999px; }
```

### CSS custom properties

All colours, borders, and surfaces are CSS custom properties set on `#discuss-comments`. Override any of them from your own stylesheet and the whole widget picks up the change without you having to touch individual selectors.

**Text colours**

| Token | Default (light) | Role |
|---|---|---|
| `--text-primary` | `oklch(18.5% 0.008 250)` | Primary text |
| `--text-secondary` | `oklch(37.5% 0.016 250)` | Body text |
| `--text-tertiary` | `oklch(48.0% 0.020 250)` | Secondary / muted text |
| `--text-muted` | `oklch(58.5% 0.022 250)` | Placeholder, icon colour |
| `--text-subtle` | `oklch(71.0% 0.020 250)` | Disabled / placeholder |

**Surface colours**

| Token | Default (light) | Role |
|---|---|---|
| `--surface-base` | `#ffffff` | Primary surface (cards, inputs) |
| `--surface-inset` | `oklch(98.2% 0.004 250)` | Secondary surface (form footer) |
| `--surface-overlay` | `oklch(95.8% 0.008 250)` | Tertiary surface (hover states) |

**Border colours**

| Token | Default (light) | Role |
|---|---|---|
| `--border-default` | `oklch(84.5% 0.016 250)` | Default border |
| `--border-subtle` | `oklch(91.2% 0.012 250)` | Subtle border (thread lines, dividers) |
| `--border-control` | same as `--border-default` | Input / form element borders |
| `--border-button` | same as `--border-subtle` | Button borders |
| `--border-strong` | `oklch(71.0% 0.020 250)` | Elevated border (kbd shadow) |

**Accent colours**

| Token | Role |
|---|---|
| `--accent-fg` | Links, reply tags |
| `--accent-surface` | Reply tag fill |
| `--focus-ring` | Focus outline |
| `--on-primary` | Text on primary buttons |

**Primary scale**

`client.css` derives `--brand-50` through `--brand-900` from one colour, `--discuss-brand`, in OKLCH. Each shade keeps the brand's hue and gets a fixed lightness, so white text on the Post button stays readable (about 5:1 or better) whatever the colour. A very light brand, such as yellow, comes out as a deeper shade of itself on the button for that reason.

Set the colour on your page, in any CSS form, and the widget picks it up with no option at all:

```css
:root { --discuss-brand: #7c3aed; }
```

Because it's plain CSS, `var()` and `light-dark()` work, and a brand that changes in dark mode changes in the widget too. Browsers without relative colours (before Chrome 119, Firefox 128, and Safari 18) keep the default palette, with your colour on the button. To pick every shade yourself, set them after `client.css`:

```css
.discuss-root { --brand-600: #7c3aed; --brand-700: #6d28d9; }
```

**Dark mode**

The widget has no dark mode by default. If you use the script tag without a manual `new DiscussWidget()` call, set the selector as a data attribute on the container:

```html
<div id="discuss-comments" data-dark-selector=".dark"></div>
```

If you initialise manually, pass it as an option:

```js
new DiscussWidget({ darkSelector: '.dark' });
// or
new DiscussWidget({ darkSelector: '[data-theme="dark"]' });
```

When that selector matches an ancestor of the widget, the full set of dark colour tokens kicks in automatically. The widget injects a scoped `<style>` tag at runtime, so it works with any selector your site uses: class, attribute, or otherwise.

To override individual dark mode tokens on top of the defaults, target the same selector yourself in your stylesheet:

```css
[data-theme="dark"] #discuss-comments {
    --surface-base: #0d1117;
}
```

### Colours, title, and icons

**Brand colour**

The brand colour controls buttons, links, and focus rings. The easiest way to set it is through the admin dashboard under **Domains > Settings > Appearance**. It applies to all visitors automatically. To override it on a page, set `--discuss-brand` in your CSS (see Primary scale above), or pass `primaryColor` to `new DiscussWidget`, which takes any CSS colour, including `var(--your-colour)`:

```html
<script>
  new DiscussWidget({ primaryColor: '#7c3aed' });
</script>
```

**Form title**

The heading above the comment form defaults to "Leave a comment". Change it with the `title` option:

```html
<script>
  new DiscussWidget({ title: 'Join the discussion' });
</script>
```

**Placeholder**

The textarea placeholder defaults to `Share your thoughts... (*markdown* supported)`. Override it with the `placeholder` option:

```html
<script>
  new DiscussWidget({ placeholder: 'Leave a comment…' });
</script>
```

**Icons**

The name, email, and submit button each have a built-in SVG icon. Replace any of them with your own SVG string, or pass an empty string to hide the icon entirely:

```html
<script>
  new DiscussWidget({
    icons: {
      name:   '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="5"/><path d="M3 21a9 9 0 0 1 18 0"/></svg>',
      email:  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>',
      submit: '',  // hide the icon on the submit button
    }
  });
</script>
```

The SVG is injected directly into the DOM. Size it with `width` and `height` attributes on the SVG element, or target `.discuss-form-input-wrapper svg` in your stylesheet. When an icon is hidden, the input adjusts its padding automatically.

**Custom font**

The widget uses the system font stack by default. Point it at any font your page has already loaded:

```css
#discuss-comments {
    --discuss-font-family: 'Inter', sans-serif;
}
```

### Widget HTML structure

The widget's markup carries no inline styles, so every part can be styled from your stylesheet.

```
#discuss-comments
└── .discuss-root
    ├── .discuss-title                  ("Leave a comment")
    ├── .discuss-notice                 (shown after a post that waits for approval)
    ├── form.discuss-form               (the main form, see below)
    ├── .discuss-count                  ("3 Comments")
    └── .discuss-comment-row            (one per comment, id="comment-<id>")
        ├── .discuss-collapse-line
        │   └── .discuss-thread-line
        ├── .discuss-avatar .discuss-comment-avatar
        │   └── .discuss-avatar-initials .discuss-avatar-c0 … c7
        │       └── img.discuss-avatar-img   (gets .discuss-avatar-loaded once it loads)
        └── .discuss-comment-content
            ├── .discuss-comment-meta
            │   ├── .discuss-comment-name
            │   ├── .discuss-badge            (Author, Pinned)
            │   ├── .discuss-comment-edited
            │   ├── .discuss-comment-dot
            │   ├── .discuss-comment-date
            │   └── .discuss-collapse-btn
            └── .discuss-collapse-target
                ├── .discuss-comment-body     (the comment's HTML)
                ├── .discuss-comment-actions
                │   └── .discuss-action-btn   (Reply, Share, Edit)
                ├── .discuss-reply-form       (empty until Reply is pressed)
                └── .discuss-nested           (replies, three levels deep)

form.discuss-form
└── .discuss-form-container
    ├── .discuss-form-textarea
    └── .discuss-form-bottom
        ├── .discuss-form-inputs
        │   └── .discuss-form-input-wrapper   (name, then email)
        │       └── .discuss-form-input
        └── .discuss-form-actions
            └── .discuss-btn .discuss-btn-primary
```

| Class | Notes |
|---|---|
| `.discuss-comment-row` | Wraps one comment. Gets `.discuss-collapsed` when its thread is folded. |
| `.discuss-avatar-initials` | The initials behind the avatar, coloured by `.discuss-avatar-c0` to `.discuss-avatar-c7`. |
| `.discuss-avatar-img` | The Gravatar. Hidden until it loads, then `.discuss-avatar-loaded` shows it. |
| `.discuss-comment-name`, `.discuss-comment-date` | The commenter's name and the date. |
| `.discuss-comment-body` | The comment, rendered from Markdown and sanitised. |
| `.discuss-badge` | Author and Pinned labels, with `.discuss-badge-success` and `.discuss-badge-info`. |
| `.discuss-reply-tag` | The link to the comment a deep reply answers. |
| `.discuss-children-flat` | Replies past the third level, shown at the third level. |
| `.discuss-thread-line` | The line you click to fold a thread. |
| `.discuss-hidden` | Hides an element. The widget's JavaScript uses it, so keep it. |

The comment a shared link points at matches `.discuss-comment-row:target`. A site with a sticky header can set `--discuss-scroll-offset` to its height, so the comment isn't hidden under it.

### Example stylesheet

If you embed without `client.css`, here is a minimal starting point. Copy it, extend it, or replace it entirely.

> [!IMPORTANT]
> Don't remove or rename utility classes like `.discuss-hidden`. The widget's JavaScript uses them to show and hide elements at runtime.

<details>
<summary>Show example stylesheet</summary>



```css
#discuss-comments {
    font-family: system-ui, sans-serif;
    font-size: 1rem;
    line-height: 1.6;
    color: #1a1a1a;

    --text-primary:   #1a1a1a;
    --text-secondary: #333;
    --text-tertiary:  #555;
    --text-muted:     #777;
    --text-subtle:    #999;
    --surface-base:    #fff;
    --surface-inset:   #f5f5f5;
    --surface-overlay: #ececec;
    --border-default: #ccc;
    --border-subtle:  #e0e0e0;
    --border-control: #ccc;
    --border-button:  #ddd;
    --border-strong:  #aaa;
    --accent-fg: #0055cc;
    --accent-surface: #e8f0fe;
    --focus-ring: #0055cc;
    --on-primary: #fff;
    --brand-50:  #e8f0fe;
    --brand-400: #4d88ff;
    --brand-600: #0055cc;
    --brand-700: #0047b3;
    --brand-800: #003a99;
}

.discuss-comment-row {
    display: flex;
    gap: 0.75rem;
    margin-bottom: 1.5rem;
}

.discuss-avatar {
    width: 2rem;
    height: 2rem;
    border-radius: 50%;
    overflow: hidden;
    flex-shrink: 0;
}

.discuss-avatar img { width: 100%; height: 100%; object-fit: cover; }

.discuss-comment-content { flex: 1; min-width: 0; }

.discuss-comment-body {
    font-size: 0.9375rem;
    line-height: 1.65;
    color: var(--text-primary);
    margin: 0.25rem 0 0.5rem;
}

.discuss-comment-body p { margin: 0 0 0.5em; }
.discuss-comment-body p:last-child { margin-bottom: 0; }
.discuss-comment-body code {
    font-family: monospace;
    background: var(--surface-overlay);
    padding: 0.1em 0.3em;
    border-radius: 3px;
}
.discuss-comment-body pre {
    background: var(--text-primary);
    color: var(--surface-base);
    padding: 1rem;
    border-radius: 6px;
    overflow-x: auto;
}

.discuss-thread-line { display: none; }
.discuss-nested { margin-left: 2.75rem; margin-top: 1rem; }

.discuss-action-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.2rem 0.5rem;
    font-size: 0.8125rem;
    color: var(--text-muted);
    border: 1px solid var(--border-button);
    border-radius: 4px;
    background: transparent;
    cursor: pointer;
    text-decoration: none;
}
.discuss-action-btn:hover { color: var(--text-primary); background: var(--surface-overlay); }

.discuss-badge {
    display: inline-flex;
    align-items: center;
    padding: 0.1rem 0.5rem;
    font-size: 0.75rem;
    font-weight: 600;
    border-radius: 999px;
}
.discuss-badge-info    { background: #dbeafe; color: #1e40af; }
.discuss-badge-warning { background: #fef3c7; color: #b45309; }

.discuss-reply-tag {
    display: inline-flex;
    align-items: center;
    padding: 0.1rem 0.4rem;
    border-radius: 4px;
    font-size: 0.8125rem;
    font-weight: 600;
    background: var(--accent-surface);
    color: var(--accent-fg);
    text-decoration: none;
    margin-right: 0.25rem;
}

.discuss-form-container {
    border: 1px solid var(--border-control);
    border-radius: 6px;
    overflow: hidden;
    margin-top: 2rem;
}
.discuss-form-container:focus-within { border-color: var(--focus-ring); }

.discuss-form-textarea {
    display: block;
    width: 100%;
    min-height: 80px;
    padding: 0.75rem;
    border: none;
    resize: vertical;
    font: inherit;
    font-size: 0.9375rem;
    outline: none;
    background: var(--surface-base);
    color: var(--text-primary);
}
.discuss-form-textarea::placeholder { color: var(--text-subtle); }

.discuss-form-bottom {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    padding: 0.75rem;
    background: var(--surface-inset);
    border-top: 1px solid var(--border-subtle);
}

.discuss-form-input-wrapper {
    display: flex;
    align-items: center;
    position: relative;
    flex: 1;
    min-width: 120px;
}
.discuss-form-input-wrapper svg {
    position: absolute;
    left: 0.6rem;
    width: 1rem;
    height: 1rem;
    color: var(--text-muted);
    pointer-events: none;
}
.discuss-form-input {
    width: 100%;
    padding: 0.5rem 0.5rem 0.5rem 2rem;
    border: 1px solid var(--border-control);
    border-radius: 4px;
    font: inherit;
    background: var(--surface-base);
    color: var(--text-primary);
    outline: none;
}
.discuss-form-input:focus { border-color: var(--focus-ring); }
.discuss-form-input::placeholder { color: var(--text-subtle); }

.discuss-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0 1rem;
    height: 36px;
    border: 1px solid transparent;
    border-radius: 4px;
    font: inherit;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
    text-decoration: none;
}
.discuss-btn-primary { background: var(--brand-600); color: var(--on-primary); border-color: var(--brand-600); }
.discuss-btn-primary:hover { background: var(--brand-700); border-color: var(--brand-700); }
.discuss-btn-secondary { background: var(--surface-base); color: var(--text-secondary); border-color: var(--border-button); }
.discuss-btn-secondary:hover { background: var(--surface-overlay); }

.discuss-spinner { display: inline-block; }

.discuss-title { margin: 0 0 1.25rem; font-size: 1.125rem; font-weight: 600; }
.discuss-count { margin: 0 0 1.25rem; font-size: 0.875rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.025em; color: var(--text-tertiary); }
.discuss-comment-meta { display: flex; align-items: center; gap: 0.375rem; flex-wrap: wrap; margin-bottom: 0.375rem; }
.discuss-comment-name { font-weight: 600; font-size: 0.875rem; }
.discuss-comment-date, .discuss-comment-edited, .discuss-comment-dot { font-size: 0.8125rem; color: var(--text-muted); }
.discuss-comment-actions { display: flex; gap: 0.5rem; align-items: center; flex-wrap: wrap; }
.discuss-collapse-btn { background: none; border: none; padding: 0; cursor: pointer; color: var(--text-muted); }
.discuss-collapse-btn svg { width: 14px; height: 14px; transition: transform 150ms; }
.discuss-collapsed > .discuss-comment-content > .discuss-collapse-target,
.discuss-collapsed + .discuss-children-flat { display: none; }
.discuss-children-flat { display: contents; }
.discuss-reply-form { margin-top: 1rem; }
.discuss-reply-tag svg { width: 12px; height: 12px; }
.discuss-avatar-initials { position: relative; display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; color: #fff; font-weight: 600; }
.discuss-avatar-img { position: absolute; inset: 0; opacity: 0; }
.discuss-avatar-loaded { opacity: 1; }
.discuss-avatar-c0, .discuss-avatar-c4 { background: #0d4891; }
.discuss-avatar-c1, .discuss-avatar-c5 { background: #16a34a; }
.discuss-avatar-c2, .discuss-avatar-c6 { background: #b45309; }
.discuss-avatar-c3, .discuss-avatar-c7 { background: #6b21a8; }

.discuss-flex { display: flex; }
.discuss-flex-col { flex-direction: column; }
.discuss-justify-end { justify-content: flex-end; }
.discuss-gap-2 { gap: 0.5rem; }
.discuss-gap-4 { gap: 1rem; }
.discuss-gap-6 { gap: 1.5rem; }
.discuss-mb-10 { margin-bottom: 2.5rem; }

/* Last, so it wins over the display rules above. */
.discuss-hidden { display: none; }

/* Dark mode: use whatever selector your site uses,
   or pass darkSelector to new DiscussWidget({...}) to have this injected automatically */
[data-theme="dark"] #discuss-comments {
    --text-primary: #f8fafc; --text-secondary: #e2e8f0; --text-tertiary: #cbd5e1; --text-muted: #94a3b8; --text-subtle: #64748b;
    --surface-base: #111827; --surface-inset: #0a1120; --surface-overlay: #1e293b;
    --border-default: #475569; --border-subtle: #334155; --border-control: #475569; --border-button: #334155;
    --accent-fg: #93c5fd; --accent-surface: #1e3a5f;
    --focus-ring: #93c5fd;
}
```

</details>

---

## Plugins

Plugins add features to a site's comments, such as math or highlighted code. They run on the server when a comment is saved, so showing a thread costs nothing extra and the widget stays the same size. Each site installs the plugins it wants from Site Settings, then Plugins, and each installed plugin has its own settings page.

Official plugins live in [`plugins/`](plugins). The plugin API is experimental until it has proven itself, and its changes are listed in the changelog.

### Writing a plugin

A plugin is a folder with a manifest, `discuss-plugin.json`, and an ES module, `index.js`, that exports a function for each hook it uses. Plugins can render math and code blocks when a comment is saved, check a comment before it's saved, and hear about a moderator's decisions. Each can bring its own icon and settings, and the dashboard gives it a page.

```bash
DISCUSS_PLUGIN_DEV=/path/to/your-plugins npm run dev
```

[Writing a plugin](docs/plugins.md) starts with a working plugin built step by step, then covers every hook, the HTML a plugin may return, settings, limits, testing, and how to get a plugin into Discuss.

### Akismet

The Akismet plugin checks every new and edited comment with [Akismet](https://akismet.com). A comment it calls spam goes to the dashboard's Spam view, out of the thread, and nobody is emailed about it. When you mark a comment as spam, or take one out of spam, the plugin tells Akismet, so it learns from your decisions. If Akismet can't be reached, comments wait for review instead of being published unchecked.

To turn it on, set `ENCRYPTION_KEY` so the API key can be stored encrypted, then open Site Settings, then Plugins, install Akismet, enter your API key, and turn it on. Akismet's own terms decide whether your site needs a paid plan.

Akismet is run by Automattic, and the plugin sends it each comment with the commenter's name, email, IP address, and browser. Say so in your site's privacy policy. Discuss keeps the IP address, browser, and referrer only while a moderator might still need them, and deletes them once a comment is published or deleted, or after 30 days.

### Math

The Math plugin renders TeX in comments, `$…$` inline and `$$…$$` as a block, with [Temml](https://temml.org). It renders when a comment is saved, into MathML that browsers draw themselves, so readers download no script and no font. "It costs $5 and $10" stays text, and TeX that doesn't parse is shown as written, marked in red. To turn it on, open Site Settings, then Plugins, and install Math. What it supports is in [its README](plugins/math/README.md).

---

## Configuration

All configuration is done via environment variables. Copy `.env.example` to `.env` and set values before starting the server.

| Variable | Default | Required | Description |
|---|---|---|---|
| `JWT_SECRET` | *(none)* | **Yes** | Signs admin session tokens. At least 32 characters. Generate with: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `ENCRYPTION_KEY` | *(none)* | Recommended | 32-byte hex key for encrypting SMTP passwords and plugin keys at rest (AES-256-GCM). Generate the same way as `JWT_SECRET`. Discuss won't save an SMTP password or a plugin key without it. |
| `PORT` | `3000` | No | Port the server listens on. |
| `HOST` | `127.0.0.1` | No | Interface the server binds to. The default is localhost-only, which is correct behind a reverse proxy. Don't set to `0.0.0.0` unless you have a specific reason to expose the port directly. |
| `DB_PATH` | `discuss.db` in the project root | No | Path to the SQLite database. Set it to keep the database outside the code folder, for example when a deploy replaces that folder. SQLite writes its `-wal` and `-shm` files next to the database, so its folder must be writable by the server. |
| `TRUST_PROXY` | `loopback` | No | Which proxies may tell Discuss the visitor's IP through `X-Forwarded-For`. The default trusts a proxy on the same machine, which fits the Nginx and Apache setups below. Set a number of hops, a comma-separated list of addresses, or `false` when the proxy runs elsewhere, such as in another container. |
| `APP_URL` | *(none)* | No | Public URL of your Discuss instance, e.g. `https://discuss.example.com`. Used to generate dashboard links and the logo in notification emails. |
| `NODE_ENV` | *(none)* | No | `npm start` sets `production` and `npm run dev` sets `development`. |
| `COMMENT_RATE_PER_MINUTE` | `5` | No | New comments one visitor can post in a minute. The signed-in site owner isn't limited. |
| `COMMENT_RATE_PER_HOUR` | `30` | No | New comments one visitor can post in an hour. |
| `ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | *(none)* | No | Create the first admin when Discuss starts, for hosts where you can't run `npm run setup`, such as a deploy button. They're used only while there's no admin at all, so changing them later changes nothing. The password needs at least 12 characters. Remove `ADMIN_PASSWORD` once you've signed in. |

Discuss refuses to start unless `JWT_SECRET` is set to at least 32 characters and isn't the example value from `.env.example`. The only exception is `NODE_ENV` set to `development` or `test`, where a built-in secret is used. It also refuses an `ENCRYPTION_KEY` that isn't 64 hexadecimal characters.

The rate limits count each visitor by IP address. Behind a CDN such as Cloudflare, Discuss sees the CDN's address unless your proxy restores the visitor's, so either have Nginx restore it from the CDN's published address ranges (`set_real_ip_from` and `real_ip_header`), or let only the CDN reach your server. Raising `TRUST_PROXY` instead lets anyone who can reach the server directly choose their own address.

Settings that vary per site (brand colour, spam controls, SMTP credentials) are configured through the admin dashboard under **Domains > Settings**, not via environment variables. This lets you run multiple sites from a single Discuss instance with independent configurations.

---

## Email notifications

Discuss sends email notifications when new comments are posted or when someone replies. Configuration is per-domain under **Admin > Domains > Settings > Notifications**.

- **Admin notifications** tell you when a new comment arrives or when someone replies to one of your comments.
- **Commenter notifications** tell a visitor who left an email that someone replied, once the reply is published. The address was typed by whoever posted the comment and never confirmed, so the email is a short fixed notice with a link to the thread, and never includes anyone's comment or name. One address gets at most five a day, and a site can turn them off under Notifications.
- **Limits.** The site owner gets at most 20 notification emails an hour for each site. The rest wait in the dashboard.

Without "Use SSL/TLS", Discuss requires the SMTP server to upgrade the connection with STARTTLS, so the password never crosses the network in the clear. A relay on the same machine is exempt. For a relay on your own network that can't encrypt, tick "Allow an unencrypted connection".

Set `ENCRYPTION_KEY` in `.env` before entering any SMTP credentials. If you skip it, credentials are stored as plaintext.

### Choosing a provider

Running your own mail server is not recommended. VPS IP ranges are commonly blocklisted and maintaining deliverability is ongoing work. Use a dedicated provider instead.

| Provider | Free tier | Best for |
|---|---|---|
| **Gmail** | 500/day | Personal projects, easy setup |
| **Resend** | 3,000/month | Best developer experience |
| **Postmark** | 100/month | Best deliverability |
| **Brevo** | 300/day | Generous free tier |

For most self-hosters, Gmail or Resend is the right starting point.

### Gmail setup

Gmail requires an **App Password**. Your regular Google account password won't work.

1. Enable 2-Step Verification on your Google account.
2. Go to **Google Account > Security > App passwords**.
3. Create a new app password and name it "Discuss".
4. Use the 16-character password in the SMTP Password field.

| Setting | Value |
|---|---|
| SMTP Host | `smtp.gmail.com` |
| Port | `587` |
| SSL/TLS | Off (587 uses STARTTLS) |
| Username | your Gmail address |
| Password | the 16-character app password |

### Resend setup

1. Sign up at [resend.com](https://resend.com) and verify your sending domain.
2. Create an API key.

| Setting | Value |
|---|---|
| SMTP Host | `smtp.resend.com` |
| Port | `465` |
| SSL/TLS | On |
| Username | `resend` |
| Password | your API key |
| From address | an address on your verified domain, such as `comments@example.com` |

### Postmark setup

1. Sign up at [postmarkapp.com](https://postmarkapp.com) and create a server.
2. Get your SMTP credentials from the server's **API Tokens** tab.

| Setting | Value |
|---|---|
| SMTP Host | `smtp.postmarkapp.com` |
| Port | `587` |
| SSL/TLS | Off |
| Username | your server API token |
| Password | your server API token |
| From address | an address on a sender signature or domain you verified in Postmark |

Use **Send test email** in the Notifications tab to verify your settings. The **Preview** links show you how each template looks before a real comment triggers it.

---

## Deployment

Discuss runs wherever one Node.js process can keep a file on disk, such as a VPS, a free cloud VM, or a container host with a volume. It can't run on Vercel, Netlify Functions, or Cloudflare Workers, because they have no lasting disk. Your site can stay on any of those. Only the Discuss server needs a home of its own.

| Where you're running it | How | HTTPS |
|---|---|---|
| A new Debian or Ubuntu server, on any provider | [One-command install](#one-command-install), over SSH or as the server's [startup script](#cloud-providers) | Caddy, set up for you |
| A server that already runs Nginx, Apache, or another web server | [One-command install](#one-command-install) without a domain, then [behind your own web server](#behind-your-own-web-server) | Your web server's |
| A server that runs Coolify | [Coolify](#coolify), from the repository, with a volume for the database | Coolify's proxy |
| Anywhere else Node.js 22 runs | [Manual install](#manual-install) | Your reverse proxy's |

### One-command install

`install.sh` sets up Discuss on a fresh Debian or Ubuntu server, on Intel or ARM. It installs Node.js, runs Discuss as its own user under systemd, generates the secrets, and, given a domain, serves it over HTTPS with [Caddy](https://caddyserver.com), which gets the certificate on its own. Point the domain's DNS at the server first. Then, over SSH:

```bash
curl -fsSL https://github.com/karthikeyankc/discuss/releases/latest/download/install.sh | sudo DOMAIN=comments.example.com bash
```

It asks for your admin account at the end. Run the same command again to upgrade. It copies the database to `/var/lib/discuss/backups` first. The settings live in `/etc/discuss/discuss.env`, and the database in `/var/lib/discuss`.

### Cloud providers

Most providers can also run it as the server's startup script, so Discuss is ready when the server boots. Nobody is there to answer questions then, so give the admin in the script, and change the password after you sign in, since the provider keeps a copy of the script:

```bash
#!/bin/bash
export DOMAIN=comments.example.com
export ADMIN_USERNAME=you ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a long password'
curl -fsSL https://github.com/karthikeyankc/discuss/releases/latest/download/install.sh | bash
```

Where that goes, and what to open, on common providers. Pick Ubuntu 24.04 as the image.

| Provider | Startup script | Ports 80 and 443 |
|---|---|---|
| DigitalOcean | Create Droplet, then Advanced options, then Add initialization scripts. | Open unless you've added a cloud firewall. |
| Oracle Cloud | Create instance, then Advanced options, then Management, then the cloud-init script. The Always Free shapes are enough. | Add ingress rules to the subnet's security list. The script opens the server's own firewall, which Oracle's Ubuntu images close. |
| AWS Lightsail | Create instance, then Add launch script. | Add an HTTPS rule under the instance's Networking tab. |
| AWS EC2 | Launch instance, then Advanced details, then User data. | Allow HTTP and HTTPS in the security group. |
| Google Cloud | Use SSH from the VM's page and run the command above. A startup script runs on every boot, which would upgrade Discuss each time. The e2-micro VM is free in us-west1, us-central1, and us-east1. | Tick Allow HTTP traffic and Allow HTTPS traffic when you create the VM. |

The install log is in `/var/log/cloud-init-output.log` when it ran as a startup script.

### Behind your own web server

On a server that already runs Nginx, Apache, or another web server, run the command without `DOMAIN=...`. Discuss then listens on `127.0.0.1:3000`, and your web server proxies your domain to it, as in [Nginx](#nginx) or [Apache](#apache). Given a domain, the script stops before it changes anything if another web server holds ports 80 or 443.

### Coolify

Discuss deploys on [Coolify](https://coolify.io) straight from this repository. Add a resource, pick Public Repository, paste `https://github.com/karthikeyankc/discuss`, keep the Railpack build pack, and set the port to 3000. Then, before the first deploy:

1. Under General, set the start command to `node src/server.js`. The default, `npm start`, reads a `.env` file, and the container won't have one.
2. Under Persistent Storage, add a volume mounted at `/app/data`. Without it, each deploy starts with an empty database.
3. Under Environment Variables, add the settings below, with a `JWT_SECRET` and an `ENCRYPTION_KEY` generated as in [Configuration](#configuration).
4. Under Domains, give your domain with `https://`. Coolify's proxy gets the certificate.

```bash
NODE_ENV=production
HOST=0.0.0.0
DB_PATH=/app/data/discuss.db
TRUST_PROXY=1
JWT_SECRET=...
ENCRYPTION_KEY=...
ADMIN_USERNAME=you
ADMIN_EMAIL=you@example.com
ADMIN_PASSWORD=a long password
```

`HOST=0.0.0.0` lets Coolify's proxy reach Discuss inside its container, and `TRUST_PROXY=1` trusts that proxy for the visitor's address. Remove `ADMIN_PASSWORD` once you've signed in. Redeploying upgrades Discuss and keeps the database in the volume.

### Manual install

#### Requirements

- Node.js >= 22.0.0
- A Linux server
- A reverse proxy (Nginx recommended)

#### Install

```bash
git clone https://github.com/KarthikeyanKC/discuss.git
cd discuss
npm install --production
npm run setup
cp .env.example .env
```

Edit `.env` and set `JWT_SECRET` at minimum.

To set a new password for an admin, run `npm run setup -- --reset <username>`. It signs that admin out everywhere. Signing out of the dashboard also ends every session of that admin.

#### systemd

systemd keeps the server running after reboots and restarts it if it crashes. Create `/etc/systemd/system/discuss.service`, replacing `/var/www/discuss` with wherever you cloned the repo and `www-data` with the user you want it to run as:

```ini
[Unit]
Description=Discuss Comment Server
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/var/www/discuss
ExecStart=/usr/bin/node src/server.js
Restart=on-failure
EnvironmentFile=/var/www/discuss/.env
Environment=NODE_ENV=production PORT=3000

[Install]
WantedBy=multi-user.target
```

Then enable and start it:

```bash
sudo systemctl daemon-reload
sudo systemctl enable discuss
sudo systemctl start discuss
```

Check that it's running with `sudo systemctl status discuss`.

#### Nginx

This config proxies requests from your public domain to the Node server on port 3000. Replace `discuss.example.com` with your domain:

```nginx
server {
    listen 443 ssl;
    server_name discuss.example.com;

    # Discuss compresses the widget and its own JSON. This covers the dashboard's
    # scripts and styles, which make its first load about four times smaller.
    gzip on;
    gzip_types text/css application/javascript;

    # Room for a Disqus or WordPress export in the dashboard's Import tab.
    location ~ ^/api/admin/domains/\d+/import$ {
        client_max_body_size 50m;
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

> [!TIP]
> **Setting up SSL with Certbot?** Configure the port 80 block only, then run `certbot --nginx -d discuss.example.com`. Certbot will get the certificate and rewrite your config automatically.

#### Apache

First enable the modules you need:

```bash
sudo a2enmod proxy proxy_http headers
```

Then add a VirtualHost. Replace `discuss.example.com` with your domain and fill in your SSL cert paths:

```apache
<VirtualHost *:443>
    ServerName discuss.example.com

    SSLEngine on
    SSLCertificateFile /path/to/cert.pem
    SSLCertificateKeyFile /path/to/privkey.pem

    AllowEncodedSlashes NoDecode

    ProxyPreserveHost On
    ProxyPass / http://127.0.0.1:3000/ nocanon
    ProxyPassReverse / http://127.0.0.1:3000/

    RequestHeader set X-Forwarded-Proto "https"
</VirtualHost>
```

> [!WARNING]
> Both `AllowEncodedSlashes NoDecode` and `nocanon` are required. Without them, Apache decodes percent-encoded slashes before proxying and breaks admin deep links on hard reload.

---

## Importing comments

Discuss imports the comments from a Disqus or WordPress export, from the dashboard.

1. Export your comments. For Disqus, [request an export](https://help.disqus.com/en/articles/1717164-comments-export), and Disqus emails you a link to a compressed file. Unzip it to get the XML. For WordPress, go to Tools → Export and choose All content.
2. In the dashboard, open the site's settings and go to the Import tab.
3. Choose the file, and add your email in the old system if you'd like your comments to get the Author badge.
4. Press Check file. Discuss reads the export and tells you what it would import, without writing anything.
5. Press Import.

Each comment keeps its date, its replies, and its page. A comment lands on its page's path, so comments from an old domain land on the same path on the new one. If your pages set `data-url`, rename the imported threads with the SQL in [Renaming a post URL](#renaming-a-post-url).

Spam, deleted comments, and pingbacks are left out. A reply to a comment that's left out moves up to the nearest comment above it. WordPress comments that were waiting for approval wait in the dashboard. Imported comments skip the blocked-word check and send no notifications.

Each imported comment shows the commenter's Gravatar when they have one, as new comments do. Their email addresses themselves are left out unless you tick "Keep commenters' email addresses". With them kept, a commenter gets an email when someone replies to their old comment, from a server they've never used, so only keep them if your privacy policy covers it.

Importing the same file twice is safe. Comments that were already imported are skipped, so if an import stops partway, importing the file again finishes it.

Discuss accepts exports up to 50 MB, which is tens of thousands of comments. Nginx refuses uploads over 1 MB unless you raise `client_max_body_size` for the import address, as the [Nginx](#nginx) config does.

---

## Upgrading

Always back up your database before upgrading. discuss runs SQLite in WAL mode, which keeps recent writes in `discuss.db-wal` until it folds them into `discuss.db`, so copy the database while discuss is stopped.

```bash
sudo systemctl stop discuss
cp discuss.db discuss.db.bak
git pull origin main
npm install --production
sudo systemctl start discuss
sudo systemctl status discuss
```

Schema migrations run automatically on startup. No manual SQL is needed. If one fails, Discuss stops with a FATAL line and leaves the database as it was.

discuss folds the `-wal` file into `discuss.db` when it stops and when it starts. Versions up to v0.5.8 don't, so on those, or to back up without stopping discuss, use SQLite's own copy, which includes the `-wal` file.

```bash
sqlite3 discuss.db ".backup discuss.db.bak"
```

If you set `DB_PATH`, use that path in place of `discuss.db`.

### v0.8.3

**New:** an official math plugin, contributed by @Libbum, renders TeX in comments as MathML. A one-command installer sets up Discuss on a fresh Debian or Ubuntu server, and Discuss can create the first admin from `ADMIN_USERNAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`.

**Fix:** display math on the line straight after a sentence renders as math. Comments saved before the upgrade are rendered again the first time Discuss starts. See the [upgrading guide](docs/upgrading.md#upgrading-to-v083).

### v0.8.2

**New:** comments can show images from `https://` links, written in Markdown. Returning commenters find their name and email already filled in, kept only in their own browser.

**Check:** if your site sends its own Content Security Policy, its `img-src` has to allow the images commenters link to. To stop the widget remembering commenters, pass `remember: false` to `new DiscussWidget`. See the [upgrading guide](docs/upgrading.md#upgrading-to-v082).

### v0.8.1

**Fix:** comments on a site's home page are no longer skipped when importing from Disqus or WordPress. Import the same file again to add them. API errors now come back as JSON, so the widget and the dashboard show the real message.

**Check:** the database upgrade on start is now all or nothing. If Discuss stops with a FATAL line, the database is unchanged. See the [upgrading guide](docs/upgrading.md#upgrading-to-v081).

### v0.8.0

**New:** the widget is restyled with plain CSS, so a class selector in your own stylesheet now overrides it without `!important`. The widget is about 10.5 KB gzipped, down from 12.4, and the brand colour can be set in CSS with `--discuss-brand`.

**Check:** custom brand colours are now mixed in OKLCH so the Post button stays readable, which makes bright colours such as yellow come out deeper. If your stylesheet matched the widget's old inline styles, switch to the classes under [Widget HTML structure](#widget-html-structure). See the [upgrading guide](docs/upgrading.md#upgrading-to-v080).

### v0.7.1

**New:** plugins can ship a stylesheet and fonts, the embed loads without holding up your page, and thread responses are compressed and revalidated instead of downloaded again.

**Fix:** notifications through Resend and Postmark. Fill in the new **From address** under Notifications. Shared comment links now scroll to the comment, and domains are saved as bare lowercase hostnames.

**Optional:** take the new snippet from the Embed tab, or add `async` to your `<script>` tag, unless your page calls `new DiscussWidget` straight after it.

### v0.7.0

**New:** plugins, installed per site from Site Settings, then Plugins. The official Akismet plugin checks new and edited comments and files spam in a new Spam view. A site can hold every comment for review, and the widget tells a commenter when their comment is waiting. See [Plugins](#plugins).

**Security:** this release closes several ways a stranger could misuse a Discuss server, most of them in mail. Before you restart, check these.

- `JWT_SECRET` must be at least 32 characters and not the example value, or Discuss won't start. It prints why.
- `ENCRYPTION_KEY`, if set, must be 64 hexadecimal characters. Without it, Discuss won't save a new SMTP password.
- SMTP without SSL/TLS must upgrade with STARTTLS. For a relay that can't, tick "Allow an unencrypted connection" in the site's Notifications settings.
- Posting is rate limited for each visitor's IP address. Behind Cloudflare or another CDN, read the rate limit note under [Configuration](#configuration).

Reply emails to commenters no longer quote anyone, Delete wipes what the commenter wrote, and signing out ends every session. The full list is in the [upgrading guide](docs/upgrading.md#upgrading-to-v070).

### v0.6.6

**Changed:** the widget is now about 12 KB gzipped, down from 19 KB, and looks the same. Discuss serves `client.js` and `client.css` compressed itself, and browsers cache them for an hour, then use the cached copy while checking for a new one for up to a week. Nothing to do on upgrade.

### v0.6.5

**New:** import comments from Disqus and WordPress in the dashboard. See [Importing comments](#importing-comments). If Discuss runs behind Nginx, add the import `location` from the [Nginx](#nginx) config so exports bigger than 1 MB get through.

**Fix:** the Post button goes back to "Post", with its icon, after a comment is posted.

### v0.6.4

**Changed:** badges, tags, buttons, and avatars are rounded squares now, drawn as squircles in Chrome and Edge 139 and later. To bring round avatars back, set `border-radius: 50%` and `corner-shape: round` on `#discuss-comments .discuss-avatar`.

**Fix:** the Pinned and Author badges switch to dark colours in dark mode, and the Post button is as tall as the name and email fields.

### v0.6.3

**Fix:** with a brand colour and `darkSelector`, links and focus rings in dark mode now switch to the light end of your brand colour. Before, they kept the dark light-mode colour, which was hard to read on a dark background.

**Licence:** the Discuss server is now AGPL-3.0, and the widget you embed stays MIT. Earlier releases stay MIT.

**Fix:** a second process opening the database at the same moment as Discuss, such as a backup, no longer makes startup fail with "database is locked".

### v0.6.2

**Removed:** the unused `fav_count` field. Nothing ever wrote it, and the API always returned `0`. The first start drops the column. Likes come back later as part of an engagement plugin.

### v0.6.1

**Security:** the dashboard API now answers only the dashboard. Before this, a script on a registered site could make signed-in requests to it, which mattered most when the site and Discuss share a parent domain. Changing the SMTP host now asks for the password again, replies have to stay in their own thread, and edits are checked against the blocked-word list. Upgrade as soon as you can.

**New:** `TRUST_PROXY` sets which proxies Discuss trusts for the visitor's IP. The default suits Nginx or Apache on the same machine. If your proxy runs on another machine or in another container, set it, or every visitor will share the proxy's address for rate limiting.

### v0.6.0

**Security:** commenter names, emails, and post URLs are now escaped everywhere the widget, the dashboard, and notification emails show them. Before this, a comment could run a script in a reader's browser or in your signed-in dashboard. Thanks to Cherry7593 for reporting and fixing the first of these in #24. Upgrade as soon as you can.

**Breaking:** reading comments now needs a registered site, the same as posting. A request from an origin that isn't under **Domains** or in a site's additional allowed origins gets `403` instead of the comments, and two sites on one server no longer see each other's comments on pages with the same path. Thanks to Cherry7593 for #23.

**Breaking:** the widget's CSS layer is now named `dds` instead of `ken`, after discuss moved to its own design system. Styles that target `@layer ken` need the new name.

**Fix:** a page that creates its own `new DiscussWidget()` right after `client.js` now gets one widget instead of two, and `container` defaults to the `#discuss-comments` element.

### v0.5.9

**Breaking:** Node.js 22 or later is required. Node 20 reached end of life on 30 April 2026. Check with `node --version` before upgrading.

**Fix:** discuss now folds its `-wal` file into `discuss.db` when it starts and when it stops. Earlier versions left recent writes in `discuss.db-wal`, so a copy of `discuss.db` alone could be months behind. Back up with `sqlite3` before this upgrade, as described above. The first start afterwards folds in everything waiting in the `-wal` file.

**New:** `DB_PATH` sets where the database lives, so it can sit outside the code folder. Unset, it stays at `discuss.db` in the project root.

**Security:** dependency updates clear 13 audit advisories, one of them critical. nodemailer moves to 10.x.

### v0.5.8

**New:** Comment editing. Authors can edit their own comments within 15 minutes of posting. The edit button appears right after posting and stays until the window expires. Edits are inline with no page reload. See [Comment editing](#comment-editing) for details on how the stateless token works.

**Fix:** `X-Edit-Token` added to `Access-Control-Allow-Headers` so cross-origin PATCH requests pass the preflight check.

### v0.5.2

**Fix:** `darkSelector` was silently ignored when using the default auto-init (dropping in the script tag with no manual `new DiscussWidget()` call). Set the selector via `data-dark-selector` on the container instead:

```html
<div id="discuss-comments" data-dark-selector=".dark"></div>
```

### v0.5.1

**New:** `darkSelector` option. Pass any CSS selector to `new DiscussWidget({ darkSelector: '...' })` and the widget switches to its dark colour scheme when that selector matches an ancestor element. No default. The widget is always light unless you opt in. Works with any class-based or attribute-based dark mode toggle on your site.

### v0.5.0

**New:** Icon and title slots in the widget. Swap the name, email, and submit button icons with your own SVG, or pass `''` to hide them. Override the "Leave a comment" heading with any text you like. Help menu in the admin sidebar shows the current version and links to docs, GitHub, changelog, and update notifications.

**Breaking:** CSS is no longer bundled inside `client.js`. It's now a separate `client.css` file that you need to include yourself. Update your embed snippet:

```html
<link rel="stylesheet" href="https://discuss.example.com/client.css">
<div id="discuss-comments"></div>
<script src="https://discuss.example.com/client.js"></script>
```

If you intentionally leave out the `<link>` tag the widget still loads, just with no styles. That's fine if you're writing your own. The snippet in your admin dashboard is already updated. No database changes.

### v0.4.0

**New:** Trailing-slash URL normalisation, comment export, and admin deep-link support.

**Migration:** The normalisation migration runs automatically on first server start. It unifies `/post/` and `/post` into a single thread. No data is lost and no manual steps are needed.

> [!WARNING]
> **Apache users:** This release requires two new directives in your VirtualHost. Without them, hard-reloading admin deep links like `/admin/comments` returns a 404:

```apache
AllowEncodedSlashes NoDecode
ProxyPass / http://127.0.0.1:3000/ nocanon
```

### v0.3.0

**New:** Email notifications for new comments and replies, with per-domain SMTP configuration and encrypted credential storage.

> [!IMPORTANT]
> Set `ENCRYPTION_KEY` in your `.env` before entering any SMTP credentials. Without it, credentials are stored as plaintext.

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

If you already saved credentials without a key and add one later, you'll need to re-enter them. The stored plaintext won't decrypt correctly under the new key.

### Renaming a post URL

If you rename a post's URL after comments have been posted, reassign them manually:

```sql
UPDATE comments SET post_url = '/new-path' WHERE post_url = '/old-path';
```

To avoid this situation, pin threads to a stable key using `data-url`. See [Stable thread keys](#stable-thread-keys).

---

## Roadmap

The plugin work follows the [plugin design](docs/design/plugins.md).

| Version | Feature | Status |
|---|---|---|
| v0.7.0 | The plugin system, with a plugin directory and a settings page for each plugin | Released |
| v0.7.0 | The Akismet plugin, a Spam view, and holding every comment for review | Released |
| v0.7.0 | Rate limiting for each visitor's IP address | Released |
| v0.8.3 | The math plugin, by [Libbum](https://github.com/Libbum) | Released |
| Next | A code highlighting plugin, by [Libbum](https://github.com/Libbum) | In progress |
| Next | A documented JSON API for building your own front end (headless mode) | Planned |
| Next | Brand colours generated in CSS, with contrast that holds for every colour | Planned |
| Later | Likes and reactions, as an engagement plugin | Planned |
| Later | A signed plugin index, for installing community plugins from the dashboard | Planned |
| Later | A ceiling on new comments for each site | Planned |
| Later | Webhooks | Planned |
| Later | Comment reporting | Planned |
| Later | Comment sorting by newest and oldest | Planned |
| Later | Comment mentions | Planned |
| Later | A server-rendered dashboard | Planned |

Have a feature request? [Open an issue](https://github.com/karthikeyankc/discuss/issues) and let's talk about it.

---

## Contributing

Contributions are welcome. Here's how to get started:

```bash
git clone https://github.com/KarthikeyanKC/discuss.git
cd discuss
npm install
npm run dev       # starts the dev server with auto-restart
npm test              # run the full unit test suite (Node built-in runner)
npm run test:browser  # run browser tests with Playwright (requires `npx playwright install chromium` once)
```

**Pre-commit hook**

The repo includes a pre-commit hook that runs the test suite, checks that `CHANGELOG.md` has an entry for the current version, and for minor releases checks that the docs are up to date. Install it once after cloning:

```bash
cp scripts/pre-commit.sh .git/hooks/pre-commit
chmod +x .git/hooks/pre-commit
```

If the hook rejects your commit, read the output. It'll tell you exactly what's missing.

**Pull requests**

- Keep PRs focused. One thing per PR makes it much easier to review.
- Add a test for any new behaviour. Server-side logic goes in `test/` using Node's built-in runner; client-side widget behaviour goes in `test/browser/` using Playwright.
- Add a `CHANGELOG.md` entry under `## [Unreleased]`.

See [CONTRIBUTING.md](CONTRIBUTING.md) for more detail on conventions and the review process.

See [CHANGELOG.md](CHANGELOG.md) for release history.

---

## License

The Discuss server is licensed under the [GNU Affero General Public License v3.0](LICENSE). You can run, change, and share it freely. If you run a changed version for other people over a network, you have to offer them its source.

The widget that sites embed (`src/client/`, `src/design-system/`, `public/client.js`, and `public/client.css`) is licensed under the [MIT License](LICENSE-MIT), so embedding it puts no conditions on your site.

Each plugin in `plugins/` is under the AGPL-3.0 or the MIT License, as its manifest says. Its author keeps the copyright.

Discuss v0.6.2 and earlier were released under the MIT License, and those releases stay under it.

© [Karthikeyan KC](https://github.com/KarthikeyanKC)
