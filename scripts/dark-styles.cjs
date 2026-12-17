/**
 * dark-styles.cjs
 * The widget's dark mode, taken from the `.dark` rules in dds.css. The site
 * names its own dark selector at runtime, so these rules can't sit in
 * client.css. build-client.js puts them in the script, and the widget swaps
 * `.dark` for that selector.
 *
 * Palette colours are written out in full, so they work on a site that writes
 * its own styles and never loads client.css. The brand scale stays as var(),
 * because it follows the site's brand colour.
 */

const fs = require('fs');
const path = require('path');
const postcss = require('postcss');
const { transform } = require('lightningcss');

const ddsPath  = path.join(__dirname, '../src/design-system/dds.css');
const corePath = path.join(__dirname, '../src/client/core.js');

// `keepToken` says which custom properties to keep. The default keeps them all.
function darkStyles(keepToken = () => true) {
    const dds = postcss.parse(fs.readFileSync(ddsPath, 'utf8'));
    const usedClasses = new Set(fs.readFileSync(corePath, 'utf8').match(/discuss-[a-z0-9-]+/g));

    const palette = {};
    dds.walkAtRules('theme', theme => theme.walkDecls(/^--color-/, d => { palette[d.prop] = d.value; }));
    const writeOut = value => value.replace(/var\((--color-[\w-]+)\)/g, (ref, name) => palette[name] ?? ref);

    const out = postcss.root();
    dds.walkRules(/^\.dark\b/, rule => {
        const inner = rule.selector.slice('.dark'.length).replace(/\.(?=[a-z])/g, '.discuss-');
        const classes = inner.match(/discuss-[a-z0-9-]+/g) || [];
        if (!classes.every(c => usedClasses.has(c))) return;
        const copy = rule.clone({ selector: `.dark #discuss-comments${inner}` });
        copy.walkDecls(d => {
            if (d.prop.startsWith('--') && !keepToken(d.prop)) d.remove();
            else d.value = writeOut(d.value);
        });
        out.append(copy);
    });
    return transform({ filename: 'dark.css', code: Buffer.from(out.toString()), minify: true }).code.toString();
}

module.exports = { darkStyles };
