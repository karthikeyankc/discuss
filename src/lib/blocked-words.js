// True when the text contains one of the site's blocked words, as a whole word
// and ignoring case. `blockedWordsJson` is the domains.blocked_words column.
export function hasBlockedWord(blockedWordsJson, text) {
    if (!blockedWordsJson || !text) return false;
    let words;
    try {
        words = JSON.parse(blockedWordsJson);
    } catch {
        return false;
    }
    if (!Array.isArray(words)) return false;
    const haystack = text.toLowerCase();
    return words.some(w => {
        if (!w) return false;
        const escaped = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return new RegExp(`\\b${escaped}\\b`).test(haystack);
    });
}
