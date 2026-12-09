export function renderCode({ code }) {
    return code.replace(/\b(const|let)\b/g, '<span class="discuss-styled-code-kw">$1</span>');
}
