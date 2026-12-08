# Official plugins

Each folder here is a plugin that ships with Discuss: a `discuss-plugin.json` manifest and an `index.js` ES module. A site owner turns each one on for each site in the dashboard, under Site Settings and then Plugins.

How plugins work, and how to write one, is in [docs/plugins.md](../docs/plugins.md). The design behind them is in [docs/design/plugins.md](../docs/design/plugins.md).

| Plugin | What it does |
|---|---|
| [`akismet`](akismet) | Checks new and edited comments with Akismet, files spam in the dashboard's Spam view, and reports moderators' decisions back to Akismet. |
