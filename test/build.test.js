import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';

// The widget's stylesheet is the design system, with every class renamed to
// start with discuss-, followed by the widget's own CSS. A design-system class
// the build misses never matches the widget's markup.
const built = fs.readFileSync(new URL('../public/client.css', import.meta.url), 'utf8');
const css = built.slice(0, built.indexOf('/* ── Widget component styles')).replace(/\/\*[\s\S]*?\*\//g, '');

test('every class in a widget selector carries the discuss- prefix', () => {
    const selectors = css.match(/#discuss-comments [^{}@;]*\{/g) || [];
    assert.ok(selectors.length > 100);
    const unprefixed = selectors.filter(s => /\.(?!discuss-)-?[_a-zA-Z]/.test(s.replace(/\\\./g, '')));
    assert.deepEqual(unprefixed, []);
});

test('a checked design-system checkbox styles its box in the widget', () => {
    assert.ok(css.includes('.discuss-checkbox-input:checked + .discuss-checkbox-box'));
});
