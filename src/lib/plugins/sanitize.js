import sanitizeHtml from 'sanitize-html';

// Plugin output is sanitised on its own, with only what the plugin's manifest
// declares, and never more than the lists below. Whatever a plugin may output,
// a commenter still can't, because comments are sanitised with core's own list
// before any plugin runs.

// Everything a plugin could ever be allowed to output. No style, id, name, href,
// src, data- attributes, svg, foreignObject, annotation-xml, iframe, form, or input.
const EVER_TAGS = new Set([
    'span', 'b', 'i', 'em', 'strong', 'sub', 'sup', 'br', 'mark', 'del', 'ins',
    'math', 'semantics', 'annotation', 'mrow', 'mi', 'mn', 'mo', 'ms', 'mtext', 'mspace',
    'msup', 'msub', 'msubsup', 'mfrac', 'msqrt', 'mroot', 'mover', 'munder', 'munderover',
    'mtable', 'mtr', 'mtd', 'mstyle', 'mpadded', 'mphantom', 'menclose', 'merror',
    'mmultiscripts', 'mprescripts', 'none',
]);
const EVER_ATTRIBUTES = new Set([
    'class', 'title', 'lang', 'dir', 'aria-hidden', 'aria-label', 'role',
    'display', 'mathvariant', 'stretchy', 'lspace', 'rspace', 'fence', 'separator',
    'accent', 'accentunder', 'columnalign', 'rowalign', 'columnspacing', 'rowspacing',
    'displaystyle', 'scriptlevel', 'linethickness', 'width', 'height', 'depth', 'voffset',
    'notation', 'form', 'largeop', 'movablelimits', 'symmetric', 'minsize', 'maxsize',
    'encoding', 'xmlns',
]);

// Elements whose text is dropped with them, so stripped markup can't leak through as text.
const NON_TEXT = ['script', 'style', 'textarea', 'option', 'annotation-xml', 'svg', 'foreignobject', 'iframe', 'noscript'];

// Builds the sanitize-html options for one plugin's output.
export function pluginSanitizeOptions(manifest) {
    const declares = manifest.declares || {};
    const allowedTags = (declares.tags || []).filter(t => EVER_TAGS.has(t));
    const allowedAttributes = {};
    for (const [tag, attrs] of Object.entries(declares.attributes || {})) {
        if (tag !== '*' && !allowedTags.includes(tag)) continue;
        const ok = (Array.isArray(attrs) ? attrs : []).filter(a => EVER_ATTRIBUTES.has(a));
        if (ok.length) allowedAttributes[tag] = ok;
    }
    // Classes always start with discuss-<plugin>-, so a plugin can't borrow core's styles.
    const prefix = new RegExp(`^discuss-${manifest.name}-[a-zA-Z0-9_-]+$`);
    const classes = (declares.classes || []).filter(c => prefix.test(c));
    if (classes.length || (declares.classes || []).includes('*')) {
        allowedAttributes['*'] = [...new Set([...(allowedAttributes['*'] || []), 'class'])];
    }
    return {
        allowedTags,
        allowedAttributes,
        allowedClasses: { '*': (declares.classes || []).includes('*') ? [prefix] : classes },
        allowedSchemes: [],
        nonTextTags: NON_TEXT,
    };
}

export function sanitizePluginOutput(html, options) {
    return sanitizeHtml(String(html ?? ''), options);
}
