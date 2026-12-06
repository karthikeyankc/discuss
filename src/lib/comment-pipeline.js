import { renderMarkdown } from './render.js';
import { hasBlockedWord } from './blocked-words.js';

// Every way a comment's text is saved goes through this file: a new comment, a
// commenter's edit, an admin's edit, and re-rendering. Plugin hooks attach to
// these steps, so all four paths get the same rendering and the same checks.
//
// Both functions are async, because the plugin hooks that will run here can be.

// The HTML stored in comments.content for a comment's Markdown on a site.
export async function renderComment(site, raw) {
    return renderMarkdown(raw);
}

// Prepares a comment's text for saving.
//
// `by` is 'visitor' for a commenter posting or editing, or 'admin' for an edit
// from the dashboard. Moderation checks only apply to visitors, since the admin
// is the moderator.
//
// Returns the trimmed Markdown, its HTML, and a verdict. 'allow' means the
// comment can be shown. 'pending' means it waits for a moderator.
export async function prepareComment({ site, raw, by }) {
    const contentRaw = String(raw ?? '').trim();
    const content = await renderComment(site, contentRaw);

    let verdict = 'allow';
    if (by === 'visitor' && hasBlockedWord(site.blocked_words, contentRaw)) {
        verdict = 'pending';
    }

    return { contentRaw, content, verdict };
}
