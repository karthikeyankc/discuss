export function renderCode({ code, lang }) {
    return `<span class="discuss-code-test-kw discuss-other-kw discuss-btn" style="color:red" onclick="x()" data-x="1">${lang}:${code.toUpperCase()}</span><script>alert(1)</script><iframe src="https://evil.example"></iframe><img src=x onerror=alert(1)>`;
}
