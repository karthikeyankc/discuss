# Math

The official math plugin for Discuss. It renders TeX in comments with [Temml](https://temml.org), when a comment is saved, into MathML that browsers draw themselves. Readers download no script and no font, and the widget doesn't change.

- `$…$` is inline math and `$$…$$` is a block. "It costs $5 and $10" stays text, and `\$` is a plain dollar sign. Discuss finds the math, so the rest of the Markdown never touches it.
- Each piece of math keeps its TeX as an annotation, so screen readers and copy tools can still get at it.
- TeX that doesn't parse is shown as the commenter wrote it, in red, with the reason when you hover over it.
- Turning the plugin on or off re-renders the site's comments in the background.

## Setting it up

In the dashboard, open the site's settings, then Plugins, and install Math. It has no settings.

## What it supports

Everything Temml supports, without `\href`, `\url`, `\includegraphics`, `\htmlClass`, `\htmlStyle` and the other commands that need `trust`, which stays off. Macro expansion is capped, so a macro that expands without end stops with an error instead of holding up the server.

A plugin's output can't carry `style` attributes, so a few things Temml draws with inline styles look different:

- `\color` and `\textcolor` are dropped. The math renders in the comment's own colour.
- `\boxed` and `\fbox` keep their border, drawn by the plugin's stylesheet.
- Matrix columns use the browser's default MathML spacing, which is a little wider than TeX's.
- `\cancel` and the other strike-through commands render without the strike, since Temml draws those with browser-specific CSS.
- `\mathscr` looks the same as `\mathcal`.

## Updating Temml

Temml 0.14.1 is bundled in `vendor/`, with its MIT licence, instead of being installed with Discuss. The plugin loads it the first time a site renders math, so a server where no site uses the plugin never loads it. `npm audit` doesn't see a bundled copy, so check [Temml's releases](https://github.com/ronkok/Temml/releases) when updating it. To update, run `npm pack temml@<version>`, copy `dist/temml.mjs` and `LICENSE` from the package into `vendor/`, and change the version here.

## Fonts

Math uses the reader's own math font: Cambria Math on Windows, STIX Two Math on macOS and iOS, and Noto Sans Math or whatever `math` resolves to elsewhere. Current browsers all have one.
