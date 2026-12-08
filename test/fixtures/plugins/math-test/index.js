const escape = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function renderMath({ tex, display }, ctx) {
    return `<math${display ? ' display="block"' : ''}><mi>${escape(tex)}${ctx.settings.variant === 'bold' ? '!' : ''}</mi></math>`;
}
