# Comparison research (draft)

Researched on 7 December 2026, for the comparison table on the demo site. Everything marked **unverified** still needs a check against the project's own docs before it goes public.

## How the numbers were made

**Widget size** is everything a reader's browser downloads from the comment system's own servers to show the widget (scripts, stylesheets, fonts, and iframe pages), with each file gzipped at level 9. That's the same method `npm run bundle-size` uses for Discuss. Comment data and third-party ad or tracking scripts aren't counted. Each widget was loaded in headless Chromium, through its official embed snippet or its own demo page.

**Maintenance** comes from the GitHub and GitLab APIs, with the latest release and the latest commit on the default branch.

The measuring scripts live in the session scratchpad for now. They should move into `scripts/` so CI can rerun them on a schedule.

## Where Discuss is strongest

These are the points that hold up against every system in the table.

1. **No account, no platform.** Commenters type a name and an optional email. giscus and Utterances need a GitHub account and store every comment in GitHub. Disqus pushes readers towards a Disqus account. Discuss works on any site and stores comments on your own server.
2. **No attribution in the widget.** Discuss never shows "Powered by" next to your comments. Only its notification emails mention it. Remark42, Comentario, giscus, Disqus, and Artalk all show a "Powered by" line inside the widget (checked on their live demos, and in Artalk's published code), and Hyvor Talk shows its branding on its cheapest plan.
3. **The smallest widget of the maintained systems**, at 12 KB gzipped since v0.6.6, ahead of Isso at 20.2 KB, and a fraction of Remark42 (56 KB), Artalk (66 KB), Comentario (72 KB), giscus (about 100 KB), and Disqus (315 KB before its recommendations and ads).
4. **Styled by your site, not an iframe.** The widget renders in your page, so it inherits your fonts and can be restyled through CSS variables, icon and text options, or no stylesheet at all. Disqus, giscus, Utterances, and Remark42 render inside an iframe, where your CSS can't reach. Isso, Comentario, and Artalk also render in the page, so this is shared with them.
5. **One process and one SQLite file, in production too.** Node.js and a single SQLite file, with no database server to run. Comentario uses SQLite by default, but its docs recommend PostgreSQL for production. Commento needs PostgreSQL. Isso (SQLite), Remark42 (an embedded BoltDB file), and Artalk (SQLite by default) share this strength, so say "no database server to run", not "the only one".
6. **A JSON API to build your own front end.** The widget is one client of a public API, so Discuss can run headless. Remark42 and Comentario also have APIs, so this is a strength rather than a first.
7. **Actively maintained**, with v0.6.3 on 6 December 2026, alongside Remark42, Comentario, Artalk, and Isso. Utterances, Commento, Commento++, and Cactus Comments have been quiet for years, and Cusdis was archived in July 2026.

## Where Discuss is behind

These belong lower on the page, stated plainly.

- **Import arrived late.** Isso, Remark42, and Comentario have imported from Disqus and WordPress for years. Discuss gained it in v0.6.5, from the dashboard.
- **No spam-filtering service.** Discuss has a honeypot and a blocked-word list. Comentario supports Akismet and Perspective and has its own proof-of-work CAPTCHA. Akismet is coming to Discuss as a v0.7 plugin.
- **No social sign-in** (Remark42 and Comentario have it), **no reactions or votes yet** (planned as an engagement plugin), and **no Docker image**.
- **A young project.** Discuss has 21 GitHub stars against Isso's 5,300, Remark42's 5,700, and giscus's 12,000.

## Reply nesting

Checked on 7 December 2026. Discuss nests replies three levels deep, and deeper replies stay at the third level with a tag naming the person they answer (`renderComment` in `src/client/core.js`). Isso stops at one level by design, set in Isso #79, and a request to make it configurable (#210) was closed ([discussion 961](https://github.com/isso-comments/isso/discussions/961)). giscus fetches comments and one level of replies and nothing deeper ([`getDiscussion.ts`](https://github.com/giscus/giscus/blob/main/services/github/getDiscussion.ts)). Artalk's `nestMax` option defaults to 2, and its `makeNestCommentNodeList` attaches anything deeper to the level-2 parent, so it shows one level of replies unless a site raises it ([`defaults.ts`](https://github.com/ArtalkJS/Artalk/blob/master/ui/artalk/src/defaults.ts), [`nest.ts`](https://github.com/ArtalkJS/Artalk/blob/master/ui/artalk/src/list/nest.ts)). Remark42 refuses a reply only past 500 levels (`maxReplyDepth` in [`rest_private.go`](https://github.com/umputun/remark42/blob/master/backend/app/rest/api/rest_private.go)). Comentario's embed reads a `max-level` attribute that defaults to 10 (`comentario-base.ts`). Disqus nests replies, but no source we found states how deep, so the table says "Nested" without a number.

## Correction to the brief

Isso is maintained. It released 0.14.0 on 26 March 2026, and its last commit was on 29 November 2026. The inactive ones are Utterances, Commento, Commento++, Cactus Comments, and Cusdis.

## The facts

| | Discuss | Disqus | giscus | Isso | Remark42 | Comentario | Artalk | Hyvor Talk |
|---|---|---|---|---|---|---|---|---|
| Comment without an account | Yes, name and optional email | Optional per site | No, GitHub account | Yes | Optional anonymous access | Yes, anonymous allowed | Yes, name and email | **Unverified** |
| Where comments live | Your server | Disqus | GitHub Discussions | Your server | Your server | Your server | Your server | Hyvor |
| What it needs to run | Node.js and a SQLite file | Nothing, hosted | Nothing, GitHub app | Python and a SQLite file | One Go binary and a BoltDB file | Go and PostgreSQL for production | Go and SQLite, or MySQL or PostgreSQL | Nothing, hosted |
| "Powered by" in the widget | None | Yes | Yes | None found | Yes | Yes | Yes, in `Artalk.js` 2.10.1 | On the cheapest plan |
| Widget size, gzipped | 12.0 KB | 315 KB, 466 KB with recommendations | About 100 KB, 300 KB with math | 20.2 KB | 56.4 KB | 72.1 KB | 66.1 KB | 125 KB or more |
| Renders in your page | Yes | No, iframe | No, iframe | Yes | No, iframe | Yes | Yes | **Unverified** |
| Ads or tracking | None | Ads on the free plan | None | None | None | None | None | None (**unverified**) |
| Moderation | Dashboard with inbox, approve, pin, edit, search, blocked words | Dashboard | Through GitHub | Queue and a basic admin page | In the widget | Full admin UI, roles, rules | Admin dashboard | Dashboard |
| Several sites on one install | Yes | Yes | One repository each | A config file and database per site, through `isso.dispatch` | Yes | Yes | Yes | Yes (**unverified**) |
| Email notifications | Yes | Yes | Through GitHub | Yes | Yes, plus Telegram, Slack, webhooks | Yes, plus webhooks and RSS | Yes | Yes (**unverified**) |
| Import from Disqus and WordPress | Yes, from the dashboard | Yes | No | Yes | Yes, plus Commento | Yes, plus Commento | Yes, plus Typecho, Valine, Waline, Twikoo, and Commento | **Unverified** |
| Spam protection | Honeypot, blocked words, Akismet coming | Built in | GitHub | Moderation queue | Login-based | Akismet, Perspective, CAPTCHA | Akismet, CAPTCHA, keyword lists | Built in (**unverified**) |
| Licence | AGPL-3.0 server, MIT widget | Proprietary | MIT | MIT | MIT | MIT | MIT | Proprietary |
| Price | Free, self-hosted | Free with ads, paid from about $11 a month (**unverified**) | Free | Free, self-hosted | Free, self-hosted | Free, self-hosted | Free, self-hosted | Paid, 14-day trial (**unverified** prices) |
| Latest release | v0.6.3, 6 Dec 2026 | Hosted service | No releases, last commit 26 May 2026 | 0.14.0, 26 Mar 2026 | v1.18.0, 11 Oct 2026 | v3.20.1, 27 Nov 2026 | v2.10.1, 25 Oct 2026 | Hosted service |

Inactive projects, for a footnote. Utterances (last commit 15 Aug 2024, needs a GitHub account, 17.4 KB), Commento (last commit 28 Feb 2021, its hosted service no longer loads), Commento++ (last release 7 Apr 2022), Cactus Comments (last commit 14 Jul 2023), and Cusdis (archived July 2026).

## Measured widget sizes in detail

| System | Files counted | Gzipped |
|---|---|---|
| Discuss | `client.js` 6.7 KB, `client.css` 5.3 KB, as of v0.6.6. | 12.0 KB |
| Isso | `embed.min.js` 18.6 KB, `isso.css` 1.6 KB. | 20.2 KB |
| Remark42 | `embed.mjs`, the iframe page, `remark.mjs` 43.3 KB, and two stylesheets. | 56.4 KB |
| Artalk | `Artalk.js` 59.4 KB, `Artalk.css` 6.8 KB, from unpkg. | 66.1 KB |
| Comentario | `comentario.js` 32.3 KB, two stylesheets, and two font files of 15 KB each. | 72.1 KB |
| giscus | The loader, the iframe page, and 15 Next.js chunks. One 203 KB chunk loaded for a thread with math. | 100 to 303 KB |
| Hyvor Talk | Only `embed.js`, because the test used a made-up site ID. The real total is higher. | 125.2 KB or more |
| Disqus | The loader, the iframe page, the comment bundles, and its stylesheet. Recommendations add 151 KB. Ad and tracking scripts from other hosts aren't counted. | 315.1 KB |

## Page design notes

- **Colour, as you asked.**
  - Green for strengths.
  - Amber for partial or "with conditions".
  - Muted grey for missing features. Red would read as an attack on other projects.
  - "Coming soon" gets its own calm blue or violet badge, so it never looks like a strength already shipped.
  - Discuss's column gets a light brand-blue tint.
- **Colour is never the only signal.** Every cell carries a word or a symbol too, for colour-blind readers, as the accessibility statement promises.
- **One table on the landing page,** with Discuss and the six best-known maintained alternatives, and the strongest rows first. A full comparison page per competitor comes later.
- **Every number gets a date and a link to how it was measured.** That's what makes a table like this credible to developers and quotable by AI assistants.
- **Let CI keep it live.** A weekly job reruns the size and maintenance measurements and opens a pull request when something changes.

## Sources

- [Remark42 migration docs](https://remark42.com/docs/backup/migration) and [Remark42 storage](https://deepwiki.com/umputun/remark42/2.2.1-comment-storage).
- [Comentario requirements](https://docs.comentario.app/en/installation/requirements/), [Comentario secrets and database configuration](https://docs.comentario.app/en/configuration/backend/secrets/), and the Comentario README on GitLab.
- [Isso README](https://raw.githubusercontent.com/isso-comments/isso/master/README.md) and [Isso quickstart](https://isso-comments.de/docs/guides/quickstart/).
- [Artalk README](https://raw.githubusercontent.com/ArtalkJS/Artalk/master/README.md).
- [Hyvor Talk plans](https://talk.hyvor.com/plans) and [Hyvor Talk pricing](https://talk.hyvor.com/pricing).
- [Disqus subscription FAQ](https://help.disqus.com/articles/1717307-subscription-payments-faq) and [PricingSaaS on Disqus](https://pricingsaas.com/companies/disqus).
- [giscus discussion 1298](https://github.com/orgs/giscus/discussions/1298), on why giscus's own repository can't be used for testing.
