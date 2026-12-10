# Official plugins

Each folder here is a plugin that ships with Discuss: a `discuss-plugin.json` manifest and an `index.js` ES module. A site owner turns each one on for each site in the dashboard, under Site Settings and then Plugins.

Each plugin is under the AGPL-3.0 or the MIT License, named in its manifest's `license` field, and its author keeps the copyright. An MIT plugin carries its own `LICENSE` file.

How plugins work, and how to write one, is in [docs/plugins.md](../docs/plugins.md). The design behind them is in [docs/design/plugins.md](../docs/design/plugins.md).

| Plugin | What it does | Licence |
|---|---|---|
| [`akismet`](akismet) | Checks new and edited comments with Akismet, files spam in the dashboard's Spam view, and reports moderators' decisions back to Akismet. | AGPL-3.0 |
| [`math`](math) | Renders TeX math in comments to MathML, written `$…$` inline and `$$…$$` as a block. | AGPL-3.0 |
